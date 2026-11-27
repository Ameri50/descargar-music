import { analyze, ApiError, loadDeezerAlbum } from './spotify.js';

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
  const mode = url.searchParams.get('mode') || '';

  try {
    if (mode === 'deezer') {
      const id = url.searchParams.get('id') || '';
      if (!/^\d+$/.test(id)) {
        throw new ApiError(400, 'invalid_id', 'Falta el álbum de Deezer que quieres abrir.');
      }
      sendJson(res, 200, await loadDeezerAlbum(id, input));
      return;
    }

    sendJson(res, 200, await analyze(input));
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
