import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode}) => ({
  base: './',
  plugins: [react(), ...(['atlas-web', 'atlas-server'].includes(mode) ? [{
    name: 'atlas-web-entry',
    transformIndexHtml: {
      order: 'pre' as const,
      handler: (html: string) => html.replace('/src/main.tsx', '/src/web-startup.ts'),
    },
  }] : [])],
  server: {host: '127.0.0.1'},
}));
