// Rule engine: deterministic extraction of candidate points. This is the whole analysis engine.
// It only proposes candidates (with the exact span they came from); the verifier decides labels.
import * as chrono from 'chrono-node';
import type { Kind, ProjectType, SlotId, Source } from './types';
import {
  COLOUR_RE, DELIVERABLE_TYPES, FEATURES, NUMBER_WORDS, PAGE_COUNT_RE, PAGE_MULTI_RE, PAGE_NAMED_RE, PLATFORM_RE,
  VAGUE_BUDGET, VAGUE_OPEN_ENDED, VAGUE_QUANTITY_RE, VAGUE_STYLE, VAGUE_URGENCY, wordListRe,
} from './lexicon';
import { KIND_TO_SLOT, SLOT_DETECTORS, slotsFor } from './slots';
import { sentenceAt } from './text';

export interface Candidate {
  kind: Kind;
  proposed: 'CONFIRMED' | 'UNCLEAR';
  summary: string;
  quote: string;
  start: number;
  end: number;
  slot?: SlotId;
  term?: string;
  dateKey?: string;
  trigger?: string;
  askGroup?: string;
  source: Source;
  /** why the rule proposed Unclear (shown if the verifier does not change it) */
  reason?: string;
}

function* all(re: RegExp, text: string): Generator<RegExpExecArray> {
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = r.exec(text))) {
    if (m[0].length === 0) {
      r.lastIndex++;
      continue;
    }
    yield m;
  }
}

const PRIORITY: Record<Kind, number> = {
  content: 0, deliverable: 1, page: 2, feature: 3, deadline: 5, budget: 6, platform: 7, revisions: 8, done: 8,
  urgency: 9, style: 10, constraint: 11, other: 12,
};

// ---------- project type ----------

export function detectProjectType(text: string): ProjectType {
  const score: Record<string, number> = { website: 0, app: 0, design: 0, content: 0 };
  for (const d of DELIVERABLE_TYPES) {
    for (const m of all(d.re, text)) {
      if (d.project !== 'general') score[d.project] += 1;
      void m;
    }
  }
  // "online ordering"/"e-commerce" etc. hint at a website when nothing else is said
  if (/\b(?:online\s+(?:order|store|shop)|e-?commerce|landing\s+page)\b/i.test(text)) score.website += 1;
  // naming pages ("a menu page", "5 pages") implies a website even when the word is missing
  if (new RegExp(PAGE_NAMED_RE.source, 'i').test(text) || new RegExp(PAGE_COUNT_RE.source, 'i').test(text)) score.website += 1;
  const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? (best[0] as ProjectType) : 'general';
}

// ---------- helpers ----------

const BUILD_VERBS = /\b(?:build|make|create|develop|design|need|want|looking\s+for|require|prepare|write|set\s*up|launch|revamp|redesign|update|fix|get|order|commission|hire|help|work\s+on|do|have|require|made|built|designed|developed)\b/i;
const DEADLINE_CUE = /\b(?:by|before|until|till|within|deadline|due|launch|launching|opening|ready|deliver(?:ed|y)?|need(?:ed)?|want|live|complete[d]?|finish(?:ed)?|end|asap|event|start|release|go\s+live|submission|exam|wedding|festival|date|open|opens|publish(?:ed)?|expected|require[d]?)\b/i;
const BUDGET_CUE = /\b(?:budget|pay|spend|afford|price|cost|fee|charge|rate|offer|up\s+to|maximum|max|total|under|within|around|worth|can\s+go)\b/i;
const TRIGGER_WORD = /^(?:by|before|until|till|within|due|deadline|on|for|at|launch(?:ing)?|opening|ready|live|in)$/i;
const STOP_TRAIL = new Set(['and', 'with', 'that', 'which', 'to', 'in', 'on', 'by', 'so', 'it', "it's", 'who', 'where', 'should', 'must', 'can', 'will', 'need', 'needs', 'is', 'are', 'but', 'also', 'please', 'make', 'get', 'for', 'of', 'the', 'a', 'an']);

function trimTrail(q: string): string {
  const parts = q.split(/(\s+)/);
  while (parts.length > 1) {
    const last = parts[parts.length - 1];
    if (!last.trim()) { parts.pop(); continue; }
    if (STOP_TRAIL.has(last.toLowerCase())) { parts.pop(); continue; }
    break;
  }
  return parts.join('').trim();
}

function cand(c: Omit<Candidate, 'source'> & { source?: Source }): Candidate {
  return { source: 'rules', ...c };
}

// ---------- main extraction ----------

export function extractRules(text: string, type: ProjectType, now: Date = new Date()): Candidate[] {
  const out: Candidate[] = [];
  const slots = new Set(slotsFor(type).map((s) => s.id));

  // Deliverables
  const seenDel = new Map<string, Candidate>();
  for (const d of DELIVERABLE_TYPES) {
    for (const m of all(d.re, text)) {
      const start = m.index;
      let end = start + m[0].length;
      const ext = /^\s+(?:for|of)\s+(?:(?:our|my|the|a|an|his|her|their|your)\s+)?[A-Za-z][\w'-]*(?:\s+[A-Za-z][\w'-]*)?/.exec(text.slice(end));
      if (ext) {
        const cleaned = trimTrail((m[0] + ext[0]).trim());
        // keep "for our bakery" but not trailing connector words
        end = start + cleaned.length;
      }
      const quote = text.slice(start, end);
      const sent = sentenceAt(text, start);
      const before = text.slice(sent.start, start);
      const sentText = text.slice(sent.start, sent.end);
      const fragment = !/\b(?:is|are|was|were|has|have|had|does|do|did|can|could|will|would|should|must|may|might|exists?|looks?|works?|broken|old|existing|current)\b/i.test(sentText) && before.trim().split(/\s+/).filter(Boolean).length <= 2;
      const hasVerb = BUILD_VERBS.test(before) || BUILD_VERBS.test(text.slice(end, sent.end)) || fragment || /\bplease\b/i.test(sentText);
      const key = m[0].toLowerCase().replace(/\s+/g, ' ');
      const numPre = new RegExp(`(?:\\b(?:\\d+|${NUMBER_WORDS})\\s+(?:[A-Za-z]+\\s+)?)$`, 'i').exec(text.slice(Math.max(0, start - 26), start));
      const qStart = numPre ? start - numPre[0].length : start;
      const c = cand({
        kind: 'deliverable',
        proposed: hasVerb ? 'CONFIRMED' : 'UNCLEAR',
        summary: `Deliverable: ${text.slice(qStart, end)}`,
        quote: text.slice(qStart, end), start: qStart, end,
        term: hasVerb ? undefined : 'deliverable-context',
        reason: hasVerb ? undefined : 'The request mentions this, but does not clearly say it should be built.',
      });
      const prev = seenDel.get(key);
      if (!prev || (c.quote.length > prev.quote.length && c.proposed === 'CONFIRMED')) seenDel.set(key, c);
    }
  }
  out.push(...seenDel.values());

  // Pages
  if (slots.has('pages')) {
    for (const m of all(PAGE_NAMED_RE, text)) {
      let start = m.index;
      const art = /(?:\b(?:a|an|the|one|our|my)\s+)$/i.exec(text.slice(Math.max(0, start - 6), start));
      if (art) start -= art[0].length;
      const end = m.index + m[0].length;
      out.push(cand({ kind: 'page', proposed: 'CONFIRMED', summary: `Page: ${text.slice(start, end)}`, quote: text.slice(start, end), start, end, slot: 'pages' }));
    }
    for (const m of all(PAGE_COUNT_RE, text)) {
      out.push(cand({ kind: 'page', proposed: 'CONFIRMED', summary: `Number of pages: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'pages' }));
    }
    for (const m of all(PAGE_MULTI_RE, text)) {
      if (/single|one/i.test(m[0])) {
        out.push(cand({ kind: 'page', proposed: 'CONFIRMED', summary: `Structure: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'pages' }));
      } else {
        out.push(cand({ kind: 'page', proposed: 'UNCLEAR', summary: `Size: “${m[0]}” does not say how many pages`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'pages', term: 'quantity-pages', reason: '“Multi-page” does not say how many pages or which ones.' }));
      }
    }
  }

  // "just a menu" / "only a gallery": a page the client named, even when no website is mentioned
  for (const m of all(/\b(?:just|only)\s+((?:a|an|the)\s+(?:menu|gallery|about|home|pricing|portfolio|contact)(?:\s+page)?)\b/gi, text)) {
    const start = m.index + m[0].length - m[1].length;
    out.push(cand({ kind: 'page', proposed: 'CONFIRMED', summary: `Page: ${m[1]}`, quote: m[1], start, end: start + m[1].length, slot: 'pages' }));
  }

  // Vague quantities ("a few pages")
  for (const m of all(VAGUE_QUANTITY_RE, text)) {
    const noun = m[2].toLowerCase();
    const isPage = /^(pages?|screens?|sections?)$/.test(noun);
    if (isPage && !slots.has('pages')) continue;
    out.push(cand({
      kind: isPage ? 'page' : 'feature', proposed: 'UNCLEAR',
      summary: `Quantity unclear: “${m[0]}”`, quote: m[0], start: m.index, end: m.index + m[0].length,
      slot: isPage ? 'pages' : 'features', term: isPage ? 'quantity-pages' : 'quantity-features',
      reason: `“${m[1]}” does not give a number.`,
    }));
  }

  // Features
  for (const f of FEATURES) {
    for (const m of all(f.re, text)) {
      out.push(cand({ kind: 'feature', proposed: 'CONFIRMED', summary: `Feature: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'features', askGroup: f.ask?.group, term: f.name }));
    }
  }

  // Open-ended lists
  for (const m of all(wordListRe(VAGUE_OPEN_ENDED), text)) {
    out.push(cand({ kind: 'feature', proposed: 'UNCLEAR', summary: `Open-ended list: “${m[0]}”`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'features', term: 'open-ended', reason: 'The list is left open, so the full scope is not defined.' }));
  }

  // Content ownership
  const CLIENT_PROVIDES = /\b(?:i|we|my\s+[a-z]+(?:\s+[a-z]+)?|our\s+[a-z]+(?:\s+[a-z]+)?|the\s+client|client|he|she|they)\s+(?:will|can|shall|'ll|am\s+going\s+to|are\s+going\s+to|would|to)\s+(?:also\s+)?(?:provide|send|supply|write|take|shoot|share|give|prepare|handle|create|design|record|collect|bring)\b[^.!?\n]{0,60}?\b(photos?|pictures?|images?|text|copy|content|logos?|videos?|menu|descriptions?|data|graphics?|branding|material|assets?|api(?:\s+access)?|credentials|login\s+details|access)\b/gi;
  const CLIENT_HAS = /\b(?:i|we)\s+(?:already\s+)?have\s+(?:a\s+|the\s+|our\s+|all\s+the\s+)?(logos?|photos?|content|text|images?|branding|brand\s+guidelines?|videos?)\b/gi;
  const BUILDER_PROVIDES = /\b(?:(?:you|your\s+team|the\s+(?:developer|designer|team))\s+(?:will|should|can|need\s+to|must|to)|can\s+you(?:\s+also)?)\s+(?:write|create|provide|take|source|prepare|design|shoot)\b[^.!?\n]{0,60}?\b(photos?|images?|text|copy|content|logos?|videos?|descriptions?)\b/gi;
  const NOUN_TAIL = /^(?:\s*(?:,|and|&)\s*(?:the\s+|our\s+|all\s+(?:the\s+)?)?(?:photos?|pictures?|images?|text|copy|content|logos?|videos?|menu|descriptions?|data|graphics?|branding|material|assets?|prices?))+/i;
  for (const m of all(CLIENT_PROVIDES, text)) {
    const tail = NOUN_TAIL.exec(text.slice(m.index + m[0].length));
    const quote = m[0] + (tail ? tail[0] : '');
    const nouns = [m[1], ...(tail ? [...tail[0].matchAll(/(photos?|pictures?|images?|text|copy|content|logos?|videos?|menu|descriptions?|data|graphics?|branding|material|assets?|prices?)/gi)].map((x) => x[1]) : [])];
    out.push(cand({ kind: 'content', proposed: 'CONFIRMED', summary: `Client provides: ${nouns.map((n) => n.toLowerCase()).join(', ')}`, quote, start: m.index, end: m.index + quote.length, slot: 'content', term: 'client' }));
  }
  for (const m of all(CLIENT_HAS, text)) {
    out.push(cand({ kind: 'content', proposed: 'CONFIRMED', summary: `Client already has: ${m[1].toLowerCase()}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'content', term: 'client' }));
  }
  for (const m of all(BUILDER_PROVIDES, text)) {
    const sent = sentenceAt(text, m.index);
    const isQ = /\?\s*$/.test(text.slice(sent.start, sent.end)) || /^can\s+you/i.test(m[0]);
    out.push(cand({
      kind: 'content', proposed: isQ ? 'UNCLEAR' : 'CONFIRMED', summary: `Builder provides: ${m[1].toLowerCase()}${isQ ? ' (asked as a question)' : ''}`,
      quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'content', term: 'builder',
      reason: isQ ? 'Phrased as a question or request, so it is not a settled agreement.' : undefined,
    }));
  }

  // Platform / hosting
  const seenPlat = new Set<string>();
  for (const m of all(PLATFORM_RE, text)) {
    const k = m[0].toLowerCase();
    if (seenPlat.has(k)) continue;
    seenPlat.add(k);
    out.push(cand({ kind: 'platform', proposed: 'CONFIRMED', summary: `Platform / hosting: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'hosting', term: 'platform' }));
  }

  // Budget
  const MONEY = /(?:₹|\brs\.?|\binr|\busd|\$|€|£|\beur)\s*\d[\d,]*(?:\.\d+)?\s*(?:k\b|lakhs?|lacs?|crores?|cr\b|million|m\b)?|\b\d[\d,]*(?:\.\d+)?\s*(?:k\s+)?(?:rupees|rs|inr|dollars|usd|euros|bucks)\b/gi;
  const MONEY2 = /\bbudget\s+(?:is|of|:)?\s*(?:around|about|approx\.?|roughly|up\s+to|max(?:imum)?)?\s*\d[\d,.]*\s*(?:k\b|lakhs?|lacs?|crores?|cr\b|million)?|\b\d[\d,.]*\s*(?:k\b|lakhs?|lacs?|crores?|million)(?![\w])/gi;
  const moneySeen: [number, number][] = [];
  for (const m of [...all(MONEY, text), ...all(MONEY2, text)]) {
    if (moneySeen.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
    moneySeen.push([m.index, m.index + m[0].length]);
    let start = m.index;
    const end = m.index + m[0].length;
    const lead = /(?:\bbudget(?:\s+(?:is|of|around|about|up\s+to|max(?:imum)?|:))?\s*)$/i.exec(text.slice(Math.max(0, start - 30), start));
    if (lead) start -= lead[0].length;
    const sent = sentenceAt(text, m.index);
    const hasCue = BUDGET_CUE.test(text.slice(sent.start, sent.end));
    out.push(cand({
      kind: 'budget', proposed: hasCue ? 'CONFIRMED' : 'UNCLEAR', summary: hasCue ? `Budget: ${text.slice(start, end).replace(/^budget\s+(?:is|of|:)?\s*/i, '')}` : `Amount mentioned: ${text.slice(start, end)}`,
      quote: text.slice(start, end), start, end, slot: 'budget', term: hasCue ? undefined : 'amount-role',
      reason: hasCue ? undefined : 'An amount appears, but it is not clear whether it is the budget.',
    }));
  }
  for (const m of all(wordListRe(VAGUE_BUDGET), text)) {
    out.push(cand({ kind: 'budget', proposed: 'UNCLEAR', summary: `Budget unclear: “${m[0]}”`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'budget', term: 'budget', reason: `“${m[0]}” does not give an amount or range.` }));
  }

  // Deadlines
  extractDates(text, now, out);

  // Urgency
  const seenUrg = new Set<string>();
  for (const m of all(wordListRe(VAGUE_URGENCY), text)) {
    const w = m[0].toLowerCase();
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 20);
    if (/^(quick|fast)/.test(w) && /^\s+(?:question|call|chat|look|note|reply|response|favou?r|word|thing|one)\b/i.test(after)) continue;
    if (w === 'fast' && /^\s+(?:website|site|loading|app|performance|page|pages)\b/i.test(after)) {
      out.push(cand({ kind: 'constraint', proposed: 'UNCLEAR', summary: `Performance unclear: “${m[0]}”`, quote: m[0], start: m.index, end: m.index + m[0].length, term: 'performance', reason: '“Fast” has no measurable target.' }));
      continue;
    }
    if (seenUrg.has(w)) continue;
    seenUrg.add(w);
    out.push(cand({ kind: 'urgency', proposed: 'UNCLEAR', summary: `Urgency unclear: “${m[0]}”`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'deadline', term: 'urgency', reason: `“${m[0]}” is not a date.` }));
  }

  // Style: vague words, colours, references
  const seenStyle = new Set<string>();
  for (const m of all(wordListRe(VAGUE_STYLE), text)) {
    const w = m[0].toLowerCase();
    if (seenStyle.has(w)) continue;
    seenStyle.add(w);
    out.push(cand({ kind: 'style', proposed: 'UNCLEAR', summary: `Style: “${m[0]}” is undefined`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'style', term: w, reason: `“${m[0]}” means different things to different people.` }));
  }
  for (const m of all(COLOUR_RE, text)) {
    out.push(cand({ kind: 'style', proposed: 'CONFIRMED', summary: `Colour preference: ${m[0].replace(/^colou?rs?\s+(?:are\s+|is\s+)?/i, '')}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'style' }));
  }
  const REF = /\b(?:like|similar\s+to|inspired\s+by|in\s+the\s+style\s+of|look(?:s)?\s+of)\s+(?:the\s+)?((?:https?:\/\/|www\.)\S+|[\w-]+\.(?:com|in|io|co|org|net)\b\S*|[A-Z][\w-]*(?:\s+[A-Z][\w-]*)?)/g;
  const NOT_NAMES = new Set(['The', 'This', 'That', 'I', 'We', 'It', 'You', 'They', 'My', 'Our', 'A', 'An', 'Please', 'Hi', 'Hello', 'Thanks']);
  for (const m of all(REF, text)) {
    if (NOT_NAMES.has(m[1].split(/\s+/)[0])) continue;
    const quote = m[0].replace(/[.,;:!?)]+$/, '');
    out.push(cand({ kind: 'style', proposed: 'UNCLEAR', summary: `Style reference: ${m[1].replace(/[.,;:!?)]+$/, '')} (what to copy is not stated)`, quote, start: m.index, end: m.index + quote.length, slot: 'style', term: 'reference', reason: 'A reference is given, but which aspects to copy is not stated.' }));
  }

  // Revisions / approval / done
  for (const m of all(new RegExp(`\\b(?:\\d+|${NUMBER_WORDS}|unlimited)\\s+(?:rounds?\\s+of\\s+)?(?:revisions?|changes|edits|iterations|rounds)\\b`, 'gi'), text)) {
    out.push(cand({ kind: 'revisions', proposed: 'CONFIRMED', summary: `Revisions: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'revisions' }));
  }
  for (const m of all(/\b(?:sign[- ]?off|approv(?:e|ed|al)\s+(?:by|from)\s+\w+(?:\s+\w+)?)\b/gi, text)) {
    out.push(cand({ kind: 'revisions', proposed: 'CONFIRMED', summary: `Approval: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'revisions', term: 'approval' }));
  }
  for (const m of all(/\b(?:acceptance\s+criteria|definition\s+of\s+done|done\s+when|finished\s+when|ready\s+when|will\s+be\s+accepted|success\s+(?:is|means|looks\s+like))\b/gi, text)) {
    out.push(cand({ kind: 'done', proposed: 'CONFIRMED', summary: `Definition of done: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: 'done' }));
  }

  // Pack-specific detectors
  for (const d of SLOT_DETECTORS) {
    if (!slots.has(d.slot)) continue;
    for (const m of all(d.re, text)) {
      out.push(cand({ kind: d.kind, proposed: 'CONFIRMED', summary: `${d.label}: ${m[0]}`, quote: m[0], start: m.index, end: m.index + m[0].length, slot: d.slot }));
    }
  }

  // assign slots from kinds when missing
  for (const c of out) if (!c.slot) c.slot = KIND_TO_SLOT[c.kind];

  return dedupe(out);
}

// ---------- dates ----------

const DUR = /\b(?:within|in|under|over|inside|after)\s+(?:the\s+next\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a|an|couple\s+of|few|a\s+few)\s+(?:business\s+|working\s+)?(?:days?|weeks?|months?|hours?)\b/gi;
const REL = /\b(?:(?:next|this|coming)\s+(?:week|month|quarter|year|weekend)|end\s+of\s+(?:the\s+)?(?:week|month|quarter|year|day)|eo[mwdy]|tomorrow|tonight|today)\b/gi;

function extractDates(text: string, now: Date, out: Candidate[]) {
  const found: { start: number; end: number; text: string; key: string; rel?: boolean }[] = [];
  const own: [number, number][] = [];
  for (const re of [DUR, REL]) {
    for (const m of all(re, text)) {
      found.push({ start: m.index, end: m.index + m[0].length, text: m[0], key: m[0].toLowerCase().replace(/\s+/g, ' '), rel: re === REL });
      own.push([m.index, m.index + m[0].length]);
    }
  }
  let results: chrono.ParsedResult[] = [];
  try {
    results = chrono.parse(text, now, { forwardDate: true });
  } catch {
    results = [];
  }
  for (const r of results) {
    const t = r.text;
    const s = r.index;
    const e = s + t.length;
    if (own.some(([a, b]) => s < b && e > a)) continue;
    if (/^(?:may|march|sat|sun|mon|wed|fri|a|an|now)$/i.test(t.trim()) && t.trim().toLowerCase() !== 'march') continue;
    if (/^may$/i.test(t.trim())) continue;
    if (/^\d{1,2}$/.test(t.trim())) continue;
    const hasDay = r.start.isCertain('day') || r.start.isCertain('weekday') || r.start.isCertain('month');
    const onlyYear = !hasDay && r.start.isCertain('year');
    if (!hasDay && !onlyYear) continue; // time-only, e.g. "5 pm"
    if (onlyYear && !DEADLINE_CUE.test(text.slice(sentenceAt(text, s).start, sentenceAt(text, s).end))) continue;
    let key: string;
    try {
      key = r.start.date().toISOString().slice(0, 10);
    } catch {
      key = t.toLowerCase();
    }
    found.push({ start: s, end: e, text: t, key });
  }
  found.sort((a, b) => a.start - b.start);

  let prevEnd = -1;
  for (const f of found) {
    const sent = sentenceAt(text, f.start);
    // look back inside the same clause for a trigger word (by, before, within ...)
    const clauseStart = Math.max(sent.start, prevEnd, text.slice(0, f.start).search(/[,;:.!?][^,;:.!?]*$/) + 1 || sent.start);
    const seg = text.slice(clauseStart, f.start);
    const words = [...seg.matchAll(/\S+/g)].map((m) => ({ w: m[0].replace(/[^\w']/g, ''), pos: clauseStart + m.index! }));
    const last = words.slice(-7);
    const isDur = /^(?:within|in|under|over|inside|after)\b/i.test(f.text);
    const PRIO = /^(?:by|before|until|till|within|due|deadline)$/i;
    let trig = last.find((w) => PRIO.test(w.w));
    if (!trig) {
      const prev = last[last.length - 1];
      if (prev && /^(?:on|for|at|in)$/i.test(prev.w)) trig = prev;
    }
    const startPos = trig && !isDur ? trig.pos : f.start;
    const quote = text.slice(startPos, f.end);
    prevEnd = f.end;
    const dateText = f.text.replace(/^(?:on|by|before|until|till|at|for)\s+/i, '');
    const hasCue = DEADLINE_CUE.test(text.slice(sent.start, sent.end)) || !!trig;
    const isDuration = isDur;
    const triggerWord = (trig?.w || (isDuration ? f.text.split(/\s+/)[0] : '')).toLowerCase();
    out.push(cand({
      kind: 'deadline', proposed: hasCue && !f.rel ? 'CONFIRMED' : 'UNCLEAR',
      summary: hasCue ? (isDuration ? `Timeframe: ${dateText}` : `Target date: ${dateText}`) : `Date mentioned: ${dateText}`,
      quote, start: startPos, end: f.end, slot: 'deadline', dateKey: f.key, trigger: triggerWord || undefined,
      term: f.rel ? 'relative-date' : hasCue ? 'date' : 'date-role',
      reason: f.rel ? `“${f.text}” is a relative date. Ask for the actual calendar date.` : hasCue ? undefined : 'A date appears, but its role (deadline, event, start) is not stated.',
    }));
  }
}

// ---------- dedupe ----------

function dedupe(cs: Candidate[]): Candidate[] {
  const sorted = [...cs].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.start - b.start);
  const kept: Candidate[] = [];
  for (const c of sorted) {
    const clash = kept.find((k) => Math.min(k.end, c.end) - Math.max(k.start, c.start) > 0);
    if (clash) {
      // urgency and a deadline may legitimately sit side by side only if they do not overlap (handled above)
      continue;
    }
    const dup = kept.find((k) => k.kind === c.kind && k.slot === c.slot && k.quote.toLowerCase() === c.quote.toLowerCase());
    if (dup) continue;
    kept.push(c);
  }
  return kept.sort((a, b) => a.start - b.start);
}
