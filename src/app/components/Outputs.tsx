import { useState } from 'react';
import { briefToMarkdown, briefToText, checklistToText, sectionText } from '../../core/brief';
import { fullExport, questionsToText } from '../../core/export';
import { PRIORITY_NAME } from '../../core/questions';
import { copyText, download } from '../clipboard';
import { SAMPLE_REPLY } from '../samples';
import { useStore, type Tab } from '../store';
import { clientMessage } from '../../core/readiness';

function useCopy() {
  const say = useStore((s) => s.say);
  return async (text: string, what: string) => {
    const ok = await copyText(text);
    say(ok ? `${what} copied to the clipboard.` : 'Copy failed. Select the text and copy it manually.');
  };
}

function BriefTab() {
  const { brief, briefEdits, setBriefEdit, resetBriefSection } = useStore();
  const copy = useCopy();
  return (
    <div>
      <div className="row spread" style={{ marginBottom: 10 }}>
        <p className="small muted" style={{ margin: 0, flex: 1, minWidth: 200 }}>Built only from Confirmed points. Everything else says “To be confirmed”. Every field is editable.</p>
        <div className="row">
          <button className="btn sm primary" onClick={() => copy(briefToText(brief, briefEdits), 'Brief')}>Copy brief</button>
          <button className="btn sm" onClick={() => copy(briefToMarkdown(brief, briefEdits), 'Brief (Markdown)')}>Copy as Markdown</button>
        </div>
      </div>
      {brief.map((s) => {
        const edited = briefEdits[s.id] !== undefined;
        const value = briefEdits[s.id] ?? sectionText(s);
        return (
          <div className="sec" key={s.id}>
            <div className="sec-head">
              <h3 id={`b-${s.id}`}>{s.title}{edited && <span className="edited-tag">edited</span>}</h3>
              {edited && <button className="btn sm ghost" onClick={() => resetBriefSection(s.id)}>Reset section</button>}
            </div>
            <textarea className="txt" aria-labelledby={`b-${s.id}`} rows={Math.max(2, value.split('\n').length + 0)} value={value} onChange={(e) => setBriefEdit(s.id, e.target.value)} />
          </div>
        );
      })}
    </div>
  );
}

function ChecklistTab() {
  const { checklist, toggleCheck, editCheck, deleteCheck, addCheck } = useStore();
  const [n, setN] = useState('');
  const copy = useCopy();
  return (
    <div>
      <div className="row spread" style={{ marginBottom: 8 }}>
        <p className="small muted" style={{ margin: 0, flex: 1, minWidth: 200 }}>Deliverables from Confirmed points. Tick, edit, add or remove.</p>
        <button className="btn sm primary" onClick={() => copy(checklistToText(checklist, true), 'Checklist')}>Copy checklist</button>
      </div>
      {checklist.length === 0 && <p className="muted">Nothing is confirmed yet, so there is nothing to deliver. Add items or confirm points in the review.</p>}
      {checklist.map((c) => (
        <div key={c.id} className={`check ${c.done ? 'done' : ''}`}>
          <input type="checkbox" checked={c.done} onChange={() => toggleCheck(c.id)} aria-label={`Done: ${c.text}`} />
          <input className="txt" value={c.text} onChange={(e) => editCheck(c.id, e.target.value)} aria-label="Checklist item" />
          <button className="btn sm ghost danger" onClick={() => deleteCheck(c.id)} aria-label={`Remove ${c.text}`}>✕</button>
        </div>
      ))}
      <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); addCheck(n); setN(''); }}>
        <input className="txt" style={{ flex: 1 }} placeholder="Add a deliverable" value={n} onChange={(e) => setN(e.target.value)} aria-label="New checklist item" />
        <button className="btn sm" type="submit" disabled={!n.trim()}>Add</button>
      </form>
    </div>
  );
}

function QuestionsTab() {
  const { questions, editQuestion, deleteQuestion, addQuestion, applyReply, busy, changes, analysis } = useStore();
  const [nq, setNq] = useState('');
  const [np, setNp] = useState<1 | 2 | 3>(2);
  const [reply, setReply] = useState('');
  const copy = useCopy();
  return (
    <div>
      <div className="row spread" style={{ marginBottom: 8 }}>
        <p className="small muted" style={{ margin: 0, flex: 1, minWidth: 200 }}>Ranked by how much they affect scope and cost. Edit, remove, then copy and send.</p>
        <button className="btn sm primary" onClick={() => copy(questionsToText(questions), 'Questions')}>Copy questions</button>
      </div>
      {questions.length === 0 && <p className="muted">No open questions. Everything the checklist needs is stated.</p>}
      {([1, 2, 3] as const).map((p) => {
        const g = questions.filter((q) => q.priority === p);
        if (!g.length) return null;
        return (
          <div key={p}>
            <div className="group-title"><span className={`pbadge p${p}`}>P{p}</span> {PRIORITY_NAME[p].replace(/^Priority \d - /, '')}</div>
            {g.map((q) => (
              <div className="q" key={q.id}>
                <textarea className="txt" rows={2} value={q.text} onChange={(e) => editQuestion(q.id, e.target.value)} aria-label="Question" />
                <div className="row spread">
                  <span className="why">{q.why}</span>
                  <button className="btn sm ghost danger" onClick={() => deleteQuestion(q.id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        );
      })}
      <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); addQuestion(nq, np); setNq(''); }}>
        <input className="txt" style={{ flex: 1, minWidth: 160 }} placeholder="Add your own question" value={nq} onChange={(e) => setNq(e.target.value)} aria-label="New question" />
        <select className="sm" value={np} onChange={(e) => setNp(Number(e.target.value) as 1 | 2 | 3)} aria-label="Priority"><option value={1}>P1</option><option value={2}>P2</option><option value={3}>P3</option></select>
        <button className="btn sm" type="submit" disabled={!nq.trim()}>Add</button>
      </form>

      <div className="card pad" style={{ marginTop: 18, background: 'var(--soft)' }}>
        <h3>Client replied? Merge the answer</h3>
        <p className="small muted" style={{ margin: '4px 0 8px' }}>Paste their reply. It goes through the same checks, and matching Missing or Unclear points update with a new quote from the reply.</p>
        <textarea className="txt" rows={4} value={reply} maxLength={4000} onChange={(e) => setReply(e.target.value)} placeholder="Paste the client's reply here" aria-label="Client reply" />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn primary sm" disabled={busy || !reply.trim() || !analysis} onClick={async () => { await applyReply(reply); }}>{busy ? 'Merging…' : 'Merge reply'}</button>
          <button className="btn sm" onClick={() => setReply(SAMPLE_REPLY)}>Try a sample reply</button>
        </div>
        {changes && (
          <div style={{ marginTop: 10 }} aria-live="polite">
            <b className="small">{changes.length ? `${changes.length} update${changes.length === 1 ? '' : 's'} from the reply` : 'No open point matched this reply'}</b>
            {changes.map((c, i) => (
              <div key={i} className={`diff-row ${c.type === 'upgraded' ? 'changed' : 'added'}`}>
                {c.type === 'upgraded' ? `${(c.from ?? '').toLowerCase()} → updated: ` : 'New: '}<b>{c.summary}</b> <span className="muted">“{c.quote}”</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MessageTab() {
  const { analysis, questions } = useStore();
  const [style, setStyle] = useState<'email' | 'chat'>('email');
  const [edited, setEdited] = useState<string | null>(null);
  const copy = useCopy();
  if (!analysis) return null;
  const generated = clientMessage(analysis, questions, style);
  const value = edited ?? generated;
  return (
    <div>
      <p className="small muted" style={{ marginTop: 0 }}>A ready-to-send reply for the client: what you understood (Confirmed points only) plus your questions. Edit it freely.</p>
      <div className="row spread" style={{ marginBottom: 8 }}>
        <div className="seg" role="group" aria-label="Message style">
          <button className={style === 'email' ? 'on' : ''} onClick={() => { setStyle('email'); setEdited(null); }}>Email</button>
          <button className={style === 'chat' ? 'on' : ''} onClick={() => { setStyle('chat'); setEdited(null); }}>Chat / WhatsApp</button>
        </div>
        <div className="row">
          {edited !== null && <button className="btn sm ghost" onClick={() => setEdited(null)}>Reset</button>}
          <button className="btn sm primary" onClick={() => copy(value, 'Message')}>Copy message</button>
        </div>
      </div>
      <textarea className="txt" rows={16} value={value} onChange={(e) => setEdited(e.target.value)} aria-label="Message to the client" />
    </div>
  );
}

function ExportTab() {
  const { analysis, brief, briefEdits, checklist, questions, diff } = useStore();
  const copy = useCopy();
  if (!analysis) return null;
  const md = () => fullExport(analysis, brief, briefEdits, checklist, questions);
  return (
    <div>
      <p className="small muted" style={{ marginTop: 0 }}>Download or copy everything: brief, checklist, questions, the review with quotes, and the original request.</p>
      <div className="row">
        <button className="btn primary sm" onClick={() => download('project-brief.md', md())}>Download Markdown</button>
        <button className="btn sm" onClick={() => download('project-brief.txt', md().replace(/[*_#`]/g, ''), 'text/plain')}>Download text</button>
        <button className="btn sm" onClick={() => copy(md(), 'Everything')}>Copy everything</button>
        <button className="btn sm" onClick={() => window.print()}>Print / save PDF</button>
      </div>
      <h3 style={{ marginTop: 18 }}>What changed since the last check</h3>
      {!diff && <p className="muted small">Use “Edit &amp; re-check” on the original request. After you change it, the differences appear here.</p>}
      {diff && diff.length === 0 && <p className="muted small">No differences. The review is the same.</p>}
      {diff?.map((d, i) => (
        <div key={i} className={`diff-row ${d.type}`}>
          <b>{d.type === 'added' ? 'Added' : d.type === 'removed' ? 'Removed' : 'Changed'}:</b> {d.summary}
          {d.type === 'changed' && <span className="muted"> ({d.from?.toLowerCase().replace('_', ' ')} → {d.to?.toLowerCase().replace('_', ' ')})</span>}
        </div>
      ))}
    </div>
  );
}

export function Outputs() {
  const { tab, setTab, analysis, checklist, questions } = useStore();
  if (!analysis) return null;
  const tabs: { id: Tab; name: string; n?: number }[] = [
    { id: 'brief', name: 'Brief' },
    { id: 'checklist', name: 'Checklist', n: checklist.length },
    { id: 'questions', name: 'Questions', n: questions.length },
    { id: 'message', name: 'Message' },
    { id: 'export', name: 'Export' },
  ];
  return (
    <section className="card" aria-label="Outputs">
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} className="tab" onClick={() => setTab(t.id)}>
            {t.name}{t.n !== undefined && <span className="n">{t.n}</span>}
          </button>
        ))}
      </div>
      <div className="pane-body" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'brief' && <BriefTab />}
        {tab === 'checklist' && <ChecklistTab />}
        {tab === 'questions' && <QuestionsTab />}
        {tab === 'message' && <MessageTab />}
        {tab === 'export' && <ExportTab />}
      </div>
    </section>
  );
}
