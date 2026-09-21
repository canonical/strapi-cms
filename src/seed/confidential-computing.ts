/**
 * Seed content for the Confidential computing bubble.
 *
 * Every section here is a pattern vanilla-framework ships a Jinja macro
 * for, so a page made of them needs nothing of ubuntu.com's own. The
 * copy is placeholder and says so: it stands in for a real page's shape
 * without pretending to be one.
 */

export const CONFIDENTIAL_COMPUTING_PAGES = [
  {
    "title": "Confidential VMs on public clouds",
    "route": "/confidential-computing/clouds",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Confidential VMs on public clouds",
      "meta_description": "Where you can run confidential VMs today.",
      "no_index": false
    },
    "sections": [
      {
        "title": "On the public clouds",
        "subtitle": "Placeholder copy for the clouds page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "Where it runs",
        "intro": "Placeholder intro.",
        "columns": "three",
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
          }
        ],
        "__component": "vanilla.feature-list"
      },
      {
        "title": "Get in touch",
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
    "title": "Confidential computing FAQ",
    "route": "/confidential-computing/faq",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Confidential computing FAQ",
      "meta_description": "Common questions about confidential computing.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Common questions",
        "subtitle": "Placeholder copy for the FAQ page.",
        "content": "Placeholder introduction.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "Is it a drop-in change?",
        "heading_level": "h2",
        "content": "Placeholder answer.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "What does it cost?",
        "heading_level": "h2",
        "content": "Placeholder answer.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Which releases support it?",
        "heading_level": "h2",
        "content": "Placeholder answer.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      }
    ]
  },
  {
    "title": "Confidential computing overview",
    "route": "/confidential-computing/overview",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Confidential computing overview",
      "meta_description": "Data in use, kept private.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Data in use, kept private",
        "subtitle": "Placeholder copy for the overview page.",
        "content": "Encryption at rest and in transit leaves a gap. This is about closing it.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "See how",
            "url": "/confidential-computing",
            "appearance": "positive",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "The gap it closes",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "At rest",
            "content": "Placeholder: disks are encrypted."
          },
          {
            "title": "In transit",
            "content": "Placeholder: connections are encrypted."
          },
          {
            "title": "In use",
            "content": "Placeholder: memory, historically, was not."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "How it works",
        "heading_level": "h2",
        "content": "Placeholder prose about hardware-backed trusted execution environments.",
        "layout": "full_width",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      }
    ]
  }
] as const;
