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
const defaultSite = onVercel && vercelDomain ? `https://${vercelDomain}` : 'https://veyraform.example';
const site = new URL(env.PUBLIC_SITE_URL || defaultSite);
const publicPort = site.port || (site.protocol === 'https:' ? '443' : '80');

export default defineConfig({
  site: site.href,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  security: {
    checkOrigin: true,
    allowedDomains: [
      { hostname: site.hostname, protocol: site.protocol.slice(0, -1), port: publicPort },
    ],
  },
  adapter: onVercel ? vercel() : node({ mode: 'standalone' }),
  integrations: [sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/api/') })],
  vite: { plugins: [tailwindcss()] },
});
