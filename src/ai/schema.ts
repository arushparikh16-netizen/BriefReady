import { z } from 'zod';

export const KINDS = ['deliverable', 'page', 'feature', 'deadline', 'urgency', 'budget', 'content', 'platform', 'style', 'revisions', 'done', 'constraint', 'other'] as const;

export const AiItemSchema = z.object({
  kind: z.enum(KINDS),
  label: z.enum(['CONFIRMED', 'UNCLEAR']),
  summary: z.string().min(1).max(200),
  quote: z.string().min(2).max(400),
  slot: z.string().max(40).optional(),
});

export const AiResponseSchema = z.object({ items: z.array(AiItemSchema).max(60) });

export const SupportResponseSchema = z.object({
  results: z.array(z.object({ i: z.number().int().nonnegative(), supported: z.boolean() })).max(80),
});

export const AnalyseBodySchema = z.object({
  text: z.string().min(1).max(4000),
  doc: z.enum(['request', 'reply']).optional(),
  projectType: z.enum(['website', 'app', 'design', 'content', 'general']).optional(),
});

/** Pull the first JSON object out of a model reply (models sometimes wrap it in prose or code fences). */
export function extractJson(s: string): unknown {
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON object in model reply');
  return JSON.parse(s.slice(start, end + 1));
}
