// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // BASE_PATH / SITE_URL are only set by the GitHub Pages preview workflow
  site: process.env.SITE_URL || 'https://brassica.me',
  base: process.env.BASE_PATH || '/',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'ar'],
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
