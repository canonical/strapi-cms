/**
 * ubuntu.com's page script.
 *
 * The shared part — the contact-form modal — plus ubuntu.com's own
 * navigation, vendored unchanged so the header behaves the way it does
 * on the site itself.
 *
 * `createNav` comes first and is not optional. The "All Canonical" item
 * in the header is an empty `<li>` in the template, filled in at runtime
 * by this package; `navigation.js` then reaches into it on
 * DOMContentLoaded and throws on the empty element if it is not there,
 * which aborts the rest of its setup and leaves every dropdown
 * unbound. The site loads it the same way, from `static/js/src/core.js`.
 */
import { createNav } from "@canonical/global-nav";

createNav({
  breakpoint: 1150,
  mobileContainerSelector: ".global-nav-mobile",
  desktopContainerSelector: ".global-nav-desktop",
});

import "../../../static/js/src/renderer.js";
import "./navigation.js";
