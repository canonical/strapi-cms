import type { Schema, Struct } from '@strapi/strapi';

export interface SharedAccordionItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_accordion_items';
  info: {
    description: 'A single expandable panel';
    displayName: 'Accordion item';
    icon: 'chevronDown';
  };
  attributes: {
    content: Schema.Attribute.RichText & Schema.Attribute.Required;
    is_expanded: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedCard extends Struct.ComponentSchema {
  collectionName: 'components_shared_cards';
  info: {
    description: 'A single card, media object or column of content';
    displayName: 'Card';
    icon: 'layer';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    image: Schema.Attribute.Component<'shared.image', false>;
    link: Schema.Attribute.Component<'shared.link', false>;
    subtitle: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SharedCodeBlock extends Struct.ComponentSchema {
  collectionName: 'components_shared_code_blocks';
  info: {
    description: 'One block inside a code snippet';
    displayName: 'Code block';
    icon: 'code';
  };
  attributes: {
    content: Schema.Attribute.Text & Schema.Attribute.Required;
    is_numbered: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    is_wrapped: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    language: Schema.Attribute.String & Schema.Attribute.DefaultTo<'bash'>;
    title: Schema.Attribute.String;
  };
}

export interface SharedDividedItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_divided_items';
  info: {
    description: 'One entry of a divided list: a title, some text and a link';
    displayName: 'Divided item';
    icon: 'bulletList';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    link: Schema.Attribute.Component<'shared.link', false>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedImage extends Struct.ComponentSchema {
  collectionName: 'components_shared_images';
  info: {
    description: 'An uploaded asset, or a URL on assets.ubuntu.com';
    displayName: 'Image';
    icon: 'picture';
  };
  attributes: {
    alt: Schema.Attribute.String & Schema.Attribute.DefaultTo<''>;
    file: Schema.Attribute.Media<'images'>;
    height: Schema.Attribute.Integer;
    hi_def: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    loading: Schema.Attribute.Enumeration<['lazy', 'eager', 'auto']> &
      Schema.Attribute.DefaultTo<'lazy'>;
    url: Schema.Attribute.String;
    width: Schema.Attribute.Integer;
  };
}

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_links';
  info: {
    description: 'A call to action, rendered as a Vanilla button or text link';
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    appearance: Schema.Attribute.Enumeration<
      ['default', 'positive', 'negative', 'base', 'link', 'text', 'soft']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'default'>;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    open_in_new_tab: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    opens_modal: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedListItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_list_items';
  info: {
    description: 'One entry of a Vanilla list';
    displayName: 'List item';
    icon: 'bulletList';
  };
  attributes: {
    description: Schema.Attribute.RichText;
    is_ticked: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    link: Schema.Attribute.Component<'shared.link', false>;
    text: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedLogo extends Struct.ComponentSchema {
  collectionName: 'components_shared_logos';
  info: {
    description: 'A logo in a logo section';
    displayName: 'Logo';
    icon: 'apps';
  };
  attributes: {
    image: Schema.Attribute.Component<'shared.image', false> &
      Schema.Attribute.Required;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: 'Metadata for search engines and social sharing';
    displayName: 'SEO';
    icon: 'search';
  };
  attributes: {
    canonical_url: Schema.Attribute.String;
    meta_copydoc: Schema.Attribute.String;
    meta_description: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 300;
      }>;
    meta_image: Schema.Attribute.Component<'shared.image', false>;
    meta_title: Schema.Attribute.String;
    no_index: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface SharedStat extends Struct.ComponentSchema {
  collectionName: 'components_shared_stats';
  info: {
    description: 'A headline number with a label';
    displayName: 'Statistic';
    icon: 'chartBubble';
  };
  attributes: {
    description: Schema.Attribute.Text;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedTabItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_tab_items';
  info: {
    description: 'A single tab and its panel';
    displayName: 'Tab';
    icon: 'folder';
  };
  attributes: {
    content: Schema.Attribute.RichText & Schema.Attribute.Required;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaAccordion extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_accordions';
  info: {
    description: 'p-accordion: collapsible panels, e.g. an FAQ';
    displayName: 'Accordion';
    icon: 'chevronDown';
  };
  attributes: {
    allow_multiple_open: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    items: Schema.Attribute.Component<'shared.accordion-item', true> &
      Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<
      [
        'full_width',
        'fifty_fifty',
        'twentyfive_seventyfive',
        'seventyfive_twentyfive',
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'full_width'>;
    title: Schema.Attribute.String;
  };
}

export interface VanillaBlog extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_blogs';
  info: {
    description: "Generated from vf_blog.jinja \u2014 Vanilla's vf_blog";
    displayName: 'Blog';
    icon: 'layout';
  };
  attributes: {
    articles: Schema.Attribute.JSON;
    fallback_image_url: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'https://assets.ubuntu.com/v1/94c82a15-blog_fallback_image.png'>;
    padding: Schema.Attribute.Enumeration<['deep', 'shallow', 'default']> &
      Schema.Attribute.DefaultTo<'default'>;
    template_config: Schema.Attribute.JSON;
    title: Schema.Attribute.JSON;
    top_rule_variant: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaCard extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_cards';
  info: {
    description: "Generated from vf_card.jinja \u2014 Vanilla's vf_card";
    displayName: 'Card';
    icon: 'layout';
  };
  attributes: {
    author: Schema.Attribute.String;
    columns: Schema.Attribute.String & Schema.Attribute.DefaultTo<'2'>;
    date: Schema.Attribute.String;
    description: Schema.Attribute.String;
    footer: Schema.Attribute.String;
    heading: Schema.Attribute.String;
    image: Schema.Attribute.String;
    link: Schema.Attribute.String;
    stacked_image: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'False'>;
  };
}

export interface VanillaCardRow extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_card_rows';
  info: {
    description: 'p-card: a row of equal-width cards';
    displayName: 'Card row';
    icon: 'grid';
  };
  attributes: {
    cards: Schema.Attribute.Component<'shared.card', true> &
      Schema.Attribute.Required;
    highlight_images: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    image_aspect_ratio: Schema.Attribute.Enumeration<
      ['square', 'ratio_2_3', 'ratio_3_2', 'ratio_16_9', 'cinematic', 'auto']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'ratio_2_3'>;
    intro: Schema.Attribute.RichText;
    title: Schema.Attribute.String;
  };
}

export interface VanillaCodeSnippet extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_code_snippets';
  info: {
    description: 'p-code-snippet: one or more blocks of terminal or source code';
    displayName: 'Code snippet';
    icon: 'code';
  };
  attributes: {
    blocks: Schema.Attribute.Component<'shared.code-block', true> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String;
    width: Schema.Attribute.Enumeration<['fixed', 'full']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaCtaBlock extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_cta_blocks';
  info: {
    description: 'p-cta-block: a closing call to action';
    displayName: 'CTA block';
    icon: 'cursor';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    is_dark: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    links: Schema.Attribute.Component<'shared.link', true> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaDataSpotlight extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_data_spotlights';
  info: {
    description: "Generated from vf_data-spotlight.jinja \u2014 Vanilla's vf_data_spotlight";
    displayName: 'Data Spotlight';
    icon: 'layout';
  };
  attributes: {
    blocks: Schema.Attribute.JSON;
    title: Schema.Attribute.JSON;
  };
}

export interface VanillaDividedList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_divided_lists';
  info: {
    description: 'vf_divided_section: a heading beside a rule-divided list of entries';
    displayName: 'Divided list';
    icon: 'bulletList';
  };
  attributes: {
    is_split_on_medium: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    items: Schema.Attribute.Component<'shared.divided-item', true> &
      Schema.Attribute.Required;
    rule: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'deep']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaEmbed extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_embeds';
  info: {
    description: 'A responsive iframe, e.g. a YouTube video';
    displayName: 'Video embed';
    icon: 'play';
  };
  attributes: {
    caption: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
    width: Schema.Attribute.Enumeration<['fixed', 'full', 'narrow']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaFeatureList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_feature_lists';
  info: {
    description: 'p-list--divided: a ticked list of features, optionally in columns';
    displayName: 'Feature list';
    icon: 'check';
  };
  attributes: {
    columns: Schema.Attribute.Enumeration<['one', 'two', 'three']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'one'>;
    intro: Schema.Attribute.RichText;
    is_divided: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    items: Schema.Attribute.Component<'shared.list-item', true> &
      Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<
      [
        'full_width',
        'fifty_fifty',
        'twentyfive_seventyfive',
        'seventyfive_twentyfive',
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fifty_fifty'>;
    title: Schema.Attribute.String;
  };
}

export interface VanillaHero extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_heroes';
  info: {
    description: 'p-section--hero: the opening statement of the page';
    displayName: 'Hero';
    icon: 'twitter';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    image: Schema.Attribute.Component<'shared.image', false>;
    is_dark: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    is_split_on_medium: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    layout: Schema.Attribute.Enumeration<
      [
        'fifty_fifty',
        'twentyfive_seventyfive',
        'seventyfive_twentyfive',
        'stacked',
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fifty_fifty'>;
    links: Schema.Attribute.Component<'shared.link', true>;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaHtml extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_htmls';
  info: {
    description: 'An escape hatch for markup Vanilla patterns do not cover';
    displayName: 'Custom HTML';
    icon: 'code';
  };
  attributes: {
    content: Schema.Attribute.Text & Schema.Attribute.Required;
    width: Schema.Attribute.Enumeration<['fixed', 'full']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaImageBlock extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_image_blocks';
  info: {
    description: 'p-image-container: a standalone image with an optional caption';
    displayName: 'Image';
    icon: 'picture';
  };
  attributes: {
    aspect_ratio: Schema.Attribute.Enumeration<
      ['none', 'ratio_16_9', 'ratio_3_2', 'ratio_2_3', 'square', 'cinematic']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'none'>;
    caption: Schema.Attribute.String;
    image: Schema.Attribute.Component<'shared.image', false> &
      Schema.Attribute.Required;
    width: Schema.Attribute.Enumeration<['fixed', 'full', 'narrow']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaInPageNavigation extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_in_page_navigations';
  info: {
    description: "Generated from vf_in-page-navigation.jinja \u2014 Vanilla's vf_in_page_navigation";
    displayName: 'In Page Navigation';
    icon: 'layout';
  };
  attributes: {
    excludes: Schema.Attribute.JSON;
    navigation_items: Schema.Attribute.JSON;
    primary_heading: Schema.Attribute.String & Schema.Attribute.DefaultTo<'h2'>;
    scope: Schema.Attribute.String & Schema.Attribute.DefaultTo<'full-page'>;
    secondary_heading: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface VanillaLinkedLogoSection extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_linked_logo_sections';
  info: {
    description: "Generated from vf_linked-logo-section.jinja \u2014 Vanilla's vf_linked_logo_section";
    displayName: 'Linked Logo Section';
    icon: 'layout';
  };
  attributes: {
    layout: Schema.Attribute.String & Schema.Attribute.DefaultTo<'full-width'>;
    links: Schema.Attribute.JSON;
    padding: Schema.Attribute.Enumeration<
      ['deep', 'shallow', 'default', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    title_text: Schema.Attribute.String;
    top_rule_variant: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlighted', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaLogoSection extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_logo_sections';
  info: {
    description: 'p-logo-section: a grid of partner or product logos';
    displayName: 'Logo section';
    icon: 'apps';
  };
  attributes: {
    logos: Schema.Attribute.Component<'shared.logo', true> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String;
  };
}

export interface VanillaMediaObjectList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_media_object_lists';
  info: {
    description: 'p-media-object: image or icon beside a title and description';
    displayName: 'Media object list';
    icon: 'picture';
  };
  attributes: {
    columns: Schema.Attribute.Enumeration<['one', 'two', 'three']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'two'>;
    intro: Schema.Attribute.RichText;
    items: Schema.Attribute.Component<'shared.card', true> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String;
  };
}

export interface VanillaNewsletterSignup extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_newsletter_signups';
  info: {
    description: "Generated from vf_newsletter-signup.jinja \u2014 Vanilla's vf_newsletter_signup";
    displayName: 'Newsletter Signup';
    icon: 'layout';
  };
  attributes: {
    checkbox_id: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'canonicalUpdatesOptIn'>;
    checkbox_label: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<"I agree to receive information about Canonical's products and services.">;
    form_action: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'https://ubuntu.com/marketo/submit'>;
    form_id: Schema.Attribute.String & Schema.Attribute.Required;
    hide_newsletter_block_rule: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    input_label: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Work email'>;
    layout: Schema.Attribute.String & Schema.Attribute.DefaultTo<'25-75'>;
    return_url: Schema.Attribute.String & Schema.Attribute.Required;
    slot_addendum: Schema.Attribute.RichText;
    slot_description: Schema.Attribute.RichText;
    slot_hidden_fields: Schema.Attribute.RichText;
    slot_honeypot_fields: Schema.Attribute.RichText;
    submit_btn_class: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'js-submit-button'>;
    title_text: Schema.Attribute.String & Schema.Attribute.Required;
    top_rule_variant: Schema.Attribute.Enumeration<
      ['muted', 'highlighted', 'default', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaNotification extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_notifications';
  info: {
    description: 'p-notification: an inline banner';
    displayName: 'Notification';
    icon: 'bell';
  };
  attributes: {
    message: Schema.Attribute.RichText & Schema.Attribute.Required;
    status: Schema.Attribute.Enumeration<
      ['information', 'positive', 'caution', 'negative']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'information'>;
    title: Schema.Attribute.String;
  };
}

export interface VanillaPricingBlock extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_pricing_blocks';
  info: {
    description: "Generated from vf_pricing-block.jinja \u2014 Vanilla's vf_pricing_block";
    displayName: 'Pricing Block';
    icon: 'layout';
  };
  attributes: {
    slot_section_description: Schema.Attribute.RichText;
    tiers: Schema.Attribute.JSON;
    title_text: Schema.Attribute.String;
    top_rule_variant: Schema.Attribute.Enumeration<
      ['muted', 'highlighted', 'default', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaQuote extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_quotes';
  info: {
    description: 'p-pull-quote: a customer or analyst quote';
    displayName: 'Quote';
    icon: 'quote';
  };
  attributes: {
    citation: Schema.Attribute.String;
    citation_organisation: Schema.Attribute.String;
    citation_title: Schema.Attribute.String;
    is_shallow: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    logo: Schema.Attribute.Component<'shared.image', false>;
    quote: Schema.Attribute.Text & Schema.Attribute.Required;
    size: Schema.Attribute.Enumeration<['small', 'medium', 'large']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'small'>;
    source_url: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface VanillaResources extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_resourcess';
  info: {
    description: "Generated from vf_resources.jinja \u2014 Vanilla's vf_resources";
    displayName: 'Resources';
    icon: 'layout';
  };
  attributes: {
    blocks: Schema.Attribute.JSON;
    padding: Schema.Attribute.Enumeration<['deep', 'shallow', 'default']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.JSON;
  };
}

export interface VanillaRichHorizontalList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_rich_horizontal_lists';
  info: {
    description: "Generated from vf_rich-horizontal-list.jinja \u2014 Vanilla's vf_rich_horizontal_list";
    displayName: 'Rich Horizontal List';
    icon: 'layout';
  };
  attributes: {
    layout: Schema.Attribute.String & Schema.Attribute.DefaultTo<'full-width'>;
    list_item_style: Schema.Attribute.String;
    slot_cta: Schema.Attribute.RichText;
    slot_description: Schema.Attribute.RichText;
    slot_image: Schema.Attribute.RichText;
    slot_logo_section_items: Schema.Attribute.RichText;
    title_text: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaRichText extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_rich_texts';
  info: {
    description: 'A block of Markdown. Supports tables, lists and links.';
    displayName: 'Rich text';
    icon: 'align-left';
  };
  attributes: {
    content: Schema.Attribute.RichText & Schema.Attribute.Required;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'none']> &
      Schema.Attribute.DefaultTo<'default'>;
    width: Schema.Attribute.Enumeration<['fixed', 'narrow', 'full']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaRichVerticalList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_rich_vertical_lists';
  info: {
    description: "Generated from vf_rich-vertical-list.jinja \u2014 Vanilla's vf_rich_vertical_list";
    displayName: 'Rich Vertical List';
    icon: 'layout';
  };
  attributes: {
    is_flipped: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    items: Schema.Attribute.JSON;
    media: Schema.Attribute.JSON;
    padding: Schema.Attribute.Enumeration<['deep', 'shallow', 'default']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.JSON;
    top_rule_variant: Schema.Attribute.Enumeration<['default', 'muted']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaSection extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_sections';
  info: {
    description: 'p-section: a heading with one or two columns of rich text';
    displayName: 'Section';
    icon: 'layout';
  };
  attributes: {
    anchor: Schema.Attribute.String;
    aside_content: Schema.Attribute.RichText;
    background: Schema.Attribute.Enumeration<
      ['none', 'light', 'accent', 'dark']
    > &
      Schema.Attribute.DefaultTo<'none'>;
    content: Schema.Attribute.RichText;
    embed_title: Schema.Attribute.String;
    embed_url: Schema.Attribute.String;
    heading_level: Schema.Attribute.Enumeration<['h2', 'h3', 'h4']> &
      Schema.Attribute.DefaultTo<'h2'>;
    is_split_on_medium: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String;
    layout: Schema.Attribute.Enumeration<['fifty_fifty', 'full_width']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'fifty_fifty'>;
    links: Schema.Attribute.Component<'shared.link', true>;
    rule: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<
      ['default', 'shallow', 'deep', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.String;
  };
}

export interface VanillaSeparator extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_separators';
  info: {
    description: 'p-rule: a horizontal rule with vertical spacing';
    displayName: 'Separator';
    icon: 'minus';
  };
  attributes: {
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'deep']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'default'>;
    style: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'blank']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface VanillaStats extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_stats';
  info: {
    description: 'A row of headline numbers';
    displayName: 'Statistics';
    icon: 'chartBubble';
  };
  attributes: {
    columns: Schema.Attribute.Enumeration<['two', 'three', 'four']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'three'>;
    intro: Schema.Attribute.RichText;
    items: Schema.Attribute.Component<'shared.stat', true> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String;
  };
}

export interface VanillaTabs extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_tabs';
  info: {
    description: 'p-tabs: switch between panels of content';
    displayName: 'Tabs';
    icon: 'folder';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.tab-item', true> &
      Schema.Attribute.Required;
    label: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface VanillaTextSpotlight extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_vf_text_spotlights';
  info: {
    description: "Generated from vf_text-spotlight.jinja \u2014 Vanilla's vf_text_spotlight";
    displayName: 'Text Spotlight';
    icon: 'layout';
  };
  attributes: {
    item_heading_level: Schema.Attribute.String & Schema.Attribute.DefaultTo<2>;
    list_items: Schema.Attribute.JSON;
    title_text: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface VanillaTieredList extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_tiered_lists';
  info: {
    description: 'vf_tiered_list: a heading and intro, then indented feature entries';
    displayName: 'Tiered list';
    icon: 'bulletList';
  };
  attributes: {
    intro: Schema.Attribute.RichText;
    is_description_full_width: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    is_list_full_width_on_tablet: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    items: Schema.Attribute.Component<'shared.divided-item', true> &
      Schema.Attribute.Required;
    links: Schema.Attribute.Component<'shared.link', true>;
    rule: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'deep']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'shared.accordion-item': SharedAccordionItem;
      'shared.card': SharedCard;
      'shared.code-block': SharedCodeBlock;
      'shared.divided-item': SharedDividedItem;
      'shared.image': SharedImage;
      'shared.link': SharedLink;
      'shared.list-item': SharedListItem;
      'shared.logo': SharedLogo;
      'shared.seo': SharedSeo;
      'shared.stat': SharedStat;
      'shared.tab-item': SharedTabItem;
      'vanilla.accordion': VanillaAccordion;
      'vanilla.blog': VanillaBlog;
      'vanilla.card': VanillaCard;
      'vanilla.card-row': VanillaCardRow;
      'vanilla.code-snippet': VanillaCodeSnippet;
      'vanilla.cta-block': VanillaCtaBlock;
      'vanilla.data-spotlight': VanillaDataSpotlight;
      'vanilla.divided-list': VanillaDividedList;
      'vanilla.embed': VanillaEmbed;
      'vanilla.feature-list': VanillaFeatureList;
      'vanilla.hero': VanillaHero;
      'vanilla.html': VanillaHtml;
      'vanilla.image-block': VanillaImageBlock;
      'vanilla.in-page-navigation': VanillaInPageNavigation;
      'vanilla.linked-logo-section': VanillaLinkedLogoSection;
      'vanilla.logo-section': VanillaLogoSection;
      'vanilla.media-object-list': VanillaMediaObjectList;
      'vanilla.newsletter-signup': VanillaNewsletterSignup;
      'vanilla.notification': VanillaNotification;
      'vanilla.pricing-block': VanillaPricingBlock;
      'vanilla.quote': VanillaQuote;
      'vanilla.resources': VanillaResources;
      'vanilla.rich-horizontal-list': VanillaRichHorizontalList;
      'vanilla.rich-text': VanillaRichText;
      'vanilla.rich-vertical-list': VanillaRichVerticalList;
      'vanilla.section': VanillaSection;
      'vanilla.separator': VanillaSeparator;
      'vanilla.stats': VanillaStats;
      'vanilla.tabs': VanillaTabs;
      'vanilla.text-spotlight': VanillaTextSpotlight;
      'vanilla.tiered-list': VanillaTieredList;
    }
  }
}
