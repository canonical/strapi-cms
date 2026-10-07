"""
Ubuntu SSO for the CMS.

Strapi's own admin SSO is an Enterprise feature and is off on the
Community edition, so the CMS borrows a login from here instead. The
handshake:

  CMS  ->  GET /_cms/sso/start        here, unauthenticated
           -> /_cms/sso/login          Ubuntu SSO (OpenID 2.0)
           <- back to /_cms/sso/start  once signed in
       <-  redirect to the CMS with a short-lived signed assertion
  CMS  ->  verifies the signature and signs the person in

This used to live on ubuntu.com, which already spoke Ubuntu SSO for its
own account pages. The renderer replaced that app, so the login came
with it — but deliberately not all of it. ubuntu.com's login also
acquires a macaroon for the Contracts API and resolves Launchpad teams
for its shop pages; none of that is identity, and none of it is wanted
here. This asks login.ubuntu.com who someone is and stops.

The assertion is only a carrier between two services that already share
a secret. It says who signed in, is valid for a couple of minutes, and
is bound to the CMS callback it was issued for.

It authenticates; it does not authorise. The CMS signs in only people
who already have an account there, and what they may then edit is
decided on that side, from the roles on each bubble. So this says who
somebody is and nothing about what they can do.
"""

# Standard library
import base64
import hashlib
import hmac
import json
import logging
import time
from urllib.parse import urlencode, urlparse

# Packages
import flask

# Local
from renderer.settings import get_flask_env

logger = logging.getLogger(__name__)

# Long enough to survive a redirect, short enough that a leaked URL in a
# log or history is worthless.
ASSERTION_TTL = 120

LOGIN_URL = "https://login.ubuntu.com"

START_PATH = "/_cms/sso/start"
LOGIN_PATH = "/_cms/sso/login"


def _secret():
    return get_flask_env("CMS_SSO_SECRET") or ""


def _sign(payload):
    return hmac.new(
        _secret().encode(), payload.encode(), hashlib.sha256
    ).hexdigest()


def _encode(claims):
    payload = base64.urlsafe_b64encode(
        json.dumps(claims, separators=(",", ":"), sort_keys=True).encode()
    ).decode()

    return payload, _sign(payload)


def _origin(url):
    """The scheme and host of a URL, or None if it is not an http(s) one."""
    try:
        parsed = urlparse(url)
    except ValueError:
        return None

    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None

    return f"{parsed.scheme}://{parsed.netloc}"


def allowed_callbacks():
    """
    The CMS origins this server will hand an assertion to. Anything else
    is refused, so the endpoint cannot be used to forward someone's
    identity to a site of an attacker's choosing.

    Reduced to origins, so a setting that carries a path or a trailing
    slash still matches the callback the CMS asks with.
    """
    origins = []

    for name in ("STRAPI_ADMIN_URL", "STRAPI_API_URL"):
        origin = _origin(get_flask_env(name) or "")

        if origin and origin not in origins:
            origins.append(origin)

    return origins


def _callback_is_allowed(callback):
    origin = _origin(callback or "")

    return bool(origin) and origin in allowed_callbacks()


def signed_in():
    """Who is signed in here, or None."""
    return flask.session.get("openid")


def register(app):
    """
    Wire up the two endpoints, if SSO is configured.

    Returns whether it was. With no shared secret there is nothing to
    sign, and a half-built handshake that redirects somewhere and fails
    at the far end is worse than a login button that is simply not
    there — so the routes are not registered at all, and the log says
    why once at boot.
    """
    if not _secret():
        logger.info(
            "CMS_SSO_SECRET is not set, so Ubuntu SSO for the CMS is off. "
            "Editors sign in to Strapi with an email and password."
        )

        return False

    try:
        import flask_openid
    except ImportError:
        logger.warning(
            "Flask-OpenID is not installed, so Ubuntu SSO for the CMS is "
            "off. Install it from renderer/requirements.txt."
        )

        return False

    open_id = flask_openid.OpenID(
        app,
        store_factory=lambda: None,
        safe_roots=[],
    )

    @app.route(LOGIN_PATH)
    @open_id.loginhandler
    def cms_sso_login():
        if signed_in():
            return flask.redirect(open_id.get_next_url())

        # Identity and nothing else. ubuntu.com asks for a macaroon and
        # Launchpad teams here as well; the CMS needs neither, and not
        # asking keeps this free of the Contracts API.
        return open_id.try_login(
            LOGIN_URL,
            ask_for=["email", "nickname"],
            ask_for_optional=["fullname"],
        )

    @open_id.after_login
    def cms_sso_after_login(resp):
        if not resp.email:
            # Without an email there is nothing the CMS can match an
            # account against, so there is no point carrying on.
            return _refused("Ubuntu SSO returned no email address")

        flask.session["openid"] = {
            "identity_url": resp.identity_url,
            "nickname": resp.nickname or "",
            "fullname": resp.fullname or "",
            "email": resp.email,
        }

        return flask.redirect(open_id.get_next_url())

    @app.route(START_PATH)
    def cms_sso_start():
        """
        GET /_cms/sso/start?callback=<cms callback>

        Sends anyone who is not signed in through Ubuntu SSO, then hands
        the CMS a signed assertion about them.
        """
        callback = flask.request.args.get("callback", "")

        if not _callback_is_allowed(callback):
            logger.warning("Refused an SSO callback to %r", callback)

            return flask.jsonify({"error": "Unknown callback"}), 400

        user = signed_in()

        if not user:
            # Back here once the login has finished.
            here = START_PATH + "?" + urlencode({"callback": callback})

            return flask.redirect(LOGIN_PATH + "?" + urlencode({"next": here}))

        claims = {
            "email": user["email"],
            "fullname": user.get("fullname") or "",
            "callback": callback,
            "exp": int(time.time()) + ASSERTION_TTL,
        }

        payload, signature = _encode(claims)

        return flask.redirect(
            callback
            + "?"
            + urlencode({"assertion": payload, "signature": signature})
        )

    logger.info("Ubuntu SSO for the CMS is on at %s", START_PATH)

    return True


def _refused(reason):
    logger.warning("Ubuntu SSO sign-in refused: %s", reason)

    return flask.jsonify({"error": reason}), 403
