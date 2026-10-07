"""
Which site a request is for.

One process serves ubuntu.com, canonical.com, jp.ubuntu.com and
cn.ubuntu.com. Strapi already knows a page belongs to exactly one of
them — a bubble carries the site, and a page's route decides its bubble
— so the only thing the renderer has to work out is which site is being
asked, and then ask Strapi for that site's answer.

The Host header is what says so in production. In development everything
arrives as `localhost:8067`, which names no site at all, so `?site=` and
`X-CMS-Site` exist to say it explicitly. Neither is a security boundary:
all four sites are public, and serving the wrong one is a bug, not a
leak.
"""

# Standard library
import logging
import pathlib

# Packages
import flask
import yaml

# Local
from renderer.settings import get_flask_env

logger = logging.getLogger(__name__)

DEFINITIONS = pathlib.Path(__file__).with_name("sites.yaml")


def _load():
    with DEFINITIONS.open(encoding="utf-8") as handle:
        return yaml.safe_load(handle) or {}


SITES = _load()

#: Every host that names a site, lowercased and without its port.
BY_HOST = {
    host.lower(): name
    for name, site in SITES.items()
    for host in [name, *(site.get("hosts") or [])]
}


def default_site():
    """
    The site to serve when the request names none.

    A deployment that only fronts one domain can set this and never think
    about dispatch again; the four-site case overrides it per request.
    """
    asked = get_flask_env("DEFAULT_SITE", "ubuntu.com")

    return asked if asked in SITES else "ubuntu.com"


def site_names():
    return list(SITES)


def site_for_request():
    """
    The site this request is for.

    Asked for explicitly, by Host, or the default — in that order, so a
    developer can always override what the Host header happens to say.
    """
    explicit = flask.request.args.get("site") or flask.request.headers.get(
        "X-CMS-Site"
    )

    if explicit in SITES:
        return explicit

    if explicit:
        logger.warning("Ignoring unknown site %r", explicit)

    host = (flask.request.host or "").split(":")[0].lower()

    return BY_HOST.get(host) or default_site()


def chrome(name):
    """One site's chrome, for the templates."""
    site = dict(SITES.get(name) or {})
    site["name"] = name

    return site
