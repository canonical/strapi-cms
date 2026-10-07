/**
 * Everything a CMS page needs in the browser.
 *
 * Two things, and no framework: the contact-form modal, which is
 * ubuntu.com's own script because the form markup is ubuntu.com's own
 * template, and a toggle for the header on small screens.
 */
import "./dynamic-forms.js";

const toggle = document.querySelector('[data-js="navigation-toggle"]');
const links = document.getElementById("cms-header-links");

if (toggle && links) {
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}
