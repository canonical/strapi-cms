"""
The CMS rendering engine.

One Flask app, four sites. It does one job: take a request, work out
which site it is for, ask Strapi for the page published at that path on
that site, and render it. There is no route table to speak of — a single
catch-all rule, because every path this server answers is a path the CMS
owns.

That is the whole difference from the website apps this grew out of.
ubuntu.com serves its own templates first and falls through to the CMS;
here the CMS is all there is, which is what lets one process stand in
for four sites without carrying four sets of views.
"""

# Standard library
import datetime
import logging
import os
import pathlib
import secrets

# Packages
import flask
import jinja2

# Local
from renderer import chrome, drafts, marketo, sites, sso
from renderer.api import build_api
from renderer.content import normalise_page
from renderer.engage import CMSEngagePages, metadata_from_document
from renderer.preview import (
    has_preview_token,
    is_preview_request,
    preview_frame_ancestors,
)
from renderer.settings import get_flask_env, get_int

logger = logging.getLogger(__name__)

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent

PAGE_TEMPLATE = "_cms/page.html"
ENGAGE_TEMPLATE = "_cms/engage.html"
ENGAGE_THANK_YOU_TEMPLATE = "_cms/engage-thank-you.html"

#: Vanilla ships the macros the section partials import. They are read
#: from the Strapi project's own node_modules, which is the same
#: dependency the admin panel pins — so the macros a page renders with
#: are the ones the CMS was built against.
VANILLA_TEMPLATES = ROOT / "node_modules" / "vanilla-framework" / "templates"

#: Paths that are never a CMS page, so a miss is a plain 404 rather than
#: a lookup against Strapi on every stray request.
IGNORED_PREFIXES = ("/static/", "/favicon.ico", "/robots.txt")


def normalise_path(path):
    """A request path as a CMS route: leading slash, no trailing one."""
    route = "/" + (path or "").strip("/")

    return route


def build_app():
    app = flask.Flask(
        __name__,
        static_folder=str(HERE / "static"),
        static_url_path="/static",
        template_folder=str(HERE / "templates"),
    )

    app.jinja_loader = jinja2.ChoiceLoader(
        [
            jinja2.FileSystemLoader(str(HERE / "templates")),
            jinja2.FileSystemLoader(str(VANILLA_TEMPLATES)),
        ]
    )
    app.jinja_env.add_extension("jinja2.ext.do")
    app.secret_key = get_flask_env("SECRET_KEY") or secrets.token_hex(32)

    strapi_api = build_api()

    if not strapi_api:
        logger.warning(
            "STRAPI_API_URL is not set, so every page will be a 404."
        )

    # One engage source per site. They differ only by the site they ask
    # for, and building them once keeps the connection pool shared.
    engage = {
        name: CMSEngagePages(get_flask_env("STRAPI_API_URL") or "", site=name)
        for name in sites.site_names()
    }

    _install_template_helpers(app)
    _install_request_hooks(app)
    _install_routes(app, strapi_api, engage)

    # Ubuntu SSO for the CMS, if a shared secret is configured. Logs and
    # carries on when it is not: the renderer's own job is serving
    # pages, and that does not depend on anyone being signed in.
    sso.register(app)

    return app


# Template helpers
# ===


def _install_template_helpers(app):
    """
    The handful of globals the section partials expect.

    These came from `canonicalwebteam.flask_base` and the website apps.
    Only the ones the CMS templates actually reach for are reproduced;
    anything else they used was a site concern and is gone with the site
    chrome.
    """
    try:
        # The package exposes the function under the subpackage's own
        # name; importing the submodule path instead gets a module that
        # Jinja cannot call.
        from canonicalwebteam import image_template
    except ImportError:  # pragma: no cover - only when the extra is absent
        image_template = None
        logger.warning(
            "canonicalwebteam.image-template is not installed; images will "
            "render as plain <img> tags."
        )

    static_root = pathlib.Path(app.static_folder)
    hashes = {}

    def versioned_static(filename):
        """
        A static URL with a cache-busting suffix.

        The suffix is the file's modification time rather than a hash of
        its contents: the renderer serves its own small bundle, rebuilt
        whenever the container is, and an mtime is enough to tell two
        builds apart without reading every file on boot.
        """
        path = static_root / filename

        if filename not in hashes:
            try:
                hashes[filename] = str(int(path.stat().st_mtime))
            except OSError:
                hashes[filename] = "0"

        return flask.url_for(
            "static", filename=filename, v=hashes[filename][-8:]
        )

    @app.template_filter("slug")
    def slug(text):
        cleaned = "".join(
            char if char.isalnum() else "-" for char in str(text).lower()
        )

        return "-".join(part for part in cleaned.split("-") if part)

    app.jinja_env.globals.update(
        versioned_static=versioned_static,
        image=image_template if image_template else lambda **kw: "",
        now=datetime.datetime.now(datetime.timezone.utc),
    )


def _install_request_hooks(app):
    @app.context_processor
    def chrome_context():
        """
        What the chrome needs, on every render.

        `site` is set here rather than passed by each view, because every
        template in here is rendered inside one site's chrome and
        forgetting it would mean a page with no header.
        """
        name = sites.site_for_request()

        return {
            "site": sites.chrome(name),
            # Rendered here rather than in the template, because each
            # site's navigation lives in its own Jinja environment —
            # three of the four put theirs under `templates/`, and two
            # include a partial with the same name as the other's.
            "navigation": chrome.render_navigation(name, flask.request.path),
            "hide_nav": False,
            "hide_footer": False,
            "csp_nonce": flask.g.get("csp_nonce", ""),
        }

    @app.before_request
    def start_request():
        flask.g.csp_nonce = secrets.token_urlsafe(16)
        flask.g.site = sites.site_for_request()

        # Set here rather than in a view, because every kind of preview
        # is shown in the CMS's iframe — a page, an engage page, and
        # whatever is added next. Doing it per view meant engage
        # previews kept the default of 'none' and the panel showed a
        # blank frame.
        if has_preview_token():
            flask.g.cms_frame_ancestors = preview_frame_ancestors()

    @app.after_request
    def security_headers(response):
        frame_ancestors = " ".join(
            flask.g.get("cms_frame_ancestors") or ["'none'"]
        )
        response.headers.setdefault(
            "Content-Security-Policy", f"frame-ancestors {frame_ancestors}"
        )
        response.headers.setdefault("X-Content-Type-Options", "nosniff")

        return response


# Views
# ===


def _no_index_if_private(response, private):
    """
    Keep a preview out of search results and out of caches.

    A draft is shown only to a token holder, but a cache in between has
    no way of knowing that, so it is told not to keep the response at
    all.
    """
    if private:
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"

    return response


def _render_page(strapi_api, route, site, document=None):
    """
    Render the CMS page at `route`, or 404.

    Lifted from ubuntu.com's `render_cms_page`. `document` renders from
    content the caller supplies rather than anything stored, which is how
    the CMS shows edits that have not been saved yet.
    """
    preview = is_preview_request()
    framable = has_preview_token()

    if document is None:
        if not strapi_api:
            flask.abort(404)

        document = strapi_api.get_page(route, preview=preview, site=site)

    if not document:
        flask.abort(404, f"Can't find page for: {route}")

    page = normalise_page(document, media_url=strapi_api.media_url)
    page["is_preview"] = framable

    response = flask.make_response(
        flask.render_template(
            PAGE_TEMPLATE,
            page=page,
            hide_nav=page["hide_nav"],
            hide_footer=page["hide_footer"],
        )
    )

    if preview or framable or page["is_draft"]:
        return _no_index_if_private(response, True)

    if page["seo"]["no_index"]:
        response.headers["X-Robots-Tag"] = "noindex"

    return response


def _install_routes(app, strapi_api, engage):
    @app.route("/_status/check")
    def status_check():
        """Liveness, for compose and the charm."""
        return {"status": "ok", "sites": sites.site_names()}

    @app.route("/_status/sites")
    def status_sites():
        """What this process would serve for the Host it was asked on."""
        name = sites.site_for_request()

        return {
            "site": name,
            "routes": sorted(
                strapi_api.get_routes(site=name) if strapi_api else []
            ),
        }

    # Where the contact forms post. The form markup is ubuntu.com's own
    # template and posts to its own path, so this answers on that path.
    app.add_url_rule(
        "/marketo/submit",
        view_func=marketo.build_view(marketo.build_api()),
        methods=["POST"],
        endpoint="marketo_submit",
    )

    app.add_url_rule(
        "/_cms/preview",
        view_func=drafts.build_view(),
        methods=["POST", "OPTIONS"],
        endpoint="cms_draft_preview",
    )

    @app.route("/account.json")
    def account():
        """
        Who is signed in: nobody.

        ubuntu.com's header asks this on every page and renders a "Sign
        in" link when the answer is null. The renderer has no session of
        its own — it serves public pages — so null is the true answer,
        and answering it is what keeps the header from showing a
        half-built account menu.
        """
        return {"account": None}

    @app.route("/user-country-tz.json")
    def user_country():
        """
        The visitor's country, guessed from their timezone on the
        website. There is no geo database here, so nothing is guessed;
        the caller treats an empty answer as "do not know".
        """
        return {}

    @app.route("/templates/navigation/<section>")
    def navigation_dropdown(section):
        """
        One mega-menu panel.

        ubuntu.com's header does not carry its dropdowns: it fetches each
        one on hover from this path, which is what
        `data-js-dropdown-url` on each toggle points at. Without this the
        header renders and every dropdown opens empty.

        The section name reaches a template path, so it is matched
        against the sections the site actually has rather than cleaned.
        """
        markup = chrome.render_dropdown(flask.g.site, section)

        if markup is None:
            flask.abort(404)

        response = flask.make_response(markup)
        response.headers["Content-Type"] = "text/html; charset=utf-8"

        return response

    @app.route("/sitemap.xml")
    def sitemap():
        name = flask.g.site
        entries = strapi_api.get_route_entries(site=name) if strapi_api else []
        body = flask.render_template(
            "_cms/sitemap.xml",
            pages=entries,
            # host_url ends in a slash and every route begins with one.
            base_url=flask.request.host_url.rstrip("/"),
        )
        response = flask.make_response(body)
        response.headers["Content-Type"] = "application/xml"

        return response

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def cms_page(path):
        """
        Every path this server answers.

        A single catch-all, because the CMS owns the whole route space
        here. Engage pages are tried first: they live under /engage and
        come from a different collection, so asking the page endpoint for
        one would be a guaranteed miss.
        """
        request_path = "/" + path

        if request_path.startswith(IGNORED_PREFIXES):
            flask.abort(404)

        route = normalise_path(request_path)
        name = flask.g.site

        # An unsaved draft posted by the CMS wins over anything stored,
        # which is what makes the panel update as someone types. Only
        # for a token holder: the key alone must not be enough to put
        # arbitrary content on a public URL.
        document = None
        draft_key = flask.request.args.get("draft")

        if has_preview_token() and draft_key:
            document = drafts.read(draft_key)

        if route.endswith("/thank-you") and route.startswith("/engage/"):
            # Where the engage form sends people once it is submitted.
            page = route[: -len("/thank-you")]
            found = engage[name].get_engage_page(page)

            # 404 for a page that gives nothing away, the way the
            # website does: without it the thank-you page is a public
            # URL anyone can load to find the download link.
            gated = found and (
                found.get("resource_url")
                or found.get("contact_form_only") == "true"
            )

            if gated:
                return _no_index_if_private(
                    flask.make_response(
                        flask.render_template(
                            ENGAGE_THANK_YOU_TEMPLATE,
                            metadata=found,
                            resource_name=found.get("type") or "resource",
                        )
                    ),
                    True,
                )

            flask.abort(404)

        if route.startswith("/engage/"):
            # An unsaved draft wins over anything stored, the same way it
            # does for a page — that is what makes the panel update as
            # someone types.
            found = (
                metadata_from_document(document)
                if document
                else engage[name].get_engage_page(route)
            )

            if found:
                draft = is_preview_request()
                response = flask.make_response(
                    flask.render_template(
                        ENGAGE_TEMPLATE, metadata=found, is_draft=draft
                    )
                )

                return _no_index_if_private(response, draft)

        return _render_page(strapi_api, route, name, document=document)

    @app.errorhandler(404)
    def not_found(error):
        return (
            flask.render_template("error.html", code=404, message="Not found"),
            404,
        )

    @app.errorhandler(500)
    def server_error(error):  # pragma: no cover - exercised by failures
        return (
            flask.render_template(
                "error.html", code=500, message="Something went wrong"
            ),
            500,
        )


app = build_app()


if __name__ == "__main__":
    app.run(
        host=os.environ.get("HOST", "0.0.0.0"),
        port=get_int("PORT", 8067),
        debug=True,
    )
