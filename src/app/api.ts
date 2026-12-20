import { analyseText } from '../core/analyse';
import type { Analysis, ProjectType } from '../core/types';

export interface Health { ok: boolean; ai: boolean; model: string | null }

export async function getHealth(): Promise<Health | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch('/api/health', { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = (await r.json()) as Health;
    return typeof j.ai === 'boolean' ? j : null;
  } catch {
    return null;
  }
}

/** Ask the server (AI + rules). If it cannot be reached, run the same rules in the browser: basic mode. */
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
    const reason = r.status === 429
      ? 'The server is busy (rate limit), so this was analysed in your browser with the rules-only basic mode.'
      : r.status === 404
        ? 'Running in your browser: this page has no AI server attached. Basic mode (rules only) gives the full review.'
        : `The AI server had a problem (${r.status}), so this was analysed in your browser with the rules-only basic mode.`;
    return local(text, doc, projectType, reason);
  } catch {
    return local(text, doc, projectType, 'Running in your browser: no AI server reachable. Basic mode (rules only) gives the full review.');
  }
}

async function local(text: string, doc: 'request' | 'reply', projectType: ProjectType | undefined, reason: string): Promise<Analysis> {
  return analyseText(text, { mode: 'basic', modeReason: reason, doc, projectType });
}
