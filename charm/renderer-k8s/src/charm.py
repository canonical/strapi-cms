#!/usr/bin/env python3
"""Sidecar charm for the CMS renderer rock.

Environment strategy (see charm/README.md):
  * plain settings -> charm config
  * Strapi address, preview token, SSO secret -> `cms` relation (the
    token and secret travel in a Juju secret, never in relation data)
  * Flask SECRET_KEY -> generated once by the leader into an app secret
  * Marketo credentials -> operator-supplied Juju user secret
"""

import logging
import secrets

import ops
from charms.traefik_k8s.v2.ingress import IngressPerAppRequirer

logger = logging.getLogger(__name__)

CONTAINER = "renderer"
SERVICE = "renderer"
PORT = 8067
HEALTH_URL = f"http://127.0.0.1:{PORT}/_status/check"

# Signs the Flask session. A new value signs everyone out, so it is
# generated once and shared by every unit (via the app secret).
INTERNAL_LABEL = "renderer-internal"


class RendererCharm(ops.CharmBase):
    def __init__(self, framework: ops.Framework):
        super().__init__(framework)
        self.container = self.unit.get_container(CONTAINER)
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
            self.on.renderer_pebble_ready,
            self.on.cms_relation_changed,
            self.on.cms_relation_broken,
            self.on.secret_changed,
        ):
            framework.observe(event, self._reconcile)
        framework.observe(self.ingress.on.ready, self._reconcile)
        framework.observe(self.ingress.on.revoked, self._reconcile)

    def _ensure_secret_key(self) -> None:
        try:
            self.model.get_secret(label=INTERNAL_LABEL)
        except ops.SecretNotFoundError:
            self.app.add_secret(
                {"secret-key": secrets.token_urlsafe(32)},
                label=INTERNAL_LABEL,
            )

    def _secret_key(self) -> str | None:
        try:
            return self.model.get_secret(label=INTERNAL_LABEL).get_content(
                refresh=True
            )["secret-key"]
        except ops.SecretNotFoundError:
            return None

    def _cms_env(self) -> dict[str, str] | None:
        relation = self.model.get_relation("cms")
        if not relation or not relation.app:
            return None
        data = relation.data[relation.app]
        if not (data.get("api-url") and data.get("secret-id")):
            return None
        try:
            shared = self.model.get_secret(id=data["secret-id"]).get_content(
                refresh=True
            )
        except (ops.SecretNotFoundError, ops.ModelError):
            return None
        return {
            "STRAPI_API_URL": data["api-url"],
            "STRAPI_PREVIEW_TOKEN": shared["preview-token"],
            "CMS_SSO_SECRET": shared["sso-secret"],
        }

    def _marketo_env(self) -> dict[str, str]:
        env = {"MARKETO_API_URL": self.config["marketo-api-url"]}
        secret_id = self.config.get("marketo-credentials")
        if secret_id:
            content = self.model.get_secret(id=secret_id).get_content(
                refresh=True
            )
            env["MARKETO_API_CLIENT"] = content["client"]
            env["MARKETO_API_SECRET"] = content["secret"]
        return env

    def _reconcile(self, event: ops.EventBase) -> None:
        if self.unit.is_leader():
            self._ensure_secret_key()

        if not self.container.can_connect():
            self.unit.status = ops.WaitingStatus("waiting for Pebble")
            return

        cms = self._cms_env()
        if cms is None:
            if self.container.get_services(SERVICE):
                self.container.stop(SERVICE)
            self.unit.status = ops.BlockedStatus(
                f"integrate with strapi: juju integrate {self.app.name} "
                "strapi-cms-k8s"
            )
            return

        secret_key = self._secret_key()
        if secret_key is None:
            self.unit.status = ops.WaitingStatus("waiting for leader secrets")
            return

        cfg = self.config
        try:
            env = {
                **cms,
                **self._marketo_env(),
                "SECRET_KEY": secret_key,
                "STRAPI_ADMIN_URL": cfg["strapi-public-url"],
                "STRAPI_MEDIA_URL": cfg["strapi-media-url"]
                or cfg["strapi-public-url"],
                "DEFAULT_SITE": cfg["default-site"],
            }
        except (ops.SecretNotFoundError, ops.ModelError, KeyError) as exc:
            self.unit.status = ops.BlockedStatus(
                f"marketo-credentials unreadable: {exc}"
            )
            return

        layer: ops.pebble.LayerDict = {
            "summary": "renderer layer",
            "services": {SERVICE: {"override": "merge", "environment": env}},
            "checks": {
                "renderer-up": {
                    "override": "replace",
                    "level": "ready",
                    "period": "10s",
                    "timeout": "3s",
                    "threshold": 5,
                    "http": {"url": HEALTH_URL},
                }
            },
        }
        self.container.add_layer("charm", layer, combine=True)
        self.container.replan()
        self.unit.set_ports(PORT)
        self.unit.status = ops.ActiveStatus()


if __name__ == "__main__":  # pragma: nocover
    ops.main(RendererCharm)
