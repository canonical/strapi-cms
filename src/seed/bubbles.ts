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
  {
    name: "Confidential computing",
    site: "ubuntu.com",
    slug: "confidential-computing",
    prefix: "/confidential-computing",
  },
] as const;
