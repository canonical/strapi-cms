/**
 * Seed content for the Real-time Ubuntu bubble.
 *
 * Every section here is a pattern vanilla-framework ships a Jinja macro
 * for, so a page made of them needs nothing of ubuntu.com's own. The
 * copy is placeholder and says so: it stands in for a real page's shape
 * without pretending to be one.
 */

export const REAL_TIME_PAGES = [
  {
    "title": "Get started with Real-time Ubuntu",
    "route": "/real-time/get-started",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Get started with Real-time Ubuntu",
      "meta_description": "Enabling the real-time kernel.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Get started",
        "subtitle": "Placeholder copy for the getting-started page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "Before you begin",
        "heading_level": "h2",
        "content": "Placeholder prose.\n\n| Release | Real-time kernel |\n| --- | --- |\n| 24.04 LTS | 6.8 |\n| 22.04 LTS | 5.15 |",
        "layout": "full_width",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Questions?",
        "content": "Placeholder call to action.",
        "is_dark": false,
        "links": [
          {
            "label": "Contact us",
            "url": "/contact-us",
            "appearance": "positive",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.cta-block"
      }
    ]
  },
  {
    "title": "Real-time Ubuntu for industry",
    "route": "/real-time/industrial",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Real-time Ubuntu for industry",
      "meta_description": "Deterministic Linux on the factory floor.",
      "no_index": false
    },
    "sections": [
      {
        "title": "On the factory floor",
        "subtitle": "Placeholder copy for the industrial page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Read the docs",
            "url": "/real-time",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "What it covers",
        "intro": "Placeholder intro to the list.",
        "columns": "two",
        "is_divided": true,
        "layout": "full_width",
        "items": [
          {
            "is_ticked": true
          },
          {
            "is_ticked": true
          },
          {
            "is_ticked": true
          },
          {
            "is_ticked": true
          }
        ],
        "__component": "vanilla.feature-list"
      },
      {
        "quote": "Placeholder quote standing in for a customer voice.",
        "citation": "A. Placeholder",
        "citation_title": "Head of Platform",
        "citation_organisation": "An Example Company",
        "size": "medium",
        "is_shallow": false,
        "__component": "vanilla.quote"
      }
    ]
  },
  {
    "title": "Real-time Ubuntu use cases",
    "route": "/real-time/use-cases",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Real-time Ubuntu use cases",
      "meta_description": "Where a real-time kernel earns its keep.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Where determinism matters",
        "subtitle": "Placeholder copy for the use-cases page.",
        "content": "A real-time kernel bounds how long the worst case takes. These are the places that bound matters.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Talk to us",
            "url": "/contact-us",
            "appearance": "positive",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "Three places it shows up",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Industrial control",
            "content": "Placeholder: motion control and PLC workloads where a late frame is a defect."
          },
          {
            "title": "Telco RAN",
            "content": "Placeholder: radio scheduling that cannot wait on a garbage collector."
          },
          {
            "title": "Test and measurement",
            "content": "Placeholder: capture loops that must not drop a sample."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "What you get",
        "heading_level": "h2",
        "content": "Placeholder prose about the PREEMPT_RT patch set, tested and supported.",
        "layout": "full_width",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Try Real-time Ubuntu",
        "content": "Placeholder call to action.",
        "is_dark": false,
        "links": [
          {
            "label": "Get started",
            "url": "/real-time",
            "appearance": "positive",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.cta-block"
      }
    ]
  }
] as const;
