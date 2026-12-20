import { useEffect, useRef, useState } from 'react';
import type { Doc, Item } from '../../core/types';
import { useStore } from '../store';

function Highlighted({ text, items, doc }: { text: string; items: Item[]; doc: Doc }) {
  const { selected, select } = useStore();
  const segs = items.filter((i) => i.doc === doc && i.start >= 0 && i.label !== 'MISSING').sort((a, b) => a.start - b.start || b.end - a.end);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const i of segs) {
    if (i.start < pos) continue;
    if (i.start > pos) out.push(text.slice(pos, i.start));
    out.push(
      <mark
        key={i.id}
        id={`mk-${i.id}`}
        className={`${i.label} ${selected === i.id ? 'sel' : ''}`}
        onClick={() => select(i.id)}
        title={`${i.label.toLowerCase().replace('_', ' ')}: ${i.summary}`}
      >
        {text.slice(i.start, i.end)}
      </mark>,
    );
    pos = i.end;
  }
  out.push(text.slice(pos));
  return <div className="orig" tabIndex={0} aria-label={doc === 'request' ? 'Original request with highlighted quotes' : 'Client reply with highlighted quotes'}>{out}</div>;
}

export function Original() {
  const { analysis, selected, recheck, busy } = useStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) return;
    const el = document.getElementById(`mk-${selected}`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [selected]);

  if (!analysis) return null;
  return (
    <section className="card sticky" ref={ref} aria-labelledby="orig-h">
      <div className="pane-head">
        <h2 id="orig-h">Original request</h2>
        {!editing && (
          <button className="btn sm" onClick={() => { setDraft(analysis.text); setEditing(true); }}>
            Edit &amp; re-check
          </button>
        )}
      </div>
      <div className="pane-body">
        {editing ? (
          <>
            <textarea className="txt" rows={9} value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)} aria-label="Edit the request" />
            <p className="small muted">Re-checking runs the analysis again and shows what changed. Your manual item edits are replaced, so export first if you need them.</p>
            <div className="row">
              <button className="btn primary sm" disabled={busy || !draft.trim()} onClick={async () => { await recheck(draft); setEditing(false); }}>Re-check &amp; show changes</button>
              <button className="btn sm" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <Highlighted text={analysis.text} items={analysis.items} doc="request" />
            {analysis.reply && (
              <>
                <h3 style={{ marginTop: 14 }}>Client reply</h3>
                <Highlighted text={analysis.reply} items={analysis.items} doc="reply" />
              </>
            )}
            <div className="legend" aria-hidden="true">
              <span><i style={{ background: '#c9eddb' }} />Confirmed</span>
              <span><i style={{ background: '#fbe2a6' }} />Unclear</span>
              <span><i style={{ background: '#dfe2f0' }} />Out of scope</span>
              <span>Click a highlight to see its point.</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
