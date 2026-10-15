import pathlib
import sys

import ops
import yaml
from ops import testing

sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "src"))
from charm import RendererCharm  # noqa: E402

META = yaml.safe_load((pathlib.Path(__file__).parents[1] / "charmcraft.yaml").read_text())


def container():
    return testing.Container("renderer", can_connect=True,
                             layers={"base": ops.pebble.Layer({"services": {"renderer": {"override": "replace", "command": "x"}}})})


def run(relations):
    c = testing.Context(RendererCharm, meta=META, config=META["config"])
    return c.run(c.on.config_changed(), testing.State(leader=True, relations=relations, containers=[container()]))


def test_blocked_without_cms():
    assert isinstance(run([]).unit_status, testing.BlockedStatus)


def test_active_with_cms():
    shared = testing.Secret(tracked_content={"preview-token": "t", "sso-secret": "s"})
    rel = testing.Relation("cms", remote_app_data={"api-url": "http://strapi:1337", "secret-id": shared.id})
    c = testing.Context(RendererCharm, meta=META, config=META["config"])
    state = c.run(
        c.on.config_changed(),
        testing.State(leader=True, relations=[rel], secrets=[shared], containers=[container()]),
    )
    assert state.unit_status == testing.ActiveStatus()
    env = state.get_container("renderer").layers["charm"].services["renderer"].environment
    assert env["STRAPI_API_URL"] == "http://strapi:1337"
    assert env["STRAPI_PREVIEW_TOKEN"] == "t" and env["CMS_SSO_SECRET"] == "s"
    assert env["SECRET_KEY"]
