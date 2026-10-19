#!/usr/bin/env python3
"""Sidecar charm for the Strapi CMS rock.

Environment strategy (see charm/README.md):
  * plain settings   -> charm config
  * database         -> `database` relation (postgresql_client)
  * CMS secrets      -> generated once by the leader, kept in app-owned
                        Juju secrets, never in config or relation data
  * shared secrets   -> a second app secret, granted to the renderer
"""

import logging
import secrets

import ops
from charms.data_platform_libs.v0.data_interfaces import DatabaseRequires
from charms.traefik_k8s.v2.ingress import IngressPerAppRequirer

logger = logging.getLogger(__name__)

CONTAINER = "strapi"
SERVICE = "strapi"
PORT = 1337
HEALTH_URL = f"http://127.0.0.1:{PORT}/_health"

# Strapi's own keys. Changing APP_KEYS signs every admin out and
# ENCRYPTION_KEY makes stored tokens unreadable, so they are generated
# once and never rotated automatically.
INTERNAL_LABEL = "strapi-internal"
INTERNAL_KEYS = {
    "app-keys-1": 24,
    "app-keys-2": 24,
    "app-keys-3": 24,
    "app-keys-4": 24,
    "jwt-secret": 32,
    "api-token-salt": 24,
    "admin-jwt-secret": 32,
    "transfer-token-salt": 24,
    "encryption-key": 32,
}

# What the renderer must hold the same value for.
SHARED_LABEL = "strapi-shared"
SHARED_KEYS = {"preview-token": 32, "sso-secret": 32}


class StrapiCmsCharm(ops.CharmBase):
    def __init__(self, framework: ops.Framework):
        super().__init__(framework)
        self.container = self.unit.get_container(CONTAINER)
        self.database = DatabaseRequires(
            self, "database", self.config["database-name"]
        )
        self.ingress = IngressPerAppRequirer(
            self,
            port=PORT,
            host=f"{self.app.name}.{self.model.name}.svc.cluster.local",
            strip_prefix=True,
            redirect_https=False,
        )

        for event in (
            self.on.install,
            self.on.leader_elected,
            self.on.config_changed,
            self.on.update_status,
            self.on.strapi_pebble_ready,
            self.on.database_relation_broken,
            self.on.cms_relation_joined,
            self.on.cms_relation_changed,
            self.on.secret_changed,
        ):
            framework.observe(event, self._reconcile)
        framework.observe(self.ingress.on.ready, self._reconcile)
        framework.observe(self.ingress.on.revoked, self._reconcile)
        framework.observe(self.database.on.database_created, self._reconcile)
        framework.observe(self.database.on.endpoints_changed, self._reconcile)

    # -- database -------------------------------------------------------

    def _database_env(self) -> dict[str, str] | None:
        relation = self.model.get_relation("database")
        if not relation or not relation.app:
            return None
        data = self.database.fetch_relation_data().get(relation.id, {})
        endpoints = data.get("endpoints")
        username, password = data.get("username"), data.get("password")

        if not (endpoints and username and password):
            return None

        sslmode = self.config["database-sslmode"]
        host, _, port = endpoints.split(",")[0].rpartition(":")
        return {
            "DATABASE_CLIENT": "postgres",
            "DATABASE_HOST": host,
            "DATABASE_PORT": port or "5432",
            "DATABASE_NAME": data.get("database")
            or self.config["database-name"],
            "DATABASE_USERNAME": username,
            "DATABASE_PASSWORD": password,
            "DATABASE_SSL": str(sslmode != "disable").lower(),
            "DATABASE_SSL_REJECT_UNAUTHORIZED": str(
                sslmode == "verify"
            ).lower(),
        }

    # -- secrets --------------------------------------------------------

    def _ensure_secret(self, label: str, keys: dict[str, int]) -> None:
        """Create the app secret if absent. Leader only; idempotent."""
        try:
            self.model.get_secret(label=label)
        except ops.SecretNotFoundError:
            content = {k: secrets.token_urlsafe(n) for k, n in keys.items()}
            self.app.add_secret(content, label=label)

    def _secret_content(self, label: str) -> dict[str, str] | None:
        try:
            return self.model.get_secret(label=label).get_content(
                refresh=True
            )
        except ops.SecretNotFoundError:
            return None

    def _publish(self) -> None:
        """Tell the renderer where the API is and which secret to read."""
        if not self.unit.is_leader():
            return
        shared = self.model.get_secret(label=SHARED_LABEL)
        host = f"{self.app.name}.{self.model.name}.svc.cluster.local"
        for relation in self.model.relations["cms"]:
            if relation.app is None:
                continue
            shared.grant(relation)
            relation.data[self.app].update(
                {
                    "api-url": f"http://{host}:{PORT}",
                    "secret-id": shared.get_info().id,
                }
            )

    # -- environment ----------------------------------------------------

    def _environment(self, internal: dict, shared: dict, db: dict) -> dict:
        cfg = self.config
        renderer = cfg["renderer-url"]
        env = {
            "NODE_ENV": "production",
            "HOST": "0.0.0.0",
            "PORT": str(PORT),
            "APP_KEYS": ",".join(
                internal[f"app-keys-{i}"] for i in range(1, 5)
            ),
            "JWT_SECRET": internal["jwt-secret"],
            "API_TOKEN_SALT": internal["api-token-salt"],
            "ADMIN_JWT_SECRET": internal["admin-jwt-secret"],
            "TRANSFER_TOKEN_SALT": internal["transfer-token-salt"],
            "ENCRYPTION_KEY": internal["encryption-key"],
            "PREVIEW_TOKEN": shared["preview-token"],
            "CMS_SSO_SECRET": shared["sso-secret"],
            "STRAPI_PUBLIC_URL": self.ingress.url or cfg["public-url"],
            "WEBSITE_URL": renderer,
            "UBUNTU_COM_URL": cfg["ubuntu-com-url"] or renderer,
            "CANONICAL_COM_URL": cfg["canonical-com-url"] or renderer,
            "JP_UBUNTU_COM_URL": cfg["jp-ubuntu-com-url"] or renderer,
            "CN_UBUNTU_COM_URL": cfg["cn-ubuntu-com-url"] or renderer,
            "SEED_EXAMPLE_PAGE": str(cfg["seed-example-page"]).lower(),
        }
        env.update(db)
        env.update(self._seed_env())
        return env

    def _seed_env(self) -> dict[str, str]:
        enabled = self.config["seed-test-data"]
        env = {"SEED_TEST_DATA": str(enabled).lower()}
        secret_id = self.config.get("seed-test-password")
        if enabled and secret_id:
            content = self.model.get_secret(id=secret_id).get_content(
                refresh=True
            )
            env["SEED_TEST_PASSWORD"] = content["password"]
        return env

    def _layer(self, env: dict) -> ops.pebble.LayerDict:
        return {
            "summary": "strapi layer",
            "services": {
                SERVICE: {
                    "override": "merge",
                    "environment": env,
                }
            },
            "checks": {
                "strapi-up": {
                    "override": "replace",
                    "level": "ready",
                    "period": "10s",
                    "timeout": "3s",
                    "threshold": 5,
                    "http": {"url": HEALTH_URL},
                }
            },
        }

    # -- reconcile ------------------------------------------------------

    def _reconcile(self, event: ops.EventBase) -> None:
        if self.unit.is_leader():
            self._ensure_secret(INTERNAL_LABEL, INTERNAL_KEYS)
            self._ensure_secret(SHARED_LABEL, SHARED_KEYS)
            self._publish()

        if not self.container.can_connect():
            self.unit.status = ops.WaitingStatus("waiting for Pebble")
            return

        db = self._database_env()
        if db is None:
            if self.container.get_services(SERVICE):
                self.container.stop(SERVICE)
            self.unit.status = ops.BlockedStatus(
                "integrate with postgresql: juju integrate "
                f"{self.app.name} postgresql-k8s"
            )
            return

        internal = self._secret_content(INTERNAL_LABEL)
        shared = self._secret_content(SHARED_LABEL)
        if not internal or not shared:
            self.unit.status = ops.WaitingStatus("waiting for leader secrets")
            return

        try:
            env = self._environment(internal, shared, db)
        except (ops.SecretNotFoundError, ops.ModelError, KeyError) as exc:
            self.unit.status = ops.BlockedStatus(
                f"seed-test-password unreadable: {exc}"
            )
            return
        self.container.add_layer(
            "charm", self._layer(env), combine=True
        )
        self.container.replan()
        self.unit.set_ports(PORT)
        self.unit.status = ops.ActiveStatus()


if __name__ == "__main__":  # pragma: nocover
    ops.main(StrapiCmsCharm)
