import 'dotenv/config';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const catalog = ['crm','connect','business-os','projects','rental-os'];
export default defineConfig(() => {
  const id = process.env.APP_PRODUCT || 'crm';
  if (!catalog.includes(id)) throw new Error('Unknown APP_PRODUCT.');
  const backend = 'http://127.0.0.1:' + (process.env.PORT || '4100');
  return {
    root: path.resolve('apps', id), plugins: [react()],
    server: { fs: { allow: [process.cwd()] }, proxy: { '/api': backend, '/webhooks': backend } },
    build: { outDir: path.resolve('dist/apps', id), emptyOutDir: true }
  };
});
