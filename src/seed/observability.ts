/**
 * Seed content for the Observability bubble on canonical.com.
 *
 * Recreations of the live /observability pages, served under
 * /observability/v2/ so they sit beside the hand-written originals.
 *
 * Converted from those templates rather than retyped: an h2 with
 * an h3 per item becomes a card row, one with bullets a feature
 * list, one with prose a basic section. The copy is the real copy.
 */

export const OBSERVABILITY_PAGES = [
  {
    "title": "Managed services",
    "route": "/observability/v2/managed",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Managed services",
      "meta_description": "Managed observability from Canonical: fully operated monitoring, logging, and alerting on any cloud.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Managed services",
        "subtitle": "Uptime for monitoring tools is quintessential for your business. Without reliable monitoring tools, you cannot know what else is not working right. 81% of CIOs are planning to increase their observability budgets, you could be using yours more efficiently.",
        "content": "Focus on driving your unique business, and we will run the best-in-class open source monitoring tools you need for the observability of your applications.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us",
            "url": "/observability/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Read the CIO guide to managed services",
            "url": "https://ubuntu.com/engage/managed-services-overcoming-cio-challenges-2021",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "Cloud-native applications need cloud-native observability",
        "heading_level": "h2",
        "content": "One practitioner out of five thinks that observability is a key challenge for cloud native environments. One in two practitioners says that lack of specialized skills is the worst inhibitor to their cloud journey. With today\u2019s many components of the cloud native ecosystem, engineers spend a lot of time and effort setting up and maintaining their monitoring tools. Let\u2019s change that.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Never miss another outage",
        "heading_level": "h2",
        "content": "Your monitoring systems must be up and running to tell you what is not. The availability of your business applications is effectively capped by the availability of the systems monitoring them. Get the best OSS monitoring tools run with spectacular uptime for you, by Canonical.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us",
            "url": "/observability/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Key features",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "99.9% uptime",
            "content": "Guaranteed 99.9% production-grade SLAs and best practice solution design. Have your monitoring tools managed by technology-specific experts."
          },
          {
            "title": "24/7 monitoring",
            "content": "Active management and break/fix response by Canonical engineers"
          },
          {
            "title": "High availability",
            "content": "Fault-tolerant and ready for real-world challenges. Your monitoring tools will be there for you when you need them."
          },
          {
            "title": "Security first",
            "content": "Industry-wide security best practices and compliance certifications to keep your cloud secure at all times."
          },
          {
            "title": "Flexible pricing",
            "content": "Transparent and predictable pricing to suit your needs and help you grow your cloud with predictable costs."
          },
          {
            "title": "No lock-in",
            "content": "Build a flexible and agnostic cloud with no lock-in and leverage a simplified open-source approach. We give you the keys when you are ready to drive."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "Reliable monitoring tools you can count on",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "HA-ready Prometheus and AlertManager instances"
          },
          {
            "title": "Transparency with dynamic dashboards"
          },
          {
            "title": "Large scale log analytics"
          },
          {
            "title": "Active management of time-series database, storage"
          },
          {
            "title": "Assured fast queries for big data"
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "Multi-cloud ready",
        "heading_level": "h2",
        "content": "We manage your monitoring tools anywhere for you. Whether you are running your workloads across multiple clouds or might need to leverage a multi-cloud environment in the future, we can easily scale our managed service to adapt to your IT strategy.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Powerful monitoring, simple and predictable price, cost-efficient",
        "heading_level": "h2",
        "content": "All prices are dependent on current cloud architecture and requirements.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "*",
            "url": "https://ubuntu.com/managed/apps",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Can't find what you're looking for?",
        "heading_level": "h2",
        "content": "Our Managed Monitoring portfolio is constantly evolving and expanding.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us about your unique requirements",
            "url": "/observability/contact-us",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      }
    ]
  },
  {
    "title": "Observability",
    "route": "/observability/v2/overview",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Observability",
      "meta_description": "Enterprise-class open source observability with long-term support for Prometheus, Alertmanager, Grafana and more.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Observability",
        "subtitle": "Metrics, distributed traces, profiles, logs, dashboards, and alerts. Always know how well your applications are running in the Cloud, in containers, on virtual machines, or bare metal. Canonical offers security and support for the best- in- class open source monitoring tools and dashboards, and can also run these tools for you on private and public clouds. With the operational experience of industry experts encoded into the stack, you can rest assured that when something happens, you\u2019ll know.",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us",
            "url": "/observability/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Learn more about observability",
            "url": "/observability/what-is-observability",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "image": {
          "url": "https://assets.ubuntu.com/v1/0678347e-hero-img.png",
          "width": 2464,
          "height": 1028,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "Reliable monitoring tools you can count on",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Collection"
          },
          {
            "title": "Ingestion and storage"
          },
          {
            "title": "Dashboards and visualization"
          },
          {
            "title": "Alerting"
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "You focus on your business, we run the monitoring tools for you",
        "heading_level": "h2",
        "content": "Your monitoring tools and monitoring dashboards, run reliably and efficiently by Canonical, wherever your applications are. Keep your software observable, without the added effort.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Learn more about managed services",
            "url": "/observability/managed",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Join our community of Ubuntu and Juju users",
            "url": "https://discourse.charmhub.io/",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      }
    ]
  },
  {
    "title": "What is observability?",
    "route": "/observability/v2/what-is-observability",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "What is observability?",
      "meta_description": "What is observability? Monitoring, logging, and tracing explained, with open source tools for cloud infrastructure.",
      "no_index": false
    },
    "sections": [
      {
        "title": "What is observability?",
        "subtitle": "Your software system is observable when the telemetry you collect and the way you process it enables you to know and investigate in a timely fashion how your software system is performing, what issues are occurring and what their impact is.",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "image": {
          "url": "https://assets.ubuntu.com/v1/3f94c289-hero.png",
          "width": 2464,
          "height": 1027,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "Observability vs. monitoring",
        "heading_level": "h2",
        "content": "Rather, observability through monitoring\n\nThe term \u201cmonitoring\u201d is sometimes used to denote the collection and processing of metrics, and especially timeseries. Instead, we define monitoring more generally as the act and practice of collecting and processing useful telemetry to gain insight in the behavior of a system.\n\nIn the current practice of software, and especially in distributed systems and cloud-native software, monitoring is the commonplace means of achieving observability. Tools like Prometheus, OpenTelemetry, Jaeger, Elasticsearch or Graylog document the relevant workings of software systems by collecting and processing various telemetry types, such as metrics, distributed traces and logs.\n\nRead our \u201cObservability vs. monitoring debate: An irreverent view\u201d blog post for an in-depth look at the debate around \u201cobservability vs. monitoring\u201d.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Monitoring and telemetry types",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Metrics",
            "content": "Metrics are sets of related measurements of attributes of systems. In the scope of monitoring, usually metrics are collected as time series data with a numerical value (that is, numbers associated with timestamps), like how many requests have been served with a certain status code over the last minute. Besides numerical timeseries, boolean timeseries are also nowadays commonplace, like \"is the service X up or not\", as well as others with string-like values to represent, for example, \"the value of configuration X at time Y.\""
          },
          {
            "title": "Logs",
            "content": "Logs, structured (usually as JSON objects) or unstructured (as plain text following some pattern), are time-stamped entries that document the occurrence of an event like \"the following error was caught\u201d or \"that payment process has been completed.\u201d"
          },
          {
            "title": "Distributed traces",
            "content": "Distributed traces document what work is done by various systems to process specific requests, like serving a Web page or executing a batch job. Nowadays, most distributed traces are modeled as a tree of spans. Spans are similar to structured logs, each describing some processing like \"Serving request XYZ\" or \"Querying database 123\", have a duration that reports how long it took to perform the processing, and have hierarchical relations to other spans in the form of child-parent relations. Usually, multiple systems contribute spans to one distributed trace, ranging from the API servers to data"
          },
          {
            "title": "Production profiling",
            "content": "Production profiling identifies hot spots of resource consumption by continuously sampling, with limited performance overhead, which parts of your application consume CPU cycles, memory and, depending on the runtime, the amount of wait time, or asynchronous wait. Production profiling is usually very useful in getting you started when troubleshooting latency and memory usage spikes in the absence of more detailed telemetry. The \"production\" reference is due to the tradeoffs in the design of the profiler to optimize for minimal overhead, as opposed to profilers used in development that tend to o"
          },
          {
            "title": "Real user monitoring",
            "content": "Real user monitoring is about collecting telemetry about user sessions occurring via interfaces like web pages, mobile applications and sometimes IoT devices; real user monitoring is closely related with distributed tracing, in which a user session is correlated with one or more distributed traces, each describing, for example, how one asset or XHR request is served to the user interface."
          },
          {
            "title": "Synthetic monitoring",
            "content": "Synthetic monitoring checks are continuous test systems, mostly production ones, to ensure that particular APIs or even entire user flows in UIs, like a checkout process, work as intended; in other words, synthetic monitoring checks are smoke tests for APIs and UIs."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "Telemetry correlation for deeper insights",
        "heading_level": "h2",
        "content": "Making the most out of your metrics, logs, distributed traces and more The various telemetry types provide you with more insight when they are correlated with one another.\n\nFor example, Prometheus exemplars allow you to tag metrics with some sample distributed trace identifiers, so that you can drill down into some of the traces that affected specific metrics.\n\nAnother commonplace correlation of telemetry is adding the trace context identifier to the metadata of logs, so that you can go from viewing a single log to seeing the entire execution flow across all components and services involved in an event.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Telemetry context",
        "heading_level": "h2",
        "content": "An often underrated aspect of telemetry is its context; that is, which system is the telemetry coming from, where is that system running and, by extension, what is the relation (or lack thereof) between this piece of telemetry and others. You could think of this as correlating telemetry with the topology of the monitored systems.\n\nTelemetry context is increasingly encoded via tagging: adding consistent, curated tags to timeseries metrics, logs, distributed traces and so on, so that one can filter all the available telemetry for that generated by a specific set of machines, processes or other system components in a specific time interval.\n\nAnother important function of telemetry context is to avoid confusion or outright mistakes when processing similar telemetry from unrelated deployments. For example, most alerting rules one may want to define for production databases should focus on specific clusters in specific regions, rather than \u201calert me when the 95th percentile of CPU usage across all my MySQL instances is above a threshold\u201d.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Controllability: observability in action",
        "heading_level": "h2",
        "content": "The forgotten twin to observability\n\nThe concept of observability originates in the field of modern control system theory, and its formulation has well withstood the test of time. And it was not a standalone concept either. Rather, observability had a twin concept, called controllability, which can be roughly defined as: \"the property of a system to regulate itself and related systems to reliably produce the correct outputs given the provided inputs.\"\n\nNowadays, controllability is not a term many software engineers use daily, but its essence is embodied, for example, by operators implemented with Juju or other frameworks, which steer the software they operate and the infrastructure underneath to provide seamless configuration management and achieve scalability, reliability and graceful degradation.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Learn more about model-driven operations",
            "url": "/blog/tag/model-driven-operations",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Ready to make your applications observable?",
        "heading_level": "h2",
        "content": "Canonical can support your open source observability stack with security fixes and LTS support, as well as run your best-of-breed, open source monitoring tools reliably and at scale.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "More about open source enterprise observability",
            "url": "/observability",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      }
    ]
  }
] as const;
