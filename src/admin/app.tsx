import type { StrapiApp } from "@strapi/strapi/admin";

/**
 * Canonical colours for the admin panel.
 *
 * Every value comes from Vanilla Framework's own palette
 * (`scss/_settings_colors.scss`), so the CMS matches the site it
 * publishes to. Tints (100, 200) and shades (600, 700) are blends of the
 * base colour with white and black respectively.
 */
const UBUNTU_ORANGE = {
  100: "#fdeee9",
  200: "#fad4c7",
  500: "#e95420", // $color-ubuntu
  600: "#c4471b",
  700: "#9e3916",
};

const INFORMATION_BLUE = {
  100: "#e9eef4",
  200: "#c8d6e3",
  500: "#24598f", // $color-information
  600: "#1e4b78",
  700: "#183d61",
};

const ACCENT_TEAL = {
  100: "#e7f4f6",
  200: "#c3e4e8",
  500: "#0f95a1", // $color-accent
  600: "#0d7d87",
  700: "#0a656d",
};

const POSITIVE = {
  100: "#e7f3e9",
  200: "#c3e0c7",
  500: "#0e8420", // $color-positive
  600: "#0c6f1b",
  700: "#0a5a16",
};

const NEGATIVE = {
  100: "#f9e8ea",
  200: "#f1c5ca",
  500: "#c7162b", // $color-negative
  600: "#a71224",
  700: "#870f1d",
};

const CAUTION = {
  100: "#faf2e6",
  200: "#f2debf",
  500: "#cc7900", // $color-caution
  600: "#ab6600",
  700: "#8b5200",
};

/** Expand a ramp onto one of Strapi's colour token families. */
const family = (
  prefix: string,
  ramp: Record<number | string, string>
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(ramp).map(([step, value]) => [`${prefix}${step}`, value])
  );

const semanticColors = {
  ...family("primary", UBUNTU_ORANGE),
  ...family("secondary", INFORMATION_BLUE),
  ...family("alternative", ACCENT_TEAL),
  ...family("success", POSITIVE),
  ...family("danger", NEGATIVE),
  ...family("warning", CAUTION),
  buttonPrimary500: UBUNTU_ORANGE[500],
  buttonPrimary600: UBUNTU_ORANGE[600],
};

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
  neutral0: "#262626", // dark-theme background-default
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
 * The Canonical logo, served from the same asset host the website uses.
 * Both config values are used directly as an <img> src.
 */
const CANONICAL_LOGO =
  "https://assets.ubuntu.com/v1/66303ab2-Canonical%2520logo.svg";

export default {
  config: {
    theme: {
      light: { colors: { ...semanticColors, ...lightNeutrals } },
      dark: { colors: { ...semanticColors, ...darkNeutrals } },
    },
    menu: { logo: CANONICAL_LOGO },
    auth: { logo: CANONICAL_LOGO },
    tutorials: false,
  },
  bootstrap(_app: StrapiApp) {},
};
