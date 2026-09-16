/**
 * Ubuntu Pro, rebuilt as a CMS page at /pro-v2.
 *
 * A like-for-like port of templates/pro/index.html onto the Vanilla
 * patterns this CMS exposes, so the two can be compared side by side.
 */

const quote = (
  title: string | null,
  text: string,
  citation: { name: string; title?: string; organisation?: string },
  logo: { url: string; alt: string; width: number; height: number }
) => ({
  __component: "vanilla.quote",
  ...(title ? { title } : {}),
  quote: text,
  citation: citation.name,
  citation_title: citation.title ?? "",
  citation_organisation: citation.organisation ?? "",
  size: "small",
  // A quote directly under another sits tighter, as on the live page.
  is_shallow: title === null ? false : true,
  logo: { ...logo, hi_def: true, loading: "lazy" },
});

export const PRO_PAGE = {
  title: "Ubuntu Pro",
  route: "/pro-v2",
  theme: "paper",
  show_navigation: true,
  show_footer: true,
  seo: {
    meta_title: "Ubuntu Pro",
    meta_description:
      "Ubuntu Pro: security patching for 25,000+ packages, kernel Livepatch, FIPS, CIS hardening, and enterprise support.",
    meta_copydoc:
      "https://docs.google.com/document/d/1XidZq045nJDM5vzfB5KJCpH3AqOERvPOeayuqUKfNso/edit",
  },
  sections: [
    {
      __component: "vanilla.hero",
      title: "Ubuntu Pro",
      subtitle:
        "The most comprehensive subscription for open source security and compliance.",
      content: "30-day trial for enterprises. Always free for personal use.",
      layout: "twentyfive_seventyfive",
      is_dark: false,
      links: [
        {
          label: "Talk to an expert",
          url: "/contact-us/form?product=pro",
          appearance: "positive",
        },
        {
          label: "Get Ubuntu Pro now",
          url: "/pro/subscribe",
          appearance: "default",
        },
      ],
    },
    {
      __component: "vanilla.section",
      title: "Why Ubuntu Pro?",
      anchor: "why-ubuntu-pro",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "default",
      background: "none",
      aside_content: [
        "With Ubuntu Pro, you get access to:",
        "",
        "- A trusted open source repository you can build on",
        "- Fast remediation with tested vulnerability fixes",
        "- Auditing, patching automation and management tools to ensure visibility and uptime",
        "- Compliance profiles for the most popular security standards",
        "- Coverage for your OS, infrastructure and application stack, including GCC, PostgreSQL, OpenSSL, Nagios, Rust, PHP, Redis and more.",
        "",
        "Ubuntu Pro extends the life of every Ubuntu LTS from 5 years of standard security maintenance for the Main repository to 10 years for the entire Ubuntu Archive (Main and Universe repositories).",
        "",
        "With the Legacy add-on, this is extended an additional 5 years, giving you a 15 year security maintenance and support commitment.",
        "",
        "Existing Ubuntu LTS systems can be upgraded in-place to Ubuntu Pro without redeployment, streamlining the process across large Ubuntu estates with a single command.",
      ].join("\n"),
      links: [
        {
          label: "Learn why security professionals choose Ubuntu Pro ›",
          url: "/pro/why-pro",
          appearance: "text",
        },
      ],
    },
    quote(
      "Used by professionals",
      "The Telco industry demands high reliability, with many rounds of testing both during product development and before integration into the customer's environment. Using Ubuntu Pro gives us the security, support and control over the product lifecycle that we need as the foundation to build our Metaswitch Clearwater products on.",
      {
        name: "Jon Rowland",
        title: "Principal Group Software Engineering Manager",
        organisation: "Microsoft Azure for Operators",
      },
      {
        url: "https://assets.ubuntu.com/v1/70245349-microsoft_logo.png",
        alt: "Microsoft",
        width: 852,
        height: 205,
      }
    ),
    quote(
      null,
      "For the last decade, Google has partnered with Canonical to promote the adoption of open-source software. By offering Ubuntu Pro on Google Compute Engine, together we help customers enhance the security and compliance for their production workloads.",
      { name: "Derry Cheng", title: "Product Manager", organisation: "for Compute Engine" },
      {
        url: "https://assets.ubuntu.com/v1/3100c850-gcp_logo.png",
        alt: "Google Cloud Platform",
        width: 852,
        height: 203,
      }
    ),
    {
      __component: "vanilla.section",
      title: "How much time is your team spending on security patching?",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "default",
      background: "none",
      aside_content: [
        "Research tells us that 7 in 10 teams spend almost a full day per week applying patches (source: IDC). That's a full day they could be spending on value-creating work.",
        "",
        "Ubuntu Pro helps you offload security maintenance and fulfill regulatory requirements for your open source stack so you can focus on building and running your business.",
      ].join("\n"),
    },
    {
      __component: "vanilla.tiered-list",
      title: "Enterprise features included",
      rule: "default",
      spacing: "default",
      is_description_full_width: false,
      is_list_full_width_on_tablet: false,
      intro:
        "Expanded Security Maintenance (ESM) provides 10 years of vulnerability fixes for critical, high and selected medium vulnerabilities across the whole Ubuntu archive, as defined by Ubuntu Priority. Expand this to 15 years with the Legacy add-on.",
      links: [
        {
          label: "Learn about ESM",
          url: "/security/esm",
          appearance: "positive",
        },
      ],
      items: [
        {
          title: "Kernel Livepatch",
          content:
            "Livepatch offers a rebootless security patching automation to address high and critical kernel vulnerabilities that surface between scheduled maintenance windows. Eliminate unexpected required reboots for machines requiring mission-critical uptime and maximum security.",
          link: {
            label: "Learn about Livepatch \u203a",
            url: "/security/livepatch",
            appearance: "text",
          },
        },
        {
          title: "Compliance and hardening tools",
          content:
            "Ubuntu Pro includes security hardening features to enable easy compliance with common regulatory frameworks including FIPS 140, DISA-STIG, CIS, FedRAMP, CMMC, PCI-DSS and Cyber Essentials.",
          link: {
            label: "Learn about supported security standards \u203a",
            url: "/security/security-standards",
            appearance: "text",
          },
        },
        {
          title: "Centralized estate management",
          content:
            "Access to Landscape enables centralized administration for large Ubuntu estates. Enable management at scale with staggered updates, asset inventory, hardening, and audit functions for data centers, workstations, and IoT devices.",
          link: {
            label: "Learn about Landscape \u203a",
            url: "/landscape",
            appearance: "text",
          },
        },
        {
          title: "Minimal, OCI-compliant containers",
          content:
            "Chiseled images cut footprint and quicken start-up, while Ubuntu Pro delivers CVE fixes and support for production grade security. Additionally with Container Build Service, Canonical offers custom container design and maintenance (with an extra fee).",
          link: {
            label: "Learn more about our container offering \u203a",
            url: "/containers",
            appearance: "text",
          },
        },
      ],
    },
    quote(
      "Used by professionals",
      "Transformative innovations such as AI and deep learning are being put to work to unlock new levels of business automation. With the introduction of Ubuntu Pro, enterprises will benefit from better security, support and long-term maintenance for thousands of open source libraries that are at the core of modern AI and data science workflows.",
      { name: "Justin Boitano", title: "Vice president", organisation: "of Enterprise Computing" },
      {
        url: "https://assets.ubuntu.com/v1/d77e6fb4-nvidia_logo.png",
        alt: "Nvidia",
        width: 852,
        height: 179,
      }
    ),
    quote(
      null,
      "Enterprises need modular, cloud-native application platforms that accelerate how they build, run, and manage their applications without compromising on their compliance, security, or support requirements. VMware is thrilled to partner with Canonical with their field-proven expertise in securing and supporting open-source. By offering Ubuntu Pro with VMware Tanzu, we can provide customers with a hardened, better, secure and enterprise-grade application environment that is as friendly to their developers as it is to their CISO.",
      { name: "Ajay Patel", title: "GM and SVP", organisation: "Modern Apps & Cloud Management Business" },
      {
        url: "https://assets.ubuntu.com/v1/e2fa868e-vmware_logo.png",
        alt: "VMware",
        width: 852,
        height: 170,
      }
    ),
    {
      __component: "vanilla.section",
      title: "Public cloud instances",
      anchor: "public-cloud",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "shallow",
      background: "none",
      aside_content: [
        "Ubuntu Pro is fully integrated with leading public clouds, allowing you to activate advanced security and compliance features directly through cloud marketplaces, with pricing that scales predictably with your cloud usage against existing spend commitments.",
        "",
        "This seamless integration means you can benefit from enterprise-grade security, compliance, and support without changing your existing cloud workflows and you will get billed on your existing bill by your current vendor.",
      ].join("\n"),
      links: [
        {
          label: "Read about Ubuntu on Public Clouds",
          url: "/cloud/public-cloud",
          appearance: "default",
        },
      ],
    },
    {
      __component: "vanilla.card-row",
      highlight_images: false,
      image_aspect_ratio: "ratio_16_9",
      cards: [
        {
          title: "AWS",
          image: {
            url: "https://assets.ubuntu.com/v1/dcaf2f49-aws_linked_logo.png",
            alt: "AWS",
            width: 852,
            height: 480,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label:
              "Launch new Ubuntu Pro instances on the AWS Marketplace ›",
            url: "https://aws.amazon.com/marketplace/search/results?searchTerms=ubuntu+pro+ec2&CREATOR=e6a5002c-6dd0-4d1e-8196-0a1d1857229b&filters=CREATOR",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
        {
          title: "Azure",
          image: {
            url: "https://assets.ubuntu.com/v1/3794a576-azure_linked_logo.png",
            alt: "Azure",
            width: 852,
            height: 480,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label:
              "Launch new Ubuntu Pro instances on the Azure Marketplace ›",
            url: "https://marketplace.microsoft.com/en-us/marketplace/apps?search=ubuntu%20pro%20canonical&page=1",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
        {
          title: "Google Cloud",
          image: {
            url: "https://assets.ubuntu.com/v1/def7402a-gcp_linked_logo.png",
            alt: "Google Cloud",
            width: 852,
            height: 484,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label:
              "Launch new Ubuntu Pro instances on the Google Compute Engine ›",
            url: "https://console.cloud.google.com/marketplace/browse?q=ubuntu%20pro%20LTS%20canonical%20group&pli=1",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
      ],
    },
    quote(
      "Used by professionals",
      "Tenable and Canonical collaborate to provide timely, accurate and actionable vulnerability alerts. Ubuntu Pro offers security patch assurance for a broad spectrum of open-source software. Together, we give customers a foundation for trustworthy open source.",
      { name: "Robert Huber", title: "Chief Security Officer" },
      {
        url: "https://assets.ubuntu.com/v1/ad9fb473-tenable_logo.png",
        alt: "Tenable",
        width: 852,
        height: 220,
      }
    ),
    quote(
      null,
      "FIPS 140-2 certified Ubuntu images on AWS fulfil our FedRAMP compliance requirements. With enterprise-grade Ubuntu Pro support backed by Canonical's 10-year security maintenance commitment, we provide critical development infrastructure for some of the world's most famous brands.",
      { name: "Patrick Kaeding", title: "Security Engineer" },
      {
        url: "https://assets.ubuntu.com/v1/a3a852d1-launchdarkly_logo.png",
        alt: "LaunchDarkly",
        width: 852,
        height: 209,
      }
    ),
    {
      __component: "vanilla.section",
      title: "So much more than just the OS",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "shallow",
      background: "none",
      aside_content:
        "Ubuntu Pro covers all aspects of open source infrastructure and applications, providing streamlined security, compliance, hardening, automation, and support for your full stack.",
    },
    {
      __component: "vanilla.rich-text",
      width: "fixed",
      spacing: "default",
      content: [
        "| Category | Example applications and toolchains covered by Ubuntu Pro |",
        "| --- | --- |",
        "| Toolchains and frameworks | Python, Rust, Go, C/C++ <br> [Explore toolchains ›](/toolchains) |",
        "| Data management and processing | Apache Cassandra, Apache Kafka, Apache Spark, etcd, MongoDB, OpenSearch, PostgreSQL, Redis, Valkey <br> [Browse data solutions ›](https://canonical.com/data) |",
        "| AI/ML & data science | Kubeflow, MLFlow, Feast <br> [Discover modular MLOps tools ›](/ai/mlops) |",
        "| Infrastructure & orchestration | OpenStack, Kubernetes, MicroCloud, MAAS, Ceph storage <br> [Get to know our infrastructure portfolio ›](https://canonical.com/solutions/infrastructure) |",
        "| Observability | Grafana, Prometheus, Graylog <br> [Learn about our observability portfolio ›](https://canonical.com/observability) |",
        "| Centralized management | Landscape <br> [Learn more about Landscape ›](/landscape) |",
      ].join("\n"),
    },
    {
      __component: "vanilla.section",
      title: "Get expert help with Ubuntu Pro + Support",
      heading_level: "h2",
      layout: "fifty_fifty",
      rule: "default",
      spacing: "default",
      background: "none",
      aside_content:
        "Complement Ubuntu Pro's security maintenance with 24/7 support from open source experts. Ubuntu Pro + Support is an additional tier that provides break fix and bug fix support for your infrastructure and applications, ensuring business continuity and peace of mind.",
      links: [
        {
          label: "Learn more about phone and ticket support ›",
          url: "/support",
          appearance: "text",
        },
      ],
    },
    {
      __component: "vanilla.card-row",
      title: "Get started today",
      highlight_images: true,
      image_aspect_ratio: "ratio_2_3",
      cards: [
        {
          title: "Available for private, public, or hybrid clouds",
          content: "Try Ubuntu Pro for 30 days to find out what it can do for you.",
          image: {
            url: "https://assets.ubuntu.com/v1/987967b2-available_for_private.png",
            alt: "",
            width: 852,
            height: 1279,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label: "Learn about our free trial ›",
            url: "/pro/free-trial",
            appearance: "text",
          },
        },
        {
          title: "Embedded devices",
          content:
            "Easily manage all your package updates and guarantee security and compliance for your IoT fleet.",
          image: {
            url: "https://assets.ubuntu.com/v1/54b33af9-embedded_devices.png",
            alt: "",
            width: 852,
            height: 1279,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label: "Discover Ubuntu Pro for Devices ›",
            url: "/pro/devices",
            appearance: "text",
          },
        },
        {
          title: "Education, research and academia",
          content:
            "Canonical offers Ubuntu Pro at a discount for approved institutions, such as schools, research and academia.",
          image: {
            url: "https://assets.ubuntu.com/v1/0274126b-education_research.png",
            alt: "",
            width: 852,
            height: 1279,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label: "Contact us to learn more ›",
            url: "/contact-us/form?product=pro",
            appearance: "text",
          },
        },
        {
          title: "Personal use",
          content:
            "Ubuntu Pro is and always will be free for personal use on up to 5 physical machines, or 50 machines for [official Ubuntu Community members](https://wiki.ubuntu.com/Membership).",
          image: {
            url: "https://assets.ubuntu.com/v1/a5677e3b-personal_use.png",
            alt: "",
            width: 852,
            height: 1279,
            hi_def: true,
            loading: "lazy",
          },
          link: {
            label: "Get started today ›",
            url: "/pro/subscribe",
            appearance: "text",
          },
        },
      ],
    },
    quote(
      "Used by professionals",
      "Ubuntu Pro enables our engineering teams to focus on delivering industry-leading products and services to Acquia customers. Canonical's transparency and patching expedience give me peace of mind that we are providing the most secure and compelling solutions to power innovative digital experiences.",
      { name: "Robert Former", title: "Chief Information Security Officer" },
      {
        url: "https://assets.ubuntu.com/v1/ae29b16e-acquia_logo.png",
        alt: "Acquia",
        width: 852,
        height: 175,
      }
    ),
    quote(
      null,
      "I manage my own compute cluster leveraging MAAS and other Canonical tools to support my research. The open-source security patches delivered through Ubuntu Pro give my team peace of mind and ensure my servers are secure. Canonical is continuously delivering timely CVE patches covering a broad portfolio of open-source applications for the entire ten-year lifetime of an Ubuntu LTS. This brings much needed stability and compliance.",
      { name: "David A Gutman", title: "MD PhD", organisation: "Associate Professor of Pathology" },
      {
        url: "https://assets.ubuntu.com/v1/591b7338-emory_logo.png",
        alt: "Emory",
        width: 852,
        height: 193,
      }
    ),
    {
      __component: "vanilla.divided-list",
      title: "Further reading",
      rule: "default",
      spacing: "default",
      is_split_on_medium: true,
      items: [
        {
          title: "The state of software supply chains research",
          content:
            "Research from Canonical and IDC shows 70% of IT teams spend more than 6 hours per week on security patching.",
          link: {
            label:
              "How leaders drive resilience in their software supply chain \u203a",
            url: "/engage/2025-state-of-software-supply-chain",
            appearance: "text",
          },
        },
        {
          title:
            "Lucid Software meet FedRAMP compliance for government contracts",
          content:
            "Lucid wanted to offer its Visual Collaboration Suite to Federal and Government organizations, but this required meeting FedRAMP compliance. To solve this challenge, Lucid accessed a FIPS-compliant Ubuntu image for AWS by adopting Ubuntu Pro through the AWS marketplace, allowing them access to all the FIPS 140-2 certified packages and auditing tools they would need.",
          link: {
            label:
              "Learn how Lucid met FedRAMP compliance through Ubuntu Pro \u203a",
            url: "https://canonical.com/case-study/lucid-aws-fedramp-compliance-case-study",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
        {
          title:
            "Large games publisher secures code dependencies and avoids costly migration",
          content:
            "A leading game developer chose Ubuntu Pro to secure its mission-critical code for its gaming titles. Ubuntu Pro helped the company to avoid a costly, effort-intensive migration to upgrade to more recent versions, an effort that would have taken their teams 6 to 8 months to complete.",
          link: {
            label:
              "Find out how Ubuntu Pro brought time and stability to this major publisher \u203a",
            url: "https://canonical.com/case-study/ubuntu-pro-support-for-games-developer",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
        {
          title:
            "Airlock Digital boosts operational performance on Azure by 30%",
          content:
            "Faced with the looming End of Life (EoL) for CentOS 7, Airlock Digital needed to find a new OS to drive their application control software. By migrating to Ubuntu 24.04 LTS for Azure, Airlock Digital was able to continue stable operations and meet stricter security requirements, with up to 40% improvements in performance and operational cost savings.",
          link: {
            label:
              "Learn how Ubuntu Pro brought security and efficiency to Airlock Digital \u203a",
            url: "https://canonical.com/case-study/airlock-digital-ubuntu-pro-azure-case-study",
            appearance: "text",
            open_in_new_tab: true,
          },
        },
      ],
    },
    {
      __component: "vanilla.cta-block",
      title: "Want more information?",
      content:
        "The Ubuntu Pro FAQ covers licensing, machine counts, supported releases and what happens at the end of a trial.",
      is_dark: false,
      links: [
        {
          label: "Browse our FAQ ›",
          url: "https://discourse.ubuntu.com/t/ubuntu-pro-faq/34042",
          appearance: "default",
          open_in_new_tab: true,
        },
      ],
    },
  ],
};

export default PRO_PAGE;
