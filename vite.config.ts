import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built site works from any subpath (e.g. GitHub Pages at /<repo>/).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5175 },
});
