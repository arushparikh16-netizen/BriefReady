// Deterministic brief + checklist generation. Built from verified points only. No model involved.
import type { Analysis, BriefLine, BriefSection, ChecklistEntry, Item } from './types';
import { SLOT_BY_ID } from './slots';
import { capitalise } from './text';
import { nid } from './verify';

const strip = (s: string) => s.replace(/^[^:]+:\s*/, '');

function lineText(i: Item): string {
  let t = i.summary;
  if (i.userEntered) t += ' (added by you)';
  else if (i.soft) t += ` (${i.soft})`;
  return t;
}

export function generateBrief(a: Analysis): BriefSection[] {
  const items = a.items;
  const slotIds = new Set(a.slots.map((s) => s.id));
  const confirmed = (f: (i: Item) => boolean) => items.filter((i) => i.label === 'CONFIRMED' && !i.conflict && f(i));
  const L = (list: Item[]): BriefLine[] => list.map((i) => ({ id: nid('l'), text: lineText(i), itemId: i.id }));
  const TBC = [{ id: nid('l'), text: 'To be confirmed' }];
  const sections: BriefSection[] = [];

  const project = confirmed((i) => i.kind === 'deliverable');
  sections.push({ id: 'project', title: 'Project', lines: project.length ? L(project) : TBC });

  const scope = confirmed((i) => i.kind === 'page' || i.kind === 'feature');
  sections.push({ id: 'scope', title: 'Scope (pages and features)', lines: scope.length ? L(scope) : TBC });

  const dl = confirmed((i) => i.kind === 'deadline');
  const conflict = items.filter((i) => i.conflict);
  const timeline = L(dl);
  if (conflict.length) timeline.push({ id: nid('l'), text: `Dates conflict: ${conflict.map((c) => `“${c.quote}”`).join(' and ')} - to be confirmed` });
  sections.push({ id: 'timeline', title: 'Timeline', lines: timeline.length ? timeline : TBC });

  const budget = confirmed((i) => i.kind === 'budget');
  sections.push({ id: 'budget', title: 'Budget', lines: budget.length ? L(budget) : TBC });

  if (slotIds.has('content')) {
    const c = confirmed((i) => i.kind === 'content');
    sections.push({ id: 'content', title: 'Content (who provides what)', lines: c.length ? L(c) : TBC });
  }
  if (slotIds.has('hosting')) {
    const c = confirmed((i) => i.kind === 'platform');
    sections.push({ id: 'platform', title: 'Platform, domain and hosting', lines: c.length ? L(c) : TBC });
  }
  if (slotIds.has('style')) {
    const c = confirmed((i) => i.kind === 'style');
    sections.push({ id: 'style', title: 'Visual style', lines: c.length ? L(c) : TBC });
  }
  const other = confirmed((i) => ['revisions', 'done', 'constraint', 'other'].includes(i.kind));
  if (other.length) sections.push({ id: 'other', title: 'Other requirements', lines: L(other) });

  const oos = items.filter((i) => i.label === 'OUT_OF_SCOPE');
  if (oos.length) sections.push({ id: 'outofscope', title: 'Out of scope (client said not needed)', lines: oos.map((i) => ({ id: nid('l'), text: `Not in scope: ${strip(i.summary)} (“${i.quote}”)`, itemId: i.id })) });

  // To be confirmed: every Unclear point (grouped by decision) and every Missing decision
  const tbc: BriefSection['lines'] = [];
  const unclear = items.filter((i) => i.label === 'UNCLEAR');
  const bySlot = new Map<string, Item[]>();
  const loose: Item[] = [];
  for (const u of unclear) {
    if (u.slot && SLOT_BY_ID[u.slot]) bySlot.set(u.slot, [...(bySlot.get(u.slot) ?? []), u]);
    else loose.push(u);
  }
  for (const [slot, us] of bySlot) {
    tbc.push({ id: nid('l'), text: `${SLOT_BY_ID[slot].title}: unclear - ${us.map((u) => `“${u.quote}”${/^(Hedged|Conditional)/.test(u.reason) ? ' (hedged)' : ''}`).join(', ')}`, itemId: us[0].id });
  }
  for (const u of loose) tbc.push({ id: nid('l'), text: `${strip(u.summary)} - unclear`, itemId: u.id });
  for (const m of items.filter((i) => i.label === 'MISSING')) {
    tbc.push({ id: nid('l'), text: `${SLOT_BY_ID[m.slot ?? '']?.title ?? strip(m.summary)}: not mentioned in the request`, itemId: m.id });
  }
  sections.push({ id: 'tbc', title: 'To be confirmed with the client', lines: tbc.length ? tbc : [{ id: nid('l'), text: 'Nothing outstanding.' }] });
  return sections;
}

export function sectionText(s: BriefSection): string {
  return s.lines.map((l) => l.text).join('\n');
}

export function briefToText(sections: BriefSection[], texts: Record<string, string>, title = 'Project brief (AI-assisted draft - please review)'): string {
  const parts = [title, ''];
  for (const s of sections) {
    parts.push(s.title.toUpperCase());
    const body = texts[s.id] ?? sectionText(s);
    parts.push(...body.split('\n').filter((x) => x.trim()).map((x) => `- ${x.replace(/^[-•]\s*/, '')}`));
    parts.push('');
  }
  return parts.join('\n').trim() + '\n';
}

export function briefToMarkdown(sections: BriefSection[], texts: Record<string, string>): string {
  const parts = ['# Project brief', '_AI-assisted draft - review before sharing. Confirmed points come from the client\'s own words._', ''];
  for (const s of sections) {
    parts.push(`## ${s.title}`);
    const body = texts[s.id] ?? sectionText(s);
    parts.push(...body.split('\n').filter((x) => x.trim()).map((x) => `- ${x.replace(/^[-•]\s*/, '')}`));
    parts.push('');
  }
  return parts.join('\n').trim() + '\n';
}

// ---------- deliverables checklist ----------

export function checklistText(i: Item): string {
  switch (i.kind) {
    case 'deliverable': return `Deliver: ${capitalise(i.quote)}`;
    case 'page': return `Build page: ${capitalise(strip(i.summary).replace(/^(?:a|an|the|our|my|one)\s+/i, ''))}`;
    case 'feature': return `Feature: ${capitalise(strip(i.summary))}`;
    case 'content': return /^Builder/.test(i.summary) ? `We provide: ${strip(i.summary)}` : `Receive from client: ${strip(i.summary)}`;
    case 'deadline': return `Deliver by ${i.quote.replace(/^(?:by|before|until|till|on|for|due)\s+/i, '')}${i.soft ? ' (confirm if fixed)' : ''}`;
    case 'platform': return `Platform / hosting: ${i.quote}`;
    case 'revisions': return `Revisions: ${i.quote}`;
    default: return capitalise(i.summary);
  }
}

export function generateChecklist(a: Analysis): ChecklistEntry[] {
  const kinds = ['deliverable', 'page', 'feature', 'content', 'deadline', 'platform', 'revisions', 'done'];
  return a.items
    .filter((i) => i.label === 'CONFIRMED' && !i.conflict && kinds.includes(i.kind))
    .sort((x, y) => kinds.indexOf(x.kind) - kinds.indexOf(y.kind))
    .map((i) => ({ id: nid('c'), text: checklistText(i), itemId: i.id, done: false }));
}

export function checklistToText(c: ChecklistEntry[], md = false): string {
  if (!c.length) return 'No confirmed deliverables yet.';
  return c.map((x) => (md ? `- [${x.done ? 'x' : ' '}] ${x.text}` : `${x.done ? '[x]' : '[ ]'} ${x.text}`)).join('\n');
}
