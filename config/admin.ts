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
        if (uid !== 'api::page.page') {
          return null;
        }

        const page = await strapi.documents('api::page.page').findOne({
          documentId,
          fields: ['route'],
          status: 'draft',
        });

        const route = (page as { route?: string } | null)?.route;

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
