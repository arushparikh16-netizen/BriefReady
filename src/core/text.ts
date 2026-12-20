// Text utilities: sentence splitting, normalised search, cue scanning.

export interface Span {
  start: number;
  end: number;
}

const ABBREV = /\b(?:rs|e\.g|i\.e|vs|mr|mrs|ms|dr|approx|inc|ltd)\.$/i;

/** Split into sentences, keeping original offsets. */
export function sentences(text: string): Span[] {
  const out: Span[] = [];
  let start = 0;
  const re = /[.!?]+(?=\s|$)|\n+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    if (m[0][0] === '.' && ABBREV.test(text.slice(Math.max(0, m.index - 6), end))) continue; // "Rs. 5000", "e.g."
    if (text.slice(start, end).trim().length) out.push({ start: firstNonSpace(text, start), end: lastNonSpace(text, end) });
    start = end;
  }
  if (text.slice(start).trim().length) out.push({ start: firstNonSpace(text, start), end: lastNonSpace(text, text.length) });
  return out;
}

function firstNonSpace(t: string, i: number) {
  while (i < t.length && /\s/.test(t[i])) i++;
  return i;
}
function lastNonSpace(t: string, i: number) {
  while (i > 0 && /\s/.test(t[i - 1])) i--;
  return i;
}

export function sentenceAt(text: string, pos: number): Span {
  const ss = sentences(text);
  for (const s of ss) if (pos >= s.start && pos <= s.end) return s;
  return ss.length ? ss[ss.length - 1] : { start: 0, end: text.length };
}

/** Normalised copy of text plus a map from normalised index -> original index. */
export function normalise(text: string): { norm: string; map: number[] } {
  let norm = '';
  const map: number[] = [];
  let lastSpace = false;
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/[\u2018\u2019\u201B\u2032]/.test(ch)) ch = "'";
    else if (/[\u201C\u201D\u201F\u2033]/.test(ch)) ch = '"';
    else if (/[\u2013\u2014]/.test(ch)) ch = '-';
    if (/\s/.test(ch)) {
      if (lastSpace || norm.length === 0) continue;
      ch = ' ';
      lastSpace = true;
    } else lastSpace = false;
    norm += ch.toLowerCase();
    map.push(i);
  }
  return { norm, map };
}

export function normaliseString(s: string): string {
  return normalise(s).norm.trim();
}

/** Find an exact span (after normalising case, spacing and quote marks). */
export function findSpan(text: string, quote: string): Span | null {
  const q = normaliseString(quote.replace(/^[\s"'\u201C\u2018]+|[\s"'\u201D\u2019]+$/g, ''));
  if (q.length < 2) return null;
  const { norm, map } = normalise(text);
  const i = norm.indexOf(q);
  if (i < 0) return null;
  return { start: map[i], end: map[i + q.length - 1] + 1 };
}

/** Replace regex matches with spaces of the same length (keeps offsets aligned). */
export function blank(text: string, re: RegExp): string {
  return text.replace(re, (m) => ' '.repeat(m.length));
}

export function capitalise(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

export function overlap(a: Span, b: Span): number {
  const o = Math.min(a.end, b.end) - Math.max(a.start, b.start);
  return o > 0 ? o : 0;
}

export function wordCountBetween(text: string, a: number, b: number): number {
  return text.slice(a, b).trim().split(/\s+/).filter(Boolean).length;
}
