import { randomBytes } from "crypto";

import type { Core } from "@strapi/strapi";

import { roleCodeFor } from "../bubbles";
import { decide, requestReviewsAs } from "../review";
import { noAccessRole, passwordProblem } from "../signup";
import { DEFAULT_SITE } from "../sites";
import { recordingAs } from "../versions";
import { SEED_BUBBLES } from "./bubbles";
import { CONFIDENTIAL_COMPUTING_PAGES } from "./confidential-computing";
import { MLOPS_PAGES } from "./mlops";
import { OBSERVABILITY_PAGES } from "./observability";

/**
 * A whole CMS's worth of test data, for an install nobody is using yet.
 *
 * Bubbles, pages in every state the review panel can show, engage pages,
 * a contact form, saved components, a user group — and accounts at each
 * level of access, from Super Admin down to somebody who can sign in and
 * see nothing, so a permission boundary can be checked by signing in as
 * the person on either side of it.
 *
 * Opt-in with SEED_TEST_DATA=true, and then it runs on every boot,
 * whatever the database holds. Each seed record is created, or put back
 * to the seed's version if it is already there — see seedTestData for
 * what each is matched on. Anything the seed does not name is left
 * alone, but the seed's own pages and accounts are reset every time:
 * edits to them, and the password on the accounts, do not survive a
 * restart.
 *
 * Every account shares one password, SEED_TEST_PASSWORD. Without it a
 * random one is made and written to the log, at the end.
 */

const PAGE_UID = "api::page.page" as const;
const COMMENT_UID = "api::page-comment.page-comment" as const;

const DOMAIN = "canonical.com";

/** Who the history and saved components say made what, when nobody did. */
const AUTHOR = "Test data";

// Accounts
// ===

type Person = {
  key: string;
  firstname: string;
  lastname: string;
  /** Role codes, held directly. Group-granted roles come later. */
  roles: string[];
  /** What signing in as them is for; logged with the account list. */
  what: string;
  isActive?: boolean;
};

const bubble = (slug: string, ...capabilities: string[]) =>
  capabilities.map((capability) => roleCodeFor(slug, capability));

const NO_ACCESS = "signup:no-access";

const PEOPLE: Person[] = [
  {
    key: "admin",
    firstname: "Test",
    lastname: "Admin",
    roles: ["strapi-super-admin"],
    what: "Super Admin: everything, including users and settings",
  },
  {
    key: "editor",
    firstname: "Test",
    lastname: "Editor",
    roles: ["strapi-editor"],
    what: "Editor: every page on every site, and can publish",
  },
  {
    key: "author",
    firstname: "Test",
    lastname: "Author",
    roles: ["strapi-author"],
    what: "Author: only what they created themselves",
  },
  {
    key: "mlops-owner",
    firstname: "MLOps",
    lastname: "Owner",
    roles: bubble("mlops", "view", "edit", "publish", "owner"),
    what: "Owns /mlops: nothing there goes live without their approval",
  },
  {
    key: "mlops-editor",
    firstname: "MLOps",
    lastname: "Editor",
    roles: bubble("mlops", "view", "edit"),
    what: "Edits /mlops, cannot publish or approve",
  },
  {
    key: "mlops-reviewer",
    firstname: "MLOps",
    lastname: "Reviewer",
    roles: bubble("mlops", "view", "review"),
    what: "Approves or rejects /mlops, cannot edit",
  },
  {
    key: "observability-publisher",
    firstname: "Observability",
    lastname: "Publisher",
    roles: bubble("observability", "view", "edit", "publish", "delete"),
    what: "Edits, publishes and deletes /observability",
  },
  {
    key: "viewer",
    firstname: "Read-only",
    lastname: "Viewer",
    roles: [
      ...bubble("mlops", "view"),
      ...bubble("observability", "view"),
      ...bubble("confidential-computing", "view"),
    ],
    what: "Reads /mlops, /observability and /confidential-computing",
  },
  {
    key: "ceph-lead",
    firstname: "Ceph",
    lastname: "Lead",
    roles: [NO_ACCESS],
    what: "Edits and reviews /ceph on both sites, through the Ceph team group",
  },
  {
    key: "ceph-writer",
    firstname: "Ceph",
    lastname: "Writer",
    roles: [NO_ACCESS],
    what: "The same, through the same group",
  },
  {
    key: "no-access",
    firstname: "No",
    lastname: "Access",
    roles: [NO_ACCESS],
    what: "Signs in to an empty panel, like a self-signup",
  },
  {
    key: "inactive",
    firstname: "Inactive",
    lastname: "Account",
    roles: ["strapi-editor"],
    what: "Deactivated: signing in is refused",
    isActive: false,
  },
];

const emailOf = (key: string) => `${key}@${DOMAIN}`;

const GROUPS = [
  {
    name: "Ceph team",
    slug: "ceph-team",
    description:
      "Test data. Looks after /ceph on ubuntu.com and canonical.com.",
    roles: [
      ...bubble("ceph", "view", "edit", "review"),
      ...bubble("ceph-canonical", "view", "edit", "review"),
    ],
    members: ["ceph-lead", "ceph-writer"],
  },
];

// Pages
// ===

/**
 * Where a page is left. Between them these cover everything the review
 * panel and the list view can show; a page with no fate stays a draft
 * nobody has been asked about.
 */
type Fate =
  /** Approved and live; "modified" has been edited again since. */
  | { state: "published" | "approved" | "modified"; by: string }
  | { state: "in-review"; askedBy: string; reviewers: string[] }
  | { state: "rejected"; by: string; askedBy?: string; note: string };

type Comment = {
  section: number;
  by: string;
  body: string;
  resolved?: boolean;
};

type Seed = {
  page: Record<string, any>;
  fate?: Fate;
  comments?: Comment[];
};

/** What happens to the example pages, which are real copy. */
const STORIES: Record<string, Omit<Seed, "page">> = {
  "/mlops/v2/overview": { fate: { state: "published", by: "mlops-owner" } },
  "/mlops/v2/kubeflow": { fate: { state: "published", by: "mlops-owner" } },
  "/mlops/v2/workshop": { fate: { state: "modified", by: "mlops-owner" } },
  "/mlops/v2/mlflow": {
    fate: {
      state: "in-review",
      askedBy: "mlops-editor",
      reviewers: ["mlops-reviewer"],
    },
    comments: [
      {
        section: 0,
        by: "mlops-reviewer",
        body: "Can the hero say what MLflow is in one line before the call to action?",
      },
    ],
  },
  "/mlops/v2/feast": {
    fate: {
      state: "rejected",
      by: "mlops-reviewer",
      askedBy: "mlops-editor",
      note: "The feature list is out of date; see the comment on it.",
    },
    comments: [
      {
        section: 1,
        by: "mlops-reviewer",
        body: "These features are from the previous release.",
      },
      {
        section: 0,
        by: "mlops-reviewer",
        body: "Title reads well now.",
        resolved: true,
      },
    ],
  },
  "/observability/v2/overview": { fate: { state: "published", by: "admin" } },
  "/observability/v2/what-is-observability": {
    fate: { state: "published", by: "admin" },
  },
  "/observability/v2/managed": { fate: { state: "approved", by: "admin" } },
  "/confidential-computing/v2/overview": {
    fate: { state: "published", by: "admin" },
  },
};

/** The site a route's bubble is on, which the example pages leave out. */
const siteOfRoute = (route: string) =>
  SEED_BUBBLES.find((bubble) => route.startsWith(`${bubble.prefix}/`))
    ?.site ?? DEFAULT_SITE;

/** A short page of Vanilla patterns, for a bubble with no real copy. */
const testPage = (
  title: string,
  route: string,
  site: string
): Record<string, any> => ({
  title,
  route,
  site,
  theme: "default",
  show_navigation: true,
  show_footer: true,
  seo: {
    meta_title: title,
    meta_description: `Test content at ${route} on ${site}.`,
  },
  sections: [
    {
      __component: "vanilla.hero",
      title,
      subtitle: `Test content for ${route} on ${site}. Nothing here is real.`,
      layout: "fifty_fifty",
      is_dark: false,
      is_split_on_medium: false,
      links: [
        {
          label: "Get in touch",
          url: `${route}#contact`,
          appearance: "positive",
          open_in_new_tab: false,
          opens_modal: false,
        },
      ],
    },
    {
      __component: "vanilla.rich-text",
      content:
        "## Why this page exists\n\n" +
        "It was made by the test-data seed so that this bubble has " +
        "something to open, edit, review and publish.\n\n" +
        "- Edit it to check who can\n" +
        "- Ask for a review to check who is asked\n" +
        "- Publish it to check the gate",
      width: "fixed",
      spacing: "default",
    },
    {
      __component: "vanilla.cta-block",
      title: "Ready to try it?",
      content: "Sign in as somebody else and see what they can do here.",
      is_dark: false,
      links: [
        {
          label: "Read the docs",
          url: "https://ubuntu.com/docs",
          appearance: "link",
          open_in_new_tab: true,
          opens_modal: false,
        },
      ],
    },
  ],
});

const bubbleNamed = (slug: string) => {
  const found = SEED_BUBBLES.find((bubble) => bubble.slug === slug);

  if (!found) {
    throw new Error(`No seed bubble with the slug ${slug}`);
  }

  return found;
};

/** One test page per bubble the example pages leave empty. */
const bubblePage = (slug: string, story: Omit<Seed, "page"> = {}): Seed => {
  const { name, prefix, site } = bubbleNamed(slug);

  return {
    page: testPage(`${name} test page`, `${prefix}/cms-test`, site),
    ...story,
  };
};

const SEEDS: Seed[] = [
  ...[
    ...MLOPS_PAGES,
    ...OBSERVABILITY_PAGES,
    ...CONFIDENTIAL_COMPUTING_PAGES,
  ].map((page) => ({
    page: { ...page, site: siteOfRoute(page.route) },
    ...STORIES[page.route],
  })),

  // The same route on both sites, in different states, each reviewed by
  // people who only have access through a group.
  bubblePage("ceph", {
    fate: {
      state: "in-review",
      askedBy: "ceph-writer",
      reviewers: ["ceph-lead"],
    },
  }),
  bubblePage("ceph-canonical", {
    fate: { state: "published", by: "ceph-lead" },
  }),
  bubblePage("data", { fate: { state: "published", by: "admin" } }),
  bubblePage("solutions"),
  bubblePage("case-study", { fate: { state: "published", by: "admin" } }),
  bubblePage("microcloud", { fate: { state: "approved", by: "admin" } }),
  bubblePage("lxd"),
  bubblePage("consulting", {
    fate: { state: "rejected", by: "admin", note: "Not ready." },
    comments: [
      {
        section: 2,
        by: "admin",
        body: "This call to action needs a real destination before it can go live.",
      },
    ],
  }),
  bubblePage("public-sector", { fate: { state: "published", by: "admin" } }),

  // Outside every bubble, so only a Super Admin or Editor can see it.
  {
    page: testPage(
      "Outside every bubble",
      "/cms-test/outside-bubbles",
      "ubuntu.com"
    ),
  },
];

// Everything else
// ===

const ENGAGE_PAGES = [
  {
    path: "/engage/cms-test-whitepaper",
    site: "ubuntu.com",
    topic_name: "Test whitepaper: running Kubernetes at the edge",
    subtitle: "Test content made by the seed. Nothing here is real.",
    type: "Whitepaper",
    language: "en",
    tags: ["test", "kubernetes", "edge"],
    publish_date: "2026-09-01",
    form_cta: "Download the whitepaper",
    sections: [
      {
        __component: "engage.rich-text",
        content:
          "This whitepaper looks at what changes when a cluster runs " +
          "somewhere nobody can get to it.",
      },
      {
        __component: "engage.highlights",
        title: "In this paper",
        items: ["Small clusters", "Remote updates", "Security at the edge"],
      },
    ],
    published: true,
  },
  {
    path: "/engage/cms-test-webinar",
    site: "ubuntu.com",
    topic_name: "Test webinar: what is new in Ubuntu",
    subtitle: "Test content made by the seed. Nothing here is real.",
    type: "Webinar",
    language: "en",
    tags: ["test", "ubuntu"],
    publish_date: "2026-10-01",
    form_cta: "Watch the webinar",
    sections: [
      {
        __component: "engage.rich-text",
        content: "An hour on the release, with time for questions.",
      },
    ],
    published: true,
  },
  {
    path: "/engage/cms-test-case-study",
    site: "canonical.com",
    topic_name: "Test case study: an unpublished draft",
    subtitle: "A draft, to check what a draft looks like in the index.",
    type: "Case Study",
    language: "en",
    tags: ["test"],
    sections: [
      {
        __component: "engage.rich-text",
        content: "Not finished yet.",
      },
    ],
    published: false,
  },
];

/**
 * A contact form that renders and validates. It has no Marketo form id,
 * so a test submission goes nowhere rather than becoming a lead.
 */
const CONTACT_FORMS = [
  {
    name: "Test contact form",
    slug: "cms-test-contact",
    site: "canonical.com",
    path: "/data/cms-test",
    children_paths: [],
    is_modal: true,
    modal_id: "contact-modal",
    settings: {
      title: "Talk to us (test form)",
      intro_text: "Test content made by the seed. Submissions are not sent.",
      return_url: "/data/cms-test#success",
      product: "cms-test",
    },
    fieldsets: [
      {
        title: "About you",
        fieldset_id: "about-you",
        input_type: "none",
        fields: [
          { type: "text", label: "First name", field_id: "firstName", is_required: true },
          { type: "text", label: "Last name", field_id: "lastName", is_required: true },
          { type: "email", label: "Work email", field_id: "email", is_required: true },
        ],
      },
      {
        title: "What are you interested in?",
        fieldset_id: "interests",
        input_name: "interests",
        input_type: "checkbox",
        fields: [
          { type: "checkbox", label: "Ceph", value: "ceph" },
          { type: "checkbox", label: "MicroCloud", value: "microcloud" },
          { type: "checkbox", label: "Something else", value: "other", has_textarea: true },
        ],
      },
    ],
  },
];

const SAVED_COMPONENTS = [
  {
    name: "Test: contact call to action",
    component: "vanilla.cta-block",
    by: "mlops-editor",
    data: {
      title: "Talk to an engineer",
      content: "Tell us about your project and we will get back to you.",
      is_dark: false,
      links: [
        {
          label: "Contact us",
          url: "#contact",
          appearance: "positive",
          open_in_new_tab: false,
          opens_modal: true,
        },
      ],
    },
  },
  {
    name: "Test: dark hero",
    component: "vanilla.hero",
    by: "editor",
    data: {
      title: "A dark hero",
      subtitle: "Saved by the test-data seed.",
      layout: "fifty_fifty",
      is_dark: true,
      is_split_on_medium: false,
      links: [],
    },
  },
];

// Doing it
// ===

const BUBBLE_UID = "api::bubble.bubble" as const;
const GROUP_UID = "api::user-group.user-group" as const;
const ENGAGE_UID = "api::engage-page.engage-page" as const;
const FORM_UID = "api::contact-form.contact-form" as const;
const SAVED_UID = "api::saved-component.saved-component" as const;

const isEnabled = () =>
  (process.env.SEED_TEST_DATA ?? "false").toLowerCase() === "true";

const choosePassword = (): { password: string; generated: boolean } => {
  const given = process.env.SEED_TEST_PASSWORD;

  // Taken as given, without Strapi's complexity rules: these are
  // throwaway test accounts, and the deploy sets a deliberately simple
  // password so testers can remember it. Only what bcrypt cannot hash
  // is refused.
  if (given) {
    if (new TextEncoder().encode(given).length > 72) {
      throw new Error("SEED_TEST_PASSWORD is longer than 72 bytes.");
    }

    return { password: given, generated: false };
  }

  for (;;) {
    const password = randomBytes(12).toString("base64url");

    if (!passwordProblem(password)) {
      return { password, generated: true };
    }
  }
};

type Account = {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  roles?: { code?: string }[];
};

const nameOf = (person: { firstname?: string; lastname?: string }) =>
  [person.firstname, person.lastname].filter(Boolean).join(" ");

/**
 * Run one piece of the seed, and log rather than stop if it fails.
 *
 * On an install that is in use, a seed record can collide with
 * somebody's real one — another bubble already claiming a prefix, say —
 * and that should cost that record, not everything after it.
 */
const attempt = async (
  strapi: Core.Strapi,
  what: string,
  work: () => Promise<unknown>
) => {
  try {
    await work();
    return true;
  } catch (error) {
    strapi.log.warn(`Test data: skipped ${what}: ${(error as Error).message}`);
    return false;
  }
};

/**
 * Delete every document of a type matching `where`, so the seed can
 * write its own in its place.
 *
 * Through the document service, so each type's lifecycles clear up
 * after it: a page takes its comments, review panel and history with it.
 */
const deleteWhere = async (
  strapi: Core.Strapi,
  uid: string,
  where: Record<string, unknown>
) => {
  const rows = (await strapi.db
    .query(uid as any)
    .findMany({ where, select: ["documentId"] })) as { documentId: string }[];

  for (const documentId of new Set(rows.map((row) => row.documentId))) {
    await strapi.documents(uid as any).delete({ documentId } as any);
  }
};

/**
 * Create the seed bubbles, or put existing ones back as the seed has
 * them.
 *
 * Updated in place rather than replaced: deleting a bubble takes its
 * roles away from everyone holding them.
 */
const upsertBubbles = async (strapi: Core.Strapi) => {
  let done = 0;

  for (const bubble of SEED_BUBBLES) {
    const ok = await attempt(strapi, `the bubble ${bubble.slug}`, async () => {
      const existing = (await strapi.db.query(BUBBLE_UID).findOne({
        where: { slug: bubble.slug },
        select: ["documentId", "name", "site", "prefix"],
      })) as { documentId: string; name: string; site: string; prefix: string } | null;

      if (!existing) {
        await strapi.documents(BUBBLE_UID).create({ data: { ...bubble } } as any);
        return;
      }

      if (
        existing.name !== bubble.name ||
        existing.site !== bubble.site ||
        existing.prefix !== bubble.prefix
      ) {
        await strapi.documents(BUBBLE_UID).update({
          documentId: existing.documentId,
          data: { ...bubble },
        } as any);
      }
    });

    done += ok ? 1 : 0;
  }

  return done;
};

/**
 * Create the test accounts, or reset existing ones: name, password,
 * active flag and roles all go back to what the seed says.
 *
 * Updated in place, never deleted, so anything pointing at an account —
 * a page's owner, a review — keeps pointing at it.
 */
const upsertAccounts = async (strapi: Core.Strapi, password: string) => {
  // Made on first use by self-signup, so not there yet on a fresh boot.
  await noAccessRole(strapi);

  const users = strapi.service("admin::user") as any;

  const roles = (await strapi.db
    .query("admin::role")
    .findMany({ select: ["id", "code"] })) as { id: number; code: string }[];

  const roleId = new Map(roles.map((role) => [role.code, role.id]));

  // A role that is missing means its bubble could not be seeded. The
  // account still gets everything else rather than nothing.
  const idsFor = (codes: string[], whose: string) => {
    const missing = codes.filter((code) => !roleId.has(code));

    if (missing.length) {
      strapi.log.warn(
        `Test data: no admin role ${missing.join(", ")} for ${whose}`
      );
    }

    return codes.filter((code) => roleId.has(code)).map((code) => roleId.get(code)!);
  };

  const accounts = new Map<string, Account>();

  for (const person of PEOPLE) {
    const email = emailOf(person.key);
    const attributes = {
      firstname: person.firstname,
      lastname: person.lastname,
      password,
      roles: idsFor(person.roles, email),
      isActive: person.isActive ?? true,
      registrationToken: null,
    };

    const existing = (await strapi.db.query("admin::user").findOne({
      where: { email: { $eqi: email } },
      select: ["id"],
    })) as { id: number } | null;

    const user = existing
      ? await users.updateById(existing.id, attributes)
      : await users.create({ email, ...attributes });

    accounts.set(person.key, user);
  }

  for (const group of GROUPS) {
    await attempt(strapi, `the group ${group.slug}`, async () => {
      const data = {
        name: group.name,
        slug: group.slug,
        description: group.description,
        roles: idsFor(group.roles, group.slug).map((id) => ({ id })),
        members: group.members.map((key) => ({ id: accounts.get(key)!.id })),
      };

      const existing = (await strapi.db.query(GROUP_UID).findOne({
        where: { slug: group.slug },
        select: ["documentId"],
      })) as { documentId: string } | null;

      // Saving the group puts its roles back on its members, including
      // the ones the account reset above just took off; see src/groups.
      if (existing) {
        await strapi
          .documents(GROUP_UID)
          .update({ documentId: existing.documentId, data } as any);
      } else {
        await strapi.documents(GROUP_UID).create({ data } as any);
      }
    });
  }

  return accounts;
};

/** A person as the review code wants them: with every role they hold now. */
const withRoles = async (strapi: Core.Strapi, account: Account) =>
  (await strapi.db.query("admin::user").findOne({
    where: { id: account.id },
    populate: ["roles"],
  })) as Account;

const sectionLabel = (section: Record<string, any> | undefined, index: number) => {
  const kind = String(section?.__component ?? "").split(".").pop() || "section";
  const title = section?.title ?? section?.title_text ?? "";

  return `${index + 1}. ${kind}${title ? ` — ${title}` : ""}`.slice(0, 120);
};

/**
 * Write one seed page, replacing whatever is at its route on its site.
 *
 * Replaced rather than updated, because the page's state is the point:
 * a page that is meant to be waiting on a review cannot be put back
 * into that state by editing it, only by starting it over.
 */
const seedPage = async (
  strapi: Core.Strapi,
  seed: Seed,
  person: (key: string) => Account
) => {
  const pages = strapi.documents(PAGE_UID);

  await deleteWhere(strapi, PAGE_UID, {
    route: seed.page.route,
    site: seed.page.site,
  });

  // Kept out of search engines whatever the copy says: this is test
  // data, and it may well be on a host that is reachable.
  const created = (await pages.create({
    data: { ...seed.page, seo: { ...seed.page.seo, no_index: true } },
  } as any)) as { documentId: string; title?: string };

  const { documentId } = created;
  const fate = seed.fate;
  const as = (key: string) => {
    const who = person(key);

    return { id: who.id, name: nameOf(who) };
  };

  if (fate?.state === "in-review" || (fate?.state === "rejected" && fate.askedBy)) {
    await requestReviewsAs(
      strapi,
      documentId,
      {
        userIds: (fate.state === "in-review" ? fate.reviewers : [fate.by]).map(
          (key) => person(key).id
        ),
      },
      as(fate.askedBy as string)
    );
  }

  if (fate && fate.state !== "in-review") {
    const verdict = fate.state === "rejected" ? "rejected" : "approved";

    await decide(
      strapi,
      documentId,
      await withRoles(strapi, person(fate.by)),
      verdict,
      as(fate.by),
      fate.state === "rejected" ? fate.note : undefined
    );
  }

  if (fate?.state === "published" || fate?.state === "modified") {
    await pages.publish({ documentId } as any);
  }

  if (fate?.state === "modified") {
    // An edit after publishing: the list shows it as modified, and the
    // owner is asked to look again.
    await pages.update({
      documentId,
      data: { title: `${created.title ?? "Untitled"} (edited)` },
    } as any);
  }

  for (const comment of seed.comments ?? []) {
    await strapi.db.query(COMMENT_UID).create({
      data: {
        page_document_id: documentId,
        section_index: comment.section,
        section_label: sectionLabel(
          seed.page.sections?.[comment.section],
          comment.section
        ),
        body: comment.body,
        author: nameOf(person(comment.by)),
        resolved: Boolean(comment.resolved),
        publishedAt: new Date(),
      },
    });
  }
};

const seedEverything = async (strapi: Core.Strapi, password: string) => {
  // Bubbles first: their roles are made as each one is saved, and the
  // accounts below are given those roles.
  const bubbles = await upsertBubbles(strapi);

  // Accounts before pages, so a page in a bubble with an owner asks
  // that owner to review it as it is created, the way it would for real.
  const accounts = await upsertAccounts(strapi, password);
  const person = (key: string) => {
    const account = accounts.get(key);

    if (!account) {
      throw new Error(`No test account called ${key}`);
    }

    return account;
  };

  let pages = 0;

  for (const seed of SEEDS) {
    const ok = await attempt(
      strapi,
      `${seed.page.route} on ${seed.page.site}`,
      () => seedPage(strapi, seed, person)
    );

    pages += ok ? 1 : 0;
  }

  let engage = 0;

  for (const { published, ...data } of ENGAGE_PAGES) {
    const ok = await attempt(strapi, `the engage page ${data.path}`, async () => {
      await deleteWhere(strapi, ENGAGE_UID, { path: data.path });
      await strapi.documents(ENGAGE_UID).create({
        data,
        status: published ? "published" : "draft",
      } as any);
    });

    engage += ok ? 1 : 0;
  }

  let forms = 0;

  for (const data of CONTACT_FORMS) {
    const ok = await attempt(strapi, `the contact form ${data.slug}`, async () => {
      await deleteWhere(strapi, FORM_UID, { slug: data.slug });
      await strapi.documents(FORM_UID).create({
        data,
        status: "published",
      } as any);
    });

    forms += ok ? 1 : 0;
  }

  let saved = 0;

  for (const { by, ...component } of SAVED_COMPONENTS) {
    const ok = await attempt(
      strapi,
      `the saved component "${component.name}"`,
      async () => {
        await deleteWhere(strapi, SAVED_UID, { name: component.name });
        await strapi.documents(SAVED_UID).create({
          data: { ...component, author: nameOf(person(by)) },
        } as any);
      }
    );

    saved += ok ? 1 : 0;
  }

  return { bubbles, pages, engage, forms, saved };
};

/**
 * Write the test data, whatever is already in the database.
 *
 * Every seed record is created if it is missing and put back to the
 * seed's version if it is there, matched on what identifies it: a
 * bubble's slug, an account's email, a page's route and site, an
 * engage page's path, a form's slug, a saved component's name. Nothing
 * the seed does not name is touched.
 *
 * Runs on every boot while SEED_TEST_DATA is on, so the seeded pages
 * and accounts are reset each time Strapi starts.
 */
export const seedTestData = async (strapi: Core.Strapi) => {
  if (!isEnabled()) {
    return;
  }

  const { password, generated } = choosePassword();

  strapi.log.info("Test data: writing the seed records");

  let done: Awaited<ReturnType<typeof seedEverything>>;

  try {
    done = await recordingAs(AUTHOR, () => seedEverything(strapi, password));
  } catch (error) {
    strapi.log.error(
      `Test data: stopped partway: ${(error as Error).message}. The ` +
        `next boot will try again.`
    );
    return;
  }

  strapi.log.info(
    `Test data: wrote ${done.bubbles} of ${SEED_BUBBLES.length} bubbles, ` +
      `${done.pages} of ${SEEDS.length} pages, ` +
      `${done.engage} of ${ENGAGE_PAGES.length} engage pages, ` +
      `${done.forms} of ${CONTACT_FORMS.length} contact forms, ` +
      `${done.saved} of ${SAVED_COMPONENTS.length} saved components and ` +
      `${PEOPLE.length} accounts`
  );

  const width = Math.max(...PEOPLE.map(({ key }) => emailOf(key).length));

  strapi.log.info(
    [
      "Test data: sign in at /admin as any of these" +
        (generated
          ? `, with the password ${password} (set SEED_TEST_PASSWORD to choose it):`
          : ", with the password in SEED_TEST_PASSWORD:"),
      ...PEOPLE.map(
        ({ key, what }) => `  ${emailOf(key).padEnd(width)}  ${what}`
      ),
    ].join("\n")
  );
};
