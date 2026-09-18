/**
 * Ubuntu One sign-in on the admin login and sign-up pages.
 *
 * Where the bridge is configured, Ubuntu One is the way in and the email
 * and password form is taken off the page — but not removed from the
 * product. "Log in with email" brings it back at
 * /auth/login?method=email, which is also the recovery route when
 * login.ubuntu.com is unreachable.
 *
 * Registering is invitation-only on this edition: REGISTER_USER_SCHEMA
 * in @strapi/admin marks `registrationToken` required, so /auth/register
 * without one renders a form that can never submit. Strapi's own form
 * is therefore left alone when an invitation token is present, and
 * replaced without one by a form that posts to /self-signup (see
 * src/signup) — which makes an account holding no permissions at all.
 *
 * Strapi only renders a provider list on the Enterprise edition and the
 * auth pages have no injection zone, so this works on the page directly.
 * Nothing happens until the server confirms the bridge is live
 * (GET /ubuntu-sso/status), so a half-configured install keeps the
 * ordinary form and nobody is locked out by a missing secret.
 */

const STATUS_URL = "/ubuntu-sso/status";
const LOGIN_URL = "/ubuntu-sso/login";
const SIGNUP_STATUS_URL = "/self-signup/status";
const SIGNUP_URL = "/self-signup";

const LOGIN_PAGE = "/auth/login";
const REGISTER_PAGE = "/auth/register";

/**
 * Auth pages this touches. /auth/register-admin is left alone on
 * purpose: it creates the very first administrator, and there is no
 * account for single sign-on to sign in as yet.
 */
const SSO_PAGES = [LOGIN_PAGE, REGISTER_PAGE];

const CONTAINER_CLASS = "cms-sso";
const STYLE_ID = "cms-sso-styles";

/** Ubuntu orange, matching the palette in app.tsx. */
const UBUNTU_ORANGE = "#e95420";
const UBUNTU_ORANGE_DARK = "#c4471b";

const STYLES = `
  .${CONTAINER_CLASS} {
    display: flex;
    flex-direction: column;
    gap: 12px;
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

  /* The alternatives: present, but not competing with the main way in. */
  .${CONTAINER_CLASS}__alternatives {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .${CONTAINER_CLASS}__link {
    flex: 1 1 0;
    padding: 8px 12px;
    border: 1px solid currentColor;
    border-radius: 4px;
    color: inherit;
    font-size: 1.2rem;
    line-height: 1.4;
    opacity: 0.75;
    text-align: center;
    text-decoration: none;
    white-space: nowrap;
  }

  .${CONTAINER_CLASS}__link:hover {
    opacity: 1;
  }

  .${CONTAINER_CLASS}__note {
    margin: 0;
    font-size: 1.2rem;
    line-height: 1.5;
    opacity: 0.75;
    text-align: center;
  }

  .${CONTAINER_CLASS}__field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 1.2rem;
  }

  .${CONTAINER_CLASS}__field input {
    padding: 8px 12px;
    border: 1px solid currentColor;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 1.4rem;
  }

  .${CONTAINER_CLASS}__submit {
    padding: 9px 16px;
    border: 0;
    border-radius: 4px;
    background: ${UBUNTU_ORANGE};
    color: #ffffff;
    cursor: pointer;
    font-size: 1.4rem;
    font-weight: 600;
  }

  .${CONTAINER_CLASS}__submit:hover {
    background: ${UBUNTU_ORANGE_DARK};
  }

  .${CONTAINER_CLASS}__submit[disabled] {
    cursor: progress;
    opacity: 0.6;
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
 * Whatever the panel is served under, so links stay relative to it
 * rather than assuming /admin.
 *
 * Read on every mount, never cached. The panel is a single page app:
 * bootstrap usually runs on /admin and only then routes to /auth/login,
 * so anything worked out up front is worked out from the wrong path.
 */
const adminBase = () => {
  const { pathname } = window.location;
  const at = pathname.lastIndexOf("/auth/");

  return at === -1 ? pathname.replace(/\/+$/, "") : pathname.slice(0, at);
};

const query = () => new URLSearchParams(window.location.search);

/**
 * Whether the email form should be left on the page.
 *
 * On the login page that is an explicit choice — the "Log in with
 * email" link. On the register page it is any invitation token, because
 * that is the only way registering can work at all.
 */
const wantsEmailForm = (page: string) =>
  page === LOGIN_PAGE
    ? query().get("method") === "email"
    : Boolean(query().get("registrationToken"));

/**
 * The form on the page, identified by its email field rather than by a
 * class name, which is generated and changes between builds.
 */
const findForm = () => {
  const field = document.querySelector('form input[name="email"]');

  return field ? field.closest("form") : null;
};

/** "Forgot your password?", which has nothing to serve without the form. */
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
  const error = query().get("error");

  return error ? error.slice(0, 300) : null;
};

const element = (tag: string, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = `${CONTAINER_CLASS}__${className}`;

  if (text) {
    node.textContent = text;
  }

  return node;
};

const link = (className: string, href: string, text: string) => {
  const node = element("a", className, text) as HTMLAnchorElement;
  node.href = href;

  return node;
};

const build = (backendUrl: string, page: string) => {
  const container = document.createElement("div");
  container.className = CONTAINER_CLASS;

  const error = signInError();

  if (error) {
    const message = element("p", "error", error);
    message.setAttribute("role", "alert");
    container.appendChild(message);
  }

  container.appendChild(
    link(
      "button",
      `${backendUrl}${LOGIN_URL}`,
      page === REGISTER_PAGE
        ? "Sign up with Ubuntu One"
        : "Sign in with Ubuntu One"
    )
  );

  const alternatives = element("div", "alternatives");

  if (page === LOGIN_PAGE) {
    alternatives.appendChild(
      link(
        "link",
        `${adminBase()}${LOGIN_PAGE}?method=email`,
        "Log in with email"
      )
    );
  }

  if (signup.enabled) {
    alternatives.appendChild(
      link("link", `${adminBase()}${REGISTER_PAGE}`, "Register with email")
    );
  }

  container.appendChild(alternatives);

  return container;
};

const field = (name: string, label: string, type = "text") => {
  const wrapper = element("div", "field");
  const input = document.createElement("input");

  input.name = name;
  input.type = type;
  input.required = true;
  input.setAttribute(
    "autocomplete",
    type === "password" ? "new-password" : name
  );
  input.id = `cms-signup-${name}`;

  const caption = document.createElement("label");
  caption.htmlFor = input.id;
  caption.textContent = label;

  wrapper.append(caption, input);

  return { wrapper, input };
};

/**
 * A form that makes an account with nothing attached to it.
 *
 * Strapi's own register form cannot be used without an invitation
 * token, so this stands in for it and posts to /self-signup instead.
 * Everything it can do is decided on the server: the role is fixed
 * there, so the worst this can produce is an account that sees an
 * empty panel until somebody grants it something.
 */
const buildSignup = (backendUrl: string, domains: string[]) => {
  const container = document.createElement("div");
  container.className = CONTAINER_CLASS;

  const form = document.createElement("form");
  form.className = CONTAINER_CLASS;
  form.noValidate = true;

  const first = field("firstname", "First name");
  const last = field("lastname", "Last name");
  const email = field("email", "Email", "email");
  const password = field("password", "Password", "password");

  last.input.required = false;

  const message = element("p", "error");
  message.setAttribute("role", "alert");
  message.hidden = true;

  const submit = element("button", "submit", "Create account");
  (submit as HTMLButtonElement).type = "submit";

  const note = element(
    "p",
    "note",
    `Accounts are for ${domains.join(" and ")} addresses, and start with ` +
      "no access. An administrator grants that afterwards."
  );

  form.append(
    message,
    first.wrapper,
    last.wrapper,
    email.wrapper,
    password.wrapper,
    submit,
    note
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    message.hidden = true;
    (submit as HTMLButtonElement).disabled = true;

    try {
      const response = await fetch(`${backendUrl}${SIGNUP_URL}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstname: first.input.value,
          lastname: last.input.value,
          email: email.input.value,
          password: password.input.value,
        }),
      });

      if (response.ok) {
        // Straight to the email form, with the address they just used.
        window.location.href = `${adminBase()}${LOGIN_PAGE}?method=email`;

        return;
      }

      const body = await response.json().catch(() => ({}));

      message.textContent =
        body?.error?.message ?? "That did not work. Please try again.";
      message.hidden = false;
    } catch {
      message.textContent = "Could not reach the server. Please try again.";
      message.hidden = false;
    }

    (submit as HTMLButtonElement).disabled = false;
  });

  container.appendChild(form);

  return container;
};

/** Whether self-signup is configured, answered once by the server. */
let signup = { enabled: false, domains: [] as string[] };

const mount = (backendUrl: string) => {
  const page = currentPage();

  if (!page || document.querySelector(`.${CONTAINER_CLASS}`)) {
    return;
  }

  const form = findForm();

  if (!form) {
    return;
  }

  // An invitation, or somebody who asked for the email form: leave the
  // page exactly as Strapi built it.
  if (wantsEmailForm(page)) {
    return;
  }

  const replacement =
    page === REGISTER_PAGE && signup.enabled
      ? buildSignup(backendUrl, signup.domains)
      : build(backendUrl, page);

  form.insertAdjacentElement("afterend", replacement);

  // Taken off the page rather than hidden: the ways back in are links
  // now, so leaving the fields in the document would only offer
  // something that does not work from here.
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

  try {
    const response = await fetch(`${backendUrl}${SIGNUP_STATUS_URL}`);

    if (response.ok) {
      const body = await response.json();

      signup = {
        enabled: Boolean(body?.enabled),
        domains: Array.isArray(body?.domains) ? body.domains : [],
      };
    }
  } catch {
    // Signing up stays off, and nothing offers it.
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
