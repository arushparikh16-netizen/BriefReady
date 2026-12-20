// Turns Unclear and Missing points into a short, prioritised list of client questions.
import type { Analysis, Item, Question } from './types';
import { FEATURES, VAGUE_STYLE } from './lexicon';
import { SLOT_BY_ID } from './slots';
import { nid } from './verify';

const STYLE_SET = new Set(VAGUE_STYLE.map((s) => s.toLowerCase()));
const q = (s: string) => `“${s}”`;
const cueOf = (i: Item) => /“([^”]+)”/.exec(i.reason)?.[1];

export function generateQuestions(a: Analysis, max = 12): Question[] {
  const out: Question[] = [];
  const seen = new Set<string>();
  const add = (x: Omit<Question, 'id'>) => {
    const key = x.text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id: nid('q'), ...x });
  };
  const items = a.items;
  const confirmedDeadline = items.find((i) => i.kind === 'deadline' && i.label === 'CONFIRMED' && !i.conflict);
  const conflict = items.filter((i) => i.conflict);

  if (conflict.length) {
    add({ priority: 1, slot: 'deadline', text: `You gave different dates (${conflict.map((c) => q(c.quote)).join(' and ')}). Which one is the real deadline?`, why: 'Conflicting dates in the request' });
  }

  const styleUnclear = items.filter((i) => i.kind === 'style' && i.label === 'UNCLEAR' && i.term && STYLE_SET.has(i.term));
  if (styleUnclear.length) {
    add({ priority: 2, slot: 'style', itemId: styleUnclear[0].id, text: `What do ${styleUnclear.map((s) => q(s.quote)).join(', ')} mean to you? Please share 2 or 3 examples you like (links are fine).`, why: `Unclear: ${styleUnclear.map((s) => q(s.quote)).join(', ')}` });
  }

  for (const i of items) {
    if (i.label !== 'UNCLEAR' || i.conflict) continue;
    const t = i.term ?? '';
    const quote = i.quote;
    if (i.kind === 'style' && STYLE_SET.has(t)) continue; // grouped above
    switch (t) {
      case 'urgency':
        if (confirmedDeadline) {
          add({ priority: 1, slot: 'deadline', itemId: i.id, text: `You wrote ${q(quote)} and also ${q(confirmedDeadline.quote)}. Is that date a hard deadline, and what happens if it slips?`, why: `Unclear: ${q(quote)}` });
        } else {
          add({ priority: 1, slot: 'deadline', itemId: i.id, text: `When exactly do you need this by? ${q(quote)} can mean very different things. Is there a fixed date?`, why: `Unclear: ${q(quote)}` });
        }
        break;
      case 'date-role':
        add({ priority: 1, slot: 'deadline', itemId: i.id, text: `What does ${q(quote)} refer to: the date you need it delivered, an event, or a start date?`, why: 'A date with no stated role' });
        break;
      case 'budget':
        add({ priority: 1, slot: 'budget', itemId: i.id, text: `Roughly what budget or range is comfortable? ${q(quote)} can mean very different amounts.`, why: `Unclear: ${q(quote)}` });
        break;
      case 'amount-role':
        add({ priority: 1, slot: 'budget', itemId: i.id, text: `You mentioned ${q(quote)}. Is that your total budget?`, why: 'An amount with no stated role' });
        break;
      case 'quantity-pages':
        add({ priority: 1, slot: 'pages', itemId: i.id, text: `How many pages do you need exactly, and which ones? You wrote ${q(quote)}.`, why: `Unclear: ${q(quote)}` });
        break;
      case 'quantity-features':
        add({ priority: 1, slot: 'features', itemId: i.id, text: `What exactly do you mean by ${q(quote)}? Please list each one.`, why: `Unclear: ${q(quote)}` });
        break;
      case 'open-ended':
        add({ priority: 2, slot: 'features', itemId: i.id, text: `Your list ends with ${q(quote)}. Can you name everything that must be included, so nothing is assumed?`, why: 'Open-ended list' });
        break;
      case 'reference':
        add({ priority: 2, slot: 'style', itemId: i.id, text: `You mentioned ${q(quote)}. What do you like about it (layout, colours, features, feel)?`, why: 'Reference with no detail' });
        break;
      case 'performance':
        add({ priority: 3, itemId: i.id, text: `What does ${q(quote)} mean for you? For example, should pages open in under 3 seconds?`, why: `Unclear: ${q(quote)}` });
        break;
      case 'deliverable-context':
        add({ priority: 2, itemId: i.id, text: `Do you want us to build ${q(quote)}, or is it only mentioned as background?`, why: 'Mentioned without a clear request' });
        break;
      case 'builder':
        add({ priority: 2, slot: 'content', itemId: i.id, text: `Do you want us to take care of this (${q(quote)}), or will you provide it?`, why: 'Asked as a question' });
        break;
      default: {
        if (/^(Hedged|Conditional)/.test(i.reason)) {
          add({ priority: 2, slot: i.slot, itemId: i.id, text: `Should ${q(i.quote)} be included in the first version, or left out for now? (You wrote it as ${q(cueOf(i) ?? 'maybe')}.)`, why: i.reason });
        } else if (/^A limiting word/.test(i.reason) || /^Asked as a question/.test(i.reason)) {
          add({ priority: 2, slot: i.slot, itemId: i.id, text: `Can you confirm what you mean by ${q(i.quote)}? ${i.reason}`, why: i.reason });
        } else {
          add({ priority: 2, slot: i.slot, itemId: i.id, text: `Can you clarify ${q(i.quote)}? ${i.reason}`, why: i.reason });
        }
      }
    }
  }

  // follow-ups on confirmed points (what a confirmed feature still leaves open)
  const groups = new Set<string>();
  for (const i of items) {
    if (i.label !== 'CONFIRMED' || i.kind !== 'feature' || !i.askGroup || groups.has(i.askGroup)) continue;
    const def = FEATURES.find((f) => f.ask?.group === i.askGroup);
    if (def?.ask) {
      groups.add(i.askGroup);
      add({ priority: def.ask.priority, slot: 'features', itemId: i.id, text: def.ask.text, why: `Confirmed: ${q(i.quote)} leaves this open` });
    }
  }
  const pagesConfirmed = items.filter((i) => i.kind === 'page' && i.label === 'CONFIRMED');
  if (pagesConfirmed.length && !pagesConfirmed.some((p) => /\d|one|two|three|four|five|single/i.test(p.quote))) {
    add({ priority: 2, slot: 'pages', text: `Besides ${pagesConfirmed.map((p) => q(p.quote)).join(', ')}, are any other pages needed?`, why: 'Confirmed pages are not a complete list' });
  }
  const content = items.filter((i) => i.kind === 'content' && i.label === 'CONFIRMED');
  if (content.length && !content.some((c) => /text|copy|content|description|menu|data|material/i.test(c.summary))) {
    add({ priority: 2, slot: 'content', text: `Besides ${content.map((c) => c.summary.replace(/^[^:]+:\s*/, '')).join(', ')}, who will write the text and supply the logo?`, why: 'Only part of the content is covered' });
  }
  if (confirmedDeadline?.soft && !out.some((x) => x.slot === 'deadline')) {
    add({ priority: 1, slot: 'deadline', itemId: confirmedDeadline.id, text: `Is ${q(confirmedDeadline.quote)} a fixed deadline or a target? What happens if it slips?`, why: `Stated as softly: ${confirmedDeadline.soft}` });
  }

  // missing decisions
  for (const i of items) {
    if (i.label !== 'MISSING' || !i.slot) continue;
    const def = SLOT_BY_ID[i.slot];
    if (def) add({ priority: def.priority, slot: def.id, itemId: i.id, text: def.question, why: `Missing: ${def.title.toLowerCase()} is not stated` });
  }

  const order = out.map((x, idx) => ({ x, idx })).sort((a, b) => a.x.priority - b.x.priority || a.idx - b.idx).map((o) => o.x);
  return order.slice(0, max);
}

export const PRIORITY_NAME: Record<1 | 2 | 3, string> = {
  1: 'Priority 1 - blocks scope or cost',
  2: 'Priority 2 - important',
  3: 'Priority 3 - nice to know',
};

const CLIENT_LABEL: Record<1 | 2 | 3, string> = { 1: 'Most important (I need these first):', 2: 'Also important:', 3: 'Nice to know:' };

export function questionsToText(qs: Question[]): string {
  if (!qs.length) return 'No open questions.';
  let n = 0;
  const lines: string[] = ['Hi! Before I start, a few quick questions so I build exactly what you need:', ''];
  for (const p of [1, 2, 3] as const) {
    const g = qs.filter((x) => x.priority === p);
    if (!g.length) continue;
    lines.push(CLIENT_LABEL[p]);
    for (const x of g) lines.push(`${++n}. ${x.text}`);
    lines.push('');
  }
  lines.push('Thanks!');
  return lines.join('\n');
}
