// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://nakhapetov.com',
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes('/playbook/early-access') &&
        !page.includes('/playbook/chapter-1') &&
        !page.includes('/__protected') &&
        !page.includes('/pb/'),
    }),
  ],
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto',
  },
});
