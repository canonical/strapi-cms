"""
Engage pages, served from the CMS.

These pages lived in a Discourse category, where the flow was a Data
Explorer query returning cooked HTML, BeautifulSoup reading a two-column
Key/Value table out of each post, and the result handed to
`templates/engage/*` as a flat `metadata` dict.

This replaces that source. It is not a wrapper and there is no forum
behind it: the CMS is the only place engage pages come from.

What it is not free to change is the shape. The engage views reach for
an object with four things — `get_index`, `get_engage_page`,
`get_engage_pages_tags` and `.api` — and the templates read a flat dict
where `active` is the string "true" and `tags` is comma-joined. Keeping
to that is what lets the index, the page, the thank-you, the sitemap and
the two JSON endpoints carry on untouched.
"""

# Standard library
import logging
from types import SimpleNamespace

# Packages
import flask
import requests
from bs4 import BeautifulSoup
from renderer.settings import get_flask_env

# Local
from renderer.content import render_markdown
from renderer.preview import has_preview_token, is_preview_request

logger = logging.getLogger(__name__)

TIMEOUT = 3

# The only metadata keys the index can be filtered on. Discourse could
# filter on any of them, being SQL over a key/value table; the views
# only ever ask for these two, and `is_static` with no value, which was
# never a filter at all — the Data Explorer query skipped a keyword
# whose value was empty.
FILTERABLE = ("type", "language")


# Which partial renders each block. Anything not listed is dropped, so a
# component added to the CMS cannot put markup on the page until it is
# mapped here — the same bargain `content.py` makes for CMS pages.
ENGAGE_TEMPLATES = {
    "engage.rich-text": "_cms/engage/_rich-text.html",
    "engage.notification": "_cms/engage/_notification.html",
    "engage.quote": "_cms/engage/_quote.html",
    "engage.highlights": "_cms/engage/_highlights.html",
    "engage.checklist": "_cms/engage/_checklist.html",
    "engage.image": "_cms/engage/_image.html",
    "engage.table": "_cms/engage/_table.html",
}

NOTIFICATION_CLASSES = {
    "default": "p-notification",
    "information": "p-notification--information",
    "positive": "p-notification--positive",
    "caution": "p-notification--caution",
    "negative": "p-notification--negative",
}


def _marked(html, position):
    """
    The block's first element, tagged with where it sits in the CMS.

    Only in a framed preview, where it gives the editor's pointer
    something to find: hovering a section in the form scrolls the
    preview to the block with the matching number.

    A wrapper around the block would be simpler, and is what
    `_cms/page.html` does — but a page's sections are strips, and an
    engage body is prose. Its spacing comes from Vanilla's adjacent
    sibling rules, between the last element of one block and the first
    of the next, and a wrapper would break every one of them. The
    preview has to look like the page, so the markup stays as it is and
    gains one attribute.
    """
    soup = BeautifulSoup(html, "html.parser")
    first = soup.find(True)

    if first is None:
        return html

    first["data-cms-section"] = str(position)

    return str(soup)


def render_sections(sections):
    """
    The body, built from its blocks.

    Each one renders through a partial that reproduces the markup the
    Discourse parser used to emit — `p-notification`, `p-list--divided`,
    `p-image-container` — so the engage stylesheet needs no changes and
    a migrated page and an authored one look the same.
    """
    out = []

    # Numbered by where a block sits in the CMS's own list, not by what
    # survives this loop, so an unknown block leaves a gap rather than
    # shifting everything after it out of step with the form.
    marked = flask.has_request_context() and has_preview_token()

    for position, section in enumerate(sections or []):
        template = ENGAGE_TEMPLATES.get(section.get("__component"))

        if not template:
            logger.warning(
                "Ignoring unknown engage block: %s", section.get("__component")
            )
            continue

        block = dict(section)

        for field in ("content",):
            if field in block:
                block[field] = render_markdown(block.get(field))

        if "status" in block:
            block["status_class"] = NOTIFICATION_CLASSES.get(
                block.get("status") or "default", "p-notification"
            )

        html = flask.render_template(template, block=block)

        out.append(_marked(html, position) if marked else html)

    return "".join(out)


class CMSEngagePages:
    """An EngagePages backed entirely by the CMS."""

    def __init__(self, base_url, site="ubuntu.com", session=None):
        self.base_url = (base_url or "").rstrip("/")
        self.site = site
        self.session = session or requests.Session()

        # The views pass this to the templates as `forum_url`. Nothing
        # renders it any more — it was the "edit this topic" link — but
        # the attribute has to exist for them to read it.
        self.api = SimpleNamespace(base_url=self.base_url)

    def _get(self, path, params=None):
        try:
            response = self.session.get(
                f"{self.base_url}/api/engage-pages/{path}",
                params={**(params or {}), "site": self.site},
                timeout=TIMEOUT,
            )

            if response.status_code == 404:
                return None

            response.raise_for_status()

            return response.json()
        # Broad on purpose. An engage page failing to load should be a
        # 404 or an empty index, not a traceback on a marketing page.
        except Exception as error:  # noqa: BLE001
            logger.warning(
                "Could not load engage %s from the CMS: %s", path, error
            )

            return None

    @staticmethod
    def _rendered(metadata):
        """
        The body, as the templates expect it.

        The CMS stores Markdown and publishes it under `body`, not
        `body_html`. Rendering it here keeps one Markdown renderer and
        one sanitiser allowlist for the whole site.
        """
        if not metadata:
            return metadata

        page = dict(metadata)
        sections = page.pop("sections", None)
        legacy = page.pop("body", "") or ""

        # Blocks win. `body` is the HTML of a page migrated before there
        # were blocks, and reading it when there are some would render
        # the page twice.
        page["body_html"] = (
            render_sections(sections) if sections else render_markdown(legacy)
        )

        return page

    def get_engage_page(self, path):
        """
        One page, the draft when the request is a preview.

        The view does not know about previews and should not have to:
        it asks for a page, and which copy that means is a property of
        the request, which is exactly what `is_preview_request` reads.
        """
        params = {"path": path}

        if is_preview_request():
            params["status"] = "draft"

        found = self._get("by-path", params)

        if not found or not found.get("data"):
            return None

        return self._rendered(found["data"])

    def get_index(
        self,
        limit=50,
        offset=0,
        tag_value=None,
        key=None,
        value=None,
        second_key=None,
        second_value=None,
    ):
        """
        The listing, and the three counts the index needs.

        `current_total` drives the pager and is not the same as the
        total: it is how many matched the filter in hand.
        """
        params = {"limit": limit, "offset": offset}

        # A key with no value was never a filter. The index's default
        # listing asks for `key="is_static", value=None`, which the old
        # query dropped, and dropping it here is what keeps that listing
        # meaning "everything".
        for name, asked in ((key, value), (second_key, second_value)):
            if name in FILTERABLE and asked:
                params[name] = asked

        if tag_value:
            params["tag"] = (
                tag_value if isinstance(tag_value, list) else [tag_value]
            )

        found = self._get("index", params)

        if not found:
            return [], 0, 0, 0

        return (
            [self._rendered(page) for page in found.get("pages") or []],
            found.get("total_count", 0),
            found.get("active_count", 0),
            found.get("current_total", 0),
        )

    def get_engage_pages_tags(self, value=None):
        """Every tag in use, for the index's filter menu."""
        found = self._get("tags", {"type": value} if value else None)

        return set(found.get("data") or []) if found else set()


def build_engage_pages(site="ubuntu.com"):
    """
    The engage source, or None when no CMS is configured.

    Returns None rather than an empty source so the caller can decide,
    the same bargain `build_api` makes for CMS pages.
    """
    base_url = get_flask_env("STRAPI_API_URL")

    if not base_url:
        return None

    return CMSEngagePages(base_url, site=site)


# Unsaved drafts
# ===

# Keys the engage views read without checking first, so they are always
# sent even when empty. `metadata["language"]` and friends are bare
# subscripts on the website — a missing one is a 500 rather than a blank.
ALWAYS = ("language", "type", "resource_url")


def _as_list(value):
    """Discourse stored these comma-separated; the CMS as lists."""
    if isinstance(value, (list, tuple)):
        return ", ".join(str(item).strip() for item in value if item)

    return "" if value is None else str(value)


def _as_flag(value):
    """The templates test `== "true"`, so booleans go back as strings."""
    return "true" if value else "false"


def metadata_from_document(document):
    """
    An engage page as the templates read it, built from a raw CMS
    document rather than from the API.

    This is the Python side of `toMetadata` in `src/engage/index.ts`, and
    exists for one reason: the preview panel posts the form as someone
    types, before there is anything saved for the API to return. The
    shape is the contract between the two, so a field added there has to
    be added here.

    A key that carries nothing is left out, rather than sent empty.
    Discourse's metadata was a table an editor added rows to, so a key
    being *there* is itself the signal, and the templates read it that
    way: `{% if "youtube_id" in metadata %}` asks whether the row exists,
    not whether it has anything in it.
    """
    if not document:
        return None

    fields = {
        "path": document.get("path") or "",
        "topic_name": document.get("topic_name") or "",
        "subtitle": document.get("subtitle") or "",
        "type": document.get("type") or "",
        "active": _as_flag(document.get("active")),
        "language": document.get("language") or "en",
        "tags": _as_list(document.get("tags")),
        "publish_date": document.get("publish_date") or "",
        "created_at": document.get("createdAt") or "",
        "image": document.get("image") or "",
        "image_width": document.get("image_width") or "",
        "image_height": document.get("image_height") or "",
        "banner_class": document.get("banner_class") or "",
        "meta_image": document.get("meta_image") or "",
        "meta_copydoc": document.get("meta_copydoc") or "",
        "youtube_id": document.get("youtube_id") or "",
        "vimeo_id": document.get("vimeo_id") or "",
        "webinar_code": document.get("webinar_code") or "",
        "channel_id": document.get("channel_id") or "",
        "form_id": document.get("form_id") or "",
        "form_cta": document.get("form_cta") or "",
        "primary_link": document.get("primary_link") or "",
        "primary_cta": document.get("primary_cta") or "",
        "resource_url": document.get("resource_url") or "",
        # A flag is a row that exists in Discourse, so a false one is no
        # row at all. The views read these as both.
        "contact_form_only": (
            "true" if document.get("contact_form_only") else False
        ),
        "access_to_content": (
            "true" if document.get("access_to_content") else False
        ),
        "thank_you_text": document.get("thank_you_text") or "",
        "related_urls": _as_list(document.get("related_urls")),
        "is_static": "true" if document.get("is_static") else False,
        "sections": document.get("sections") or [],
        "body": document.get("body") or "",
        "body_html": "",
        "updated": document.get("updatedAt") or "",
        "created": document.get("createdAt") or "",
    }

    metadata = {
        key: value
        for key, value in fields.items()
        if key in ALWAYS or value not in (None, "", False)
    }

    return CMSEngagePages._rendered(metadata)
