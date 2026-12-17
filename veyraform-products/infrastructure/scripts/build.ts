import { build as buildBrowser } from 'vite';
import { build as buildServer } from 'esbuild';
import { products } from '../../packages/shared/products.js';

for (const product of products) {
  process.env.APP_PRODUCT = product;
  await buildBrowser({ configFile: 'vite.config.ts' });
}
await buildServer({
  entryPoints: ['packages/server/index.ts'], outfile: 'dist/server/index.js',
  bundle: true, platform: 'node', target: 'node24', format: 'esm', packages: 'external'
});
