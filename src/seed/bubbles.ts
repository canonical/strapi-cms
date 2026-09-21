/**
 * The bubbles a fresh install starts with.
 *
 * These are the sections of ubuntu.com whose own templates carry no
 * bespoke machinery — no scripts, no partials of their own, no forms —
 * so a CMS page there is nothing but Vanilla patterns. That is what
 * makes them the ones to model on.
 */

export const SEED_BUBBLES = [
  {
    name: "Real-time Ubuntu",
    site: "ubuntu.com",
    slug: "real-time",
    prefix: "/real-time",
  },
  {
    name: "Confidential computing",
    site: "ubuntu.com",
    slug: "confidential-computing",
    prefix: "/confidential-computing",
  },
  {
    name: "Embedded Ubuntu",
    site: "ubuntu.com",
    slug: "embedded",
    prefix: "/embedded",
  },
] as const;
