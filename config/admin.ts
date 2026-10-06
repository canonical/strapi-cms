import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Admin => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET')!,
  },
  apiToken: {
    salt: env('API_TOKEN_SALT')!,
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT')!,
    },
  },
  secrets: {
    encryptionKey: env('ENCRYPTION_KEY')!,
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
    docLinks: env.bool('FLAG_DOC_LINKS', true),
  },

  /**
   * Live preview inside the editor: the page renders in a panel beside
   * the form, with a Draft / Published toggle.
   *
   * The website serves an unpublished page only to a request carrying
   * PREVIEW_TOKEN, so the draft URL includes it.
   */
  preview: {
    enabled: true,
    config: {
      allowedOrigins: [env('WEBSITE_URL', 'http://localhost:8001')],

      async handler(uid, { documentId, status }) {
        // Each type knows its own URL: a CMS page by its route, an
        // engage page by its path. Both are served by the website at
        // that address, so the preview is the real page.
        const addresses: Record<string, string> = {
          'api::page.page': 'route',
          'api::engage-page.engage-page': 'path',
        };

        const field = addresses[uid];

        if (!field) {
          return null;
        }

        const entry = await strapi.documents(uid as any).findOne({
          documentId,
          fields: [field],
          status: 'draft',
        });

        const route = (entry as Record<string, string> | null)?.[field];

        if (!route) {
          return null;
        }

        const website = env('WEBSITE_URL', 'http://localhost:8001').replace(
          /\/+$/,
          ''
        );

        // Both URLs carry the token: the website only relaxes
        // frame-ancestors for a request that has it, so without one the
        // Published toggle would render an empty frame. `version` picks
        // which copy is rendered.
        const token = encodeURIComponent(env('PREVIEW_TOKEN', ''));
        const version = status === 'published' ? '&version=published' : '';

        return `${website}${route}?preview=${token}${version}`;
      },
    },
  },
});

export default config;
