# ubuntu.com CMS

A [Strapi 5](https://strapi.io) instance that lets the content team build
ubuntu.com pages out of [Vanilla
Framework](https://github.com/canonical/vanilla-framework) patterns, and
publish them at a route of their choosing.

A page is a title, a route and an ordered list of **sections**. Each
section is one Vanilla pattern. The website renders them; nothing in this
project produces HTML.

## Running it

```bash
npm install     # first time only
npm run develop
```

The admin panel is at <http://localhost:1337/admin>. The first person to
open it creates the administrator account.

Then start ubuntu.com as usual (`task` in `../ubuntu.com`) and visit the
route of a published page.

## How a page reaches the website

```
   browser → ubuntu.com (Flask)
                │
                ├─ a URL rule owns this path?      → serve that view
                ├─ redirects.yaml / deleted.yaml?  → redirect or 410
                ├─ a template in templates/?       → serve that template
                ├─ a published page in Strapi?     → serve the CMS page
                └─ otherwise                       → 404
```

The website asks Strapi for the list of routes it owns (cached, refreshed
on save), so a request that is not a CMS page costs nothing.

Two endpoints exist for this:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/pages/routes` | Every route the CMS serves |
| `GET /api/pages/by-route?route=/some-page` | One page, with every component resolved |

Both are public for published content. Add `status=draft` with the
`PREVIEW_TOKEN` (as an `x-preview-token` header or a `preview_token`
query parameter) to read unpublished drafts.

## Routes

A route is typed into the **Route** field of a page, and stored exactly as
the website sees it: lowercase, a leading slash, no trailing slash, e.g.
`/engage/open-source-report`.

Before a page is saved, the CMS:

1. normalises what was typed (a pasted full URL becomes a path),
2. checks it against the format and the reserved prefixes in
   `src/utils/route.ts`,
3. checks no other page in the CMS uses it,
4. asks ubuntu.com, at `GET /_cms/route-check?path=…`, whether anything
   on the site already serves that path — a Flask view, a redirect or a
   hand-written template.

Step 4 is what stops someone publishing a page nobody can reach, because
a template of the same name wins. If the website is unreachable the save
goes through with a warning; set `ROUTE_CHECK_ENFORCE=false` to downgrade
a genuine conflict to a warning too.

## Previewing a draft

An unpublished page is not on the site: the route 404s like any other
unknown path. To see it, append the preview token:

```
http://localhost:8001/my-page?preview=<PREVIEW_TOKEN>
```

The page then renders with a "this is a draft" banner, `Cache-Control:
no-store` and `X-Robots-Tag: noindex, nofollow`, so a shared preview link
never ends up in a search index.

## Signing in with Ubuntu One

Strapi's own admin single sign-on is an Enterprise feature, so this
install borrows ubuntu.com's login instead. `src/sso/` adds three routes:

| Route | What it does |
| --- | --- |
| `GET /ubuntu-sso/status` | Whether the bridge is configured, so the login page knows whether to offer it |
| `GET /ubuntu-sso/login` | Sends the browser to the website's `/_cms/sso/start` |
| `GET /ubuntu-sso/callback` | Verifies the assertion and starts an admin session |

The website signs a short-lived assertion naming whoever is signed in
there; this side checks the signature against `CMS_SSO_SECRET`, that it
has not expired, and that it was issued for this callback.

It authenticates but does not authorise. The email has to match an
active admin user here already — nobody is registered automatically, and
no roles are granted. Add the person under Settings → Administration
panel → Users first, then they can sign in with Ubuntu One.

While the bridge is configured, Ubuntu One is the only way in. The
login and sign-up pages drop the email and password form and offer the
button instead. Unset `CMS_SSO_SECRET` to put the form back — that is
the recovery route if login.ubuntu.com is unreachable or the secret is
wrong, since `POST /admin/login` still works and the form returns as
soon as the bridge is off.

An invitation cannot be taken up this way yet: the account stays
inactive until someone registers with a password, and single sign-on
refuses inactive accounts.

Set the same `CMS_SSO_SECRET` here and in the website's `.env`. Unset it
and the routes are not registered; the login page then shows only the
ordinary email and password form.

The session handoff uses `@strapi/admin`'s internal session helpers,
which are not a public API. If a Strapi upgrade moves them, the routes
are skipped and the boot log says so — email and password login keeps
working either way.

## The patterns

Components live in `src/components/`. `shared/` holds the small pieces
that other components reuse; `vanilla/` holds the sections that can be
added to a page.

| Section | Vanilla pattern |
| --- | --- |
| Hero | `p-section--hero` |
| Section | `p-section` with a 50/50, 25/75 or 75/25 row |
| Rich text | Markdown, any width |
| Card row | `p-card` |
| Feature list | `p-list--divided` with ticked items |
| Media object list | `p-media-object` |
| Statistics | A row of headline numbers |
| Logo section | `p-logo-section` |
| Accordion | `p-accordion` |
| Tabs | `p-tabs` |
| Quote | `p-pull-quote` |
| Notification | `p-notification` |
| Image | `p-image-container` |
| Video embed | `u-embedded-media` |
| Code snippet | `p-code-snippet` |
| CTA block | `p-cta-block` |
| Separator | `p-rule` |
| Custom HTML | An escape hatch, sanitised before rendering |

Accordions and tabs use the website's existing JavaScript, so they behave
like the hand-written pages do. Video embeds have to come from a host on
the site's content security policy (`CSP` in `webapp/constants.py`) —
YouTube, Vimeo, Asciinema and BrightTALK are already allowed; anything
else renders as an empty frame.

Rich text fields take Markdown, including tables, and are sanitised
before rendering: no `<script>`, no inline event handlers. The **Custom
HTML** component is the exception, and allows iframes and media elements
for the cases no pattern covers.

To add a pattern, add a component JSON file under `src/components/vanilla/`,
list it in the `sections` dynamic zone in
`src/api/page/content-types/page/schema.json`, then add the matching Jinja
partial in `templates/_cms/components/` and map it in
`webapp/strapi/content.py`. The mapping is an allowlist: a component that
is not in it is skipped rather than rendered.

## Environment

Beyond the standard Strapi variables, `.env` holds:

| Variable | Purpose |
| --- | --- |
| `WEBSITE_URL` | Where ubuntu.com runs, for route checks and cache purges |
| `ROUTE_CHECK_ENFORCE` | `false` turns route conflicts into warnings |
| `PREVIEW_TOKEN` | Shared with the website, to read drafts |
| `CACHE_PURGE_SECRET` | Shared with the website, to purge its cache on save |
| `CMS_SSO_SECRET` | Shared with the website, to verify sign-on assertions |
| `SEED_EXAMPLE_PAGE` | `true` creates `/cms-example` on an empty database |

## Deployment notes

- SQLite is the local default. Point `DATABASE_CLIENT` at PostgreSQL for
  anything shared.
- Uploaded media is served by Strapi from `public/uploads`. Use an upload
  provider (S3, GCS) in production, and set `STRAPI_MEDIA_URL` on the
  website if media is served from a different host to the API.
- `npm run build && npm run start` for a production server.

## Generating .rock OCI image

- This repository already contains the `rockcraft.yaml` file which builds and pack the `.rock` OCI image. 
- To build the image simply run `rockcraft pack`.
- To run the generate image using Docker, execute the below command:

```
docker run -d --name strapi   -p 1337:1337   -e NODE_ENV=production   -e HOST=0.0.0.0   -e PORT=1337   -e APP_KEYS="toBeModified1,toBeModified2"   -e JWT_SECRET="toBeModified-jwt-secret"   -e API_TOKEN_SALT="anapitokensalt"   -e ADMIN_JWT_SECRET="youradminjwtsecret"   -e TRANSFER_TOKEN_SALT="transfertokensaltvalue"   -e ENCRYPTION_KEY="yourencryptionkey"   strapi-cms:0.1
```
this will provide necessary environment variables required to start strapi-cms.

## PostgreSQL Integration
To use PostgreSQL database, Strapi uses `pg` npm depedency. Make sure it is added in `package.json` and run `npm install`.
- If using PostgreSQL as docker container, then add below env values as well:

```
--add-host=host.docker.internal:host-gateway \
-e DATABASE_CLIENT=postgres \
-e DATABASE_HOST=host.docker.internal \
-e DATABASE_PORT=5432 \
-e DATABASE_NAME=strapi \
-e DATABASE_USERNAME=postgres \
-e DATABASE_PASSWORD=postgres \
-e DATABASE_SSL=false
```

- If running PostgreSQL in local host machine

```
-e DATABASE_CLIENT=postgres \
-e DATABASE_HOST=127.0.0.1 \
-e DATABASE_PORT=5432 \
-e DATABASE_NAME=strapi \
-e DATABASE_USERNAME=postgres \
-e DATABASE_PASSWORD=postgres \
-e DATABASE_SSL=false
```
