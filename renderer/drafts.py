"""
Unsaved edits, rendered.

The CMS's preview panel does not wait for a save: as someone types it
POSTs the form as it currently stands to `/_cms/preview`, gets a key
back, and asks for the page again with `?draft=<key>`. The renderer then
builds the page from what was posted rather than from anything stored,
so the panel shows the edit before it exists.

Lifted from ubuntu.com's `webapp/strapi/views.py`, where the same two
endpoints sit among its other views.

Drafts are kept on disk rather than in memory because the renderer runs
under gunicorn with several workers, and the worker that stores a draft
is rarely the one asked to render it. They are small, live for five
minutes, and are pruned on every write.
"""

# Standard library
import json
import os
import re
import secrets
import tempfile
import time

# Packages
import flask

# Local
from renderer.preview import preview_frame_ancestors
from renderer.settings import get_flask_env

DRAFT_TTL = 300
MAX_DRAFTS = 50
DRAFT_DIR = os.path.join(tempfile.gettempdir(), "canonical-cms-drafts")


def _draft_path(key):
    # The key is generated here, but never trust it off the wire: it
    # becomes a filename.
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", key or ""):
        return None

    return os.path.join(DRAFT_DIR, f"{key}.json")


def _prune():
    now = time.time()

    try:
        entries = sorted(
            (
                (os.path.getmtime(os.path.join(DRAFT_DIR, name)), name)
                for name in os.listdir(DRAFT_DIR)
                if name.endswith(".json")
            ),
            reverse=True,
        )
    except OSError:
        return

    for index, (modified, name) in enumerate(entries):
        if now - modified > DRAFT_TTL or index >= MAX_DRAFTS:
            try:
                os.remove(os.path.join(DRAFT_DIR, name))
            except OSError:
                pass


def store(document):
    """Keep a posted draft briefly and return the key to fetch it with."""
    os.makedirs(DRAFT_DIR, exist_ok=True)
    _prune()

    key = secrets.token_urlsafe(12)
    path = _draft_path(key)

    # Written then moved, so a reader never sees half a file.
    with tempfile.NamedTemporaryFile(
        "w", dir=DRAFT_DIR, suffix=".tmp", delete=False
    ) as handle:
        json.dump(document, handle)
        temporary = handle.name

    os.replace(temporary, path)

    return key


def read(key):
    path = _draft_path(key)

    if not path or not os.path.exists(path):
        return None

    if time.time() - os.path.getmtime(path) > DRAFT_TTL:
        try:
            os.remove(path)
        except OSError:
            pass

        return None

    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, ValueError):
        return None


def build_view():
    """
    POST /_cms/preview

    Takes a page as it currently stands in the CMS form — including edits
    that have not been saved — and keeps it just long enough to render.
    Answers with a key the preview URL carries as `?draft=`.

    Called cross-origin from the CMS, so it answers a preflight too.
    """

    def draft_preview():
        origins = preview_frame_ancestors()
        allowed = [origin for origin in origins if origin != "'self'"]
        cors = {
            "Access-Control-Allow-Origin": allowed[0] if allowed else "null",
            "Access-Control-Allow-Headers": "content-type",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Max-Age": "600",
        }

        if flask.request.method == "OPTIONS":
            return flask.make_response("", 204, cors)

        token = get_flask_env("STRAPI_PREVIEW_TOKEN")

        if not token or flask.request.args.get("preview") != token:
            return flask.jsonify({"error": "A preview token is required"}), 403

        document = flask.request.get_json(silent=True)

        if not isinstance(document, dict):
            return flask.jsonify({"error": "A page document is required"}), 400

        response = flask.jsonify({"draft": store(document)})
        response.headers.extend(cors)
        response.headers["Cache-Control"] = "no-store"

        return response

    return draft_preview
