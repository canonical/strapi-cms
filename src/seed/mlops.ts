/**
 * Seed content for the MLOps bubble on canonical.com.
 *
 * Recreations of the live /mlops pages, served under
 * /mlops/v2/ so they sit beside the hand-written originals.
 *
 * Converted from those templates rather than retyped: an h2 with
 * an h3 per item becomes a card row, one with bullets a feature
 * list, one with prose a basic section. The copy is the real copy.
 */

export const MLOPS_PAGES = [
  {
    "title": "Feast feature store",
    "route": "/mlops/v2/feast",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Feast feature store",
      "meta_description": "Enterprise-ready Feast feature store for ML pipelines. Charmed Feast integrates with Kubeflow and simplifies feature management.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Feast feature store",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "image": {
          "url": "https://assets.ubuntu.com/v1/fdfcf6ce-hero.png",
          "width": 1232,
          "height": 514,
          "hi_def": true,
          "loading": "lazy"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "All the features of upstream Feast",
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
        "title": "Trusted, supported, production-ready",
        "heading_level": "h2",
        "content": "Part of the Ubuntu Pro subscription\n\nRegular updates and CVE patches\n\nOptional 24/7 enterprise-grade support with SLAs",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Discover Enterprise Support",
            "url": "https://ubuntu.com/pro",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Operationalized and portable by design",
        "heading_level": "h2",
        "content": "Built as a Juju operator , Charmed Feast brings a new level of simplicity and flexibility to your feature store with easy deployment and scaling.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Deploy with Juju",
            "url": "https://documentation.ubuntu.com/charmed-feast/",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Use Charmed Feast with",
        "is_dark": false,
        "links": [
          {
            "label": "Deploy Jupyter Ui using Charmhub",
            "url": "https://charmhub.io/jupyter-ui",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Learn more about Apache Spark on Kubernetes",
            "url": "/data/spark",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.cta-block"
      },
      {
        "title": "Resources",
        "heading_level": "h2",
        "content": "Guide to MLOps\n\nTake your models to production using open source MLOps platforms.\n\nBuild your machine learning pipeline with Kubeflow\n\nWatch the webinar to learn how to build ML pipelines using Kubeflow.",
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
    "title": "Kubeflow",
    "route": "/mlops/v2/kubeflow",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Kubeflow",
      "meta_description": "Enterprise-ready Charmed Kubeflow, the fully supported MLOps platform for any cloud.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Kubeflow",
        "subtitle": "The fastest way to deploy production-ready Kubeflow, with full support and zero lock-in. Run anywhere, scale effortlessly, and empower your data scientists.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.hero"
      },
      {
        "title": "Predictable pricing for enterprise-grade Kubeflow",
        "heading_level": "h2",
        "content": "10 years security maintenance\n\nOpen source\n\nSimple per node, per year, subscription",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [],
        "__component": "vanilla.section"
      },
      {
        "title": "Scale experiments, effortlessly",
        "heading_level": "h2",
        "content": "Charmed Kubeflow lets you scale from a single-node lab setup to thousands of distributed training jobs. Built on Kubernetes, it offers native horizontal scalability and multi-cloud elasticity without extra complexity.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Run Charmed Kubeflow at scale",
            "url": "https://documentation.ubuntu.com/charmed-kubeflow/how-to/install/",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Optimized for every cloud",
        "heading_level": "h2",
        "content": "Charmed Kubeflow works seamlessly with major cloud Kubernetes services \u2013 including AWS, Azure, and GCP. Deploy with Juju for consistent, declarative operations across environments.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Kubeflow on multi-cloud K8s",
            "url": "https://ubuntu.com/kubernetes",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Your full-stack MLOps platform",
        "heading_level": "h2",
        "content": "Accelerate time to value with a complete, modular MLOps stack. Combine Charmed Kubeflow with Charmed Kubernetes, Ceph, observability tools and more \u2013 all maintained by Canonical.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Explore Canonical MLOps",
            "url": "/mlops",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Learn more about Charmed Kubeflow",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Charmed Kubeflow vs Kubeflow",
            "content": "Key considerations, benefits, the differences from the upstream project and how to get started with one of them."
          },
          {
            "title": "How to deploy Kubeflow on Azure?",
            "content": "This blog explains the environments Charmed Kubeflow can run in and how to deploy it. Learn how to approach deployment based on your specific use case, existing infrastructure, long-term strategy, and level of expertise."
          },
          {
            "title": "A deep dive into Kubeflow pipelines",
            "content": "This blog explores Kubeflow pipelines, use cases, components, benefits, and architecture."
          }
        ],
        "__component": "vanilla.card-row"
      }
    ]
  },
  {
    "title": "MLflow",
    "route": "/mlops/v2/mlflow",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "MLflow",
      "meta_description": "MLflow is an open-source platform used for managing machine learning workflows",
      "no_index": false
    },
    "sections": [
      {
        "title": "MLflow",
        "subtitle": "Charmed MLflow, Canonical's distribution of the upstream project, comes with all the upstream features, including:",
        "content": "Record and query experiments: code, data, config, and results.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Learn more about MLflow",
            "url": "https://ubuntu.com/blog/what-is-mlflow",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "With the peace of mind of a secure and supported solution",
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
        "title": "Deploy easily on any infra, from workstations to public clouds",
        "heading_level": "h2",
        "content": "Run Charmed MLflow on any environment. The machine learning platform is made for everyone \u2013 from enthusiasts who are just getting started to enterprises running workloads at scale.\n\nWhy partner with Canonical for your enterprise AI project",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Deploy Charmed MLflow on any infra",
            "url": "https://documentation.ubuntu.com/charmed-mlflow",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "MLflow services",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Managed services",
            "content": "We manage your MLflow deployments on any cloud, including: automatically deploying, patching, optimizing and upgrading with our open source operator."
          },
          {
            "title": "Enterprise support",
            "content": "We provide 24/7 phone and ticket support for your MLflow deployments on any environment with an Ubuntu Pro + Support subscription ."
          },
          {
            "title": "Long-term security maintenance",
            "content": "We provide long-term security maintenance for Charmed MLflow, as well as the extensive open source libraries used for model training, and other MLOps tools (including TensorFlow, PyTorch, Feast, and more), through Ubuntu Pro. Ubuntu Pro is Canonical\u2019s comprehensive subscription for open source security, support, and compliance. Speed up your AI journey with our consulting services"
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "MLflow resources",
        "heading_level": "h2",
        "content": "Charmed MLflow docs\n\nRead more about Charmed MLflow's capabilities and follow our tutorials.\n\nIntro to MLflow\n\nUnderstand the differences between the upstream project and Canonical's distribution.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Install Charmed MLflow",
            "url": "https://documentation.ubuntu.com/charmed-mlflow",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Contact us",
            "url": "/mlops/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      }
    ]
  },
  {
    "title": "MLOps",
    "route": "/mlops/v2/overview",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "MLOps",
      "meta_description": "The open source MLOps platform that seamlessly integrates open source tooling to cover all stages of the machine learning lifecycle.",
      "no_index": false
    },
    "sections": [
      {
        "title": "MLOps",
        "subtitle": "Move from experimentation to production using a trusted, open source MLOps platform. Take the complexity out of deploying and maintaining your models with automated workflows, security patching, and tooling integrations that span the entire end-to-end machine learning lifecycle.",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Access the MLOps toolkit",
            "url": "https://ubuntu.com/engage/mlops-toolkit",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Get in touch",
            "url": "/mlops/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "image": {
          "url": "https://assets.ubuntu.com/v1/a59f849e-what%20is%20MLOps%20illustration.svg",
          "alt": "Conveyor belt carrying ML models along three stages: easy model deployment, security patching, and automated upgrades and updates.",
          "width": 2464,
          "height": 1027,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "End-to-end open source MLOps",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Charmed Kubeflow",
            "content": "Charmed Kubeflow is the foundation of Canonical MLOps. It is an enterprise-ready platform for deploying, scaling, and managing AI workflows on any cloud."
          },
          {
            "title": "Charmed MLFlow",
            "content": "Charmed MLFlow is our solution for managing the model lifecycle. Track your experiments, package code in a reproducible format, and store and deploy models - all using a lightweight platform that can be deployed on any infrastructure."
          },
          {
            "title": "Charmed Feast",
            "content": "Charmed Feast is an enterprise-grade feature store that enables you to bridge the gap between data engineering and model deployment. Native integration with Charmed Kubeflow ensures a seamless experience."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "What customers say",
        "is_dark": false,
        "links": [
          {
            "label": "Get the full case study",
            "url": "/case-study/esa",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Get the full case study",
            "url": "https://ubuntu.com/engage/machine-learning-media-entertainment",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.cta-block"
      },
      {
        "title": "MLOps services",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "MLOps Consulting",
            "content": "Move faster with Canonical's MLOps consulting services. Our experts can design and deploy your full stack AI environment from the ground up on your substrate of choice."
          },
          {
            "title": "Managed MLOps",
            "content": "Let us run the platform so your team can focus on developing and deploying models. Streamline operational service delivery and offload the design, implementation and management of your MLOps environment."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "Open source MLOps resources",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Data & AI solutions",
            "content": "There's no machine learning without data. Explore our solutions that bridge the gap between data and AI."
          },
          {
            "title": "Guide to MLOps",
            "content": "Learn how to take your models to production using open source MLOps platforms in this whitepaper."
          },
          {
            "title": "What is MLOps?",
            "content": "Read the blog to dig deeper into the fundamental principles of MLOps."
          }
        ],
        "__component": "vanilla.card-row"
      }
    ]
  },
  {
    "title": "Overview",
    "route": "/mlops/v2/what-is-kubeflow",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Overview",
      "meta_description": "What is Kubeflow? An open source MLOps platform for Kubernetes that manages the full machine learning lifecycle.",
      "no_index": false
    },
    "sections": [
      {
        "title": "What is Kubeflow?",
        "subtitle": "Kubeflow is the open source machine learning MLOps platform",
        "content": "Kubeflow enables you to develop and deploy machine learning models at any scale. It is a cloud-native application that runs on any cloud.",
        "layout": "twentyfive_seventyfive",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Try out Charmed Kubeflow",
            "url": "https://documentation.ubuntu.com/charmed-kubeflow/how-to/install/",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Read our MLOps toolkit",
            "url": "https://ubuntu.com/engage/mlops-toolkit",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "image": {
          "url": "https://assets.ubuntu.com/v1/6d72759e-kubeflow-logo.png",
          "alt": "Kubeflow",
          "width": 852,
          "height": 175,
          "hi_def": true,
          "loading": "auto"
        },
        "__component": "vanilla.hero"
      },
      {
        "title": "What's inside Kubeflow?",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Kubeflow dashboard",
            "content": "Central dashboard with multi-user isolation provides a platform for data scientists and engineers to leverage K8s to develop, deploy and monitor their models in production."
          },
          {
            "title": "JupyterLab and VSCode",
            "content": "With Kubeflow users can spin-up Jupyter notebook servers but also VSCode directly from the dashboard, allocating the right storage, CPUs and GPUs."
          },
          {
            "title": "ML libraries & frameworks",
            "content": "Kubeflow is compatible with your choice of data science libraries and frameworks. TensorFlow , PyTorch , MXNet , XGBoost , scikit-learn and more."
          },
          {
            "title": "Kubeflow Pipelines",
            "content": "Automate your ML workflow into pipelines by containerizing steps as pipeline components and defining inputs, outputs, parameters and generated artifacts. Learn more \u203a"
          },
          {
            "title": "Experiments, Runs and Recurring Runs",
            "content": "Experiments, groups of Kubeflow Pipeline 'Runs' and Recurring Runs , allow you to find the right parameters for your model, compare and replicate results."
          },
          {
            "title": "Hyperparameter tuning / AutoML",
            "content": "Kubeflow includes Katib for hyperparameter tuning. Katib runs pipelines with different hyperparameters (e.g. learning rate, # of hidden layers) optimising for the best ML model."
          },
          {
            "title": "KServe for inference serving",
            "content": "KServe is a multi-framework model deployment tool with serverless inferencing, canary roll-outs, pre & post-processing and explainability. Learn more \u203a"
          },
          {
            "title": "The integrations you need",
            "content": "Charmed Kubeflow integrates with MLFlow for model registry, staging, and monitoring in production, Seldon Core for inference serving and Apache Spark for parallel data processing."
          },
          {
            "title": "More...",
            "content": "Save, compare and share generated artifacts - models, images, plots."
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "MLOps at any scale",
        "heading_level": "h2",
        "content": "Enterprise-ready Charmed Kubeflow, the fully supported MLOps platform for any cloud, is validated and certified on high-end AI hardware, such as NVIDIA DGX.\n\nA complete solution for sophisticated data science labs. Upgrades and security updates - all supported in the free, open source distribution.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Get the whitepaper",
            "url": "https://ubuntu.com/engage/run-ai-at-scale",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Why MLOps?",
        "heading_level": "h2",
        "content": "Bringing AI solutions to market can involve many steps: data pre-processing, training, model deployment or inference serving at scale... The list of tasks is complex and keeping them in a set of notebooks or scripts is hard to maintain, share and collaborate on, leading to inefficient processes.\n\nGoogle describes that only about 20% of the effort and code required to bring AI systems to production is the development of ML code, while the remaining is operations. Standardizing ops in your ML workflows can hence greatly decrease time-to-market and costs for your AI solutions.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Read more about MLOps",
            "url": "https://ubuntu.com/blog/what-is-mlops",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Who uses Kubeflow?",
        "heading_level": "h2",
        "content": "Thousands of companies have chosen Kubeflow for their AI/ML stack.\n\nFrom research institutions like CERN, to transport and logistics companies - Uber, Lyft, GoJek - to financial and media industries with Spotify, Bloomberg, Shopify and PayPal.\n\nForward-looking enterprises are using Kubeflow to empower their data scientists.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Read our case study with the University of Tasmania",
            "url": "https://ubuntu.com/engage/ai-ml-casestudy-tasmania/",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Kubeflow resources",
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
        "title": "Get started today",
        "heading_level": "h2",
        "content": "Try-out Kubeflow on your Kubernetes environment. Or on MicroK8s \u2013 Zero-ops Kubernetes with high availability.\n\nDeploy locally on your workstation, cloud VM or on-prem server.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Try Kubeflow on MicroK8s",
            "url": "https://documentation.ubuntu.com/charmed-kubeflow/tutorial/get-started/",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Contact us now",
            "url": "/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      }
    ]
  },
  {
    "title": "Workshop",
    "route": "/mlops/v2/workshop",
    "theme": "default",
    "show_navigation": true,
    "show_footer": true,
    "seo": {
      "meta_title": "Workshop",
      "meta_description": "Accelerate your AI/ML projects with the MLOps workshop hosted by Canonical open source experts.",
      "no_index": false
    },
    "sections": [
      {
        "title": "Workshop",
        "subtitle": "Build your tailored MLOps architecture in just 5 days. Our workshop will help you design AI infrastructure for any use case \u2013 from the data center to the edge. Accelerate and scale your AI/ML initiatives, optimize resource usage and elevate your in-house expertise.",
        "layout": "fifty_fifty",
        "is_dark": false,
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact the team",
            "url": "/mlops/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          },
          {
            "label": "Download the datasheet",
            "url": "https://pages.ubuntu.com/rs/066-EOV-335/images/Datasheet%20for%20MLOps%20workshop.pdf?version=0",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.hero"
      },
      {
        "title": "Why join an MLOps workshop?",
        "highlight_images": true,
        "image_aspect_ratio": "ratio_2_3",
        "cards": [
          {
            "title": "Define your MLOps architecture",
            "content": "We will work with you to build high-level and low-level architecture based on your existing infrastructure for your AI/ML projects, using only open source tooling. You can expect:"
          },
          {
            "title": "Learn from experts in the industry",
            "content": "Spend 5 days on site with Canonical experts who will help upskill your team and solve the most pressing problems related to MLOps and AI/ML."
          },
          {
            "title": "Make the best use of existing infrastructure",
            "content": "Optimize your existing infrastructure to maximize efficiency and performance for your AI/ML workloads. Learn about:"
          }
        ],
        "__component": "vanilla.card-row"
      },
      {
        "title": "MLOps workshop structure",
        "heading_level": "h2",
        "content": "Open source migrations\n\nBuild a migration plan to move your infrastructure to open source solutions to enable a long term strategy.\n\nMLOps architecture design\n\nDiscover infrastructure options, MLOps processes and tools to make informed decisions about your stack.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Contact us to learn more",
            "url": "/mlops/contact-us",
            "appearance": "link",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Meet our experts",
        "heading_level": "h2",
        "content": "Your MLOps workshop is delivered by Canonical's MLOps field engineering team, a team of experts trained to architect, design and deploy AI infrastructure at all scales, across industries.\n\nFrom GenAI use cases to AI sovereign clouds, the team has experience in building solutions in partnership with our customers.",
        "layout": "fifty_fifty",
        "rule": "default",
        "spacing": "default",
        "background": "none",
        "is_split_on_medium": false,
        "links": [
          {
            "label": "Get in touch",
            "url": "/mlops/contact-us",
            "appearance": "default",
            "open_in_new_tab": false,
            "opens_modal": false
          }
        ],
        "__component": "vanilla.section"
      },
      {
        "title": "Learn more",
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
