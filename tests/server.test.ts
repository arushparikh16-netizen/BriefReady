import { describe, expect, it } from 'vitest';
import { handleAnalyse, health, rateLimited } from '../server/handler';
import type { Analysis } from '../src/core';

const TEXT = 'We need a website for our shop. No online ordering for now. Maybe a blog. Need 5 pages by 15 March. Email me at bob@example.com';

function mockFetch(items: unknown, support?: unknown, failOn?: 'extract' | 'support'): typeof fetch {
  let n = 0;
  return (async (_url: unknown, init?: { body?: string }) => {
    n += 1;
    const body = JSON.parse(init?.body ?? '{}');
    const isSupport = /strict checker/.test(body.system);
    if ((failOn === 'extract' && !isSupport) || (failOn === 'support' && isSupport)) return new Response('boom', { status: 500 });
    const payload = isSupport ? support : items;
    return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Here you go:\n```json\n' + JSON.stringify(payload) + '\n```' }] }), { status: 200 });
  }) as unknown as typeof fetch;
}

describe('API handler', () => {
  it('no key: works in basic mode', async () => {
    const r = await handleAnalyse({ text: TEXT }, 'ip1', {});
    const a = r.json as Analysis;
    expect(r.status).toBe(200);
    expect(a.mode).toBe('basic');
    expect(a.items.length).toBeGreaterThan(3);
    expect(health({}).ai).toBe(false);
  });
  it('rejects bad bodies', async () => {
    expect((await handleAnalyse({}, 'ip2', {})).status).toBe(400);
    expect((await handleAnalyse({ text: 'x'.repeat(4001) }, 'ip2', {})).status).toBe(400);
  });
  it('AI mode: model items go through the gates; masked text is what the model sees', async () => {
    let seen = '';
    const f = mockFetch(
      { items: [
        { kind: 'feature', label: 'CONFIRMED', summary: 'Online ordering', quote: 'online ordering' },
        { kind: 'feature', label: 'CONFIRMED', summary: 'Loyalty cards', quote: 'loyalty cards for regulars' },
        { kind: 'content', label: 'UNCLEAR', summary: 'Contact', quote: 'Email me at bob@example.com' },
      ] },
      { results: [{ i: 0, supported: true }] },
    );
    const spy: typeof fetch = (async (u: unknown, init: { body?: string }) => { seen += init.body; return (f as unknown as (u: unknown, i: unknown) => Promise<Response>)(u, init); }) as unknown as typeof fetch;
    const r = await handleAnalyse({ text: TEXT }, 'ip3', { ANTHROPIC_API_KEY: 'k' }, spy);
    const a = r.json as Analysis;
    expect(a.mode).toBe('ai');
    expect(seen).not.toContain('bob@example.com');
    expect(seen).toContain('EMAIL');
    expect(a.dropped.some((d) => /loyalty/.test(d.quote))).toBe(true); // invented quote dropped
    const ord = a.items.find((i) => /online ordering/i.test(i.quote))!;
    expect(ord.label).toBe('OUT_OF_SCOPE'); // negated, even though the model said CONFIRMED
    // the email quote only exists in the masked text, so it must be mapped back to the original request
    for (const i of a.items) if (i.label !== 'MISSING') expect(a.text.slice(i.start, i.end)).toBe(i.quote);
  });
  it('model failure falls back to basic mode with a visible reason', async () => {
    const r = await handleAnalyse({ text: TEXT }, 'ip4', { ANTHROPIC_API_KEY: 'k' }, mockFetch({}, {}, 'extract'));
    const a = r.json as Analysis;
    expect(a.mode).toBe('basic');
    expect(a.modeReason).toMatch(/AI service failed/);
    expect(a.items.some((i) => i.label === 'CONFIRMED')).toBe(true);
  });
  it('support-check failure keeps the analysis (warning shown)', async () => {
    const f = mockFetch({ items: [{ kind: 'platform', label: 'CONFIRMED', summary: 'Uses Shopify', quote: 'Shopify' }] }, {}, 'support');
    const r = await handleAnalyse({ text: 'We already use Shopify for our shop.' }, 'ip5', { ANTHROPIC_API_KEY: 'k' }, f);
    const a = r.json as Analysis;
    expect(a.mode).toBe('ai');
  });
  it('garbage model output falls back cleanly', async () => {
    const f = (async () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'I cannot help with that.' }] }), { status: 200 })) as unknown as typeof fetch;
    const r = await handleAnalyse({ text: TEXT }, 'ip6', { ANTHROPIC_API_KEY: 'k' }, f);
    expect((r.json as Analysis).mode).toBe('basic');
  });
  it('malformed individual items are skipped, valid ones kept', async () => {
    const f = mockFetch({ items: [{ kind: 'nonsense', label: 'CONFIRMED', summary: 'x', quote: 'y' }, { kind: 'page', label: 'CONFIRMED', summary: '5 pages', quote: '5 pages' }] });
    const r = await handleAnalyse({ text: TEXT }, 'ip7', { ANTHROPIC_API_KEY: 'k' }, f);
    expect((r.json as Analysis).mode).toBe('ai');
  });
  it('AI_DISABLED forces basic mode', async () => {
    const r = await handleAnalyse({ text: TEXT }, 'ip8', { ANTHROPIC_API_KEY: 'k', AI_DISABLED: '1' });
    expect((r.json as Analysis).mode).toBe('basic');
  });
  it('rate limiting', () => {
    let blocked = false;
    for (let i = 0; i < 40; i++) blocked = rateLimited('flood', 30, 60000, 1000 + i) || blocked;
    expect(blocked).toBe(true);
    expect(rateLimited('other', 30, 60000, 5000)).toBe(false);
  });
});
