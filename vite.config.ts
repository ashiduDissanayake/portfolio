import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { getRequestListener } from '@hono/node-server';
import { api } from './server/api.ts';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'portfolio-api',
      configureServer(server) {
        const listener = getRequestListener(api.fetch);
        server.middlewares.use((req, res, next) => {
          if ((req.url ?? '').startsWith('/api/')) void listener(req, res);
          else next();
        });
      }
    }
  ],
  build: { outDir: '.build/client', emptyOutDir: true }
});
