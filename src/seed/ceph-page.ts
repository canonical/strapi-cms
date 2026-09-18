/**
 * Ceph storage on Ubuntu, rebuilt as a CMS page at /ceph-v2.
 *
 * A port of templates/ceph/index.html onto the Vanilla patterns this
 * CMS exposes, so the two can be compared side by side. It lives at
 * /ceph-v2 rather than /ceph because the template still owns that path:
 * the website resolves templates before the CMS, and the route check in
 * the page lifecycles refuses a route it would never be able to serve.
 */

const image = (
  url: string,
  alt: string,
  width: number,
  height: number,
  loading: "lazy" | "eager" | "auto" = "lazy"
) => ({ url, alt, width, height, hi_def: true, loading });

export const CEPH_PAGE = {
  title: "Ceph storage on Ubuntu",
  route: "/ceph-v2",
  theme: "paper",
  show_navigation: true,
  show_footer: true,
  seo: {
    meta_title: "Ceph storage on Ubuntu",
    meta_description:
      "Ceph storage on Ubuntu reduces your costs of running " +
      "software-defined storage clusters at scale on commodity hardware.",
    meta_copydoc:
      "https://docs.google.com/document/d/1gpEjTcdJor2yTGfMz7T_xIfs7BtV6rbBPFYfNZFe52Y/edit",
  },
  sections: [
    {
      __component: "vanilla.hero",
      title: "Ceph storage on Ubuntu",
      content:
        "Canonical Ceph provides a flexible open source storage option " +
        "for OpenStack, Kubernetes or as a stand-alone storage cluster.",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      links: [
        {
          label: "Get in touch",
          url: "/ceph/contact-us",
          appearance: "positive",
          opens_modal: true,
        },
        {
          label: "Learn how Ceph can reduce your storage costs",
          url: "/engage/optimize-cloud-storage-costs",
          appearance: "link",
        },
      ],
      image: image(
        "https://assets.ubuntu.com/v1/c63fd57c-what-is-ceph.png",
        "",
        1800,
        1128,
        "auto"
      ),
    },

    {
      __component: "vanilla.section",
      title: "Production-worthy Ceph storage",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      // In the second column, above the copy — where the template puts
      // it. A standalone embed below the section is a whole row wide,
      // and 16:9 of that is far taller than the live page.
      embed_url: "https://www.youtube.com/embed/kpehQMo7weA",
      embed_title:
        "From 3PB to 20PB: Sanger Institute's Ceph Journey with Canonical",
      content:
        "Designed from the ground up for petabyte-scale deployments, " +
        "Canonical's Ceph solutions include only open source components " +
        "with highly automated operations to drive down the total cost " +
        "of ownership.\n\nIf you do not have the in house expertise to " +
        "operate your own storage infrastructure Canonical Ceph is " +
        "available as a managed service.",
    },
    {
      __component: "vanilla.section",
      title: "Proven success with Ceph storage",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      content:
        "The Wellcome Sanger Institute initially opted for " +
        "self-maintained Ceph storage, but as their capacity needs grew " +
        "from 3 PB to over 20 PB, they turned to Canonical to resolve " +
        "their scaling issues.\n\nWith the help of Canonical support, " +
        "the Institute's latest Ceph rollout decreased from a month to " +
        "just four days.",
      links: [
        {
          label:
            "Learn how Wellcome Sanger achieved a cost-effective Ceph " +
            "infrastructure",
          url: "/engage/wellcome-sanger-ceph-storage",
          appearance: "link",
        },
      ],
    },

    {
      __component: "vanilla.section",
      title: "Ceph storage deployment and operations",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      content:
        "Canonical can help you to design and install your Ceph cluster " +
        "or provide consulting to enable you to run Ceph autonomously. " +
        "Day 2 operations are straightforward with highly automated " +
        "procedures to upgrade and expand clusters, and manage hardware " +
        "replacements. If you prefer to treat your storage as-a-service, " +
        "[we offer Managed Ceph](/ceph/managed) – a Ceph cluster fully " +
        "managed by Canonical.",
    },
    {
      __component: "vanilla.section",
      title: "Benefits of Ceph on Ubuntu",
      heading_level: "h3",
      layout: "fifty_fifty",
      rule: "muted",
      content:
        "The choice is yours as to whether to use your own operational " +
        "framework or leverage the benefits of Canonical Ceph. Each " +
        "Ubuntu LTS release ships with a version of Ceph that is " +
        "supported for up to 10 years. Newer releases of Ceph can be " +
        "installed from the Ubuntu Cloud Archive, allowing flexibility " +
        "to select the right version of Ceph for your " +
        "environment.\n\nTo maximize Ceph upgrade flexibility for " +
        "customers, Ceph versions are regularly released and maintained " +
        "via Ubuntu updates and security repositories, as well as the " +
        "Ubuntu Cloud Archive. This leads to a flexible mix between " +
        "remaining at the forefront of innovation and providing " +
        "long-term support predictability.\n\nWith many global " +
        "enterprises and telco operators running Ceph on Ubuntu, " +
        "organizations are able to combine block, file and object " +
        "storage at scale while tapping into the economic and upstream " +
        "benefits of open source.",
    },

    {
      __component: "vanilla.section",
      title: "More choice, for your infrastructure",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      content:
        "Across all shapes and sizes of infrastructure, Canonical Ceph " +
        "can provide all the benefits of upstream Ceph in easily " +
        "deployable and securely delivered packages.",
    },
    {
      __component: "vanilla.card-row",
      highlight_images: true,
      image_aspect_ratio: "ratio_2_3",
      cards: [
        {
          title: "Ceph for private cloud",
          content:
            "Deploy Ceph alongside OpenStack or Kubernetes to provide " +
            "block, file and object storage to your private cloud.",
          image: image(
            "https://assets.ubuntu.com/v1/a36e134c-private-cloud.png",
            "",
            852,
            1278
          ),
        },
        {
          title: "Ceph as a stand-alone cluster",
          content:
            "Run Ceph on its own to consolidate storage silos into a " +
            "single, scalable platform.",
        },
        {
          title: "Ceph at the edge",
          content:
            "MicroCeph packages Ceph for small-footprint clusters, with " +
            "the same components and the same support.",
        },
      ],
    },

    {
      __component: "vanilla.section",
      title: "Canonical Ceph for best economics in the datacenter",
      layout: "fifty_fifty",
      is_split_on_medium: true,
      content:
        "Canonical Ceph management tooling enables you to manage the " +
        "entire lifecycle of deployment, configuration, and operation of " +
        "a Ceph cluster, no matter its size or complexity. Our tooling " +
        "simplifies both installation automation as well as Day-2 " +
        "operations orchestration, such as monitoring, scaling, upgrades " +
        "and hardware maintenance while remaining interoperable with " +
        "other infrastructure and application management solutions.",
    },

    {
      __component: "vanilla.section",
      title: "Getting started with Ceph on Ubuntu",
      layout: "full_width",
    },
    {
      __component: "vanilla.feature-list",
      title: "Charmed Ceph",
      columns: "two",
      is_divided: true,
      items: [
        { text: "Deploy large-scale complex Ceph clusters in minutes" },
        { text: "Easily upgrade to newer Ceph versions" },
        {
          text:
            "Provide model-driven orchestration for repeatability and " +
            "predictability",
        },
        { text: "RBD, CephFS and RGW support" },
        { text: "NFS and iSCSI support" },
        { text: "Configure nodes consistently" },
        { text: "Replace failing disk drives and retire old hardware" },
      ].map((item) => ({ ...item, is_ticked: true })),
    },

    {
      __component: "vanilla.media-object-list",
      title: "Learn more about Ceph",
      columns: "three",
      items: [
        {
          title: "Ceph for Enterprise",
          content:
            "A single Ceph cluster can address block, file and object " +
            "storage needs, while complementing proprietary and public " +
            "cloud solutions. In this webinar, we review the storage " +
            "challenges faced by enterprises, and explain how Ceph can " +
            "solve many of them.",
          link: { label: "Watch the webinar", url: "/engage", appearance: "link" },
        },
        {
          title: "Introduction to cloud-native storage",
          content:
            "Moving away from hosted container solutions? Storage is a " +
            "critical part of the equation. Learn how to align dynamic " +
            "cloud-native application delivery with persistent storage " +
            "in this whitepaper.",
          link: { label: "Read the whitepaper", url: "/engage", appearance: "link" },
        },
        {
          title: "Cloud storage cost optimization",
          content:
            "Calculating the total cost of ownership of cloud storage " +
            "isn't straightforward, as pricing typically includes " +
            "components beyond the capacity consumed. In this " +
            "whitepaper, we break down the total cost of storing large " +
            "data sets in public clouds.",
          link: { label: "Read the whitepaper", url: "/engage", appearance: "link" },
        },
      ],
    },
  ],
};
