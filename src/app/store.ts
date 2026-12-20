import { create } from 'zustand';
import type { Analysis, BriefSection, ChecklistEntry, Item, Kind, Label, Question } from '../core/types';
import { refreshGaps } from '../core/analyse';
import { generateBrief, generateChecklist } from '../core/brief';
import { generateQuestions } from '../core/questions';
import { mergeReply, type Change } from '../core/reply';
import { diffAnalyses, type DiffRow } from '../core/diff';
import { SLOT_BY_ID } from '../core/slots';
import { nid, verifyProposed } from '../core/verify';
import { findSpan } from '../core/text';
import { analyse, getHealth, type Health } from './api';

export type Tab = 'brief' | 'checklist' | 'questions' | 'message' | 'export';

const SLOT_KIND: Record<string, Kind> = {
  pages: 'page', features: 'feature', deadline: 'deadline', budget: 'budget', content: 'content', hosting: 'platform',
  style: 'style', revisions: 'revisions', done: 'done',
};

const qkey = (q: Question) => `${q.slot ?? ''}|${q.why}`;

function mergeQuestions(old: Question[], gen: Question[], dismissed: string[]): Question[] {
  const out: Question[] = [];
  for (const g of gen) {
    if (dismissed.includes(qkey(g))) continue;
    const ex = old.find((o) => !o.id.startsWith('uq_') && qkey(o) === qkey(g));
    out.push(ex ?? g);
  }
  const custom = old.filter((o) => o.id.startsWith('uq_'));
  return [...out.sort((a, b) => a.priority - b.priority), ...custom];
}

function mergeChecklist(old: ChecklistEntry[], gen: ChecklistEntry[]): ChecklistEntry[] {
  const out = gen.map((g) => {
    const ex = old.find((o) => o.itemId && o.itemId === g.itemId);
    return ex ? { ...g, done: ex.done, text: ex.edited ? ex.text : g.text, edited: ex.edited } : g;
  });
  const custom = old.filter((o) => !o.itemId);
  return [...out, ...custom];
}

interface State {
  input: string;
  busy: boolean;
  error: string | null;
  analysis: Analysis | null;
  brief: BriefSection[];
  briefEdits: Record<string, string>;
  checklist: ChecklistEntry[];
  questions: Question[];
  dismissed: string[];
  selected: string | null;
  tab: Tab;
  changes: Change[] | null;
  diff: DiffRow[] | null;
  health: Health | null;
  toast: string | null;
  checkedHealth: boolean;
  history: { id: string; at: number; text: string; title: string }[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  clearHistory: () => void;

  init: () => Promise<void>;
  setInput: (s: string) => void;
  setTab: (t: Tab) => void;
  run: (text?: string) => Promise<void>;
  recheck: (text: string) => Promise<void>;
  newRequest: () => void;
  select: (id: string | null) => void;
  setLabel: (id: string, label: Label) => void;
  editSummary: (id: string, summary: string) => void;
  deleteItem: (id: string) => void;
  addItem: (x: { kind: Kind; label: Label; summary: string; quote: string }) => string | null;
  markDecided: (id: string, value: string) => void;
  setBriefEdit: (sectionId: string, text: string) => void;
  resetBriefSection: (sectionId: string) => void;
  toggleCheck: (id: string) => void;
  editCheck: (id: string, text: string) => void;
  deleteCheck: (id: string) => void;
  addCheck: (text: string) => void;
  editQuestion: (id: string, text: string) => void;
  deleteQuestion: (id: string) => void;
  addQuestion: (text: string, priority: 1 | 2 | 3) => void;
  applyReply: (text: string) => Promise<void>;
  say: (msg: string) => void;
}

const LS = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
function loadHistory(): State['history'] {
  try { const v = JSON.parse(LS.get('br_history') ?? '[]'); return Array.isArray(v) ? v.slice(0, 6) : []; } catch { return []; }
}
function initialTheme(): 'light' | 'dark' {
  const t = LS.get('br_theme');
  if (t === 'dark' || t === 'light') return t;
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch { return 'light'; }
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<State>((set, get) => {
  /** Rebuild every derived output after the items change. */
  const rebuild = (a: Analysis, extra: Partial<State> = {}) => {
    const s = get();
    const brief = generateBrief(a);
    const checklist = mergeChecklist(s.checklist, generateChecklist(a));
    const questions = mergeQuestions(s.questions, generateQuestions(a), s.dismissed);
    set({ analysis: a, brief, checklist, questions, ...extra });
  };
  const withItems = (items: Item[]) => {
    const a = get().analysis;
    if (!a) return;
    rebuild(refreshGaps(a, items));
  };

  return {
    input: '',
    busy: false,
    error: null,
    analysis: null,
    brief: [],
    briefEdits: {},
    checklist: [],
    questions: [],
    dismissed: [],
    selected: null,
    tab: 'brief',
    changes: null,
    diff: null,
    health: null,
    toast: null,
    checkedHealth: false,
    history: loadHistory(),
    theme: initialTheme(),
    toggleTheme: () => set((st) => { const theme = st.theme === 'dark' ? 'light' : 'dark'; LS.set('br_theme', theme); return { theme }; }),
    clearHistory: () => { LS.set('br_history', '[]'); set({ history: [] }); },

    init: async () => {
      if (get().checkedHealth) return;
      set({ checkedHealth: true });
      set({ health: await getHealth() });
    },
    setInput: (s) => set({ input: s }),
    setTab: (t) => set({ tab: t }),
    say: (msg) => {
      set({ toast: msg });
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => set({ toast: null }), 3200);
    },

    run: async (text) => {
      const t = (text ?? get().input).trim();
      if (!t) {
        set({ error: 'Paste a client request first.' });
        return;
      }
      set({ busy: true, error: null, input: t });
      try {
        const a = await analyse(t, 'request');
        set({ checklist: [], questions: [], dismissed: [], briefEdits: {}, changes: null, diff: null, selected: null });
        const title = (a.items.find((i) => i.kind === 'deliverable')?.summary ?? t.slice(0, 48)).replace(/^Deliverable:\s*/i, '');
        const history = [{ id: String(Date.now()), at: Date.now(), text: t, title }, ...get().history.filter((h) => h.text !== t)].slice(0, 6);
        LS.set('br_history', JSON.stringify(history));
        rebuild(a, { tab: 'brief', history });
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Something went wrong. Please try again.' });
      } finally {
        set({ busy: false });
      }
    },

    recheck: async (text) => {
      const prev = get().analysis;
      const t = text.trim();
      if (!t || !prev) return;
      set({ busy: true, error: null });
      try {
        const a = await analyse(t, 'request');
        const diff = diffAnalyses(prev, a);
        set({ input: t, dismissed: [], briefEdits: {}, changes: null, selected: null });
        rebuild(a, { diff, tab: 'export' });
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Re-check failed.' });
      } finally {
        set({ busy: false });
      }
    },

    newRequest: () => set({ analysis: null, brief: [], checklist: [], questions: [], briefEdits: {}, dismissed: [], selected: null, changes: null, diff: null, error: null }),
    select: (id) => set({ selected: id }),

    setLabel: (id, label) => {
      const a = get().analysis;
      if (!a) return;
      withItems(a.items.map((i) => (i.id === id ? { ...i, label, edited: true, reason: `Relabelled by you (was ${i.label.toLowerCase().replace('_', ' ')}).`, conflict: false } : i)));
    },
    editSummary: (id, summary) => {
      const a = get().analysis;
      if (!a || !summary.trim()) return;
      withItems(a.items.map((i) => (i.id === id ? { ...i, summary: summary.trim(), edited: true } : i)));
    },
    deleteItem: (id) => {
      const a = get().analysis;
      if (!a) return;
      withItems(a.items.filter((i) => i.id !== id));
      if (get().selected === id) set({ selected: null });
    },
    addItem: ({ kind, label, summary, quote }) => {
      const a = get().analysis;
      if (!a) return 'Analyse a request first.';
      const sum = summary.trim();
      if (!sum) return 'Write what the point says.';
      const q = quote.trim();
      let item: Item;
      if (q) {
        const span = findSpan(a.text, q);
        if (!span) return 'That quote is not in the request. Quotes must be copied word for word.';
        const r = verifyProposed(a.text, { kind, label: label === 'CONFIRMED' ? 'CONFIRMED' : 'UNCLEAR', summary: sum, quote: q, start: span.start, end: span.end, source: 'user', slot: undefined }, { doc: 'request' });
        if (!r.item) return 'That quote is not in the request.';
        item = { ...r.item, edited: true };
        if (label === 'OUT_OF_SCOPE') item = { ...item, label: 'OUT_OF_SCOPE' };
        if (label === 'CONFIRMED' && item.label !== 'CONFIRMED') get().say(`Added as ${item.label.toLowerCase().replace('_', ' ')}: ${item.reason}`);
      } else {
        item = {
          id: nid('us'), kind, label, summary: sum, quote: '', start: -1, end: -1, doc: 'request', reason: 'Added by you (no quote).', slot: undefined, source: 'user',
          gates: [{ gate: 'exact-span', ok: true, note: 'User-entered, no quote from the request' }], userEntered: true, edited: true,
        };
        const slot = Object.entries(SLOT_KIND).find(([, k]) => k === kind)?.[0];
        item.slot = slot;
      }
      withItems([...a.items, item]);
      return null;
    },
    markDecided: (id, value) => {
      const a = get().analysis;
      const v = value.trim();
      if (!a || !v) return;
      const m = a.items.find((i) => i.id === id);
      if (!m || m.label !== 'MISSING') return;
      const def = m.slot ? SLOT_BY_ID[m.slot] : undefined;
      const item: Item = {
        id: nid('us'), kind: (m.slot && SLOT_KIND[m.slot]) || 'constraint', label: 'CONFIRMED', summary: `${def?.title ?? 'Decision'}: ${v}`, quote: '', start: -1, end: -1,
        doc: 'request', reason: 'Decided by you (no quote from the request).', slot: m.slot, source: 'user', userEntered: true, edited: true,
        gates: [{ gate: 'exact-span', ok: true, note: 'User-entered decision, no quote from the request' }],
      };
      withItems([...a.items.filter((i) => i.id !== id), item]);
      get().say('Marked as decided. It is shown as user-entered because it has no quote.');
    },

    setBriefEdit: (sid, text) => set((s) => ({ briefEdits: { ...s.briefEdits, [sid]: text } })),
    resetBriefSection: (sid) => set((s) => {
      const next = { ...s.briefEdits };
      delete next[sid];
      return { briefEdits: next };
    }),

    toggleCheck: (id) => set((s) => ({ checklist: s.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)) })),
    editCheck: (id, text) => set((s) => ({ checklist: s.checklist.map((c) => (c.id === id ? { ...c, text, edited: true } : c)) })),
    deleteCheck: (id) => set((s) => ({ checklist: s.checklist.filter((c) => c.id !== id) })),
    addCheck: (text) => {
      const t = text.trim();
      if (t) set((s) => ({ checklist: [...s.checklist, { id: nid('cu'), text: t, done: false }] }));
    },

    editQuestion: (id, text) => set((s) => ({ questions: s.questions.map((q) => (q.id === id ? { ...q, text, edited: true } : q)) })),
    deleteQuestion: (id) => set((s) => {
      const q = s.questions.find((x) => x.id === id);
      return { questions: s.questions.filter((x) => x.id !== id), dismissed: q && !q.id.startsWith('uq_') ? [...s.dismissed, qkey(q)] : s.dismissed };
    }),
    addQuestion: (text, priority) => {
      const t = text.trim();
      if (t) set((s) => ({ questions: [...s.questions, { id: nid('uq'), priority, text: t, why: 'Added by you', edited: true }] }));
    },

    applyReply: async (text) => {
      const cur = get().analysis;
      const t = text.trim();
      if (!cur || !t) return;
      set({ busy: true, error: null });
      try {
        const ra = await analyse(t, 'reply', cur.projectType);
        const { analysis, changes } = mergeReply(cur, ra);
        rebuild(analysis, { changes, tab: 'questions' });
        get().say(changes.length ? `${changes.length} point${changes.length === 1 ? '' : 's'} updated from the reply.` : 'Nothing in the reply matched an open point.');
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Could not read the reply.' });
      } finally {
        set({ busy: false });
      }
    },
  };
});
