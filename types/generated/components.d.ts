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
      'vanilla.card-row': VanillaCardRow;
      'vanilla.code-snippet': VanillaCodeSnippet;
      'vanilla.cta-block': VanillaCtaBlock;
      'vanilla.divided-list': VanillaDividedList;
      'vanilla.embed': VanillaEmbed;
      'vanilla.feature-list': VanillaFeatureList;
      'vanilla.hero': VanillaHero;
      'vanilla.html': VanillaHtml;
      'vanilla.image-block': VanillaImageBlock;
      'vanilla.logo-section': VanillaLogoSection;
      'vanilla.media-object-list': VanillaMediaObjectList;
      'vanilla.notification': VanillaNotification;
      'vanilla.quote': VanillaQuote;
      'vanilla.rich-text': VanillaRichText;
      'vanilla.section': VanillaSection;
      'vanilla.separator': VanillaSeparator;
      'vanilla.stats': VanillaStats;
      'vanilla.tabs': VanillaTabs;
      'vanilla.tiered-list': VanillaTieredList;
    }
  }
}
