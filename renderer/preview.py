"""
Previews.

Strapi's preview button sends an editor here with a shared token in the
query string, and the renderer answers with the draft instead of the
published page, in a response the CMS is allowed to frame.

The token is all there is. It is deliberately not a login: this server
renders public pages for four public sites, and the only thing it does
differently for a token holder is show an unpublished draft. Signing
editors in is the CMS's own business, and the Ubuntu SSO bridge that
does it lives on ubuntu.com, where the session already exists.
"""

# Standard library
from urllib.parse import urlparse

# Packages
import flask

# Local
from renderer.settings import get_flask_env


def has_preview_token():
    """
    True when the request carries the preview token, which lets an editor
    see an unpublished page from Strapi's preview button.
    """
    token = get_flask_env("STRAPI_PREVIEW_TOKEN")

    if not token:
        return False

    return flask.request.args.get("preview") == token


def is_preview_request():
    """
    True when the draft should be shown. A token holder can ask for the
    published version instead with `version=published`, which the compare
    view uses for its left-hand pane: same content as the live page, but
    in a response the compare page is allowed to frame.
    """
    if not has_preview_token():
        return False

    return flask.request.args.get("version") != "published"


def _origin(url):
    """The scheme and host of a URL, or nothing if it has neither."""
    parsed = urlparse(url or "")

    if not parsed.scheme or not parsed.netloc:
        return ""

    return f"{parsed.scheme}://{parsed.netloc}"


def preview_frame_ancestors():
    """
    Who may put a preview in an iframe.

    This server, and the CMS that asked for it. Everything else keeps the
    default of 'none', so a published page cannot be framed at all.
    """
    origins = ["'self'"]
    cms = _origin(
        get_flask_env("STRAPI_ADMIN_URL") or get_flask_env("STRAPI_API_URL")
    )

    if cms:
        origins.append(cms)

    return origins
