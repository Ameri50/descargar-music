import { analyze, ApiError } from './spotify.js';

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

/**
 * Handler compatible con Node http, el middleware de Vite y las
 * funciones de Vercel (req, res).
 */
export async function resolveHandler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const input = url.searchParams.get('url') || '';

  try {
    const data = await analyze(input);
    sendJson(res, 200, data);
  } catch (err) {
    if (err instanceof ApiError) {
      sendJson(res, err.status, {
        code: err.code,
        message: err.message,
        ...(err.extra?.detail ? { detail: err.extra.detail } : {}),
      });
      return;
    }
    console.error('analyze failed:', err);
    sendJson(res, 500, {
      code: 'internal',
      message: 'No se pudo analizar el enlace. Intenta de nuevo en unos minutos.',
    });
  }
}
