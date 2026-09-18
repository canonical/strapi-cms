import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS')!,
  },
  // Scheduled publishing runs on a cron task, added in src/publishing
  // rather than listed here. Strapi defaults this to false, and while
  // the scheduler happens to work either way — the provider starts the
  // service regardless — leaving it off would be misleading.
  cron: {
    enabled: true,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});

export default config;
