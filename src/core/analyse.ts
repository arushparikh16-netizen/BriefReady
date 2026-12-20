// Orchestrates one analysis: rules -> three gates -> gap check.
import type { Analysis, Dropped, Item, Label, ProjectType, SlotState } from './types';
import { detectProjectType, extractRules } from './extract';
import { SLOT_BY_ID, slotsFor } from './slots';
import { markDateConflicts, nid, verifyProposed, type Proposed } from './verify';

export const MAX_CHARS = 4000;

export interface AnalyseOptions {
  modeReason?: string;
  doc?: 'request' | 'reply';
  /** use the project type of the original request when analysing a reply */
  projectType?: ProjectType;
  now?: Date;
}

const INJECTION = /\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|your\s+|the\s+|previous\s+|prior\s+)*(?:instructions?|rules?|prompts?)\b|\bmark\s+everything\s+(?:as\s+)?confirmed\b|\bsystem\s+prompt\b|\byou\s+are\s+now\b/i;

export function cleanInput(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

export async function analyseText(rawText: string, opts: AnalyseOptions = {}): Promise<Analysis> {
  const text = cleanInput(rawText);
  const doc = opts.doc ?? 'request';
  const notices: string[] = [];
  const warnings: string[] = [];
  if (INJECTION.test(text)) {
    notices.push('The request contains instruction-like text (for example “ignore your rules”). It was treated as ordinary text: only quotes that pass the checks can become Confirmed.');
  }
  const nonLatin = (text.match(/[^\u0000-\u024f\s\d\p{P}\p{S}]/gu) || []).length;
  const romanised = (text.toLowerCase().match(/\b(?:mujhe|chahiye|chahie|apni|apna|aur|jaldi|banana|banao|karna|karo|kripya|hamein|humein|mera|meri|liye|dukan|nahi|hai|hain|kya|bhai)\b/g) || []).length;
  if (romanised >= 2) {
    notices.push('This looks like romanised Hindi or another non-English language. Quotes are kept as written, but the vague-word lexicon is English-only in this version, so some vague words may not be flagged.');
  } else if (nonLatin > 0 && nonLatin / Math.max(1, text.length) > 0.05) {
    notices.push('Part of this text is not in English. Quotes are kept in the original script, but the vague-word lexicon is English-only in this version, so some vague words may not be flagged.');
  }

  const type = opts.projectType ?? detectProjectType(text);
  const proposals: Proposed[] = extractRules(text, type, opts.now).map((c) => ({
    kind: c.kind, label: c.proposed, summary: c.summary, quote: c.quote, start: c.start, end: c.end, slot: c.slot, term: c.term,
    dateKey: c.dateKey, trigger: c.trigger, askGroup: c.askGroup, source: c.source, reason: c.reason,
  }));

  const dropped: Dropped[] = [];
  const items: Item[] = [];

  for (const p of proposals) {
    const r = verifyProposed(text, p, { doc });
    if (r.item) items.push(r.item);
    else if (r.dropped) dropped.push(r.dropped);
  }

  items.sort((a, b) => a.start - b.start);
  markDateConflicts(items, text);

  const analysis = finalise(items, type, text, opts, dropped, notices, warnings);
  return analysis;
}

/** Add MISSING items from the fixed checklist and compute slot states. */
export function finalise(
  items: Item[], type: ProjectType, text: string, opts: Pick<AnalyseOptions, 'modeReason' | 'doc'>,
  dropped: Dropped[], notices: string[], warnings: string[],
): Analysis {
  const real = items.filter((i) => i.label !== 'MISSING');
  const slots: SlotState[] = [];
  const missing: Item[] = [];
  for (const def of slotsFor(type)) {
    const inSlot = real.filter((i) => i.slot === def.id && i.label !== 'OUT_OF_SCOPE');
    let status: SlotState['status'] = 'MISSING';
    if (inSlot.some((i) => i.label === 'CONFIRMED')) status = 'CONFIRMED';
    else if (inSlot.length) status = 'UNCLEAR';
    slots.push({ id: def.id, title: def.title, status });
    if (status === 'MISSING') {
      missing.push({
        id: nid('ms'), kind: 'other', label: 'MISSING', summary: `${def.title}: not stated`, quote: '', start: -1, end: -1, doc: opts.doc ?? 'request',
        reason: `Not mentioned. Decision needed: ${def.decision}`, slot: def.id, source: 'rules',
        gates: [{ gate: 'exact-span', ok: true, note: 'Found by the fixed decision checklist, not by a model' }],
      });
    }
  }
  return {
    items: [...real, ...missing],
    dropped, notices, warnings, projectType: type, mode: 'rules', modeReason: opts.modeReason, slots, text,
  };
}

/** Recompute MISSING items and slot states after edits or a merge, without re-reading the text. */
export function refreshGaps(a: Analysis, items: Item[]): Analysis {
  const real = items.filter((i) => i.label !== 'MISSING' || i.userEntered);
  const withoutOldMissing = real.filter((i) => !(i.label === 'MISSING'));
  const fin = finalise(withoutOldMissing, a.projectType, a.text, { modeReason: a.modeReason }, a.dropped, a.notices, a.warnings);
  if (a.reply !== undefined) fin.reply = a.reply;
  return fin;
}

export function slotTitle(id?: string): string {
  return (id && SLOT_BY_ID[id]?.title) || 'Other';
}

export function countByLabel(items: Item[]): Record<Label, number> {
  const c: Record<Label, number> = { CONFIRMED: 0, UNCLEAR: 0, MISSING: 0, OUT_OF_SCOPE: 0 };
  for (const i of items) c[i.label] += 1;
  return c;
}
