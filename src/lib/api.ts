import type { AnalyzeResponse } from '../types';

export class ApiError extends Error {
  code: string;

  constructor(message: string, code = 'error') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

async function request(path: string): Promise<AnalyzeResponse> {
  let response: Response;
  try {
    response = await fetch(path);
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Revisa tu conexión.', 'network');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || 'No se pudo analizar el enlace. Intenta de nuevo.',
      data?.code || 'error'
    );
  }

  return data as AnalyzeResponse;
}

export function analyzeLink(url: string): Promise<AnalyzeResponse> {
  return request(`/api/resolve?url=${encodeURIComponent(url)}`);
}

export function loadDeezerAlbum(id: string, spotifyUrl: string): Promise<AnalyzeResponse> {
  const params = new URLSearchParams({ mode: 'deezer', id, url: spotifyUrl });
  return request(`/api/resolve?${params.toString()}`);
}
