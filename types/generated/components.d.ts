import type { Schema, Struct } from '@strapi/strapi';

export interface EngageChecklist extends Struct.ComponentSchema {
  collectionName: 'components_engage_checklists';
  info: {
    comment: 'Rendered as p-list--divided with is-ticked items';
    description: 'A divided list of ticked items';
    displayName: 'Checklist';
    icon: 'check';
  };
  attributes: {
    items: Schema.Attribute.JSON;
  };
}

export interface EngageHighlights extends Struct.ComponentSchema {
  collectionName: 'components_engage_highlights';
  info: {
    description: 'A row of ticked points, with an optional small-caps title';
    displayName: 'Highlights';
    icon: 'bulletList';
  };
  attributes: {
    items: Schema.Attribute.JSON;
    title: Schema.Attribute.String;
  };
}

export interface EngageImage extends Struct.ComponentSchema {
  collectionName: 'components_engage_images';
  info: {
    description: 'A picture with an optional caption';
    displayName: 'Image';
    icon: 'picture';
  };
  attributes: {
    alt: Schema.Attribute.String;
    caption: Schema.Attribute.String;
    is_cover: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    url: Schema.Attribute.String;
  };
}

export interface EngageNotification extends Struct.ComponentSchema {
  collectionName: 'components_engage_notifications';
  info: {
    description: 'A callout box. Discourse wrote these as a blockquote with a leading emoji.';
    displayName: 'Notification';
    icon: 'information';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    status: Schema.Attribute.Enumeration<
      ['default', 'information', 'positive', 'caution', 'negative']
    > &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface EngageQuote extends Struct.ComponentSchema {
  collectionName: 'components_engage_quotes';
  info: {
    description: 'A pull quote with who said it';
    displayName: 'Quote';
    icon: 'quote';
  };
  attributes: {
    author: Schema.Attribute.String;
    organisation: Schema.Attribute.String;
    quote: Schema.Attribute.Text;
  };
}

export interface EngageRichText extends Struct.ComponentSchema {
  collectionName: 'components_engage_rich_texts';
  info: {
    description: 'Headings, paragraphs, links and lists \u2014 the prose of the page';
    displayName: 'Text';
    icon: 'align-left';
  };
  attributes: {
    content: Schema.Attribute.RichText;
  };
}

export interface EngageTable extends Struct.ComponentSchema {
  collectionName: 'components_engage_tables';
  info: {
    description: 'A plain table. The first row becomes the header.';
    displayName: 'Table';
    icon: 'layout';
  };
  attributes: {
    headers: Schema.Attribute.JSON;
    rows: Schema.Attribute.JSON;
  };
}

export interface FormsField extends Struct.ComponentSchema {
  collectionName: 'components_forms_fields';
  info: {
    description: 'One input in a fieldset';
    displayName: 'Form field';
    icon: 'cursor';
  };
  attributes: {
    field_id: Schema.Attribute.String;
    field_title: Schema.Attribute.String;
    has_textarea: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    is_required: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    is_selected: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String;
    options: Schema.Attribute.Component<'forms.option', true>;
    placeholder: Schema.Attribute.String;
    type: Schema.Attribute.Enumeration<
      [
        'text',
        'email',
        'tel',
        'long-text',
        'radio',
        'checkbox',
        'select',
        'checkbox-group',
      ]
    > &
      Schema.Attribute.DefaultTo<'checkbox'>;
    value: Schema.Attribute.String;
  };
}

export interface FormsFieldset extends Struct.ComponentSchema {
  collectionName: 'components_forms_fieldsets';
  info: {
    description: 'A titled group of fields, rendered as one row of the form';
    displayName: 'Form fieldset';
    icon: 'layout';
  };
  attributes: {
    fields: Schema.Attribute.Component<'forms.field', true>;
    fieldset_id: Schema.Attribute.String;
    input_name: Schema.Attribute.String;
    input_type: Schema.Attribute.Enumeration<
      ['none', 'checkbox', 'radio', 'checkbox-visibility']
    > &
      Schema.Attribute.DefaultTo<'none'>;
    is_required: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    no_comments_from_lead: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String;
  };
}

export interface FormsOption extends Struct.ComponentSchema {
  collectionName: 'components_forms_options';
  info: {
    description: 'One choice inside a checkbox group or a select';
    displayName: 'Form option';
    icon: 'bulletList';
  };
  attributes: {
    label: Schema.Attribute.String;
    option_id: Schema.Attribute.String;
    value: Schema.Attribute.String;
  };
}

export interface FormsSettings extends Struct.ComponentSchema {
  collectionName: 'components_forms_settings';
  info: {
    description: 'What the form says at the top, and where it posts to';
    displayName: 'Marketo settings';
    icon: 'cog';
  };
  attributes: {
    form_id: Schema.Attribute.String;
    intro_text: Schema.Attribute.Text;
    lp_id: Schema.Attribute.String;
    lp_url: Schema.Attribute.String;
    product: Schema.Attribute.String;
    return_url: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SharedAccordionItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_accordion_items';
  info: {
    description: 'A single expandable panel';
    displayName: 'Accordion item';
    icon: 'chevronDown';
  };
  attributes: {
    content: Schema.Attribute.RichText;
    is_expanded: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String;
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
    content: Schema.Attribute.Text;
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
    title: Schema.Attribute.String;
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
      Schema.Attribute.DefaultTo<'default'>;
    label: Schema.Attribute.String;
    open_in_new_tab: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    opens_modal: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    url: Schema.Attribute.String;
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
    text: Schema.Attribute.String;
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
    image: Schema.Attribute.Component<'shared.image', false>;
    name: Schema.Attribute.String;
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
    label: Schema.Attribute.String;
    value: Schema.Attribute.String;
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
    content: Schema.Attribute.RichText;
    title: Schema.Attribute.String;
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
    items: Schema.Attribute.Component<'shared.accordion-item', true>;
    layout: Schema.Attribute.Enumeration<
      [
        'full_width',
        'fifty_fifty',
        'twentyfive_seventyfive',
        'seventyfive_twentyfive',
      ]
    > &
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
    cards: Schema.Attribute.Component<'shared.card', true>;
    highlight_images: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    image_aspect_ratio: Schema.Attribute.Enumeration<
      ['square', 'ratio_2_3', 'ratio_3_2', 'ratio_16_9', 'cinematic', 'auto']
    > &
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
    blocks: Schema.Attribute.Component<'shared.code-block', true>;
    title: Schema.Attribute.String;
    width: Schema.Attribute.Enumeration<['fixed', 'full']> &
      Schema.Attribute.DefaultTo<'fixed'>;
  };
}

export interface VanillaContactForm extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_contact_forms';
  info: {
    description: 'A Marketo contact form from the Contact form collection, placed on the page';
    displayName: 'Contact form';
    icon: 'envelop';
  };
  attributes: {
    anchor: Schema.Attribute.String;
    display: Schema.Attribute.Enumeration<
      ['as the form says', 'inline', 'modal']
    > &
      Schema.Attribute.DefaultTo<'as the form says'>;
    form: Schema.Attribute.Relation<
      'oneToOne',
      'api::contact-form.contact-form'
    >;
    intro_override: Schema.Attribute.Text;
    title_override: Schema.Attribute.String;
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
    links: Schema.Attribute.Component<'shared.link', true>;
    title: Schema.Attribute.String;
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
    items: Schema.Attribute.Component<'shared.divided-item', true>;
    rule: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'deep']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.String;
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
    title: Schema.Attribute.String;
    url: Schema.Attribute.String;
    width: Schema.Attribute.Enumeration<['fixed', 'full', 'narrow']> &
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
      Schema.Attribute.DefaultTo<'one'>;
    intro: Schema.Attribute.RichText;
    is_divided: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    items: Schema.Attribute.Component<'shared.list-item', true>;
    layout: Schema.Attribute.Enumeration<
      [
        'full_width',
        'fifty_fifty',
        'twentyfive_seventyfive',
        'seventyfive_twentyfive',
      ]
    > &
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
      Schema.Attribute.DefaultTo<'fifty_fifty'>;
    links: Schema.Attribute.Component<'shared.link', true>;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface VanillaHtml extends Struct.ComponentSchema {
  collectionName: 'components_vanilla_htmls';
  info: {
    description: "Hand-written markup, styled with Vanilla Framework's CSS classes. The escape hatch for the patterns that have no Jinja macro.";
    displayName: 'Custom HTML';
    icon: 'code';
  };
  attributes: {
    anchor: Schema.Attribute.String;
    content: Schema.Attribute.Text;
    width: Schema.Attribute.Enumeration<['fixed', 'full', 'raw']> &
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
      Schema.Attribute.DefaultTo<'none'>;
    caption: Schema.Attribute.String;
    image: Schema.Attribute.Component<'shared.image', false>;
    width: Schema.Attribute.Enumeration<['fixed', 'full', 'narrow']> &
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
    logos: Schema.Attribute.Component<'shared.logo', true>;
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
      Schema.Attribute.DefaultTo<'two'>;
    intro: Schema.Attribute.RichText;
    items: Schema.Attribute.Component<'shared.card', true>;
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
    form_id: Schema.Attribute.String;
    hide_newsletter_block_rule: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    input_label: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Work email'>;
    layout: Schema.Attribute.String & Schema.Attribute.DefaultTo<'25-75'>;
    return_url: Schema.Attribute.String;
    slot_addendum: Schema.Attribute.RichText;
    slot_description: Schema.Attribute.RichText;
    slot_hidden_fields: Schema.Attribute.RichText;
    slot_honeypot_fields: Schema.Attribute.RichText;
    submit_btn_class: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'js-submit-button'>;
    title_text: Schema.Attribute.String;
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
    message: Schema.Attribute.RichText;
    status: Schema.Attribute.Enumeration<
      ['information', 'positive', 'caution', 'negative']
    > &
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
    quote: Schema.Attribute.Text;
    size: Schema.Attribute.Enumeration<['small', 'medium', 'large']> &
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
    title_text: Schema.Attribute.String;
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
    content: Schema.Attribute.RichText;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'none']> &
      Schema.Attribute.DefaultTo<'default'>;
    width: Schema.Attribute.Enumeration<['fixed', 'narrow', 'full']> &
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
    image: Schema.Attribute.Component<'shared.image', false>;
    is_split_on_medium: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String;
    layout: Schema.Attribute.Enumeration<['fifty_fifty', 'full_width']> &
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
      Schema.Attribute.DefaultTo<'default'>;
    style: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'blank']
    > &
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
      Schema.Attribute.DefaultTo<'three'>;
    intro: Schema.Attribute.RichText;
    items: Schema.Attribute.Component<'shared.stat', true>;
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
    items: Schema.Attribute.Component<'shared.tab-item', true>;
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
    title_text: Schema.Attribute.String;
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
    items: Schema.Attribute.Component<'shared.divided-item', true>;
    links: Schema.Attribute.Component<'shared.link', true>;
    rule: Schema.Attribute.Enumeration<
      ['default', 'muted', 'highlight', 'none']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<['default', 'shallow', 'deep']> &
      Schema.Attribute.DefaultTo<'default'>;
    title: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'engage.checklist': EngageChecklist;
      'engage.highlights': EngageHighlights;
      'engage.image': EngageImage;
      'engage.notification': EngageNotification;
      'engage.quote': EngageQuote;
      'engage.rich-text': EngageRichText;
      'engage.table': EngageTable;
      'forms.field': FormsField;
      'forms.fieldset': FormsFieldset;
      'forms.option': FormsOption;
      'forms.settings': FormsSettings;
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
      'vanilla.contact-form': VanillaContactForm;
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
