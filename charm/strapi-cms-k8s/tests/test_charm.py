import ops
from ops import testing

import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "src"))
from charm import StrapiCmsCharm  # noqa: E402

META = pathlib.Path(__file__).parents[1] / "charmcraft.yaml"


def ctx():
    return testing.Context(StrapiCmsCharm, meta=__import__("yaml").safe_load(META.read_text()), config=__import__("yaml").safe_load(META.read_text())["config"])


def container():
    return testing.Container("strapi", can_connect=True,
                             layers={"base": ops.pebble.Layer({"services": {"strapi": {"override": "replace", "command": "npm run start"}}})})


def test_blocked_without_database():
    state = ctx().run(ctx().on.config_changed(), testing.State(leader=True, containers=[container()]))
    assert isinstance(state.unit_status, testing.BlockedStatus)


def test_active_with_database_and_env():
    db = testing.Relation("database", remote_app_data={"endpoints": "pg.example:5432", "username": "u", "password": "p"})
    c = ctx()
    state = c.run(c.on.config_changed(), testing.State(leader=True, relations=[db], containers=[container()]))
    assert state.unit_status == testing.ActiveStatus()
    env = state.get_container("strapi").layers["charm"].services["strapi"].environment
    assert env["DATABASE_HOST"] == "pg.example" and env["DATABASE_PORT"] == "5432"
    assert len(env["APP_KEYS"].split(",")) == 4
    assert env["PREVIEW_TOKEN"] and env["CMS_SSO_SECRET"]
    assert env["SEED_TEST_DATA"] == "false" and env["SEED_TEST_PASSWORD"] == ""


def test_seed_test_data_config():
    db = testing.Relation("database", remote_app_data={"endpoints": "pg.example:5432", "username": "u", "password": "p"})
    c = ctx()
    state = c.run(c.on.config_changed(), testing.State(
        leader=True, relations=[db], containers=[container()],
        config={"seed-test-data": True, "seed-test-password": "12341234"}))
    env = state.get_container("strapi").layers["charm"].services["strapi"].environment
    assert env["SEED_TEST_DATA"] == "true" and env["SEED_TEST_PASSWORD"] == "12341234"
