/**
 * Ubuntu One sign-in on the admin login and sign-up pages.
 *
 * Where the bridge is configured this is the only way in: the email and
 * password form is taken off the page, along with "Forgot your
 * password?", and a single button hands off to ubuntu.com's login (see
 * src/sso for the server half).
 *
 * Strapi only renders a provider list on the Enterprise edition and the
 * auth pages have no injection zone, so this works on the page directly.
 * Nothing happens until the server confirms the bridge is live
 * (GET /ubuntu-sso/status), so a half-configured install keeps the
 * ordinary form and nobody is locked out by a missing secret.
 */

const STATUS_URL = "/ubuntu-sso/status";
const LOGIN_URL = "/ubuntu-sso/login";

/**
 * Auth pages that get the button. /auth/register-admin is left alone on
 * purpose: it creates the very first administrator, and there is no
 * account for single sign-on to sign in as yet.
 */
const SSO_PAGES = ["/auth/login", "/auth/register"];

const CONTAINER_CLASS = "cms-sso";
const STYLE_ID = "cms-sso-styles";

/** Ubuntu orange, matching the palette in app.tsx. */
const UBUNTU_ORANGE = "#e95420";
const UBUNTU_ORANGE_DARK = "#c4471b";

const STYLES = `
  .${CONTAINER_CLASS} {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-top: 24px;
  }

  .${CONTAINER_CLASS}__button {
    display: block;
    padding: 9px 16px;
    border: 1px solid ${UBUNTU_ORANGE};
    border-radius: 4px;
    background: ${UBUNTU_ORANGE};
    color: #ffffff;
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1.4;
    text-align: center;
    text-decoration: none;
  }

  .${CONTAINER_CLASS}__button:hover,
  .${CONTAINER_CLASS}__button:active {
    background: ${UBUNTU_ORANGE_DARK};
    border-color: ${UBUNTU_ORANGE_DARK};
    color: #ffffff;
  }

  .${CONTAINER_CLASS}__button:focus-visible {
    outline: 2px solid ${UBUNTU_ORANGE};
    outline-offset: 2px;
  }

  .${CONTAINER_CLASS}__error {
    margin: 0;
    padding: 8px 12px;
    border-left: 3px solid #c7162b;
    background: #f9e8ea;
    color: #000000;
    font-size: 1.2rem;
    line-height: 1.5;
  }
`;

const currentPage = () =>
  SSO_PAGES.find((page) => window.location.pathname.endsWith(page));

/**
 * The form on the page, identified by its email field rather than by a
 * class name, which is generated and changes between builds.
 */
const findForm = () => {
  const field = document.querySelector('form input[name="email"]');

  return field ? field.closest("form") : null;
};

/** "Forgot your password?", which has nothing left to serve. */
const findForgotPassword = () => {
  const link = document.querySelector('a[href*="forgot-password"]');

  return link ? link.parentElement : null;
};

/**
 * Why a sign-in attempt was turned away. The server puts it in the URL
 * on its way back to the login page; Strapi's own form ignores it, so it
 * is rendered here or it is never seen.
 */
const signInError = () => {
  const error = new URLSearchParams(window.location.search).get("error");

  return error ? error.slice(0, 300) : null;
};

const build = (backendUrl: string, page: string) => {
  const container = document.createElement("div");
  container.className = CONTAINER_CLASS;

  const error = signInError();

  if (error) {
    const message = document.createElement("p");
    message.className = `${CONTAINER_CLASS}__error`;
    message.setAttribute("role", "alert");
    message.textContent = error;
    container.appendChild(message);
  }

  const button = document.createElement("a");
  button.className = `${CONTAINER_CLASS}__button`;
  button.href = `${backendUrl}${LOGIN_URL}`;
  button.textContent =
    page === "/auth/register"
      ? "Sign up with Ubuntu One"
      : "Sign in with Ubuntu One";
  container.appendChild(button);

  return container;
};

const mount = (backendUrl: string) => {
  const page = currentPage();

  if (!page || document.querySelector(`.${CONTAINER_CLASS}`)) {
    return;
  }

  const form = findForm();

  if (!form) {
    return;
  }

  form.insertAdjacentElement("afterend", build(backendUrl, page));

  // Taken off the page rather than hidden: there is no password way in
  // while the bridge is up, so leaving the fields in the document would
  // only offer something that does not work.
  form.remove();
  findForgotPassword()?.remove();
};

export const mountSsoLogin = async () => {
  const backendUrl = String((window as any).strapi?.backendURL ?? "").replace(
    /\/+$/,
    ""
  );

  try {
    const response = await fetch(`${backendUrl}${STATUS_URL}`);

    if (!response.ok) {
      return;
    }
  } catch {
    // No bridge, or no way to ask: leave the page as Strapi ships it.
    return;
  }

  const styles = document.createElement("style");
  styles.id = STYLE_ID;
  styles.textContent = STYLES;
  document.head.appendChild(styles);

  // The panel is a single page app, so the form arrives after this runs
  // and again on every return to an auth page.
  new MutationObserver(() => mount(backendUrl)).observe(document.body, {
    childList: true,
    subtree: true,
  });

  mount(backendUrl);
};
