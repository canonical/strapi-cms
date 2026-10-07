"""
Each site's real navigation bar.

The rest of the chrome here is the CMS's own. The navigation is not: it
is each site's own template, its own navigation YAML, its own stylesheet
and its own script, vendored under `renderer/chrome/<site>/` and rendered
unchanged. A CMS page therefore carries the same header as a hand-written
page on that domain, with the same mega-menu and the same links.

The templates could not simply be added to the app's loader. Three of the
four put their navigation under `templates/`, and two of those include a
partial called `templates/navigation/base.html` — different files with
the same name. So each site gets its own Jinja environment, rooted at its
own vendored tree, and the navigation is rendered to a string that the
page template drops in. No path rewriting, which is what lets these files
be re-copied from the websites when they change.

What each environment needs beyond the templates is small and is supplied
below: ubuntu.com wants `get_navigation`, `get_secondary_navigation` and
a slugifier; canonical.com wants `build_navigation` and `page_bubble`;
cn.ubuntu.com wants its own `get_navigation`; and jp.ubuntu.com's
navigation is static HTML, wanting nothing at all.

Re-syncing a site's navigation is a copy, a rebuild and nothing else:

    cp <site>/templates/.../navigation.html \
       renderer/chrome/<site>/templates/...
    cp <site>/navigation.yaml               renderer/chrome/<site>/data/
    npm run build-renderer
"""

# Standard library
import copy
import functools
import logging
import pathlib
import re

# Packages
import jinja2
import yaml
from markupsafe import Markup

logger = logging.getLogger(__name__)

HERE = pathlib.Path(__file__).parent
CHROME = HERE / "chrome"

#: Which template renders the header, per site, relative to that site's
#: vendored tree. These are the paths the websites use themselves.
NAVIGATION = {
    "ubuntu.com": "templates/_navigation.html",
    "canonical.com": "navigation/navigation.html",
    "jp.ubuntu.com": "_base/navigation.html",
    "cn.ubuntu.com": "templates/header.html",
}


def _slugify(text):
    """
    `format_to_id` on ubuntu.com, which is python-slugify.

    Reproduced rather than depended on: the navigation uses it to turn a
    section title into an element id, and the two agree on everything
    that appears in one.
    """
    cleaned = re.sub(r"[^a-z0-9]+", "-", str(text or "").lower())

    return cleaned.strip("-")


def _split_list(array, parts):
    """
    `split_list`, without numpy.

    The websites use `numpy.array_split`, which spreads the remainder
    over the first buckets rather than the last. The navigation lays out
    columns with it, so an off-by-one here is a visibly uneven menu.
    """
    items = list(array or [])
    parts = max(int(parts or 1), 1)
    size, extra = divmod(len(items), parts)
    out = []
    start = 0

    for index in range(parts):
        end = start + size + (1 if index < extra else 0)
        out.append(items[start:end])
        start = end

    return out


def _load_yaml(site, name):
    path = CHROME / site / "data" / name

    if not path.exists():
        return {}

    with path.open(encoding="utf-8") as handle:
        return yaml.safe_load(handle) or {}


# Per-site context
# ===
#
# Ports of the context functions each website makes global to its own
# templates. They read the vendored YAML rather than the site's, which
# is the only change.


def _ubuntu_context(site):
    navigation = _load_yaml(site, "navigation.yaml")
    secondary = _load_yaml(site, "secondary-navigation.yaml")

    def get_navigation(section):
        sections = {}
        all_sections = copy.deepcopy(navigation)

        if section == "all":
            return all_sections

        for name, entry in all_sections.items():
            if name == section:
                sections = entry

        for group in sections.get("primary_links", []):
            for link in group.get("links", []):
                if "slug" not in link and link.get("url"):
                    link["slug"] = link["url"].rstrip("/").split("/")[-1]

        return {"sections": sections}

    def get_secondary_navigation(path):
        breadcrumbs = {}
        sections = copy.deepcopy(secondary)

        for entry in sections.values():
            longest = 0
            active = None

            for child in entry.get("children") or []:
                if child.get("path") == path and path.startswith(
                    entry.get("path", "")
                ):
                    child["active"] = True
                    breadcrumbs["section"] = entry
                    breadcrumbs["children"] = entry.get("children", [])
                elif child.get("path") and path.startswith(child["path"]):
                    if len(child["path"]) > longest:
                        longest = len(child["path"])
                        active = child

            if active is not None:
                active["active"] = True
                breadcrumbs["section"] = entry
                breadcrumbs["children"] = entry.get("children", [])

        return {"nav_sections": sections, "breadcrumbs": breadcrumbs}

    return {
        "get_navigation": get_navigation,
        "get_secondary_navigation": get_secondary_navigation,
        "format_to_id": _slugify,
        "split_list": _split_list,
        # Reads an API on the website, to put a count beside each open
        # role. There is no API here, and an empty mapping renders the
        # menu without the counts rather than failing.
        "get_careers_role_counts": lambda: {},
        # Set by the website's own account machinery; the renderer has no
        # session, so the menu renders signed out.
        "has_access": False,
        "hide_subnav": False,
    }


def _canonical_context(site):
    """
    canonical.com builds each dropdown by rendering a partial from a
    Jinja global, so the global needs the environment it is being called
    from. It is bound in `_environment` once that exists.
    """
    meganav = _load_yaml(site, "navigation.yaml")
    secondary = _load_yaml(site, "secondary-navigation.yaml")

    def page_bubble_for(path):
        normalised = (path or "").replace("/docs", "")
        bubbles = copy.deepcopy(secondary)
        exact = child_match = fallback = None

        for bubble in bubbles.values():
            bubble_path = bubble.get("path", "")

            if bubble_path == normalised:
                exact = bubble
                break

            prefixes = bubble.get("match")

            if prefixes:
                if isinstance(prefixes, str):
                    prefixes = [prefixes]
                if not any(normalised.startswith(p) for p in prefixes):
                    continue

            for child in bubble.get("children") or []:
                if child.get("path") == normalised:
                    child_match = bubble
                    break

            if bubble_path and normalised.startswith(bubble_path):
                fallback = bubble

        chosen = exact or child_match or fallback or {}

        if chosen:
            parent = chosen.get("parent")

            if parent:
                chosen["parent_title"] = parent[0]["title"]
                chosen["parent_path"] = parent[1]["path"]

            for page in chosen.get("children") or []:
                if page.get("path") == path:
                    page["active"] = True

        return chosen

    return {
        "meganav": meganav,
        # The template calls this and reads `.page_bubble` off the
        # result, exactly as the website's own global does.
        "get_current_page_bubble": lambda path: {
            "page_bubble": page_bubble_for(path)
        },
        "page_bubble_for": page_bubble_for,
        "split_list": _split_list,
        "format_to_id": _slugify,
    }


def _cn_context(site):
    navigation = _load_yaml(site, "navigation-dropdown.yaml")

    def get_navigation(section):
        return {"sections": copy.deepcopy(navigation.get(section) or {})}

    return {
        "get_navigation": get_navigation,
        "split_list": _split_list,
        "format_to_id": _slugify,
    }


CONTEXT = {
    "ubuntu.com": _ubuntu_context,
    "canonical.com": _canonical_context,
    "cn.ubuntu.com": _cn_context,
    "jp.ubuntu.com": lambda site: {},
}


@functools.lru_cache(maxsize=None)
def _environment(site):
    """One Jinja environment per site, rooted at its vendored tree."""
    root = CHROME / site / "templates"

    if not root.is_dir():
        return None

    env = jinja2.Environment(
        loader=jinja2.FileSystemLoader(str(root)),
        autoescape=jinja2.select_autoescape(["html", "xml", "jinja"]),
        undefined=jinja2.ChainableUndefined,
    )
    # Filters the websites register globally. Only the ones their
    # navigation actually uses are here.
    env.filters["slug"] = _slugify
    env.filters["format_to_id"] = _slugify

    # The websites make this global for responsive images; the
    # navigation uses it for the bubble icons.
    try:
        from canonicalwebteam import image_template

        env.globals["image"] = image_template
    except ImportError:  # pragma: no cover - only when the extra is absent
        env.globals["image"] = lambda **kwargs: ""

    env.globals.update(CONTEXT.get(site, lambda _: {})(site))

    if site == "canonical.com":
        # The website exposes this as a global that renders a partial.
        # It can only be built once the environment exists, because that
        # is what it renders into.
        def build_navigation(section_id, title):
            template = env.get_template("navigation/dropdown.html")

            return Markup(
                template.render(
                    id=section_id,
                    title=title,
                    section=env.globals["meganav"].get(section_id) or {},
                )
            )

        env.globals["build_navigation"] = build_navigation

    return env


class _Request:
    """
    Enough of Flask's `request` for a navigation template.

    They read `request.path` to mark the current section. Passing the
    real one would tie these environments to a request context, and they
    are built once and reused across all of them.
    """

    def __init__(self, path):
        self.path = path


#: Which template renders one mega-menu panel, per site. ubuntu.com
#: fetches these over HTTP as a dropdown is opened; the others render
#: their panels inline and need none.
DROPDOWNS = {
    "ubuntu.com": "templates/navigation/{section}.html",
}


def render_dropdown(site, section):
    """
    One mega-menu panel, or None when there is no such panel.

    `section` comes from the URL and is used to build a template path, so
    it is matched against the templates that exist rather than cleaned:
    a name that is not one of them is a 404, and never a path to
    somewhere else.
    """
    env = _environment(site)
    pattern = DROPDOWNS.get(site)

    if not env or not pattern:
        return None

    name = pattern.format(section=section)

    if name not in set(env.list_templates()):
        return None

    try:
        return env.get_template(name).render(request=_Request("/"))
    # Broad for the same reason as the header: a panel that cannot
    # render should be an empty dropdown, not an error page.
    except Exception as error:  # noqa: BLE001
        logger.warning(
            "Could not render the %s %s dropdown: %s", site, section, error
        )

        return None


def render_navigation(site, path="/"):
    """
    The site's header, as markup.

    Returns nothing when the site has no vendored navigation or when
    rendering it fails. A header is chrome: a page without one is worse
    than a page with one, but far better than a 500, and the failure is
    logged rather than shown.
    """
    env = _environment(site)
    name = NAVIGATION.get(site)

    if not env or not name:
        return ""

    try:
        template = env.get_template(name)
    except jinja2.TemplateNotFound:
        logger.warning("No navigation template %s for %s", name, site)

        return ""

    context = {"path": path, "request": _Request(path)}

    try:
        return template.render(**context)
    # Broad on purpose: a navigation file copied from a website can
    # reach for something this renderer does not supply, and that should
    # cost the header, not the page.
    except Exception as error:  # noqa: BLE001
        logger.warning("Could not render the %s navigation: %s", site, error)

        return ""
