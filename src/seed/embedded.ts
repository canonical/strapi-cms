/**
 * Seed content for the Embedded Ubuntu bubble.
 *
 * Every section here is a pattern vanilla-framework ships a Jinja macro
 * for, so a page made of them needs nothing of ubuntu.com's own. The
 * copy is placeholder and says so: it stands in for a real page's shape
 * without pretending to be one.
 */

export const EMBEDDED_PAGES = [
  {
    "title": "Ubuntu for embedded devices",
    "route": "/embedded/devices",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Ubuntu for embedded devices",
      "meta_description": "One OS from prototype to fleet.",
      "no_index": false
    },
    "sections": [
      {
        "title": "From prototype to fleet",
        "subtitle": "Placeholder copy for the devices page.",
        "content": "Placeholder introduction.",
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
        "title": "Across the lifecycle",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Build",
            "content": "Placeholder: the same Ubuntu you develop on."
          },
          {
            "title": "Ship",
            "content": "Placeholder: images you can reproduce."
          },
          {
            "title": "Maintain",
            "content": "Placeholder: updates that do not need a truck roll."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "quote": "Placeholder quote standing in for a customer voice.",
        "citation": "B. Placeholder",
        "citation_title": "VP Engineering",
        "citation_organisation": "Another Example Company",
        "size": "medium",
        "is_shallow": false,
        "__component": "vanilla.quote"
      }
    ]
  },
  {
    "title": "Embedded device lifecycle",
    "route": "/embedded/lifecycle",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Embedded device lifecycle",
      "meta_description": "Ten years of maintenance, planned.",
      "no_index": false
    },
    "sections": [
      {
        "title": "A decade, planned",
        "subtitle": "Placeholder copy for the lifecycle page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "What long-term support means here",
        "heading_level": "h2",
        "content": "Placeholder prose.\n\n| Release | Supported until |\n| --- | --- |\n| 24.04 LTS | 2036 |\n| 22.04 LTS | 2034 |",
        "layout": "full_width",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Plan your programme",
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
    "title": "Embedded silicon partners",
    "route": "/embedded/partners",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Embedded silicon partners",
      "meta_description": "Boards and silicon we enable.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Silicon and boards",
        "subtitle": "Placeholder copy for the partners page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "What enablement covers",
        "intro": "Placeholder intro.",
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
      }
    ]
  }
] as const;
