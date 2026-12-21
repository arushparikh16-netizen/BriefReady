// Source for the Vercel function api/analyse.js (bundled with `npm run build:api`).
import { handleAnalyse } from './handler';

type Req = { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } };
type Res = { setHeader(k: string, v: string): void; status(c: number): Res; json(b: unknown): void };

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0].trim();
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = undefined; } }
  const out = await handleAnalyse(body, ip);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(out.status).json(out.json);
}
