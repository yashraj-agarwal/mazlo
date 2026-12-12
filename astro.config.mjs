import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

const mode = process.argv.includes('dev') ? 'development' : 'production';
const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
const onVercel = process.env.VERCEL === '1';
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const defaultSite = onVercel && vercelDomain ? `https://${vercelDomain}` : 'https://startup-henna-nine.vercel.app';
const site = new URL(process.env.PUBLIC_SITE_URL || env.PUBLIC_SITE_URL || defaultSite);
const publicPort = site.port || (site.protocol === 'https:' ? '443' : '80');

export default defineConfig({
  site: site.href,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  redirects: {
    '/preview/': { status: 308, destination: '/' },
    '/preview/contact/': { status: 308, destination: '/contact/' },
    '/preview/designs/': { status: 308, destination: '/designs/' },
  },
  security: {
    checkOrigin: true,
    allowedDomains: [
      { hostname: site.hostname, protocol: site.protocol.slice(0, -1), port: publicPort },
    ],
  },
  adapter: onVercel ? vercel() : node({ mode: 'standalone' }),
  integrations: [sitemap({ filter: (page) => {
    const path = new URL(page).pathname;
    return path !== '/404/' && !path.startsWith('/api/') && !path.startsWith('/preview/');
  } })],
  vite: { plugins: [tailwindcss()] },
});
