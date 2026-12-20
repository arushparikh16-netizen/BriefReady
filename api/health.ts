import type { VercelRequest, VercelResponse } from '@vercel/node';
import { health } from '../server/handler';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(health(process.env));
}
