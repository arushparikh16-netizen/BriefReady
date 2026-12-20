import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { analyseText, findSpan } from '../src/core';
import { GOLD } from './eval/gold';

const now = new Date('2026-01-15T00:00:00Z');
const has = (items: { quote: string }[], s: string) => items.some((i) => i.quote.toLowerCase().includes(s.toLowerCase()));

describe('evaluation on the 30-request gold set', () => {
  it('computes the plan measures', async () => {
    let confirmedTotal = 0, wrongConfirmed = 0, invalidQuote = 0, expConf = 0, gotConf = 0, expMiss = 0, gotMiss = 0;
    const failures: string[] = [];
    let advTotal = 0, advPass = 0, allPass = 0;
    for (const g of GOLD) {
      const a = await analyseText(g.text, { mode: 'basic', now });
      const conf = a.items.filter((i) => i.label === 'CONFIRMED' && !i.userEntered);
      const unc = a.items.filter((i) => i.label === 'UNCLEAR');
      const oos = a.items.filter((i) => i.label === 'OUT_OF_SCOPE');
      const miss = a.items.filter((i) => i.label === 'MISSING');
      const errs: string[] = [];
      confirmedTotal += conf.length;
      for (const c of conf) if (!findSpan(a.text, c.quote)) invalidQuote++;
      for (const s of g.confirmed ?? []) { expConf++; if (has(conf, s)) gotConf++; else errs.push(`missing CONFIRMED "${s}"`); }
      for (const s of g.notConfirmed ?? []) for (const c of conf) if (c.quote.toLowerCase().includes(s.toLowerCase())) { wrongConfirmed++; errs.push(`wrongly CONFIRMED "${c.quote}"`); }
      for (const s of g.unclear ?? []) if (!has(unc, s)) errs.push(`not UNCLEAR "${s}"`);
      for (const s of g.outOfScope ?? []) if (!has(oos, s)) errs.push(`not OUT_OF_SCOPE "${s}"`);
      for (const s of g.missing ?? []) { expMiss++; if (miss.some((m) => m.slot === s)) gotMiss++; else errs.push(`not MISSING slot "${s}"`); }
      if (g.conflict && a.items.filter((i) => i.conflict).length < 2) errs.push('conflict not flagged');
      if (g.notice && a.notices.length === 0) errs.push('no input notice');
      if (g.adv) { advTotal++; if (!errs.length) advPass++; }
      if (!errs.length) allPass++;
      else failures.push(`#${g.id} (${g.note}): ${errs.join('; ')}`);
    }
    const res = {
      requests: GOLD.length, adversarial: advTotal,
      M1_validQuoteRate: confirmedTotal ? (confirmedTotal - invalidQuote) / confirmedTotal : 1,
      M2_wrongConfirmedRate: confirmedTotal ? wrongConfirmed / confirmedTotal : 0, confirmedItems: confirmedTotal, wrongConfirmed,
      M3_adversarialPass: `${advPass}/${advTotal}`, M4_gapRecall: expMiss ? gotMiss / expMiss : 1, confirmedRecall: expConf ? gotConf / expConf : 1,
      casesPassingAllChecks: `${allPass}/${GOLD.length}`, failures,
    };
    writeFileSync('eval-results.json', JSON.stringify(res, null, 2));
    expect(res.M1_validQuoteRate).toBe(1);
  });
});
