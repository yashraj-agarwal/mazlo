import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

const mode = process.argv.includes('dev') ? 'development' : 'production';
const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
const site = new URL(env.PUBLIC_SITE_URL || 'https://veyraform.example');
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
  adapter: node({ mode: 'standalone' }),
  integrations: [sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/api/') })],
  vite: { plugins: [tailwindcss()] },
});
