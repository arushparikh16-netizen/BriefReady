import type { Analysis, Question } from './types';
import { SLOT_BY_ID } from './slots';

export interface Readiness {
  score: number; // 0-100
  verdict: 'ready' | 'almost' | 'not-ready';
  headline: string;
  detail: string;
  settled: number;
  total: number;
  blockers: { title: string; status: 'UNCLEAR' | 'MISSING' }[];
}

/** How safe it is to start work: share of the decision checklist that is settled (Unclear counts as 40%). */
export function readiness(a: Analysis): Readiness {
  const total = a.slots.length || 1;
  let pts = 0;
  let settled = 0;
  for (const s of a.slots) {
    if (s.status === 'CONFIRMED') { pts += 1; settled += 1; }
    else if (s.status === 'UNCLEAR') pts += 0.4;
  }
  const score = Math.round((pts / total) * 100);
  const blockers = a.slots
    .filter((s) => s.status !== 'CONFIRMED')
    .sort((x, y) => (SLOT_BY_ID[x.id]?.priority ?? 3) - (SLOT_BY_ID[y.id]?.priority ?? 3))
    .map((s) => ({ title: s.title, status: s.status as 'UNCLEAR' | 'MISSING' }));
  const verdict = score >= 80 ? 'ready' : score >= 50 ? 'almost' : 'not-ready';
  const headline = verdict === 'ready' ? 'Ready to start' : verdict === 'almost' ? 'Almost ready - clarify a few things' : 'Not ready - send the questions first';
  const detail = `${settled} of ${total} key decisions are clearly stated.`;
  return { score, verdict, headline, detail, settled, total, blockers };
}

/** A friendly message to send the client: what was understood + the questions. */
export function clientMessage(a: Analysis, qs: Question[], style: 'email' | 'chat'): string {
  const understood = a.items.filter((i) => i.label === 'CONFIRMED').map((i) => i.summary);
  const out: string[] = [];
  const nl = style === 'email' ? '\n\n' : '\n';
  out.push(style === 'email' ? 'Subject: A few quick questions before I start\n' : '');
  out.push(style === 'email' ? 'Hi,' : 'Hi!');
  out.push(nl.trim() ? '' : '');
  out.push('Thanks for the details. Here is what I understood so far:');
  if (understood.length) understood.slice(0, 10).forEach((u) => out.push(`- ${u}`));
  else out.push('- (I need a bit more detail before I can summarise)');
  out.push('');
  if (qs.length) {
    out.push(style === 'email' ? 'To get this right, could you confirm the following?' : 'Could you confirm these?');
    let n = 0;
    const top = style === 'chat' ? qs.slice(0, 5) : qs;
    for (const q of top) out.push(`${++n}. ${q.text}`);
    out.push('');
  }
  out.push(style === 'email' ? 'Once I have your answers I will send over a final brief for your approval.\n\nThanks,' : 'Thanks! Once I have these I will send a short brief for approval.');
  return out.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n');
}
