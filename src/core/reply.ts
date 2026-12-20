// Reply Merge: the client's answer goes through the same pipeline and gates, then updates the review.
import type { Analysis, Item } from './types';
import { refreshGaps } from './analyse';
import { markDateConflicts } from './verify';

export interface Change {
  type: 'upgraded' | 'added';
  slot?: string;
  from?: string;
  summary: string;
  quote: string;
}

export function mergeReply(current: Analysis, reply: Analysis): { analysis: Analysis; changes: Change[] } {
  let items = current.items.map((i) => ({ ...i }));
  const changes: Change[] = [];
  const replyItems = reply.items.filter((r) => r.label !== 'MISSING').map((r) => ({ ...r, doc: 'reply' as const, source: 'reply' as const, mergedFromReply: true }));

  for (const r of replyItems) {
    if (r.label === 'CONFIRMED' || r.label === 'OUT_OF_SCOPE') {
      const dup = items.find((i) => i.label !== 'MISSING' && i.kind === r.kind && i.summary.toLowerCase() === r.summary.toLowerCase());
      if (dup) continue;
      // replace a Missing point for the same decision first, then an Unclear one of the same kind
      let idx = r.label === 'CONFIRMED' ? items.findIndex((i) => i.label === 'MISSING' && i.slot === r.slot) : -1;
      let from = idx >= 0 ? 'MISSING' : undefined;
      if (idx < 0 && r.label === 'CONFIRMED') {
        idx = items.findIndex((i) => i.label === 'UNCLEAR' && i.slot === r.slot && i.kind === r.kind && i.doc === 'request');
        if (idx >= 0) from = 'UNCLEAR';
      }
      if (idx >= 0) {
        items[idx] = r as Item;
        changes.push({ type: 'upgraded', slot: r.slot, from, summary: r.summary, quote: r.quote });
      } else {
        items.push(r as Item);
        changes.push({ type: 'added', slot: r.slot, summary: r.summary, quote: r.quote });
      }
    } else if (r.label === 'UNCLEAR') {
      const have = items.some((i) => i.slot === r.slot && i.label !== 'MISSING');
      if (have) continue;
      const idx = items.findIndex((i) => i.label === 'MISSING' && i.slot === r.slot);
      if (idx >= 0) items.splice(idx, 1);
      items.push(r as Item);
      changes.push({ type: 'added', slot: r.slot, from: 'MISSING', summary: r.summary, quote: r.quote });
    }
  }
  markDateConflicts(items.filter((i) => i.label !== 'MISSING'));
  const base: Analysis = { ...current, reply: reply.text };
  const merged = refreshGaps(base, items);
  merged.reply = reply.text;
  merged.notices = [...new Set([...current.notices, ...reply.notices])];
  return { analysis: merged, changes };
}
