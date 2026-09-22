/**
 * Seed content for the Confidential computing bubble on ubuntu.com.
 *
 * Recreations of the live /confidential-computing pages, served under
 * /confidential-computing/v2/ so they sit beside the hand-written originals.
 *
 * Converted from those templates rather than retyped: an h2 with
 * an h3 per item becomes a card row, one with bullets a feature
 * list, one with prose a basic section. The copy is the real copy.
 */

export const CONFIDENTIAL_COMPUTING_PAGES = [
  {
    "title": "Ubuntu for confidential AI",
    "route": "/confidential-computing/v2/ai",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Ubuntu for confidential AI",
      "meta_description": "Protect the confidentiality and integrity of your AI workloads at run-time across public and private clouds.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Ubuntu for confidential AI",
        "subtitle": "Protect the confidentiality and integrity of your AI workloads at run-time across public and private clouds.",
        "layout": "stacked",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us",
            "url": "/contact-us",
            "appearance": "positive",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "image": {
          "url": "https://assets.ubuntu.com/v1/3ff12e71-Image.png",
          "width": 1232,
          "height": 526,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "Why you need Ubuntu for confidential AI",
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
        "title": "How confidential AI works",
        "heading_level": "h2",
        "content": "Confidential AI is made possible thanks to confidential computing. Unlike traditional VMs, where you have to trust that the host software is also secure, confidential VMs shrink the trust boundary to the workload itself and the platform's hardware.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "The three parts",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "CPU-based confidential computing",
            "content": "Ubuntu confidential VMs protect your workload's computation while in the CPU, using hardware encryption engines to keep your data encrypted in system memory."
          },
          {
            "title": "GPU-based confidential computing",
            "content": "NVIDIA H100 Tensor Core GPUs protect the confidentiality and integrity of the workload's computation within the GPU, using built-in firewalls."
          },
          {
            "title": "Securely integrated CPU-GPU solution",
            "content": "The CPU-GPU communication is encrypted, and a strong cryptographic guarantee is available for all remote parties to remotely attest the security claims of the platform."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "Confidential AI with Ubuntu and Nvidia H100 GPUs",
        "heading_level": "h2",
        "content": "Enterprises using machine learning in the cloud are concerned about the security of their data and the protection of their models. Industry regulations often prevent sharing data.\n\nTo address these challenges on Azure, confidential AI is available with Ubuntu confidential VMs using AMD 4th Gen EPYC processors with SEV-SNP, alongside NVIDIA H100 GPUs.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Get started with confidential AI on Azure with Ubuntu",
            "url": "/contact-us",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Run Confidential AI Workloads on NVIDIA\u00ae H100 Tensor",
        "heading_level": "h2",
        "content": "Building on our prior implementation of confidential computing with Intel\u00ae TDX, we are pleased to announce the latest tech preview release for Ubuntu Plucky 25.04.\n\nWith this release, all AI workloads making use of the NVIDIA\u00ae H100 GPUs from inside a TD (TDX virtual machine) can now benefit from end-to-end confidentiality protection.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Visit our GitHub repository for more information",
            "url": "https://github.com/canonical/tdx",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Deploy confidential computing on your private cloud with Ubuntu and Intel TDX",
        "heading_level": "h2",
        "content": "Your on-premises servers are vulnerable to insiders' attacks, and they run the same privileged system software found in the public cloud, so they are susceptible to the same threats.\n\nTo help you enable confidential computing within your private cloud, Canonical offers a tech preview of Intel TDX on Ubuntu 24.04, providing the base host OS and guest components.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Deploy Intel TDX with Ubuntu 24.04 today",
            "url": "https://github.com/canonical/tdx",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Learn more about confidential computing",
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
        "title": "Contact us to discuss your use case",
        "content": "Talk to us about protecting your AI workloads at run-time.",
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
    "title": "Confidential Computing",
    "route": "/confidential-computing/v2/overview",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Confidential Computing",
      "meta_description": "Protect data in use with confidential computing on Ubuntu. Build privacy-enhancing technology for sensitive workloads.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Confidential Computing",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us to learn more",
            "url": "/contact-us",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "image": {
          "url": "https://assets.ubuntu.com/v1/cf1e2ddb-datacenter-wide-crop.jpeg",
          "width": 1662,
          "height": 1240,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "What is confidential computing?",
        "heading_level": "h2",
        "content": "Confidential computing is a new security technique that protects virtual machine workloads from unauthorized access by keeping data encrypted while in system memory. This encryption shields sensitive code and data at runtime from privileged system software and other VMs by operating within a hardware-protected Trusted Execution Environment.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Learn more about confidential computing",
            "url": "/blog/what-is-confidential-computing-a-high-level-explanation-for-cisos",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Benefits of Ubuntu for confidential computing",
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
        "title": "AMD SEV SNP is available for both the host and guest",
        "heading_level": "h2",
        "content": "Ubuntu now supports AMD SEV-SNP on virtualization hosts, thanks to its kernel 6.14 and QEMU 9.2. This will be key to enable enterprises to deploy confidential VMs in on-premise data centers using Ubuntu as both the host and guest operating system.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Intel TDX is available on Ubuntu for both the host and guest",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Private preview available on Ubuntu 25.04",
            "content": "Canonical\u2019s strategic partnership with Intel gives you a customized Ubuntu build for Intel\u00aeTDX, incorporating all the latest necessary end-to-end host-to-guest patches available, even before they make it upstream."
          },
          {
            "title": "Host side",
            "content": "We support a 6.8 kernel, derived from the 25.04 generic kernel, and offer essential user space components accessible through PPAs or QEMU 9.0. We also offer a set of user-friendly scripts to simplify the creation of confidential environments with just a few commands."
          },
          {
            "title": "Guest side",
            "content": "We support a comprehensive package, featuring a 6.8 kernel, Shim, Grub, and TDVF, which serves as an in-guest VM firmware."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "How confidential VMs work",
        "heading_level": "h2",
        "content": "Confidential VMs introduce a new trust boundary which only includes the software running within, and the platform\u2019s hardware. All other software outside is no longer part of your trusted computing base. To provide such strong security guarantees, confidential computing relies on two main primitives:",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Launch enterprise-grade confidential VMs on all major public clouds",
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
        "title": "How to map security primitives to attacker capabilities",
        "heading_level": "h2",
        "content": "Uncover the details of Ubuntu\u2019s security solutions and learn how to tailor them to your environment. Equip yourself with the tools to protect your data and stay one step ahead of evolving threats.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Download the Security in Depth Whitepaper here",
            "url": "/engage/security-in-depth",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Use Ubuntu Pro to further harden your confidential VMs",
        "heading_level": "h2",
        "content": "While confidential VMs safeguard your workload from external threats, internal vulnerabilities within their boundaries can still pose risks. This is where Ubuntu Pro proves invaluable, ensuring your guest CVM software stack is continuously patched and up-to-date with up to 15 years of timely patches for vulnerabilities. Ubuntu Pro has been widely used to enable easy compliance with common regulatory frameworks including FIPS 140, DISA-STIG, CIS, FedRAMP, CMMC, PCI-DSS, Cyber Essentials, and more.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Learn more about Ubuntu Pro",
            "url": "/pro",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "A solid foundation of your zero trust strategy",
        "heading_level": "h2",
        "content": "With confidential computing, you can remove the privileged systems software from your trusted computing base, reduce your attack surface, and get a remotely verifiable cryptographic guarantee before trusting any platform with your data.\n\nLearn more about zero trust and confidential computing \u203a",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Confidential computing in your private data center",
        "heading_level": "h2",
        "content": "Combine good data governance practices with the latest advances in privacy-enhancing computation. Use confidential computing to protect the confidentiality and integrity of the sensitive data hosted on your on-premises servers, using hardware-rooted primitives beyond traditional measures.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Get a free trial for Ubuntu Pro",
            "url": "/pro/subscribe",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Why use confidential VMs in your private datacenter?",
            "url": "https://canonical.com/blog/why-do-you-also-need-confidential-computing-for-your-private-datacenter",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Learn more about confidential computing",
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
      }
    ]
  }
] as const;
