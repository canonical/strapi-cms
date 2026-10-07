import type { Core } from '@strapi/strapi';

import { SITES, siteUrl } from '../src/sites';

/**
 * Where the renderer lives, as the browser addresses it.
 *
 * All four sites are served by one renderer and may well share a URL, so
 * the list is deduplicated — otherwise the policy repeats the same
 * origin once per site.
 */
const renderers = [...new Set(SITES.map((site) => siteUrl(site)))];

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',

  /**
   * The admin's own Content Security Policy.
   *
   * Strapi's default is `connect-src 'self' https:`, which is fine until
   * the admin has to talk to something of ours over plain HTTP. The
   * preview panel does: it POSTs the edit form to the renderer's
   * `/_cms/preview` so the page can be rendered from values that have
   * not been saved. On localhost that is `http://localhost:8067`, which
   * is neither `'self'` nor `https:`, so the browser refused the request
   * before it left the page — reported as a bare "Failed to fetch", with
   * the preview quietly falling back to the last saved version.
   *
   * `frame-src` is handled separately by the preview feature's own
   * `allowedOrigins`; this adds the matching permission to connect.
   */
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'connect-src': ["'self'", 'https:', ...renderers],
          // Strapi's own defaults, restated because naming any directive
          // replaces the whole set rather than merging into it.
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'https://market-assets.strapi.io',
          ],
          'media-src': ["'self'", 'data:', 'blob:'],
          upgradeInsecureRequests: null,
        },
      },
    },
  },

  'strapi::cors',
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
