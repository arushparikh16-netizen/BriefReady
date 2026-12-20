import { analyseText } from '../core/analyse';
import type { Analysis, ProjectType } from '../core/types';

export interface Health { ok: boolean; engine: string }

export async function getHealth(): Promise<Health | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch('/api/health', { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = (await r.json()) as Health;
    return j && j.ok ? j : null;
  } catch {
    return null;
  }
}

/** Ask the server. If it cannot be reached (or this is the single-file build), run the same rules in the browser: the result is identical. */
export async function analyse(text: string, doc: 'request' | 'reply' = 'request', projectType?: ProjectType): Promise<Analysis> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 30000);
    const r = await fetch('/api/analyse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, doc, projectType }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (r.ok) {
      const j = (await r.json()) as Analysis;
      if (j && Array.isArray(j.items)) return j;
    }
    return local(text, doc, projectType, r.status === 429 ? 'The server is busy (rate limit), so this was analysed in your browser. The result is the same.' : undefined);
  } catch {
    return local(text, doc, projectType);
  }
}

async function local(text: string, doc: 'request' | 'reply', projectType: ProjectType | undefined, reason?: string): Promise<Analysis> {
  return analyseText(text, { modeReason: reason, doc, projectType });
}
