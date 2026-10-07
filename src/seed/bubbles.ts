/**
 * The bubbles a fresh install starts with, across both sites.
 *
 * Sections whose own templates carry no bespoke machinery, so a CMS
 * page there is nothing but Vanilla patterns.
 *
 * A prefix belongs to one bubble across every site: a page's route is
 * what decides its bubble, and so which site it belongs to.
 */

export const SEED_BUBBLES = [
  { name: "MLOps", site: "canonical.com", slug: "mlops", prefix: "/mlops" },
  {
    name: "Observability",
    site: "canonical.com",
    slug: "observability",
    prefix: "/observability",
  },

  // canonical.com. Chosen by the rule above: every one of these is a
  // section of hand-written marketing pages with no Flask views behind
  // it, so a CMS page there is Vanilla patterns and nothing else.
  // Sections that *are* app-driven — careers, partners, maas, blog,
  // juju, knowledge — are deliberately left out.
  //
  // `/ceph` is here twice on purpose. Both websites have a Ceph
  // section, and a prefix is unique per site rather than globally, so
  // each gets its own bubble. The slugs differ because the admin roles
  // are named `bubble:<slug>:<capability>` — one slug would mean one
  // set of permissions covering both sites.
  { name: "Ceph", site: "ubuntu.com", slug: "ceph", prefix: "/ceph" },
  {
    name: "Ceph",
    site: "canonical.com",
    slug: "ceph-canonical",
    prefix: "/ceph",
  },
  { name: "Data", site: "canonical.com", slug: "data", prefix: "/data" },
  {
    name: "Solutions",
    site: "canonical.com",
    slug: "solutions",
    prefix: "/solutions",
  },
  {
    name: "Case studies",
    site: "canonical.com",
    slug: "case-study",
    prefix: "/case-study",
  },
  {
    name: "MicroCloud",
    site: "canonical.com",
    slug: "microcloud",
    prefix: "/microcloud",
  },
  { name: "LXD", site: "canonical.com", slug: "lxd", prefix: "/lxd" },
  {
    name: "Consulting",
    site: "canonical.com",
    slug: "consulting",
    prefix: "/consulting",
  },
  {
    name: "Public sector",
    site: "canonical.com",
    slug: "public-sector",
    prefix: "/public-sector",
  },
  {
    name: "Confidential computing",
    site: "ubuntu.com",
    slug: "confidential-computing",
    prefix: "/confidential-computing",
  },
] as const;
