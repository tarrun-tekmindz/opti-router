import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Cloudflare Workers (workerd) lacks a global MessageChannel, which
// react-dom/server requires at import time.  This banner polyfill runs
// before any module code so the renderer can initialise safely.
const cfPolyfillBanner = [
  'if(typeof MessageChannel==="undefined"){',
  'globalThis.MessageChannel=class{constructor(){const s=this;',
  'this.port1={onmessage:null,close(){},postMessage(d){if(s.port2.onmessage)s.port2.onmessage({data:d})}};',
  'this.port2={onmessage:null,close(){},postMessage(d){if(s.port1.onmessage)s.port1.onmessage({data:d})}}}}}',
].join('');

export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  integrations: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  vite: {
    plugins: [tailwindcss()],
    envPrefix: ['PUBLIC_', 'VITE_'],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@elements': path.resolve(__dirname, '../../packages/elements/src'),
      },
    },
    build: {
      rollupOptions: {
        output: { banner: cfPolyfillBanner },
      },
    },
  },
});
