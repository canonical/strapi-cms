"""
Submitting a contact form to Marketo.

The form markup is ubuntu.com's own template, so it posts where that
template says: `/marketo/submit`. This is the endpoint behind it.

Ported from `webapp/marketo.py` and `marketo_submit` in
`webapp/views.py`, with the enrichment left behind. ubuntu.com also
attaches a GeoIP country, UTM values from cookies, a Google Analytics
user id and a consent-mode string, and sends a second submission to its
enrichment form. Every one of those depends on something the renderer
does not have — a GeoIP database, the site's consent cookies, Sentry —
and a half-built version would quietly send Marketo worse data than no
version at all. What is here is the part that matters: the lead reaches
Marketo, or the visitor is told it did not.

The guards are kept, because they are about what arrives rather than
where it is deployed: a honeypot pair that must stay empty, and a scan
for the injection payloads that public Marketo forms attract.
"""

# Standard library
import html
import logging
from urllib.parse import urlencode

# Packages
import flask
import requests

# Local
from renderer.settings import get_flask_env

logger = logging.getLogger(__name__)

DEFAULT_API_URL = "https://066-EOV-335.mktorest.com"

#: Payloads seen against public Marketo forms. Copied from ubuntu.com's
#: `webapp/constants.py`; keep the two in step.
INJECTION_PATTERNS = (
    "etc/passwd",
    "%2fetc%2f",
    "../",
    "..%2f",
    "md5(",
    "nslookup",
    "curl",
    "esi:include",
    "bcc:",
    "to@example.com",
    "%2527",
    "%2522",
    # Known automated-scanner tokens and domains: blind XSS callbacks
    # and scanner fingerprints.
    "bxss.me",
    "virustester",
    "h9e6.top",
    "wordpressbin",
)

#: Template-controlled fields that are not user-typed lead data, so are
#: not scanned — checking them only produces false positives.
NON_LEAD_FIELDS = frozenset({"thankyoumessage", "formid"})

try:
    import nh3
except ImportError:  # pragma: no cover - nh3 is in requirements.txt
    nh3 = None


class MarketoAPI:
    """
    The REST client, with the token refresh Marketo's API expects.

    A token lasts an hour and there is no way to know it has expired
    other than being told, so a 601 or 602 is taken as "authenticate and
    try once more" rather than as a failure.
    """

    def __init__(self, base_url, client_id, client_secret, session=None):
        self.base_url = (base_url or "").rstrip("/")
        self.client_id = client_id
        self.client_secret = client_secret
        self.session = session or requests.Session()
        self.token = None

    def _authenticate(self):
        response = self.session.get(
            f"{self.base_url}/identity/oauth/token",
            params={
                "grant_type": "client_credentials",
                "client_id": self.client_id,
                "client_secret": self.client_secret,
            },
            timeout=10,
        )
        response.raise_for_status()
        self.token = response.json()["access_token"]
        self.session.headers.update({"Authorization": f"Bearer {self.token}"})

    def request(self, method, path, json=None):
        if not self.token:
            self._authenticate()

        response = self.session.request(
            method=method, url=f"{self.base_url}{path}", json=json, timeout=15
        )

        errors = (response.json() or {}).get("errors")

        if errors and errors[0].get("code") in ("601", "602"):
            self._authenticate()
            response = self.session.request(
                method=method,
                url=f"{self.base_url}{path}",
                json=json,
                timeout=15,
            )

        return response

    def submit_form(self, data):
        return self.request(
            "POST", "/rest/v1/leads/submitForm.json", json=data
        )


def build_api():
    """The client, or None when Marketo is not configured."""
    client = get_flask_env("MARKETO_API_CLIENT")
    secret = get_flask_env("MARKETO_API_SECRET")

    if not client or not secret:
        logger.info(
            "MARKETO_API_CLIENT/SECRET are not set, so contact forms will "
            "render but not submit."
        )

        return None

    return MarketoAPI(
        get_flask_env("MARKETO_API_URL", DEFAULT_API_URL), client, secret
    )


def find_injection_attempt(fields):
    """
    The first field that looks like an injection attempt, or None.

    Returns the field and what matched, so the log says why a submission
    was dropped without echoing the payload back to whoever sent it.
    """
    for field, value in fields.items():
        if field in NON_LEAD_FIELDS or not isinstance(value, str):
            continue

        if nh3 is not None and nh3.is_html(value):
            return field, "html-injection"

        lowered = value.lower()

        for pattern in INJECTION_PATTERNS:
            if pattern in lowered:
                return field, pattern

    return None


def _collected(form):
    """
    The posted fields, as Marketo wants them.

    A checkbox group arrives as one key repeated, and Marketo takes a
    comma-joined string. Empty values are dropped so an untouched
    optional field does not overwrite what Marketo already holds.
    """
    fields = {}

    for key in form:
        # The radio helpers are a template device, not lead data, and
        # Marketo rejects the payload if they are sent.
        if key.startswith("_radio_"):
            continue

        value = ", ".join(form.getlist(key))

        if value:
            fields[key] = value

    if "utm_content" in fields:
        fields["utmcontent"] = fields.pop("utm_content")

    return fields


def build_view(api):
    """
    POST /marketo/submit

    Answers the way the form expects: a redirect back to the page with
    the form's own `returnURL`, or to `#contact-form-fail` when the
    submission did not go through. The modal script reads those hashes.
    """

    def marketo_submit():
        referrer = flask.request.referrer or "/"
        fields = _collected(flask.request.form)

        # The honeypots. Their presence says the form carries them; a
        # value in either says something filled them in, which a person
        # cannot do because they are hidden.
        name = flask.request.form.get("name")
        website = flask.request.form.get("website")

        if name is not None and website is not None:
            if name or website:
                logger.warning("Dropped a form submission: honeypot filled")

                return flask.redirect(f"{referrer}#contact-form-fail")

            fields.pop("name", None)
            fields.pop("website", None)

        found = find_injection_attempt(fields)

        if found:
            logger.warning(
                "Dropped a form submission: %s looks like %s", *found
            )

            return flask.redirect(f"{referrer}#contact-form-fail")

        fields.pop("thankyoumessage", None)
        return_url = fields.pop("returnURL", None)

        if "Comments_from_lead__c" in fields:
            fields["Comments_from_lead__c"] = html.escape(
                fields["Comments_from_lead__c"]
            )

        if "formid" not in fields:
            logger.warning("Dropped a form submission: no form id")

            return flask.redirect(f"{referrer}#contact-form-fail")

        if not api:
            logger.error(
                "A form was submitted but Marketo is not configured; the "
                "lead was not sent."
            )

            return flask.redirect(f"{referrer}#contact-form-fail")

        payload = {
            "formId": fields.pop("formid"),
            "input": [
                {
                    "leadFormFields": fields,
                    "visitorData": {
                        "userAgentString": flask.request.headers.get(
                            "User-Agent"
                        )
                    },
                    "cookie": flask.request.args.get("mkt"),
                }
            ],
        }

        try:
            body = api.submit_form(payload).json()
        # Broad on purpose: a Marketo outage should tell the visitor the
        # form did not send, not show them a traceback.
        except Exception as error:  # noqa: BLE001
            logger.error("Could not reach Marketo: %s", error)

            return flask.redirect(f"{referrer}#contact-form-fail")

        # An API-level success is not a submission. Marketo answers 200
        # with `skipped` when it declines the lead, so both are checked.
        result = (body.get("result") or [{}])[0]
        status = result.get("status")

        if body.get("success") is not True or status == "skipped":
            logger.error(
                "Marketo declined the submission: %s",
                result.get("reasons") or body.get("errors") or status,
            )

            return flask.redirect(f"{referrer}#contact-form-fail")

        logger.info("Submitted a lead to Marketo form %s", payload["formId"])

        if return_url:
            return flask.redirect(return_url)

        return flask.redirect(
            f"{referrer}{'&' if '?' in referrer else '?'}"
            + urlencode({"success": "true"})
            + "#contact-form-success"
        )

    return marketo_submit
