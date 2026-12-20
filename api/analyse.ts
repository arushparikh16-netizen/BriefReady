import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleAnalyse } from '../server/handler';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0].trim();
  const out = await handleAnalyse(req.body, ip, process.env);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(out.status).json(out.json);
}
