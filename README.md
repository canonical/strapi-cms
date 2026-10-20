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

## Publishing at a time you choose

Set **publish_at** on a draft and leave it. A job in `src/publishing/`
wakes every minute, finds the drafts whose time has come, and publishes
them — the same publish the button performs, so the website cache is
purged and a version is recorded just as it would be by hand. The
version's author reads "Scheduled", since no person pressed anything.

The time is an instruction, not a property, so it is cleared once acted
on. Left set, unpublishing a page later would silently republish it a
minute afterwards.

Clearing happens *before* the publish, and straight through the
database: before, so the published page does not carry a schedule that
has already fired and show as Modified the moment it goes live; through
the database, so the version history does not gain a meaningless
"Saved" beside every scheduled publish.

Granularity is a minute, and the job publishes at most 50 pages per
run. If a publish fails the schedule is already gone, so the page stays
a draft — the log names it.

`cron.enabled` is set in `config/server.ts`. The task is added in code
rather than listed there, so the flag is documentation more than
function, but leaving it at Strapi's default of `false` would be
misleading.

Nothing holds a lock. Two Strapi instances would both wake and both
publish — harmless, since publishing twice lands the same content, but
it records the version twice. Worth a lock before running more than
one.

## Approval before publishing

A page cannot be published until a reviewer has approved it. The gate
lives in `src/review/` and in the page lifecycle, not in the panel, so
the REST API and any script are held to it too — hiding a button is not
a rule.

**Pending approval** is a third tab in the edit view, between Draft and
Published. The comment form is a wide card directly under the Entry,
Preview and Review cards; what changed and the comments themselves run
down the page below it.

Nothing on the screen scrolls inside itself — the page does. A comment
list is a thing that grows, and boxes with their own scrollbars meant
three scrollbars on one screen and a comment list four lines tall.

The cards stay put as the page scrolls past them, on every tab and
whether or not the preview is docked. `align-self: start` is what makes
that work: a grid item stretches to its row's full height by default,
and a sticky box as tall as what it would scroll against never moves.

The layout is redone whenever Strapi rebuilds the edit grid, which it
does on every change of status. Styling it once at mount was enough
until you visited the Published tab: the new nodes came back unstyled,
and the cards and form stayed squeezed into half the width until a
reload. A `MutationObserver` on `childList` watches for the grid being
replaced — on `childList` only, because the work is inline styles and
watching attributes would have it retrigger itself.

**Approve** and **Send back** are in the sidebar, in a card that takes
the version history's place while that tab is on show — a reviewer is
deciding on the draft in front of them, not stepping back through what
it used to be, and the decision belongs beside Publish and Save rather
than under a comment box. Each card returns null when it is not the one
wanted, so only ever one of them is there.

The tab has no preview of its own. It drives the docked live preview
when that is open: one rendering of the draft rather than two, and the
docked one is the better of them — it has the viewport sizes, a
refresh, and it follows edits that have not been saved. Click any
section in the preview to comment on that section; hover a comment to
outline the section it is about. Opening the tab does not open the
preview, and with it closed the screen says so rather than letting
those two gestures quietly do nothing.

It is not a real Strapi status. The document service knows only draft
and published, so the tab is added to the tablist by
`src/admin/extensions/ReviewPanel.tsx` and the state behind it is
`review_status` on the page. Everything else about it is ordinary.

### What an approval covers

An approval is recorded against a fingerprint of the content, not
against the page by name. Publishing recomputes the fingerprint and
refuses if it has changed:

| State | What it means |
| --- | --- |
| `unreviewed` | Nobody has looked at it. |
| `approved` | Approved, and the content still matches. |
| `stale` | Approved earlier; it has been edited since. |
| `rejected` | Sent back with comments. |

A fingerprint rather than a flag that an edit clears, because Strapi's
Publish button saves the document and *then* publishes it — two
requests, one after the other. Anything that clears approval on a save
therefore clears it a moment before every publish, and the gate can
never be passed. That was not a hypothesis; it is what the first
version did.

Comparing content also says something truer: re-saving a page without
changing it does not need a second approval, and changing it does,
whoever pressed the button. The fingerprint ignores `review_status`,
`reviewed_by`, `reviewed_at` and `publish_at`, so a decision about a
page, or the scheduler clearing its publish time, is not mistaken for
an edit to it. It ignores `bubble_slug` too: that is a denormalised
copy of `bubble`, which is counted already, and leaving it in meant
putting the copy back in step with its relation cost the page its
approval.

Changing what the fingerprint covers invalidates every one on record.
Clearing the stored signatures is enough — `settleExistingPages`
re-signs the published pages at the next boot.

### You cannot approve your own work

Whoever last saved a page cannot be the one who approves it. Without
that the gate is an audit trail rather than a second pair of eyes: you
save, you approve, you publish, and nothing has been read by anybody
else. The Approve button greys out with the reason, and the endpoint
refuses it too, so the rule is not just a disabled button.

Two exemptions:

- **Super Admin**, because somebody has to be able to unstick things.
- **Anyone who could publish the page anyway.** Withholding approval
  from a person holding the Publish button protects nothing, and a
  bubble whose only publisher is also its only editor would otherwise
  deadlock with no way to ever go live.

Rejecting your own page is not restricted. Marking your own work as not
ready is honest, and stopping it would only be an obstacle.

The rule reads `updatedBy` on the draft. Review writes therefore go
straight to the table with knex rather than through the ORM: the ORM
stamps `updatedAt` and `updatedBy` on every update and ignores values
passed for them, so approving through it would mark the page "Modified"
for being approved and would make each approver look like its last
editor — which is exactly what the rule reads.

### The route decides the bubble

A page belongs to the bubble whose prefix its route sits under, and to
no bubble otherwise. It is not a field anybody sets: it is written from
the route on every save, and swept at boot for pages that predate the
rule. The longest matching prefix wins, so a bubble at `/pro/enterprise`
takes precedence over one at `/pro`.

It used to be a relation you picked, and that left two ways to go
wrong. Forgetting it sent the page to no bubble, so it vanished from
the list of the person who had just made it, with nothing to say why.
And because access keys on the bubble while the site keys on the route,
the two were free to disagree: a `/pro` editor could change a page's
route to `/ceph/anything` and keep it, since the route check only asks
whether *some* bubble claims that prefix. A `/pro` reviewer would then
approve it and a `/pro` publisher would put it live under Ceph's
prefix, which Ceph never saw. Tying the two together closes both.

Moving a page across a prefix now hands it over: the editor who moves
it loses access to it. You can give a page away, not smuggle one in.

The consequence worth knowing is that a page outside every bubble
prefix belongs to no bubble, so only a Super Admin can edit it. A route
beside a prefix rather than under it — `/ceph-v2` next to `/ceph` — is
outside it.

### The bubble slug is a copy, and copies drift

`bubble_slug` duplicates the `bubble` relation because the permission
condition has to read a plain column: Strapi evaluates the condition in
memory against the fetched entity, where relations are not populated,
so `bubble.slug` is always undefined there. Both are written together
from the route so they cannot disagree, and swept at boot for anything
that drifted before — a page whose copy is out of step is invisible to
the bubble that owns it, with nothing about the page to say so.

### Who can review

**review** is a fifth per-bubble capability, beside view, edit, publish
and delete, so `/pro - review` reviews /pro pages and nothing else. It
is a permission action of Strapi's own (`api::page.review`), registered
at boot, and it carries the same bubble condition as the others.

### What changed

The **Pending approval** tab also lists what differs between the draft
and what is live, so a reviewer is told where to look rather than
having to read the whole page. Changed sections carry a "Changed"
ribbon in the preview; hover an entry in the list to outline its
section, click it to start a comment there.

Sections are matched by position, which is what the edit form and a
comment's anchor both use. Move a section and this reports the two
positions as changed rather than as a move — honest about the page
being different there, if not about why. A page that has never been
published has nothing to compare against, so every section reads as
added, which is what a reviewer wants to be told the first time.

Hovering an entry outlines its section in the preview without moving
the page. Clicking the section's name scrolls the preview to it and
leaves it outlined while you read. **Fix** beside it opens the section
to edit.

### Editing a section from the review screen

Opened by **Fix** in the change list. The dialog shows the fields of
that one section. It writes into the
real edit form rather than saving on its own, so what happens next is
the ordinary thing: **Apply** leaves an unsaved change for the Save
button to pick up, **Apply and save** hands over to Strapi's own Save,
with its validation, its transforms and its version entry. Calling the
update endpoint from here would be a second way to write a page, and
the two would drift.

Text, long text, rich text, numbers, booleans, dropdowns and `json`
fields are editable in the dialog. Fields made of other components —
`links`, `image`, `items` and the like — are named but not editable:
they are lists within lists, and the editor for them is the
dynamic-zone form one tab away. `id` and `documentId` are never shown;
typing over one would point the section at a different row.

The tab and the preview talk over the postMessage channel in
`static/js/src/cms-preview.js`, addressed to the docked preview's frame
rather than one of our own. The frame is looked up per message: the
dock reloads it whenever the draft changes, so a held reference would
go stale on the first edit.

The screen and the sidebar card are mounted by different extension
points, in different trees, with no common ancestor to hang a provider
on. Both read the review through `useReviewState` in
`src/admin/extensions/reviewState.ts` and keep step through events.

### Publishing ends the round

The comments and the diff both describe one round of review: what
somebody asked to be changed before this went out, and how the draft
differed from what was live. Publishing settles both. The diff empties
itself — draft and published now say the same thing — and the comments
are removed with it, so the next round does not start under the last
one's remarks.

That does mean a round's comments do not outlive it. They are a
conversation about getting a page out, not a record kept about the
page; the version history is where what changed is kept.

### Comments

A comment is anchored by section index, with the section's name kept
beside it. The index survives an edit but not a reorder, which is why
the name is stored too — an older comment stays readable either way.
Markers come from `templates/_cms/page.html` and are only emitted for a
framed preview, so the live page's markup is untouched.

Nothing of ours renders on the **Published** tab — not this, not the
version history, not the publish-at field. Strapi mounts no side panels
or injection zones on that view, and its own Entry card is missing
there too. Going back to Draft does not bring them back either; that
takes a reload.

### Fields that should not be in the form

`pluginOptions: { "content-manager": { visible: false } }` on an
attribute is meant to say "bookkeeping, not something anybody types".
It holds for the list view, but the edit view is laid out from a stored
configuration, and Strapi appends each new attribute to it as visible
without consulting the flag. So `review_status`, `reviewed_signature`,
`bubble_slug` and the rest sat at the bottom of the form, editable.

That is worse than clutter: a form offering `review_status` invites
somebody to set a page to approved by hand. It would not get them a
publish — the approval is checked against a fingerprint they would have
to forge — but a gate should not have a handle on the wrong side.
`hideInternalFields` in `src/layout` brings the stored layout back in
line at boot, and leaves anything a person has deliberately arranged
alone.

### On an existing install

Pages that predate the gate have no approval on record, and unrecorded
is not approved, so the gate would otherwise land and freeze every live
page. `settleExistingPages` runs at boot: a page that is already
published was accepted under the rules of the time, so it is recorded
as approved with a fingerprint of what is live. Drafts are left alone
and go through review like anything else.

## Bubbles: who can edit what

ubuntu.com is organised into bubbles — /pro, /desktop, /server — each
looked after by a different group. A `Bubble` records one: a name, a
`slug`, and the route `prefix` its pages live under.

Saving a bubble creates five admin roles for it, one per capability:

| Role | Means |
| --- | --- |
| `/pro - view` | See the bubble's pages at all |
| `/pro - edit` | Create pages and change existing ones |
| `/pro - review` | Approve a page for publishing, and comment on it |
| `/pro - publish` | Take a draft live, and unpublish it again |
| `/pro - delete` | Delete pages in this bubble for good |

Grant them per person in **Settings → Users**, by ticking the roles they
should have. That is all it is: Strapi already stores roles per user, so
nothing here syncs, derives or overwrites them and a tick stays ticked.
Renaming a bubble or moving its prefix renames the roles to match;
deleting one removes them.

Capabilities are independent rather than a ladder, so "can edit but must
not publish" is expressible. Strapi unions the permissions of every role
somebody holds, which is how four roles per bubble cover all sixteen
combinations. Edit includes read, because the content manager cannot
open a form it is not allowed to fetch.

This deliberately does **not** come from Launchpad teams. Those are
org-wide — `canonical-website-editors`, `canonical-web-engineers` — and
cannot express who looks after /pro as opposed to /desktop.

An editor sees the pages of the bubbles they hold a role for, and
nothing else: in the list, in search, and on a direct link. Someone with
no bubble role sees no pages at all, which is the safe default. Super
Admin is exempt from every condition and still sees everything.

One implementation note: **`bubble_slug` is denormalised onto each page**
and kept in step by the page lifecycles. It exists because Strapi
evaluates a permission condition in memory when a single page is opened,
without populating relations — so a rule written as `bubble.slug` passes
in the list view and 403s on every page you click. The scalar is what
makes it work in both.

To try it locally, `node scripts/sso-link.js someone@canonical.com`
prints a short-lived sign-in link, so you can open the CMS as somebody
else in a private window. Your own account is likely Super Admin, and
Super Admin is exempt from every condition — so it is the only way to
see what an editor actually sees.

## Making an account

Strapi has no self-registration: `/auth/register` needs an invitation
token, and `REGISTER_USER_SCHEMA` marks it required, so without one its
form can never submit. `src/signup/` fills that gap.

Set `SIGNUP_EMAIL_DOMAINS` to the domains allowed to use it —
`canonical.com`, or a comma-separated list. Unset, the routes are not
registered and the panel does not offer signing up at all.

"Register with email" on the login page then leads to a form that makes
an account holding **no permissions whatsoever**: it lands in a `No
access` role with zero permissions, so the person can sign in, see an
empty panel, and wait for a Super Admin to grant them something in
Settings → Users. The role is fixed on the server and never read from
the request, so a signup cannot ask for a better one.

They can then sign in either way — Ubuntu One, or the password they
chose via "Log in with email", which is `/auth/login?method=email`.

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
| `SEED_TEST_DATA` | `true` writes test data and accounts on every boot (below) |
| `SEED_TEST_PASSWORD` | The password every test account shares; generated and logged if unset |

### Test data

With `SEED_TEST_DATA=true`, Strapi writes test content every time it
boots, whatever is already in the database. Each seed record is created
if it is missing, or reset to the seed's version if it exists: bubbles
by slug, accounts by email, pages by route and site, engage pages by
path, the form by slug, saved components by name. Nothing else is
touched, but edits to seeded pages and accounts are lost on restart.
The Docker stack turns it on with the password `TestPassw0rd`, and
every deploy from `main` turns it on in PS7 staging with the password
`12341234` (the charm's `seed-test-data` and `seed-test-password`
options, set in `.github/actions/deploy-ps7`).

It makes the example bubbles, pages in every review state (draft, in
review, rejected, approved, published, edited since publishing), engage
pages, a contact form, saved components, a user group, and these
accounts, all `@canonical.com` and all sharing `SEED_TEST_PASSWORD`:

| Account | Access |
| --- | --- |
| `admin` | Super Admin |
| `editor` | Editor: every page, can publish |
| `author` | Author: only their own content |
| `mlops-owner` | Owns `/mlops`: its pages need their approval |
| `mlops-editor` | Edits `/mlops`, cannot publish or approve |
| `mlops-reviewer` | Reviews `/mlops`, cannot edit |
| `observability-publisher` | Edits, publishes and deletes `/observability` |
| `viewer` | Reads three bubbles |
| `ceph-lead`, `ceph-writer` | Edit and review `/ceph` through the Ceph team group |
| `no-access` | Signs in to an empty panel |
| `inactive` | Deactivated |

Seeded pages are `no_index`. To reset them, restart Strapi.

## Deployment notes

- SQLite is the local default. Point `DATABASE_CLIENT` at PostgreSQL for
  anything shared.
- Uploaded media is served by Strapi from `public/uploads`. Use an upload
  provider (S3, GCS) in production, and set `STRAPI_MEDIA_URL` on the
  website if media is served from a different host to the API.
- `npm run build && npm run start` for a production server.

## Generating .rock OCI images

Two `.rock` images come out of this repository, one per Dockerfile:

| File | Builds | `.rock` |
| --- | --- | --- |
| `rockcraft.yaml` | the Strapi backend (`Dockerfile.strapi`) | `strapi-cms_0.1_amd64.rock` |
| `rockcraft-renderer.yaml` | the Flask renderer (`Dockerfile.renderer`) | `strapi-cms-renderer_0.1_amd64.rock` |

```bash
rockcraft pack                             # the Strapi backend
./scripts/pack-renderer-rock.sh        # the renderer
```

To run the generated Strapi image using Docker, execute the below command:

```
docker run -d --name strapi   -p 1337:1337   -e NODE_ENV=production   -e HOST=0.0.0.0   -e PORT=1337   -e APP_KEYS="toBeModified1,toBeModified2"   -e JWT_SECRET="toBeModified-jwt-secret"   -e API_TOKEN_SALT="anapitokensalt"   -e ADMIN_JWT_SECRET="youradminjwtsecret"   -e TRANSFER_TOKEN_SALT="transfertokensaltvalue"   -e ENCRYPTION_KEY="yourencryptionkey"   strapi-cms:0.1
```
this will provide necessary environment variables required to start strapi-cms.

To run the generated renderer image, point it at that Strapi instance:

```
docker run -d --name renderer   -p 8067:8067   -e STRAPI_API_URL=http://host.docker.internal:1337   -e STRAPI_ADMIN_URL=http://localhost:1337   -e STRAPI_MEDIA_URL=http://localhost:1337   -e STRAPI_PREVIEW_TOKEN="insecure_dev_preview_token"   -e DEFAULT_SITE=ubuntu.com   -e SECRET_KEY="dev-renderer-secret"   strapi-cms-renderer:0.1
```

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
