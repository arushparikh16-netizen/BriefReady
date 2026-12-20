import { useState } from 'react';
import type { Item, Kind, Label } from '../../core/types';
import { useStore } from '../store';

const LAB: Record<Label, { icon: string; name: string }> = {
  CONFIRMED: { icon: '✓', name: 'Confirmed' },
  UNCLEAR: { icon: '?', name: 'Unclear' },
  MISSING: { icon: '!', name: 'Missing' },
  OUT_OF_SCOPE: { icon: '⊘', name: 'Out of scope' },
};

function Card({ item }: { item: Item }) {
  const { selected, select, setLabel, editSummary, deleteItem, markDecided } = useStore();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(item.summary);
  const [deciding, setDeciding] = useState(false);
  const [dec, setDec] = useState('');
  const sel = selected === item.id;
  const l = LAB[item.label];
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <article className={`item ${item.label} ${sel ? 'sel' : ''}`} onClick={() => select(item.id)} aria-label={`${l.name}: ${item.summary}`}>
      <div className="row" style={{ gap: 6 }}>
        <span className={`lab ${item.label}`}><span aria-hidden="true">{l.icon}</span> {l.name}</span>
        {item.conflict && <span className="badge warn">Conflict</span>}
        {item.soft && <span className="badge warn" title={item.soft}>Soft: “ideally”</span>}
        {item.doc === 'reply' && <span className="badge">From client reply</span>}
        {item.userEntered && <span className="badge">Entered by you</span>}
        {item.edited && !item.userEntered && <span className="badge">Edited</span>}
        {item.source === 'ai' && <span className="badge">AI found</span>}
      </div>
      {editing ? (
        <div className="row" style={{ marginTop: 6 }} onClick={stop}>
          <input className="txt" value={val} onChange={(e) => setVal(e.target.value)} aria-label="Edit point" style={{ flex: 1 }} onKeyDown={(e) => { if (e.key === 'Enter') { editSummary(item.id, val); setEditing(false); } }} />
          <button className="btn sm primary" onClick={() => { editSummary(item.id, val); setEditing(false); }}>Save</button>
          <button className="btn sm" onClick={() => { setVal(item.summary); setEditing(false); }}>Cancel</button>
        </div>
      ) : (
        <div className="summary-line">{item.summary}</div>
      )}
      {item.quote ? (
        <div className="quote">“{item.quote}”<span className="small muted" style={{ fontStyle: 'normal' }}> - {item.doc === 'reply' ? 'client reply' : 'request'}</span></div>
      ) : null}
      {item.reason && item.label !== 'CONFIRMED' && <div className="reason">{item.label === 'MISSING' ? <><b>Never mentioned.</b> {item.reason.replace('Not mentioned. ', '')}</> : item.reason}</div>}
      {item.soft && item.label === 'CONFIRMED' && <div className="reason">Note: {item.soft}.</div>}
      <details className="checks" onClick={stop}>
        <summary>Why this label? (3 checks)</summary>
        <ul>
          {item.gates.map((g, i) => (
            <li key={i}>{g.ok ? '✓' : '⚠'} <b>{g.gate === 'exact-span' ? 'Exact span' : g.gate === 'support' ? 'Support' : 'Label rule'}:</b> {g.note}</li>
          ))}
        </ul>
      </details>
      <div className="item-actions" onClick={stop}>
        {item.label !== 'MISSING' && (
          <>
            <label className="sr-only" htmlFor={`rl-${item.id}`}>Change label</label>
            <select id={`rl-${item.id}`} className="sm" value={item.label} onChange={(e) => setLabel(item.id, e.target.value as Label)}>
              <option value="CONFIRMED">Confirmed</option>
              <option value="UNCLEAR">Unclear</option>
              <option value="OUT_OF_SCOPE">Out of scope</option>
            </select>
            <button className="btn sm" onClick={() => setEditing(true)}>Edit</button>
          </>
        )}
        {item.label === 'MISSING' && !deciding && <button className="btn sm" onClick={() => setDeciding(true)}>Mark decided</button>}
        {item.label !== 'MISSING' && <button className="btn sm danger" onClick={() => deleteItem(item.id)}>Delete</button>}
      </div>
      {deciding && (
        <div className="row" style={{ marginTop: 8 }} onClick={stop}>
          <input className="txt" style={{ flex: 1 }} value={dec} onChange={(e) => setDec(e.target.value)} placeholder="What was decided? e.g. 'Budget ₹30,000'" aria-label="Decision" onKeyDown={(e) => { if (e.key === 'Enter' && dec.trim()) { markDecided(item.id, dec); setDeciding(false); } }} />
          <button className="btn sm primary" disabled={!dec.trim()} onClick={() => { markDecided(item.id, dec); setDeciding(false); }}>Save</button>
          <button className="btn sm" onClick={() => setDeciding(false)}>Cancel</button>
        </div>
      )}
    </article>
  );
}

function AddItem() {
  const { addItem } = useStore();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>('feature');
  const [label, setLabel] = useState<Label>('CONFIRMED');
  const [summary, setSummary] = useState('');
  const [quote, setQuote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <button className="btn sm" onClick={() => setOpen(true)}>+ Add a point</button>;
  return (
    <div className="card pad" style={{ marginTop: 6 }}>
      <h3>Add a point</h3>
      <div className="row" style={{ margin: '8px 0' }}>
        <select className="sm" value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Kind">
          {['deliverable', 'page', 'feature', 'deadline', 'budget', 'content', 'platform', 'style', 'constraint'].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <select className="sm" value={label} onChange={(e) => setLabel(e.target.value as Label)} aria-label="Label">
          <option value="CONFIRMED">Confirmed</option><option value="UNCLEAR">Unclear</option><option value="OUT_OF_SCOPE">Out of scope</option>
        </select>
      </div>
      <input className="txt" placeholder="What does this point say?" value={summary} onChange={(e) => setSummary(e.target.value)} aria-label="Point summary" />
      <input className="txt" style={{ marginTop: 6 }} placeholder="Quote from the request (optional, must match word for word)" value={quote} onChange={(e) => setQuote(e.target.value)} aria-label="Quote" />
      {err && <div className="error">{err}</div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn primary sm" onClick={() => { const e = addItem({ kind, label, summary, quote }); setErr(e); if (!e) { setSummary(''); setQuote(''); setOpen(false); } }}>Add</button>
        <button className="btn sm" onClick={() => { setOpen(false); setErr(null); }}>Cancel</button>
      </div>
    </div>
  );
}

export function Review() {
  const { analysis } = useStore();
  if (!analysis) return null;
  const groups: { label: Label; title: string }[] = [
    { label: 'CONFIRMED', title: 'Confirmed: stated in the request' },
    { label: 'UNCLEAR', title: 'Unclear: vague, hedged or conflicting' },
    { label: 'MISSING', title: 'Missing: decisions the request never mentions' },
    { label: 'OUT_OF_SCOPE', title: 'Out of scope: the client said not needed' },
  ];
  return (
    <section className="card" aria-labelledby="rev-h">
      <div className="pane-head"><h2 id="rev-h">Review</h2><span className="small muted">Click a point to see its quote</span></div>
      <div className="pane-body">
        {groups.map(({ label, title }) => {
          const g = analysis.items.filter((i) => i.label === label);
          if (!g.length) return null;
          return (
            <div key={label}>
              <div className="group-title"><span className={`lab ${label}`}>{LAB[label].icon} {g.length}</span> {title}</div>
              {g.map((i) => <Card key={i.id} item={i} />)}
            </div>
          );
        })}
        {analysis.dropped.length > 0 && (
          <details className="small muted" style={{ marginTop: 8 }}>
            <summary>{analysis.dropped.length} AI-suggested point{analysis.dropped.length === 1 ? ' was' : 's were'} dropped (quote not found in the request)</summary>
            <ul>{analysis.dropped.map((d, i) => <li key={i}>{d.summary} - “{d.quote}”</li>)}</ul>
          </details>
        )}
        <div style={{ marginTop: 10 }}><AddItem /></div>
      </div>
    </section>
  );
}
