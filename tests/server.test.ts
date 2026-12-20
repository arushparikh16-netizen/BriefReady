import { describe, expect, it } from 'vitest';
import { handleAnalyse, health, rateLimited } from '../server/handler';
import type { Analysis } from '../src/core';

const TEXT = 'We need a website for our shop. No online ordering for now. Maybe a blog. Need 5 pages by 15 March.';

describe('API handler', () => {
  it('analyses a request with the rules engine', async () => {
    const r = await handleAnalyse({ text: TEXT }, 'ip1');
    const a = r.json as Analysis;
    expect(r.status).toBe(200);
    expect(a.mode).toBe('rules');
    expect(a.items.length).toBeGreaterThan(3);
    expect(a.items.find((i) => /online ordering/i.test(i.quote))!.label).toBe('OUT_OF_SCOPE');
    expect(a.items.find((i) => /blog/i.test(i.quote))!.label).toBe('UNCLEAR');
    expect(health()).toEqual({ ok: true, engine: 'rules' });
  });
  it('every Confirmed quote is an exact span of the request', async () => {
    const a = (await handleAnalyse({ text: TEXT }, 'ip1b')).json as Analysis;
    for (const i of a.items.filter((x) => x.label === 'CONFIRMED')) expect(a.text.includes(i.quote)).toBe(true);
  });
  it('rejects bad bodies', async () => {
    expect((await handleAnalyse({}, 'ip2')).status).toBe(400);
    expect((await handleAnalyse({ text: '' }, 'ip2')).status).toBe(400);
    expect((await handleAnalyse({ text: 'x'.repeat(4001) }, 'ip2')).status).toBe(400);
    expect((await handleAnalyse({ text: 'hi', doc: 'nope' }, 'ip2')).status).toBe(400);
  });
  it('reply documents use the original project type', async () => {
    const r = await handleAnalyse({ text: 'Budget is 40000 rupees.', doc: 'reply', projectType: 'website' }, 'ip3');
    const a = r.json as Analysis;
    expect(a.projectType).toBe('website');
    expect(a.items.some((i) => i.doc === 'reply' && /40000/.test(i.quote))).toBe(true);
  });
  it('rate limiting', () => {
    const now = Date.now();
    let blocked = false;
    for (let i = 0; i < 40; i++) if (rateLimited('ip-rl', 30, 60_000, now)) blocked = true;
    expect(blocked).toBe(true);
    expect(rateLimited('ip-rl', 30, 60_000, now + 120_000)).toBe(false);
  });
});
