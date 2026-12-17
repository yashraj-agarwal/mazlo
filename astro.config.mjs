import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import identity from './src/data/site-identity.json' with { type: 'json' };

const onVercel = process.env.VERCEL === '1';
const site = new URL(identity.url);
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
    const path = new URL(page).pathname.replace(/\/$/, '');
    return !/^\/(?:404(?:\.html)?$|robots\.txt$|api(?:\/|$)|preview(?:\/|$))/.test(path);
  } })],
  vite: { plugins: [tailwindcss()] },
});
