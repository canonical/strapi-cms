# The rendering engine

A Flask app that renders CMS pages for four sites from one process.

```
  postgres   localhost:8069    the CMS's database
  strapi     localhost:1337    the CMS and its admin panel
  renderer   localhost:8067    ubuntu.com, canonical.com, jp and cn
```

```bash
task run     # build the images and bring all three up
task stop    # stop them, keeping the data
task down    # stop them and delete the data
task status  # what is up, and the URLs to reach it
task logs    # follow everything
```

`task run` is enough from a fresh checkout. Nothing else needs to be
installed: Docker builds Node for Strapi and Python for the renderer.

## Why it exists

ubuntu.com renders CMS pages itself — `webapp/strapi/*.py` and
`templates/_cms/` — and that works, but it only works for ubuntu.com.
Giving canonical.com, jp.ubuntu.com and cn.ubuntu.com the same thing
would mean the same code in four repositories, drifting apart.

So the renderer moves into the CMS, which is the one place that already
knows about all four sites: a bubble carries a site, and a page's route
decides its bubble.

**ubuntu.com is untouched.** It keeps its own copy and keeps serving CMS
pages exactly as before. The two can run side by side until this one has
earned the traffic.

## Which site a request is for

One process, four sites, so something has to say which. In order:

1. `?site=canonical.com` — explicit, for development
2. `X-CMS-Site: canonical.com` — the same, for a proxy
3. the `Host` header — what production uses
4. `DEFAULT_SITE` — ubuntu.com unless set

On a developer machine every request arrives as `localhost:8067`, which
names no site, so `?site=` is how you look at one:

```
http://localhost:8067/toolchains/v2/go?site=ubuntu.com
http://localhost:8067/mlops/v2/overview?site=canonical.com
```

None of this is a security boundary. All four sites are public; serving
the wrong one is a bug, not a leak.

The site reaches Strapi as a query parameter, and the page lookup filters
on it through the page's bubble. Without that, `/blog` would be
ambiguous — the route spaces overlap — and ubuntu.com and canonical.com
would be served each other's pages.

## The navigation is each site's own

`renderer/chrome/<site>/` holds each site's real navigation: its own
template, its own navigation YAML, its own SCSS partials and its own
script, vendored unchanged. A CMS page carries the same header as a
hand-written page on that domain — the same mega-menu, the same links,
the same behaviour.

| Site | Template | Data |
| --- | --- | --- |
| ubuntu.com | `templates/_navigation.html` | `navigation.yaml`, `secondary-navigation.yaml` |
| canonical.com | `navigation/navigation.html` | `navigation.yaml`, `secondary-navigation.yaml` |
| jp.ubuntu.com | `_base/navigation.html` | — (static) |
| cn.ubuntu.com | `templates/header.html` | `navigation-dropdown.yaml` |

They could not simply be added to the app's loader: three of the four put
their navigation under `templates/`, and two of those include a partial
called `templates/navigation/base.html` — different files, same name. So
each site gets its own Jinja environment rooted at its own tree, and
`renderer/chrome.py` renders the header to a string the page drops in. No
path rewriting, which is what keeps these files re-copyable.

**ubuntu.com's dropdowns are fetched, not rendered.** Its header carries
empty panels and asks `/templates/navigation/<section>` for each one as
it opens; the renderer serves them. Its "All Canonical" item is likewise
empty markup filled in at runtime by `@canonical/global-nav`, which the
bundle loads first — `navigation.js` reaches into that element on
DOMContentLoaded and throws on an empty one, which aborts the rest of its
setup and leaves every dropdown unbound.

Two endpoints exist only because ubuntu.com's header asks for them:
`/account.json` answers "nobody is signed in", which is true here, and
`/user-country-tz.json` answers "do not know".

## Previews

The CMS's preview panel points at this renderer, and at the right site.
`config/admin.ts` resolves which: a page's site is the site of the bubble
its route put it in, an engage page carries its own. A single
`WEBSITE_URL` sent every preview to ubuntu.com's own app, which has no
idea about canonical.com's pages.

The URL carries `?site=` as well as the token, because the panel asks
over localhost, where the Host header names no site at all.

Three things make the panel work:

- **`frame-ancestors`** is relaxed for any request carrying the preview
  token, in `before_request` rather than per view. Doing it per view meant
  engage previews kept the default of `'none'` and the panel showed a
  blank frame.
- **`/_cms/preview`** takes the form as it currently stands — including
  edits that have not been saved — keeps it for five minutes and returns
  a key. The page is then asked for again with `?draft=<key>` and is
  built from what was posted, which is what makes the panel update as
  someone types. The key is honoured only for a token holder, so it
  cannot be used to put content on a public URL.
- **Drafts are kept on disk**, because the renderer runs several gunicorn
  workers and the one that stores a draft is rarely the one asked to
  render it.

### Re-syncing a navigation

A copy and a rebuild:

```bash
cp <site>/templates/.../navigation.html  renderer/chrome/<site>/templates/...
cp <site>/navigation.yaml                renderer/chrome/<site>/data/
npm run build-renderer
task test-renderer
```

The tests assert each site still renders a navigation carrying the hooks
its own script and stylesheet need, so a file copied from a site that has
since changed shape fails there rather than in a browser.

## The rest of the chrome is the CMS's own

The footer and the page frame are `renderer/templates/_chrome/`, themed
per site from `renderer/sites.yaml`. That is a deliberate trade: it buys
a renderer that runs from one container with no website checkout behind
it, and costs exact parity below the header.

## What came from ubuntu.com

Copied with only their imports changed, so a fix can still be moved
between the two by hand:

- `renderer/content.py` — sections to template context, the sanitiser,
  the contact-form rules
- `renderer/api.py` — the Strapi client, plus a `site` argument
- `renderer/engage.py` — engage pages
- `renderer/templates/_cms/` — the section partials
- `renderer/templates/shared/forms/` and the form scripts

`routing.py` and `views.py` did not come across. They exist on ubuntu.com
to let templates win over the CMS and fall through to it; here the CMS
owns the whole route space, so the renderer is one catch-all rule.

## Assets

One stylesheet and one script bundle **per site**, because each carries
that site's own navigation:

```
renderer/static/css/styles-<site>.css
renderer/static/js/dist/chrome-<site>.js
```

```bash
npm run build-renderer    # all four, CSS and JS
task build-assets         # the same, with change detection
```

Each stylesheet is Vanilla (from this project's own `node_modules`, the
version the admin panel and the macro manifest are built against), plus
the CMS's own footer styles, plus that site's navigation partials. They
are built whole rather than as a shared base and four overlays: the
navigation partials `@extend` Vanilla placeholders, and a placeholder
only exists in the stylesheet that emitted the pattern defining it.

The section partials import Vanilla's Jinja macros at render time, so
`node_modules/vanilla-framework/templates` is copied into the runtime
image even though nothing else from `node_modules` is.

## The database

Postgres, published on **8069** rather than 5432 so it cannot collide
with a Postgres already running on the machine.

`config/database.ts` already supported it; the stack just sets
`DATABASE_CLIENT=postgres`.

### Moving the old SQLite content across

```bash
task migrate-sqlite
```

Strapi builds the Postgres schema itself on first boot, so the stack has
to have run once. The script then copies the rows into it, restarts
Strapi, and waits for it to come back.

Three things it has to translate: SQLite has no boolean type and Strapi
wrote 0 and 1; timestamps are sometimes epoch milliseconds and sometimes
ISO strings; and rows keep their original ids, so every sequence is wound
forward afterwards.

Tables are emptied in one statement before anything is copied, rather
than one at a time as they are: `TRUNCATE` cascades to whatever
references the table, and the tables are walked in name order, so
truncating `contact_forms` late in the run deleted the `..._form_lnk`
rows copied early in it.

### A difference worth knowing about

`strapi.db.query(...).findMany({ limit: -1 })` worked on SQLite, which
reads a negative limit as "no limit", and **fails on Postgres**, which
refuses it. Omit `limit` entirely for the query engine. The *document*
service (`strapi.documents(...)`) translates `-1` itself and should keep
it.

Seven call sites had this and failed on the first Postgres boot.

## Working on the renderer without Docker

```bash
task dev-renderer       # run it on the host against the stack's Strapi
task test-renderer      # 25 tests, no Strapi needed
task lint-renderer      # black --line-length 79, flake8
task format-renderer
```

## Configuration

Everything has a working default; a real deployment overrides them in
`.env`.

| Variable | What it is |
| --- | --- |
| `STRAPI_API_URL` | where the renderer finds Strapi |
| `STRAPI_ADMIN_URL` | where a *browser* finds Strapi, for the preview frame |
| `STRAPI_MEDIA_URL` | where uploads are served from |
| `STRAPI_PREVIEW_TOKEN` | shared with Strapi's `PREVIEW_TOKEN` |
| `DEFAULT_SITE` | the site for a request whose Host names none |
| `RENDERER_HOST_PORT` | 8067 |
| `STRAPI_HOST_PORT` | 1337 |
| `POSTGRES_HOST_PORT` | 8069 |
| `SEED_EXAMPLE_PAGE` | seeds the demo bubbles and pages, per route |
