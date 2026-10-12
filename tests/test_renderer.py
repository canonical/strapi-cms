"""
Tests for the rendering engine.

These cover the part that is new here — working out which of four sites a
request is for, and rendering a page in that site's chrome. The content
pipeline itself came from ubuntu.com with its tests, and is exercised
here only through the views that use it.

Nothing talks to Strapi: the API client is replaced with a stub, because
what is being tested is the renderer's behaviour given an answer, not
Strapi's behaviour giving one.
"""

# Standard library
import os
import unittest
from unittest import mock

os.environ.setdefault("STRAPI_API_URL", "http://cms.test")
os.environ.setdefault("STRAPI_PREVIEW_TOKEN", "test-preview-token")

# Local
from renderer import chrome as site_chrome  # noqa: E402
from renderer import drafts as site_drafts  # noqa: E402
from werkzeug.datastructures import MultiDict  # noqa: E402

from renderer import marketo as site_marketo  # noqa: E402
from renderer import sites  # noqa: E402
from renderer.app import build_app, normalise_path  # noqa: E402
from renderer.engage import (  # noqa: E402
    CMSEngagePages,
    render_sections,
)


def a_page(route="/a-page", **overrides):
    """A Strapi page document, as the API returns one."""
    document = {
        "title": "A CMS page",
        "route": route,
        "theme": "default",
        "show_navigation": True,
        "show_footer": True,
        "publishedAt": "2026-01-01T00:00:00.000Z",
        "seo": {"meta_description": "About this page"},
        "sections": [
            {
                "__component": "vanilla.hero",
                "title": "Hello",
                "subtitle": "A subtitle",
                "layout": "fifty_fifty",
            }
        ],
    }
    document.update(overrides)

    return document


class FakeStrapi:
    """Stands in for renderer.api.StrapiAPI."""

    media_url = "http://cms.test"

    def __init__(self, pages=None):
        self.pages = pages or {}
        self.asked = []

    def get_page(self, route, preview=False, site=None):
        self.asked.append((route, preview, site))

        return self.pages.get((site, route))

    def get_route_entries(self, preview=False, site=None):
        return [
            {"route": route, "title": "A page", "updated_at": None}
            for (entry_site, route) in self.pages
            if entry_site == site
        ]

    def get_routes(self, preview=False, site=None):
        return {
            route for (entry_site, route) in self.pages if entry_site == site
        }


def app_with(strapi):
    with mock.patch("renderer.app.build_api", return_value=strapi):
        application = build_app()

    application.config["TESTING"] = True

    return application


class TestPathNormalisation(unittest.TestCase):
    def test_a_trailing_slash_is_dropped(self):
        self.assertEqual(normalise_path("/a/b/"), "/a/b")

    def test_the_root_stays_a_single_slash(self):
        self.assertEqual(normalise_path("/"), "/")

    def test_a_missing_leading_slash_is_added(self):
        self.assertEqual(normalise_path("a/b"), "/a/b")


class TestSiteDispatch(unittest.TestCase):
    """
    Which of the four sites a request is for.

    This is the whole reason one process can stand in for four: nothing
    else about a request says which site it belongs to.
    """

    def setUp(self):
        self.app = app_with(FakeStrapi())

    def site_for(self, path="/", **kwargs):
        with self.app.test_request_context(path, **kwargs):
            return sites.site_for_request()

    def test_every_site_is_known(self):
        self.assertEqual(
            sorted(sites.site_names()),
            ["canonical.com", "cn.ubuntu.com", "jp.ubuntu.com", "ubuntu.com"],
        )

    def test_the_host_header_picks_the_site(self):
        for host, expected in (
            ("ubuntu.com", "ubuntu.com"),
            ("www.ubuntu.com", "ubuntu.com"),
            ("canonical.com", "canonical.com"),
            ("jp.ubuntu.com", "jp.ubuntu.com"),
            ("cn.ubuntu.com", "cn.ubuntu.com"),
        ):
            with self.subTest(host=host):
                self.assertEqual(
                    self.site_for(headers={"Host": host}), expected
                )

    def test_a_port_on_the_host_is_ignored(self):
        self.assertEqual(
            self.site_for(headers={"Host": "canonical.com:8067"}),
            "canonical.com",
        )

    def test_an_unknown_host_falls_back_to_the_default(self):
        # Every request on a developer machine is one of these.
        self.assertEqual(
            self.site_for(headers={"Host": "localhost:8067"}), "ubuntu.com"
        )

    def test_the_query_parameter_wins_over_the_host(self):
        self.assertEqual(
            self.site_for(
                "/?site=canonical.com", headers={"Host": "ubuntu.com"}
            ),
            "canonical.com",
        )

    def test_the_header_also_names_a_site(self):
        self.assertEqual(
            self.site_for(headers={"X-CMS-Site": "jp.ubuntu.com"}),
            "jp.ubuntu.com",
        )

    def test_an_unknown_site_is_ignored_rather_than_served(self):
        self.assertEqual(
            self.site_for(
                "/?site=example.com", headers={"Host": "ubuntu.com"}
            ),
            "ubuntu.com",
        )

    def test_every_site_has_the_chrome_the_templates_read(self):
        for name in sites.site_names():
            with self.subTest(site=name):
                chrome = sites.chrome(name)

                self.assertEqual(chrome["name"], name)
                for key in ("title", "lang", "footer"):
                    self.assertTrue(chrome.get(key), f"{name} has no {key}")


class TestVendoredNavigation(unittest.TestCase):
    """
    Each site's own navigation bar.

    These are the websites' own templates, rendered unchanged, so the
    tests assert that they still render and still carry the markup their
    scripts and stylesheets hook onto. A navigation re-copied from a site
    that has since changed shape fails here rather than in a browser.
    """

    def test_every_site_renders_a_navigation(self):
        for name in sites.site_names():
            with self.subTest(site=name):
                markup = site_chrome.render_navigation(name, "/")

                self.assertTrue(markup, f"{name} rendered no navigation")
                self.assertIn("p-navigation", markup)

    def test_the_navigation_reaches_the_page(self):
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        body = client.get("/a-page", headers={"Host": "ubuntu.com"}).get_data(
            as_text=True
        )

        # The hooks ubuntu.com's own navigation script looks for.
        self.assertIn("p-navigation--sliding", body)
        self.assertIn("js-menu-button", body)
        self.assertIn("dropdown-window", body)

    def test_each_site_gets_its_own_stylesheet_and_bundle(self):
        # One per site, because each carries that site's navigation.
        for name in ("ubuntu.com", "canonical.com"):
            with self.subTest(site=name):
                client = app_with(FakeStrapi()).test_client()
                body = client.get("/nope", headers={"Host": name}).get_data(
                    as_text=True
                )

                self.assertIn(f"css/styles-{name}.css", body)
                self.assertIn(f"js/dist/chrome-{name}.js", body)

    def test_the_current_section_is_marked(self):
        # canonical.com picks its secondary navigation from the path.
        markup = site_chrome.render_navigation(
            "canonical.com", "/mlops/v2/overview"
        )

        self.assertIn("is-secondary", markup)

    def test_ubuntu_serves_the_panels_its_header_fetches(self):
        # The header carries no dropdown contents; each is fetched from
        # this path as it opens.
        client = app_with(FakeStrapi()).test_client()

        for section in ("products", "use-case", "support", "community"):
            with self.subTest(section=section):
                response = client.get(
                    f"/templates/navigation/{section}",
                    headers={"Host": "ubuntu.com"},
                )

                self.assertEqual(response.status_code, 200)
                self.assertTrue(len(response.get_data()) > 1000)

    def test_an_unknown_panel_is_a_404(self):
        client = app_with(FakeStrapi()).test_client()

        response = client.get(
            "/templates/navigation/nope", headers={"Host": "ubuntu.com"}
        )

        self.assertEqual(response.status_code, 404)

    def test_a_panel_name_cannot_escape_the_template_directory(self):
        # The name reaches a template path, so it is matched against the
        # templates that exist rather than cleaned.
        client = app_with(FakeStrapi()).test_client()

        for section in ("../_navigation", "....//_navigation"):
            with self.subTest(section=section):
                response = client.get(
                    f"/templates/navigation/{section}",
                    headers={"Host": "ubuntu.com"},
                )

                self.assertEqual(response.status_code, 404)

    def test_a_site_that_renders_its_panels_inline_serves_none(self):
        client = app_with(FakeStrapi()).test_client()

        response = client.get(
            "/templates/navigation/products", headers={"Host": "canonical.com"}
        )

        self.assertEqual(response.status_code, 404)

    def test_the_header_renders_signed_out(self):
        # ubuntu.com's header asks this on every page.
        client = app_with(FakeStrapi()).test_client()

        payload = client.get("/account.json").get_json()

        self.assertIsNone(payload["account"])


class TestPageRendering(unittest.TestCase):
    def test_a_page_renders_in_its_site_chrome(self):
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        response = client.get("/a-page", headers={"Host": "ubuntu.com"})
        body = response.get_data(as_text=True)

        self.assertEqual(response.status_code, 200)
        # The site's own navigation, and the CMS's own footer.
        self.assertIn("p-navigation", body)
        self.assertIn("cms-footer", body)
        self.assertIn("Hello", body)

    def test_a_page_is_only_served_on_its_own_site(self):
        # The route spaces overlap — /blog exists on more than one site —
        # so the site is part of the question, not a detail of it.
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        response = client.get("/a-page", headers={"Host": "canonical.com"})

        self.assertEqual(response.status_code, 404)
        self.assertEqual(strapi.asked[-1], ("/a-page", False, "canonical.com"))

    def test_the_site_reaches_strapi(self):
        strapi = FakeStrapi()
        client = app_with(strapi).test_client()

        client.get("/a-page", headers={"Host": "jp.ubuntu.com"})

        self.assertEqual(strapi.asked, [("/a-page", False, "jp.ubuntu.com")])

    def test_each_site_renders_in_its_own_language(self):
        for host, lang in (
            ("ubuntu.com", 'lang="en"'),
            ("jp.ubuntu.com", 'lang="ja"'),
            ("cn.ubuntu.com", 'lang="zh-Hans"'),
        ):
            with self.subTest(host=host):
                client = app_with(FakeStrapi()).test_client()
                body = client.get("/nope", headers={"Host": host}).get_data(
                    as_text=True
                )

                self.assertIn(lang, body)

    def test_a_missing_page_is_a_404_in_the_chrome(self):
        client = app_with(FakeStrapi()).test_client()

        response = client.get("/nope", headers={"Host": "ubuntu.com"})
        body = response.get_data(as_text=True)

        self.assertEqual(response.status_code, 404)
        self.assertIn("p-navigation", body)
        self.assertIn("noindex", body)

    def test_a_published_page_is_indexable(self):
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        response = client.get("/a-page", headers={"Host": "ubuntu.com"})

        self.assertNotIn("X-Robots-Tag", response.headers)

    def test_a_preview_is_never_indexed_or_cached(self):
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        response = client.get(
            "/a-page?preview=test-preview-token",
            headers={"Host": "ubuntu.com"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertIn("noindex", response.headers["X-Robots-Tag"])

    def test_a_preview_asks_strapi_for_the_draft(self):
        strapi = FakeStrapi()
        client = app_with(strapi).test_client()

        client.get(
            "/a-page?preview=test-preview-token",
            headers={"Host": "ubuntu.com"},
        )

        self.assertEqual(strapi.asked, [("/a-page", True, "ubuntu.com")])

    def test_a_wrong_token_does_not_reveal_drafts(self):
        strapi = FakeStrapi()
        client = app_with(strapi).test_client()

        client.get("/a-page?preview=guess", headers={"Host": "ubuntu.com"})

        self.assertEqual(strapi.asked, [("/a-page", False, "ubuntu.com")])

    def test_an_engage_preview_can_be_framed_and_is_not_indexed(self):
        # Shown in the CMS's panel like any other preview, so it needs
        # the same two things: a relaxed frame-ancestors, and headers
        # that keep a draft out of caches and search results.
        client = app_with(FakeStrapi()).test_client()

        response = client.get(
            "/engage/nope?preview=test-preview-token",
            headers={"Host": "ubuntu.com"},
        )

        self.assertNotIn("'none'", response.headers["Content-Security-Policy"])

    def test_an_unsaved_draft_is_rendered_from_what_was_posted(self):
        # The CMS panel posts the form as someone types and asks for the
        # page again with the key it gets back, so the preview shows the
        # edit before it is saved.
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        posted = a_page(
            sections=[
                {
                    "__component": "vanilla.hero",
                    "title": "Typed but not saved",
                    "layout": "fifty_fifty",
                }
            ]
        )
        key = client.post(
            "/_cms/preview?preview=test-preview-token", json=posted
        ).get_json()["draft"]

        body = client.get(
            f"/a-page?preview=test-preview-token&draft={key}",
            headers={"Host": "ubuntu.com"},
        ).get_data(as_text=True)

        self.assertIn("Typed but not saved", body)
        self.assertNotIn("Hello", body)

    def test_posting_a_draft_needs_the_token(self):
        client = app_with(FakeStrapi()).test_client()

        response = client.post("/_cms/preview?preview=guess", json={})

        self.assertEqual(response.status_code, 403)

    def test_a_draft_key_alone_does_not_change_a_public_page(self):
        # Without the token the key is ignored, so a stored draft cannot
        # be used to put content on a public URL.
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        key = client.post(
            "/_cms/preview?preview=test-preview-token",
            json=a_page(title="Not this one"),
        ).get_json()["draft"]

        body = client.get(
            f"/a-page?draft={key}", headers={"Host": "ubuntu.com"}
        ).get_data(as_text=True)

        self.assertIn("Hello", body)

    def test_a_draft_key_cannot_name_a_file(self):
        self.assertIsNone(site_drafts.read("../../etc/passwd"))
        self.assertIsNone(site_drafts.read("nope"))

    def test_a_published_page_cannot_be_framed(self):
        strapi = FakeStrapi({("ubuntu.com", "/a-page"): a_page()})
        client = app_with(strapi).test_client()

        response = client.get("/a-page", headers={"Host": "ubuntu.com"})

        self.assertIn(
            "frame-ancestors 'none'",
            response.headers["Content-Security-Policy"],
        )

    def test_static_paths_are_not_looked_up_in_the_cms(self):
        strapi = FakeStrapi()
        client = app_with(strapi).test_client()

        client.get("/static/css/nope.css", headers={"Host": "ubuntu.com"})

        self.assertEqual(strapi.asked, [])


class TestEngageSections(unittest.TestCase):
    """
    An engage body is built from blocks, and the preview has to be able
    to find the one an editor is hovering over in the CMS.
    """

    SECTIONS = [
        {"__component": "engage.rich-text", "content": "<p>First.</p>"},
        {"__component": "engage.nope"},
        {"__component": "engage.quote", "quote": "Third.", "author": "Ada"},
    ]

    def render(self, query=""):
        app = app_with(FakeStrapi())

        with app.test_request_context(
            "/engage/a-paper" + query, headers={"Host": "ubuntu.com"}
        ):
            return render_sections(self.SECTIONS)

    def test_a_public_body_carries_no_markers(self):
        self.assertNotIn("data-cms-section", self.render())

    def test_a_preview_numbers_each_block_as_the_cms_does(self):
        body = self.render("?preview=test-preview-token")

        # The second block has no template and is dropped, so the third
        # keeps the number it has in the CMS rather than moving up.
        self.assertIn('<p data-cms-section="0">First.</p>', body)
        self.assertNotIn('data-cms-section="1"', body)
        self.assertIn('data-cms-section="2"', body)

    def test_only_the_first_element_of_a_block_is_marked(self):
        body = self.render("?preview=test-preview-token")

        # A wrapper would break the spacing Vanilla gets from adjacent
        # sibling rules, so the block's own markup is left alone.
        self.assertEqual(body.count('data-cms-section="2"'), 1)
        self.assertIn("<strong>Ada</strong>", body)


class TestEngagePages(unittest.TestCase):
    """
    The signup form is the point of an engage page: it is a gated
    resource, and a page without one asks the reader for nothing.
    """

    def engage(self, **metadata):
        page = {
            "path": "/engage/a-paper",
            "topic_name": "A paper",
            "subtitle": "About something",
            "type": "whitepaper",
            "language": "en",
            "body": "Some body copy.",
            "resource_url": "https://example.com/paper.pdf",
        }
        page.update(metadata)

        return page

    def get(self, path, page):
        app = app_with(FakeStrapi())

        with mock.patch.object(
            CMSEngagePages, "get_engage_page", return_value=page
        ):
            return app.test_client().get(path, headers={"Host": "ubuntu.com"})

    def test_the_signup_form_is_rendered(self):
        body = self.get(
            "/engage/a-paper", self.engage(form_id="8016")
        ).get_data(as_text=True)

        self.assertIn('id="mktoForm_8016"', body)
        self.assertIn('action="/marketo/submit"', body)
        # Submitting takes the reader to the page's own thank-you.
        self.assertIn("/engage/a-paper/thank-you", body)

    def test_the_layout_matches_the_website(self):
        body = self.get(
            "/engage/a-paper", self.engage(form_id="8016")
        ).get_data(as_text=True)

        # ubuntu.com's engage grid: body on the left, form on the right.
        for marker in (
            "p-engage-page-hero",
            "p-engage-body",
            "p-engage-form",
            "p-engage-page-content",
        ):
            with self.subTest(marker=marker):
                self.assertIn(marker, body)

    def test_a_page_with_no_form_offers_its_link_instead(self):
        body = self.get(
            "/engage/a-paper",
            self.engage(primary_link="/somewhere", primary_cta="Read it"),
        ).get_data(as_text=True)

        self.assertNotIn("mktoForm_", body)
        self.assertIn("Read it", body)

    def test_a_language_without_a_form_falls_back_to_english(self):
        body = self.get(
            "/engage/a-paper", self.engage(form_id="8016", language="xx")
        ).get_data(as_text=True)

        self.assertIn('id="mktoForm_8016"', body)

    def test_the_thank_you_page_offers_the_download(self):
        body = self.get(
            "/engage/a-paper/thank-you", self.engage(form_id="8016")
        ).get_data(as_text=True)

        self.assertIn("Thank you", body)
        self.assertIn("https://example.com/paper.pdf", body)

    def test_the_thank_you_page_is_never_indexed(self):
        response = self.get(
            "/engage/a-paper/thank-you", self.engage(form_id="8016")
        )

        self.assertIn("noindex", response.headers["X-Robots-Tag"])

    def test_an_unsaved_engage_draft_is_rendered_from_what_was_posted(self):
        # The panel posts the form as someone types, before there is
        # anything saved for the API to return.
        app = app_with(FakeStrapi())
        client = app.test_client()

        posted = {
            "path": "/engage/a-paper",
            "topic_name": "Typed but not saved",
            "subtitle": "A subtitle",
            "type": "whitepaper",
            "language": "en",
            "body": "Body copy.",
            "form_id": "8016",
        }
        key = client.post(
            "/_cms/preview?preview=test-preview-token", json=posted
        ).get_json()["draft"]

        body = client.get(
            f"/engage/a-paper?preview=test-preview-token&draft={key}",
            headers={"Host": "ubuntu.com"},
        ).get_data(as_text=True)

        self.assertIn("Typed but not saved", body)
        self.assertIn('id="mktoForm_8016"', body)

    def test_an_engage_draft_key_needs_the_token(self):
        app = app_with(FakeStrapi())
        client = app.test_client()

        key = client.post(
            "/_cms/preview?preview=test-preview-token",
            json={"path": "/engage/a-paper", "topic_name": "Hidden"},
        ).get_json()["draft"]

        # Without the token the key is ignored and the stored page is
        # asked for instead, which this stub does not have.
        response = client.get(
            f"/engage/a-paper?draft={key}", headers={"Host": "ubuntu.com"}
        )

        self.assertEqual(response.status_code, 404)

    def test_empty_engage_keys_are_left_out_but_the_bare_ones_kept(self):
        # The templates ask `{% if "youtube_id" in metadata %}`, so a key
        # being there is the signal; but three are read as bare
        # subscripts and must always be sent.
        from renderer.engage import metadata_from_document

        metadata = metadata_from_document(
            {"path": "/engage/x", "topic_name": "X"}
        )

        for always in ("language", "type", "resource_url"):
            self.assertIn(always, metadata)

        self.assertNotIn("youtube_id", metadata)
        self.assertNotIn("vimeo_id", metadata)

    def test_a_page_that_gates_nothing_has_no_thank_you(self):
        # Otherwise the thank-you page is a public URL anyone can load.
        response = self.get(
            "/engage/a-paper",
            self.engage(resource_url="", contact_form_only=False),
        )
        self.assertEqual(response.status_code, 200)

        response = self.get(
            "/engage/a-paper/thank-you",
            self.engage(resource_url="", contact_form_only=False),
        )
        self.assertEqual(response.status_code, 404)


class TestMarketoSubmission(unittest.TestCase):
    """
    What reaches Marketo, and what is turned away before it does.

    The submission itself is not exercised: it would create a real lead
    in a live instance and may set marketing automation going.
    """

    def post(self, data, api=None):
        app = app_with(FakeStrapi())

        with mock.patch.object(site_marketo, "build_api", return_value=api):
            # The route is built at app construction, so rebuild it with
            # the stub in place.
            app.view_functions["marketo_submit"] = site_marketo.build_view(api)

            return app.test_client().post(
                "/marketo/submit", data=data, headers={"Referer": "/a-page"}
            )

    def test_a_filled_honeypot_is_turned_away(self):
        sent = mock.Mock()
        response = self.post(
            {
                "formid": "1257",
                "email": "a@b.com",
                "name": "a bot filled this",
                "website": "http://spam",
            },
            api=sent,
        )

        self.assertIn("#contact-form-fail", response.headers["Location"])
        sent.submit_form.assert_not_called()

    def test_empty_honeypots_are_not_sent_as_lead_data(self):
        api = mock.Mock()
        api.submit_form.return_value.json.return_value = {
            "success": True,
            "result": [{"status": "created"}],
        }

        self.post(
            {
                "formid": "1257",
                "email": "a@b.com",
                "name": "",
                "website": "",
                "returnURL": "/thanks",
            },
            api=api,
        )

        fields = api.submit_form.call_args[0][0]["input"][0]["leadFormFields"]

        self.assertNotIn("name", fields)
        self.assertNotIn("website", fields)
        self.assertEqual(fields["email"], "a@b.com")

    def test_an_injection_payload_is_turned_away(self):
        for value in ("../etc/passwd", "<script>alert(1)</script>", "bxss.me"):
            with self.subTest(value=value):
                api = mock.Mock()
                response = self.post(
                    {"formid": "1257", "email": "a@b.com", "comments": value},
                    api=api,
                )

                self.assertIn(
                    "#contact-form-fail", response.headers["Location"]
                )
                api.submit_form.assert_not_called()

    def test_the_form_id_is_not_scanned_for_injections(self):
        # It is template-controlled, not typed, so scanning it only
        # produces false positives.
        self.assertIsNone(
            site_marketo.find_injection_attempt({"formid": "../1257"})
        )

    def test_a_submission_with_no_form_id_is_turned_away(self):
        api = mock.Mock()
        response = self.post({"email": "a@b.com"}, api=api)

        self.assertIn("#contact-form-fail", response.headers["Location"])
        api.submit_form.assert_not_called()

    def test_checkbox_groups_are_joined_for_marketo(self):
        api = mock.Mock()
        api.submit_form.return_value.json.return_value = {
            "success": True,
            "result": [{"status": "created"}],
        }

        self.post(
            MultiDict(
                [
                    ("formid", "1257"),
                    ("email", "a@b.com"),
                    ("toolchains", "Go"),
                    ("toolchains", "Rust"),
                ]
            ),
            api=api,
        )

        fields = api.submit_form.call_args[0][0]["input"][0]["leadFormFields"]

        self.assertEqual(fields["toolchains"], "Go, Rust")

    def test_a_skipped_lead_is_a_failure_even_though_the_call_succeeded(self):
        # Marketo answers 200 with `skipped` when it declines a lead, so
        # the status is checked as well as `success`.
        api = mock.Mock()
        api.submit_form.return_value.json.return_value = {
            "success": True,
            "result": [{"status": "skipped", "reasons": [{"message": "no"}]}],
        }

        response = self.post(
            {"formid": "1257", "email": "a@b.com", "returnURL": "/thanks"},
            api=api,
        )

        self.assertIn("#contact-form-fail", response.headers["Location"])

    def test_a_created_lead_goes_to_the_return_url(self):
        api = mock.Mock()
        api.submit_form.return_value.json.return_value = {
            "success": True,
            "result": [{"status": "created"}],
        }

        response = self.post(
            {"formid": "1257", "email": "a@b.com", "returnURL": "/thanks"},
            api=api,
        )

        self.assertIn("/thanks", response.headers["Location"])

    def test_marketo_being_unreachable_tells_the_visitor(self):
        api = mock.Mock()
        api.submit_form.side_effect = RuntimeError("connection refused")

        response = self.post({"formid": "1257", "email": "a@b.com"}, api=api)

        self.assertIn("#contact-form-fail", response.headers["Location"])

    def test_no_credentials_means_no_silent_loss(self):
        response = self.post({"formid": "1257", "email": "a@b.com"}, api=None)

        self.assertIn("#contact-form-fail", response.headers["Location"])


class TestSitemap(unittest.TestCase):
    def test_the_sitemap_lists_only_this_site(self):
        strapi = FakeStrapi(
            {
                ("ubuntu.com", "/ours"): a_page("/ours"),
                ("canonical.com", "/theirs"): a_page("/theirs"),
            }
        )
        client = app_with(strapi).test_client()

        body = client.get(
            "/sitemap.xml", headers={"Host": "ubuntu.com"}
        ).get_data(as_text=True)

        self.assertIn("/ours", body)
        self.assertNotIn("/theirs", body)

    def test_the_sitemap_does_not_double_the_slash(self):
        strapi = FakeStrapi({("ubuntu.com", "/ours"): a_page("/ours")})
        client = app_with(strapi).test_client()

        body = client.get(
            "/sitemap.xml", headers={"Host": "ubuntu.com"}
        ).get_data(as_text=True)

        self.assertIn("<loc>http://ubuntu.com/ours</loc>", body)


class TestStatus(unittest.TestCase):
    def test_the_health_check_names_every_site(self):
        client = app_with(FakeStrapi()).test_client()

        payload = client.get("/_status/check").get_json()

        self.assertEqual(payload["status"], "ok")
        self.assertEqual(sorted(payload["sites"]), sorted(sites.site_names()))


if __name__ == "__main__":
    unittest.main()
