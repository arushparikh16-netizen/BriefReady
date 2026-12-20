// Thin, provider-independent model adapter. Only used for (1) structured extraction and (2) a yes/no support check.
import { AiItemSchema, AiResponseSchema, SupportResponseSchema, extractJson } from './schema';
import { EXTRACT_SYSTEM, SUPPORT_SYSTEM, extractUser, supportUser } from './prompt';
import type { AiItem } from '../core/types';

export interface LlmConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function callModel(cfg: LlmConfig, system: string, user: string): Promise<string> {
  const f = cfg.fetchImpl ?? fetch;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), cfg.timeoutMs ?? 20000);
  try {
    const res = await f(`${cfg.baseUrl ?? 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: cfg.model, max_tokens: 2000, temperature: 0, system, messages: [{ role: 'user', content: user }] }),
    });
    if (!res.ok) throw new Error(`Model API returned ${res.status}`);
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (data.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
    if (!text) throw new Error('Empty model reply');
    return text;
  } finally {
    clearTimeout(t);
  }
}

/** Extraction: returns only items that match the schema. Malformed items are dropped, never repaired. */
export async function extractWithModel(cfg: LlmConfig, masked: string): Promise<AiItem[]> {
  const raw = await callModel(cfg, EXTRACT_SYSTEM, extractUser(masked));
  const parsed = AiResponseSchema.safeParse(extractJson(raw));
  if (parsed.success) return parsed.data.items as AiItem[];
  // salvage: keep individually valid items
  const json = extractJson(raw) as { items?: unknown[] };
  const ok: AiItem[] = [];
  for (const it of json.items ?? []) {
    const r = AiItemSchema.safeParse(it);
    if (r.success) ok.push(r.data as AiItem);
  }
  return ok;
}

export function makeSupportCheck(cfg: LlmConfig, masked: string) {
  return async (pairs: { i: number; summary: string; quote: string }[]): Promise<Record<number, boolean>> => {
    const raw = await callModel(cfg, SUPPORT_SYSTEM, supportUser(masked, pairs));
    const parsed = SupportResponseSchema.parse(extractJson(raw));
    const out: Record<number, boolean> = {};
    for (const r of parsed.results) out[r.i] = r.supported;
    return out;
  };
}
