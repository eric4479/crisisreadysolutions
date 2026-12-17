// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://crisisreadysolutions.com',
  build: { format: 'directory' },
  integrations: [sitemap({ filter: (url) => !['/book/','/dashboard/'].includes(new URL(url).pathname) })],
});
