import type { Core } from '@strapi/strapi';

import { DEFAULT_SITE, isSite, SITES, siteUrl } from '../src/sites';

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
   * Which address the panel points at is a per-site question, not a
   * global one. One renderer serves ubuntu.com, canonical.com,
   * jp.ubuntu.com and cn.ubuntu.com, and tells them apart by Host — so
   * the preview has to ask the entry which site it belongs to and use
   * that site's URL. A single `WEBSITE_URL` sent every preview to
   * ubuntu.com's own app, which has no idea about canonical.com's pages
   * and renders the CMS's old chrome for ubuntu.com's.
   *
   * The renderer serves an unpublished page only to a request carrying
   * PREVIEW_TOKEN, so the URL includes it.
   */
  preview: {
    enabled: true,
    config: {
      // Every site, because any of them may be the one in the panel —
      // deduplicated, since all four may be served by one renderer and
      // the policy would otherwise repeat the same origin four times.
      allowedOrigins: [...new Set(SITES.map((site) => siteUrl(site)))],

      async handler(uid, { documentId, status }) {
        // Each type knows its own URL and its own site: a CMS page by
        // its route, and by the site of the bubble its route put it in;
        // an engage page by its path, and by the site it carries.
        const addresses: Record<string, string> = {
          'api::page.page': 'route',
          'api::engage-page.engage-page': 'path',
        };

        const field = addresses[uid];

        if (!field) {
          return null;
        }

        const isPage = uid === 'api::page.page';

        const entry = (await strapi.documents(uid as any).findOne({
          documentId,
          fields: isPage ? [field] : [field, 'site'],
          populate: isPage ? { bubble: { fields: ['site'] } } : undefined,
          status: 'draft',
        })) as Record<string, any> | null;

        const route = entry?.[field];

        if (!route) {
          return null;
        }

        // A page with no bubble yet — one being written at a route no
        // bubble covers — has no site either. The default is the only
        // answer available, and is right for the common case.
        const asked = isPage ? entry?.bubble?.site : entry?.site;
        const site = isSite(asked) ? asked : DEFAULT_SITE;
        const website = siteUrl(site);

        // Both URLs carry the token: the renderer only relaxes
        // frame-ancestors for a request that has it, so without one the
        // panel shows a blank frame rather than the page.
        const token = env('PREVIEW_TOKEN', '');
        const version = status === 'published' ? '&version=published' : '';

        // `site` as well as the token, because the panel asks over
        // localhost, where the Host header names no site at all.
        return (
          `${website}${route}?preview=${token}&site=${site}${version}`
        );
      },
    },
  },
});

export default config;
