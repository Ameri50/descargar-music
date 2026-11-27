import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveHandler } from './handler.js';

try {
  process.loadEnvFile();
} catch {
  // Sin .env: el endpoint responde con la vista básica de oEmbed.
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const port = Number(process.env.PORT) || 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function sendFile(res, filePath) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(filePath);
    res.setHeader('content-type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
    res.setHeader('cache-control', filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('No encontrado');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${port}`);

  if (url.pathname === '/api/resolve') {
    await resolveHandler(req, res);
    return;
  }

  if (url.pathname === '/api/resolve/') {
    await resolveHandler(req, res);
    return;
  }

  const safePath = path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
  const target = path.join(dist, safePath);
  if (!target.startsWith(dist)) {
    res.statusCode = 403;
    res.end('Prohibido');
    return;
  }

  if (url.pathname === '/' || url.pathname === '') {
    await sendFile(res, path.join(dist, 'index.html'));
    return;
  }

  const attempt = path.extname(target) ? target : `${target}.html`;
  try {
    await stat(attempt);
    await sendFile(res, attempt);
  } catch {
    // SPA: cualquier ruta desconocida vuelve a index.html
    await sendFile(res, path.join(dist, 'index.html'));
  }
});

server.listen(port, () => {
  console.log(`MusicLink Downloader en http://localhost:${port}`);
});
