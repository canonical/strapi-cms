"""
Environment, read the one way.

The modules in here were lifted from ubuntu.com, where every one of them
read configuration through `canonicalwebteam.flask_base.env`. Bringing
that package in for one function would have pulled a whole Flask
distribution with it, so the function is reproduced instead, including
the `FLASK_`-prefixed fallback the sites rely on.
"""

# Standard library
import os


def get_flask_env(key, default=None, error=False):
    """The value of KEY, or FLASK_KEY, or the default."""
    value = os.environ.get(key, os.environ.get(f"FLASK_{key}", default))

    if not value and error:
        raise KeyError(f"Environment variable '{key}' not found.")

    return value


def get_bool(key, default=False):
    """A boolean setting, written the way an env file writes one."""
    value = get_flask_env(key)

    if value is None:
        return default

    return str(value).strip().lower() in {"1", "true", "yes", "on"}


def get_int(key, default):
    value = get_flask_env(key)

    try:
        return int(value)
    except (TypeError, ValueError):
        return default
