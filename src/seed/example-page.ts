/**
 * An example page that uses every Vanilla pattern the CMS ships with.
 *
 * Seeded on first boot when SEED_EXAMPLE_PAGE=true, so a fresh checkout
 * has something to look at — and so there is a reference to copy from
 * when building a real page.
 */
export const EXAMPLE_PAGE = {
  title: "Building pages with Vanilla patterns",
  route: "/cms-example",
  theme: "default",
  show_navigation: true,
  show_footer: true,
  seo: {
    meta_description:
      "Every Vanilla Framework pattern available in the CMS, on one page.",
    no_index: true,
  },
  sections: [
    {
      __component: "vanilla.hero",
      title: "Pages, assembled from patterns",
      subtitle:
        "Add, remove and reorder Vanilla Framework patterns to build a page, then give it a route.",
      content:
        "Each block below is a component in the CMS. The website renders it with the matching Vanilla pattern.",
      layout: "fifty_fifty",
      is_dark: false,
      links: [
        {
          label: "Read the Vanilla docs",
          url: "https://vanillaframework.io/docs",
          appearance: "positive",
          open_in_new_tab: true,
        },
        {
          label: "See the components",
          url: "#components",
          appearance: "default",
        },
      ],
    },
    {
      __component: "vanilla.section",
      title: "A section with two columns",
      anchor: "components",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "default",
      background: "none",
      content:
        "The left column carries the heading. Both columns take Markdown, so you get headings, **bold**, `code`, lists and [links](https://ubuntu.com) without writing HTML.",
      aside_content:
        "- Tables, lists and footnotes all work\n- So do images and links\n- Everything is sanitised before it reaches the page",
    },
    {
      __component: "vanilla.feature-list",
      title: "What you can build",
      layout: "fifty_fifty",
      columns: "one",
      is_divided: true,
      items: [
        { text: "Marketing and campaign pages", is_ticked: true },
        { text: "Product overviews", is_ticked: true },
        { text: "Event and webinar pages", is_ticked: true },
        { text: "Anything that is content, not an application", is_ticked: true },
      ],
    },
    {
      __component: "vanilla.card-row",
      title: "Three cards",
      cards: [
        {
          title: "Ubuntu Server",
          content: "The world's most popular Linux for the data centre.",
          link: { label: "Learn more", url: "/server", appearance: "link" },
        },
        {
          title: "Ubuntu Desktop",
          content: "A fast, secure and simple desktop for developers.",
          link: { label: "Learn more", url: "/desktop", appearance: "link" },
        },
        {
          title: "Ubuntu Core",
          content: "A minimal, containerised Ubuntu for embedded devices.",
          link: { label: "Learn more", url: "/core", appearance: "link" },
        },
      ],
    },
    {
      __component: "vanilla.stats",
      title: "In numbers",
      columns: "three",
      items: [
        { value: "20+", label: "years of Ubuntu" },
        { value: "12", label: "years of support with Ubuntu Pro" },
        { value: "36k+", label: "packages secured" },
      ],
    },
    {
      __component: "vanilla.media-object-list",
      title: "Media objects",
      columns: "two",
      items: [
        {
          title: "Security maintenance",
          content: "Patches for the main and universe repositories.",
        },
        {
          title: "Kernel livepatch",
          content: "Apply critical kernel fixes without rebooting.",
        },
      ],
    },
    {
      __component: "vanilla.quote",
      quote:
        "The CMS should get out of the way, and let the design system do the work.",
      citation: "The web team",
      is_large: false,
    },
    {
      __component: "vanilla.accordion",
      title: "Frequently asked questions",
      layout: "fifty_fifty",
      allow_multiple_open: false,
      items: [
        {
          title: "Can I change the route after publishing?",
          content:
            "Yes. The website is asked whether the new route is free before the change is saved.",
          is_expanded: true,
        },
        {
          title: "What happens if a template already exists?",
          content:
            "The template wins, and the CMS refuses the route, so nothing on the site changes by accident.",
          is_expanded: false,
        },
      ],
    },
    {
      __component: "vanilla.tabs",
      title: "Tabs",
      label: "Installation methods",
      items: [
        {
          title: "Snap",
          content: "```\nsudo snap install --classic certbot\n```",
        },
        {
          title: "apt",
          content: "```\nsudo apt install certbot\n```",
        },
      ],
    },
    {
      __component: "vanilla.code-snippet",
      title: "Code snippets",
      width: "fixed",
      blocks: [
        {
          title: "Enable Ubuntu Pro",
          language: "bash",
          content: "sudo pro attach <token>\nsudo pro enable livepatch",
          is_numbered: false,
        },
      ],
    },
    {
      __component: "vanilla.notification",
      status: "information",
      title: "A notification",
      message:
        "Use these sparingly — for a maintenance window or a deprecation, not for marketing copy.",
    },
    {
      __component: "vanilla.separator",
      style: "muted",
      spacing: "default",
    },
    {
      __component: "vanilla.rich-text",
      width: "fixed",
      spacing: "default",
      content:
        "### Rich text\n\nA plain Markdown block, for when no other pattern fits.\n\n| Release | Supported until |\n| --- | --- |\n| 24.04 LTS | 2036 |\n| 22.04 LTS | 2034 |",
    },
    {
      __component: "vanilla.cta-block",
      title: "Ready to build a page?",
      content: "Add a page in the CMS, give it a route, and publish.",
      is_dark: false,
      links: [
        {
          label: "Open the CMS",
          url: "http://localhost:1337/admin",
          appearance: "positive",
        },
        {
          label: "Read the docs",
          url: "https://docs.strapi.io",
          appearance: "default",
          open_in_new_tab: true,
        },
      ],
    },
  ],
};

export default EXAMPLE_PAGE;
