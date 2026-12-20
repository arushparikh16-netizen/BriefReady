// The three-gate verifier. Nothing reaches the user as CONFIRMED unless it passes all three.
//   Gate 1  exact span   - the quote is word-for-word in the request
//   Gate 2  support      - the quote really backs the point (not negated, hedged, conditional)
//   Gate 3  label rule   - specific (number, name, date, responsibility) = Confirmed; vague = Unclear
import type { Doc, Dropped, GateResult, Item, Kind, Label, Source } from './types';
import {
  ALL_VAGUE_WORDS, COLOUR_RE, CONDITION_RE, DELIVERABLE_TYPES, FEATURES, HEDGE_RE, NEGATION_RE, NUMBER_WORDS, PAGE_NAMED_RE,
  PLATFORM_RE, POLITE_OPENERS, SOFT_RE, wordListRe,
} from './lexicon';
import { KIND_TO_SLOT } from './slots';
import { blank, findSpan, sentenceAt } from './text';

export interface Proposed {
  kind: Kind;
  label: 'CONFIRMED' | 'UNCLEAR';
  summary: string;
  quote: string;
  start?: number;
  end?: number;
  slot?: string;
  term?: string;
  dateKey?: string;
  trigger?: string;
  askGroup?: string;
  source: Source;
  reason?: string;
}

let seq = 0;
export function nid(prefix = 'it'): string {
  seq += 1;
  return `${prefix}_${seq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const SCOPE_KINDS: Kind[] = ['feature', 'page', 'deliverable'];
const HAS_VERB = /\b(?:need|needs|want|wants|should|must|will|would|have|has|is|are|am|was|be|make|build|create|include|add|get|do|does|can|require|like|prefer|provide|send|take|keep|looking)\b/i;
const CLAUSE_BREAK_START = /^\s*(?:just|only|instead|rather|but|however|although|though|whereas|except)\b/i;

interface Clause {
  start: number;
  end: number;
}

function clausesOf(text: string, sent: { start: number; end: number }): Clause[] {
  const out: Clause[] = [];
  const re = /,|;|\s+(?:but|however|although|though|whereas)\s+/gi;
  let last = sent.start;
  const slice = text.slice(sent.start, sent.end);
  let m: RegExpExecArray | null;
  while ((m = re.exec(slice))) {
    const cut = sent.start + m.index;
    out.push({ start: last, end: cut });
    last = sent.start + m.index + (m[0].trim() === ',' || m[0] === ';' ? m[0].length : 0);
    if (!/^[,;]$/.test(m[0].trim())) last = cut; // keep the "but" with the next clause so CLAUSE_BREAK_START can see it
  }
  out.push({ start: last, end: sent.end });
  return out;
}

const FORWARD_CUE = /^(?:without|except|excluding|exclude|no|skip|nor|not\s+sure|unsure|not\s+certain|undecided)$/i;

function firstCue(re: RegExp, s: string, skipStart = -1, skipEnd = -1, offset = 0): RegExpExecArray | null {
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = r.exec(s))) {
    const a = offset + m.index;
    const b = a + m[0].length;
    if (skipStart >= 0 && a < skipEnd && b > skipStart) continue; // the cue is part of the quote itself
    if (skipEnd >= 0 && a >= skipEnd && FORWARD_CUE.test(m[0])) continue; // "X without Y": the cue belongs to Y
    return m;
  }
  return null;
}

/** Find a cue that applies to the quote: same clause, an earlier clause the quote inherits from, or a tight tail. */
function findScopedCue(text: string, scratch: string, qs: number, qe: number, re: RegExp, opts: { tail: number; inherit?: boolean }): string | null {
  const sent = sentenceAt(text, qs);
  const cl = clausesOf(text, sent);
  let idx = cl.findIndex((c) => qs >= c.start && qs <= c.end);
  if (idx < 0) idx = cl.length - 1;
  // same clause (before or after the quote)
  const own = cl[idx];
  const hit = firstCue(re, scratch.slice(own.start, own.end), qs, qe, own.start);
  if (hit) return hit[0].trim();
  // inherit from earlier clauses while clauses are verb-less list continuations
  for (let k = idx; opts.inherit !== false && k > 0; k--) {
    const here = text.slice(cl[k].start, cl[k].end);
    if (HAS_VERB.test(here) || CLAUSE_BREAK_START.test(here)) break;
    const prev = cl[k - 1];
    const h = firstCue(re, scratch.slice(prev.start, prev.end));
    if (h) return h[0].trim();
  }
  // a short trailing clause: "Add a blog, maybe" / "..., if possible"
  if (opts.tail >= 0 && idx + 1 < cl.length) {
    const nxt = cl[idx + 1];
    const t = scratch.slice(nxt.start, nxt.end);
    const words = t.trim().split(/\s+/).filter(Boolean).length;
    const h = firstCue(re, t);
    if (h && !FORWARD_CUE.test(h[0].trim()) && (words <= opts.tail || /^(?:if|unless|provided|depending|subject\s+to)\b/i.test(t.trim()))) return h[0].trim();
  }
  return null;
}

export interface SupportResult {
  label: Label;
  reason: string;
  note: string;
  soft?: string;
  changed: boolean;
}

/** Gate 2, rules part. */
export function supportCheck(text: string, kind: Kind, proposed: Label, qs: number, qe: number): SupportResult {
  const scratch = blank(text, POLITE_OPENERS);
  const negScratch = blank(scratch, HEDGE_RE); // "not sure" is a hedge, not a negation
  const sent = sentenceAt(text, qs);
  const sentText = text.slice(sent.start, sent.end);
  const soft = proposed === 'CONFIRMED' ? findScopedCue(text, scratch, qs, qe, SOFT_RE, { tail: -1, inherit: false }) : null;
  const softText = soft ? `stated as “${soft}”; confirm whether it is fixed` : undefined;

  const neg = findScopedCue(text, negScratch, qs, qe, NEGATION_RE, { tail: 2 });
  if (neg) {
    if (SCOPE_KINDS.includes(kind)) {
      return { label: 'OUT_OF_SCOPE', reason: `Negated: “${neg}” - the client said this is not wanted.`, note: `Negation cue “${neg}” found - recorded as out of scope`, soft: softText, changed: proposed !== 'OUT_OF_SCOPE' };
    }
    if (proposed === 'CONFIRMED') {
      return { label: 'UNCLEAR', reason: `A limiting word (“${neg}”) changes what this means, so it cannot be taken at face value.`, note: `Limiting word “${neg}” near the quote`, soft: softText, changed: true };
    }
  }
  const hedge = findScopedCue(text, scratch, qs, qe, HEDGE_RE, { tail: 2 });
  if (hedge && proposed === 'CONFIRMED') {
    return { label: 'UNCLEAR', reason: `Hedged: “${hedge}” - the client is not committing to this.`, note: `Hedge cue “${hedge}” found`, soft: softText, changed: true };
  }
  const cond = findScopedCue(text, scratch, qs, qe, CONDITION_RE, { tail: 0 });
  if (cond && proposed === 'CONFIRMED') {
    return { label: 'UNCLEAR', reason: `Conditional: “${cond}” - depends on something not yet decided.`, note: `Condition cue “${cond}” found`, soft: softText, changed: true };
  }
  if (proposed === 'CONFIRMED' && SCOPE_KINDS.includes(kind) && /\?\s*$/.test(sentText) && /^\s*(?:do|does|is|are)\b/i.test(sentText)) {
    return { label: 'UNCLEAR', reason: 'Asked as a question, so it is not a stated requirement.', note: 'Sentence is a question', soft: softText, changed: true };
  }
  return { label: proposed, reason: '', note: 'No negation, hedge or condition around the quote', soft: softText, changed: false };
}

// ---------- Gate 3 ----------

const SPECIFIC_MARKERS: RegExp[] = [
  /\d/,
  new RegExp(`\\b(?:${NUMBER_WORDS})\\b`, 'i'),
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  /https?:\/\/|www\.|@\w+\.\w+/i,
  /(?:₹|\$|€|£)/,
];

function isSpecific(quote: string): boolean {
  if (SPECIFIC_MARKERS.some((r) => r.test(quote))) return true;
  const lists: RegExp[] = [PAGE_NAMED_RE, PLATFORM_RE, COLOUR_RE, ...FEATURES.map((f) => f.re), ...DELIVERABLE_TYPES.map((d) => d.re)];
  if (lists.some((r) => new RegExp(r.source, r.flags.replace('g', '')).test(quote))) return true;
  if (/\b(?:will|shall)\s+(?:provide|send|write|take|supply|share|prepare|handle)\b/i.test(quote)) return true;
  if (/(?:^|[a-z]\s)[A-Z][a-z]+/.test(quote.trim().slice(1))) return true; // a capitalised name mid-quote
  return false;
}

// ---------- the verifier ----------

export interface VerifyOptions {
  doc: Doc;
  /** result of the optional model yes/no support check for this item */
  aiSupport?: boolean;
  /** text actually searched for AI quotes (masked copy); offsets are identical to `text` */
  searchText?: string;
}

export interface VerifyOutcome {
  item?: Item;
  dropped?: Dropped;
}

export function verifyProposed(text: string, p: Proposed, o: VerifyOptions): VerifyOutcome {
  const gates: GateResult[] = [];

  // ----- Gate 1: exact span -----
  let start = p.start;
  let end = p.end;
  const haystack = o.searchText ?? text;
  if (start === undefined || end === undefined || haystack.slice(start, end) !== p.quote) {
    const span = findSpan(haystack, p.quote);
    if (!span) {
      return { dropped: { summary: p.summary, quote: p.quote, reason: 'Quote is not in the request (Gate 1)', source: p.source } };
    }
    start = span.start;
    end = span.end;
  }
  const quote = text.slice(start, end);
  gates.push({ gate: 'exact-span', ok: true, note: 'Quote is an exact span of the request' });

  // ----- Gate 2: support -----
  let label: Label = p.label;
  let reason = p.reason ?? '';
  const sup = supportCheck(text, p.kind, p.label, start, end);
  let soft = sup.soft;
  if (sup.changed) {
    label = sup.label;
    reason = sup.reason;
  }
  let g2note = sup.note;
  if (label === 'CONFIRMED' && o.aiSupport === false) {
    label = 'UNCLEAR';
    reason = 'Support check: the quote does not clearly back this point.';
    g2note = 'Model yes/no check answered “not supported”';
  }
  gates.push({ gate: 'support', ok: !(sup.changed || o.aiSupport === false), note: g2note });

  // ----- Gate 3: label rule -----
  let g3 = 'Specific enough to be a fact';
  let g3ok = true;
  if (label === 'CONFIRMED') {
    const vague = firstVague(quote, p.kind);
    if (vague) {
      label = 'UNCLEAR';
      reason = `Vague word “${vague}” in the quote - no measurable meaning.`;
      g3 = `Vague word “${vague}”`;
      g3ok = false;
    } else if (p.source === 'ai' && !isSpecific(quote)) {
      label = 'UNCLEAR';
      reason = 'No number, name, date or named responsibility in the quote.';
      g3 = 'Nothing specific in the quote';
      g3ok = false;
    }
  } else if (label === 'UNCLEAR') {
    g3 = reason ? 'Kept Unclear' : 'Relative or evaluative wording';
  } else if (label === 'OUT_OF_SCOPE') {
    g3 = 'Not applicable (out of scope)';
  }
  gates.push({ gate: 'label-rule', ok: g3ok, note: g3 });

  if (label === 'UNCLEAR' && !reason) reason = 'Relative or evaluative wording with no measurable meaning.';

  const item: Item = {
    id: nid(),
    kind: p.kind,
    label,
    summary: p.summary,
    quote,
    start,
    end,
    doc: o.doc,
    reason,
    slot: p.slot ?? KIND_TO_SLOT[p.kind],
    source: p.source,
    gates,
    soft,
    proposedLabel: p.label !== label ? p.label : undefined,
    term: p.term,
    dateKey: p.dateKey,
    trigger: p.trigger,
    askGroup: p.askGroup,
  };
  return { item };
}

function firstVague(quote: string, kind: Kind): string | null {
  // "modern" as a style word is Unclear by design; for other kinds any vague word in the quote makes it vague
  const m = wordListRe(ALL_VAGUE_WORDS).exec(quote);
  void kind;
  return m ? m[0].toLowerCase() : null;
}

/** After all items are verified: two different firm dates are a conflict, not a fact. */
export function markDateConflicts(items: Item[], text?: string): void {
  const firm = items.filter((i) => i.kind === 'deadline' && (i.label === 'CONFIRMED' || i.term === 'relative-date') && i.dateKey && /\b(?:by|before|until|till|within|due|deadline|launch|live|deliver(?:ed|y)?|ready|finish(?:ed)?|complete(?:d)?)\b/i.test(`${i.trigger ?? ''} ${i.quote} ${text && i.start >= 0 ? text.slice(sentenceAt(text, i.start).start, sentenceAt(text, i.start).end) : ''}`));
  const keys = new Set(firm.map((i) => i.dateKey));
  if (keys.size < 2) return;
  for (const i of firm) {
    i.label = 'UNCLEAR';
    i.conflict = true;
    i.proposedLabel = 'CONFIRMED';
    i.reason = `Conflict: the request gives different dates (${[...firm].map((f) => `“${f.quote}”`).join(' and ')}) - confirm which one is real.`;
    i.gates = i.gates.map((g) => (g.gate === 'support' ? { ...g, ok: false, note: 'Conflicting date quotes in the request' } : g));
  }
}
