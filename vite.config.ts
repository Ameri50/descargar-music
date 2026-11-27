import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolveHandler } from './server/handler.js';

try {
  process.loadEnvFile();
} catch {
  // Sin .env: el endpoint responde con la vista básica de oEmbed.
}

// En desarrollo el endpoint vive en este middleware; en Vercel lo sirve
// api/resolve.js con el mismo handler.
function apiPlugin() {
  return {
    name: 'musiclink-api',
    configureServer(server) {
      server.middlewares.use('/api/resolve', (req, res) => {
        resolveHandler(req, res).catch((err) => {
          console.error('API error:', err);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ code: 'internal', message: 'Error inesperado.' }));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
  server: { port: 5173 },
});
