// Framework-agnostic request handler. Stateless: nothing is stored, nothing is logged.
import { analyseText } from '../src/core/analyse';
import { AnalyseBodySchema } from './schema';
import type { Analysis } from '../src/core/types';

export interface HandlerResult {
  status: number;
  json: unknown;
}

// --- tiny in-memory rate limit (best effort on serverless; per instance) ---
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, limit = 30, windowMs = 60_000, now = Date.now()): boolean {
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > limit;
}

export function health() {
  return { ok: true, engine: 'rules' };
}

export async function handleAnalyse(body: unknown, ip: string): Promise<HandlerResult> {
  if (rateLimited(ip)) return { status: 429, json: { error: 'Too many requests. Please wait a minute.' } };
  const parsed = AnalyseBodySchema.safeParse(body);
  if (!parsed.success) return { status: 400, json: { error: 'Send JSON like {"text": "..."} (1 to 4000 characters).' } };
  const { text, doc, projectType } = parsed.data;
  const a = await analyseText(text, { doc, projectType });
  return { status: 200, json: a satisfies Analysis };
}
