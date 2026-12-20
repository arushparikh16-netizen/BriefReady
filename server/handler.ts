// Framework-agnostic request handler. Stateless: nothing is stored, nothing is logged.
import { analyseText } from '../src/core/analyse';
import { maskPII } from '../src/core/mask';
import { AnalyseBodySchema } from '../src/ai/schema';
import { extractWithModel, makeSupportCheck, type LlmConfig } from '../src/ai/llm';
import type { Analysis } from '../src/core/types';

export interface Env {
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL?: string;
  AI_DISABLED?: string;
}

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

export function llmConfig(env: Env, fetchImpl?: typeof fetch): LlmConfig | null {
  if (!env.ANTHROPIC_API_KEY || env.AI_DISABLED === '1') return null;
  return { apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', fetchImpl };
}

export function health(env: Env) {
  const cfg = llmConfig(env);
  return { ok: true, ai: !!cfg, model: cfg ? cfg.model : null };
}

export async function handleAnalyse(body: unknown, ip: string, env: Env, fetchImpl?: typeof fetch): Promise<HandlerResult> {
  if (rateLimited(ip)) return { status: 429, json: { error: 'Too many requests. Please wait a minute.' } };
  const parsed = AnalyseBodySchema.safeParse(body);
  if (!parsed.success) return { status: 400, json: { error: 'Send JSON like {"text": "..."} (1 to 4000 characters).' } };
  const { text, doc, projectType } = parsed.data;
  const cfg = llmConfig(env, fetchImpl);
  const masked = maskPII(text); // same length as the request, so offsets line up

  if (!cfg) {
    const a = await analyseText(text, { mode: 'basic', modeReason: 'AI service is not configured on this server - rules-only basic mode.', doc, projectType });
    return { status: 200, json: a satisfies Analysis };
  }
  try {
    const aiItems = await extractWithModel(cfg, masked);
    const a = await analyseText(text, { aiItems, searchText: masked, supportCheck: makeSupportCheck(cfg, masked), mode: 'ai', doc, projectType });
    return { status: 200, json: a satisfies Analysis };
  } catch (e) {
    const why = e instanceof Error ? e.message : 'unknown error';
    const a = await analyseText(text, { mode: 'basic', modeReason: `AI service failed (${why}) - showing the rules-only basic review.`, doc, projectType });
    return { status: 200, json: a satisfies Analysis };
  }
}
