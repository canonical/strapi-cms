import type * as React from "react";
import type { StrapiApp } from "@strapi/strapi/admin";

import { ComponentSearch } from "./extensions/ComponentSearch";
import { LivePreview } from "./extensions/PreviewPanel";
import { ReviewTab } from "./extensions/ReviewPanel";
import { SavedComponents } from "./extensions/SavedComponents";
import { SchedulePublish } from "./extensions/SchedulePublish";
import { DecisionPanel } from "./extensions/DecisionPanel";
import { VersionsPanel } from "./extensions/VersionsPanel";
import { watchDocumentWrites } from "./extensions/documentEvents";
import { mountSsoLogin } from "./extensions/ssoLogin";

/**
 * Canonical colours for the admin panel.
 *
 * Every value comes from Vanilla Framework's own palette
 * (`scss/_settings_colors.scss`), so the CMS matches the site it
 * publishes to.
 *
 * The brand value sits at 600, not 500: that is the step Strapi fills
 * buttons with (its own default puts brand indigo #4945ff at 600). With
 * the brand at 500 the admin's buttons render a shade darker than the
 * same colour on the website. 500 is a lighter tint for hover, 700 a
 * darker shade for active, 100/200 backgrounds.
 */
const UBUNTU_ORANGE = {
  100: "#fdeee9",
  200: "#fad4c7",
  500: "#ed7348",
  600: "#e95420", // $color-ubuntu
  700: "#c4471b",
};

const INFORMATION_BLUE = {
  100: "#e9eef4",
  200: "#c8d6e3",
  500: "#4b77a3",
  600: "#24598f", // $color-information
  700: "#1e4b78",
};

const ACCENT_TEAL = {
  100: "#e7f4f6",
  200: "#c3e4e8",
  500: "#3aa8b2",
  600: "#0f95a1", // $color-accent
  700: "#0d7d87",
};

const POSITIVE = {
  100: "#e7f3e9",
  200: "#c3e0c7",
  500: "#399a48",
  600: "#0e8420", // $color-positive
  700: "#0c6f1b",
};

const NEGATIVE = {
  100: "#f9e8ea",
  200: "#f1c5ca",
  500: "#d14051",
  600: "#c7162b", // $color-negative
  700: "#a71224",
};

const CAUTION = {
  100: "#faf2e6",
  200: "#f2debf",
  500: "#d5912e",
  600: "#cc7900", // $color-caution
  700: "#ab6600",
};

/** Expand a ramp onto one of Strapi's colour token families. */
const family = (
  prefix: string,
  ramp: Record<number | string, string>
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(ramp).map(([step, value]) => [`${prefix}${step}`, value])
  );

/** The dark theme's page background; tints are mixed into this. */
const darkSurface = "#262626";

const RAMPS: [string, Record<number, string>][] = [
  ["primary", UBUNTU_ORANGE],
  ["secondary", INFORMATION_BLUE],
  ["alternative", ACCENT_TEAL],
  ["success", POSITIVE],
  ["danger", NEGATIVE],
  ["warning", CAUTION],
];

const semanticColors = {
  ...Object.fromEntries(
    RAMPS.flatMap(([prefix, ramp]) => Object.entries(family(prefix, ramp)))
  ),
  buttonPrimary500: UBUNTU_ORANGE[500],
  buttonPrimary600: UBUNTU_ORANGE[600],
};

/** Blend two hex colours; `amount` is how much of the first to keep. */
const mix = (colour: string, into: string, amount: number) => {
  const channels = (hex: string) => [1, 3, 5].map((at) =>
    parseInt(hex.slice(at, at + 2), 16)
  );

  const [r1, g1, b1] = channels(colour);
  const [r2, g2, b2] = channels(into);

  const blend = (a: number, b: number) =>
    Math.round(a * amount + b * (1 - amount))
      .toString(16)
      .padStart(2, "0");

  return `#${blend(r1, r2)}${blend(g1, g2)}${blend(b1, b2)}`;
};

/**
 * The 100 and 200 steps, darkened for the dark theme.
 *
 * Strapi uses them as surfaces — the highlight under a hovered menu
 * option, the tint behind a notification — and pairs them with
 * neutral800 text, which is white here. Vanilla's own tints are pale,
 * so shared across both themes they render white text on near-white and
 * the text disappears. Strapi's own dark theme does the same thing:
 * its primary100 is #181826 against a #212134 background.
 *
 * Everything from 500 up is the brand colour itself and is left alone,
 * so buttons stay Ubuntu orange in both themes.
 */
const darkSemanticColors = Object.fromEntries(
  RAMPS.flatMap(([prefix, ramp]) => [
    [`${prefix}100`, mix(ramp[600], darkSurface, 0.12)],
    [`${prefix}200`, mix(ramp[600], darkSurface, 0.26)],
  ])
);

/**
 * Greys from Vanilla's light theme. Strapi's neutral ramp runs light to
 * dark: neutral0 is the page background, neutral1000 the strongest text.
 */
const lightNeutrals = {
  neutral0: "#ffffff",
  neutral100: "#f7f7f7", // $color-light
  neutral150: "#f3f3f3", // $color-paper
  neutral200: "#e5e5e5", // $color-mid-x-light
  neutral300: "#d9d9d9", // $color-mid-light
  neutral400: "#b3b3b3",
  neutral500: "#999999", // $color-mid
  neutral600: "#666666", // $color-mid-dark
  neutral700: "#4d4d4d",
  neutral800: "#333333", // Ubuntu cool grey
  neutral900: "#262626",
  neutral1000: "#111111", // $color-dark
};

/**
 * Vanilla's dark theme surfaces. The ramp inverts here: neutral0 is the
 * darkest background and the high steps are text.
 */
const darkNeutrals = {
  neutral0: darkSurface, // dark-theme background-default
  neutral100: "#202020", // dark-theme background-alt
  neutral150: "#2f2f2f", // dark-theme background-inputs
  neutral200: "#373737", // dark-theme background-active
  neutral300: "#4d4d4d",
  neutral400: "#666666",
  neutral500: "#8c8c8c",
  neutral600: "#b3b3b3",
  neutral700: "#d9d9d9",
  neutral800: "#ffffff",
  neutral900: "#ffffff",
  neutral1000: "#ffffff",
};

/**
 * The Canonical logo lockup, kept in this project's own public/ folder.
 *
 * Served locally rather than hotlinked: the original came from a Google
 * image-cache URL, which is not a stable host to depend on. It has an
 * opaque white background, so it stays legible on the dark login card
 * where a transparent dark wordmark would disappear.
 */
const CANONICAL_LOGO = "/canonical-logo.png";

/**
 * The Circle of Friends, served from this project's own public/ folder.
 * Square and transparent, so it holds up in the nav's small logo slot
 * where the wide Canonical wordmark had to squash to fit.
 */
const UBUNTU_COF = "/ubuntu-cof.png";


/**
 * Toasts are pinned to Vanilla's light surface — #fff on #000 — in both
 * themes, which is what was asked for and reads as deliberate rather
 * than as a dark-theme afterthought.
 *
 * It is no longer load-bearing. Notifications take their background
 * from a *100 step and their text from neutral800, and before
 * darkSemanticColors existed that was white on near-white in the dark
 * theme. Those steps are dark now, so removing this would give legible
 * toasts too, just tinted ones.
 *
 * Scoped to the toast stack — a fixed <ol> of <li>, where the tinted box
 * is the div directly wrapping [role="alert"] (danger) or [role="status"]
 * (everything else). SVGs are left alone so the status icon keeps its
 * colour.
 */
const NOTIFICATION_STYLES = `
  li div:has(> [role="alert"]),
  li div:has(> [role="status"]) {
    /* !important so the tint loses whether it arrives from a
       styled-components class or an inline style. */
    background-color: #ffffff !important;
  }

  li:has([role="alert"]) p,
  li:has([role="alert"]) span,
  li:has([role="alert"]) button,
  li:has([role="status"]) p,
  li:has([role="status"]) span,
  li:has([role="status"]) button {
    color: #000000;
  }
`;

export default {
  config: {
    theme: {
      light: { colors: { ...semanticColors, ...lightNeutrals } },
      dark: {
        colors: { ...semanticColors, ...darkSemanticColors, ...darkNeutrals },
      },
    },
    menu: { logo: UBUNTU_COF },
    auth: { logo: CANONICAL_LOGO },
    tutorials: false,
  },
  bootstrap(app: StrapiApp) {
    // Broadcasts saves, which the preview and the version history both
    // need to hear. Installed here, once, so it outlives the components
    // that listen for it.
    watchDocumentWrites();

    const notificationStyles = document.createElement("style");
    notificationStyles.textContent = NOTIFICATION_STYLES;
    document.head.appendChild(notificationStyles);

    // Shows single sign-on errors and the self-signup form on the auth
    // pages when the bridge in src/sso is configured. No Ubuntu One
    // button is offered; the bridge's routes stay live.
    void mountSsoLogin();

    // Mounted in the edit view header, so the docked preview has a home
    // without a card competing with the form for space.
    const contentManager = app.getPlugin("content-manager") as unknown as {
      injectComponent?: (
        page: string,
        position: string,
        component: { name: string; Component: React.ComponentType }
      ) => void;
    };

    contentManager?.injectComponent?.("editView", "right-links", {
      name: "cms-live-preview",
      Component: LivePreview,
    });

    // Renders nothing here; it portals "Publish at" into the Entry
    // card, which has no injection zone of its own.
    contentManager?.injectComponent?.("editView", "right-links", {
      name: "cms-schedule-publish",
      Component: SchedulePublish,
    });

    // Also renders nothing in place: it adds the "Pending approval"
    // tab beside Draft and Published, and takes over the form's panel
    // when that tab is the chosen one.
    contentManager?.injectComponent?.("editView", "right-links", {
      name: "cms-review-tab",
      Component: ReviewTab,
    });

    // Renders nothing in place either: it adds "Save as component" to
    // each section's menu and "Add saved component" to the picker that
    // adds a section.
    contentManager?.injectComponent?.("editView", "right-links", {
      name: "cms-saved-components",
      Component: SavedComponents,
    });

    // Nothing in place again: it puts a search box at the top of that
    // same picker and narrows the grid of sections as you type.
    contentManager?.injectComponent?.("editView", "right-links", {
      name: "cms-component-search",
      Component: ComponentSearch,
    });

    // Version history sits beside Entry and Preview in the edit view.
    // The decision card takes its slot on the Pending approval tab;
    // each returns null when it is not the one wanted, so only ever one
    // of them is in the sidebar.
    (
      contentManager as unknown as {
        apis?: { addEditViewSidePanel?: (panels: unknown[]) => void };
      }
    )?.apis?.addEditViewSidePanel?.([VersionsPanel, DecisionPanel]);
  },
};
