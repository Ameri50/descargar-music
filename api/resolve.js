import { resolveHandler } from '../server/handler.js';

// Función serverless de Vercel: la misma lógica que en `npm run dev`.
export default async function handler(req, res) {
  await resolveHandler(req, res);
}
