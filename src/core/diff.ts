// Re-check diff: what changed between two analyses of the (edited) request.
import type { Analysis, Item } from './types';

export interface DiffRow {
  type: 'added' | 'removed' | 'changed';
  summary: string;
  from?: string;
  to?: string;
}

const key = (i: Item) => (i.label === 'MISSING' ? `missing|${i.slot}` : `${i.kind}|${i.slot ?? ''}|${i.quote.toLowerCase()}`);

export function diffAnalyses(prev: Analysis, next: Analysis): DiffRow[] {
  const a = new Map(prev.items.map((i) => [key(i), i]));
  const b = new Map(next.items.map((i) => [key(i), i]));
  const rows: DiffRow[] = [];
  for (const [k, n] of b) {
    const p = a.get(k);
    if (!p) rows.push({ type: 'added', summary: n.summary, to: n.label });
    else if (p.label !== n.label) rows.push({ type: 'changed', summary: n.summary, from: p.label, to: n.label });
  }
  for (const [k, p] of a) if (!b.has(k)) rows.push({ type: 'removed', summary: p.summary, from: p.label });
  return rows;
}
