import { useEffect, useRef, useState } from 'react';
import { readiness } from '../core/readiness';
import { countByLabel } from '../core/analyse';
import { MAX_CHARS } from '../core/analyse';
import { SAMPLES } from './samples';
import { useStore } from './store';
import { Original } from './components/Original';
import { Review } from './components/Review';
import { Outputs } from './components/Outputs';

function Specimen({ onOpen, busy }: { onOpen: () => void; busy: boolean }) {
  return (
    <aside className="specimen" aria-label="Example of a reviewed request">
      <h2>What the review looks like</h2>
      <p className="sheet">
        Hi! We need a <mark className="UNCLEAR">modern</mark> <mark className="CONFIRMED">website for our bakery</mark> with <mark className="CONFIRMED">online ordering</mark>. <mark className="UNCLEAR">ASAP</mark> please. <mark className="CONFIRMED">My nephew will take the photos.</mark>
      </p>
      <ul className="notes">
        <li className="CONFIRMED"><b>Confirmed</b> The client's own words say it, so it goes into the brief with the quote.</li>
        <li className="UNCLEAR"><b>Unclear</b> "Modern" and "ASAP" mean different things to different people, so they become questions.</li>
        <li className="MISSING"><b>Missing</b> Nobody mentioned a budget or how many rounds of changes are included.</li>
      </ul>
      <button className="btn" disabled={busy} onClick={onOpen}>Review this request</button>
    </aside>
  );
}

export function App() {
  const { init, input, setInput, run, busy, error, analysis, health, toast, newRequest, theme, toggleTheme, history, clearHistory, say } = useStore();
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { void init(); }, [init]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const readFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 200_000) { say('That file is too large. Paste just the request message.'); return; }
    const t = await f.text();
    if (/[\u0000-\u0008]/.test(t.slice(0, 2000))) { say('Only plain text files (.txt, .md, .eml) can be read.'); return; }
    setInput(t.slice(0, MAX_CHARS));
    say(t.length > MAX_CHARS ? `Loaded the first ${MAX_CHARS} characters.` : 'File loaded. Press Analyse.');
  };
  const ready = analysis ? readiness(analysis) : null;

  const counts = analysis ? countByLabel(analysis.items) : null;
  const mode = analysis ? analysis.mode : health ? (health.ai ? 'ai' : 'basic') : null;

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <div className="brand">Brief<span>Ready</span></div>
          <div className="tag">Vague client request in. Honest brief out.</div>
          <div className="top-actions">
            {mode && (
              <span className={`mode ${mode}`} title={analysis?.modeReason ?? (mode === 'ai' ? 'AI extraction is on' : 'Rules-only analysis')}>
                <i aria-hidden="true" />{mode === 'ai' ? 'AI + rules' : 'Basic mode (rules only)'}
              </span>
            )}
            <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? 'Light' : 'Dark'}</button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div className={analysis ? 'top single' : 'top'}>
        <div className="top-main">
        {!analysis && (
          <div className="hero">
            <h1>A client message goes in. A brief you can defend comes out.</h1>
            <p>BriefReady checks every requirement against the client's own words. What is settled, what is vague and what nobody has decided yet are kept apart, quoted, and turned into questions you can send back.</p>
          </div>
        )}
        <section
          className={`card pad input-card${drag ? ' dropping' : ''}`}
          aria-labelledby="in-h"
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); void readFile(e.dataTransfer.files?.[0]); }}
        >
          {analysis ? (
            <div className="row spread">
              <div className="compact">
                <h2 id="in-h">The client's request</h2>
                <span className="small muted">{input.length} characters. Edit the text in the Original request pane and press Edit &amp; re-check.</span>
              </div>
              <div className="row">
                <button className="btn" onClick={() => { newRequest(); setInput(''); }}>New request</button>
              </div>
            </div>
          ) : (
          <>
          <div className="row spread">
            <h2 id="in-h">The client's request</h2>
            <span className="small muted">{input.length}/{MAX_CHARS}</span>
          </div>
          <label htmlFor="req" className="sr-only">Client request</label>
          <textarea
            id="req"
            value={input}
            maxLength={MAX_CHARS}
            onChange={(e) => setInput(e.target.value)}
            placeholder={'Paste one message, for example:\n"Hi! We need a modern website for our bakery, with online ordering. ASAP please."'}
            style={{ marginTop: 8 }}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void run(); }}
          />
          <div className="row spread" style={{ marginTop: 10 }}>
            <div className="row">
              <button className="btn primary" disabled={busy || !input.trim()} onClick={() => void run()}>
                {busy ? <><span className="spinner" aria-hidden="true" />Analysing…</> : 'Analyse request'}
              </button>
              <button className="btn" onClick={() => fileRef.current?.click()}>Open .txt file</button>
              <input ref={fileRef} type="file" accept=".txt,.md,.eml,text/plain" hidden onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <span className="small muted">Tip: Ctrl+Enter to analyse. Please do not paste confidential details.</span>
          </div>
          <div style={{ marginTop: 12 }}>
            <div className="small muted" style={{ marginBottom: 6 }}>No request handy? Open an example:</div>
            <div className="chips">
              {SAMPLES.map((s) => (
                <button key={s.id} className="chip" disabled={busy} onClick={() => { setInput(s.text); void run(s.text); }}>
                  {s.title}<small>{s.hint}</small>
                </button>
              ))}
            </div>
          </div>
          {history.length > 0 && (
            <div className="hist">
              <div className="small muted" style={{ marginBottom: 6 }}>Recent requests (saved in this browser only) <button className="btn sm ghost" onClick={clearHistory}>Clear</button></div>
              <div className="chips">
                {history.map((h) => <button key={h.id} className="chip" disabled={busy} title={h.text} onClick={() => { setInput(h.text); void run(h.text); }}>{h.title}</button>)}
              </div>
            </div>
          )}
          </>
          )}
          {error && <div className="error" role="alert">{error}</div>}
          {analysis?.modeReason && analysis.mode === 'basic' && <div className="notice warn">{analysis.modeReason}</div>}
          {analysis?.notices.map((n, i) => <div className="notice" key={i}>{n}</div>)}
          {analysis?.warnings.map((n, i) => <div className="notice warn" key={`w${i}`}>{n}</div>)}
        </section>
        </div>
        {!analysis && <Specimen onOpen={() => { const b = SAMPLES.find((x) => x.id === 'bakery') ?? SAMPLES[0]; setInput(b.text); void run(b.text); }} busy={busy} />}
        </div>

        {analysis && counts && (
          <>
            {ready && (
              <section className={`ready ${ready.verdict}`} aria-label="Readiness">
                <div className="ready-top">
                  <h2>{ready.headline}</h2>
                  <span className="muted small"><b className="ready-pct">{ready.score}%</b> of the key decisions are settled</span>
                </div>
                <div className="meter" role="img" aria-label={`${ready.settled} of ${ready.total} key decisions settled`}>
                  {analysis.slots.map((sl) => <i key={sl.id} className={sl.status} title={`${sl.title}: ${sl.status.toLowerCase()}`} />)}
                </div>
                <div className="small muted">{ready.detail} Edit points or merge the client's reply to settle more.</div>
                {ready.blockers.length > 0 && (
                  <div className="blockers"><span className="small muted">Still open:</span>{ready.blockers.slice(0, 8).map((b) => <span key={b.title} className={`pill ${b.status}`}>{b.title}</span>)}</div>
                )}
              </section>
            )}
            <div className="summary" aria-live="polite">
              <span className="count CONFIRMED"><i />{counts.CONFIRMED} Confirmed</span>
              <span className="count UNCLEAR"><i />{counts.UNCLEAR} Unclear</span>
              <span className="count MISSING"><i />{counts.MISSING} Missing</span>
              {counts.OUT_OF_SCOPE > 0 && <span className="count OUT_OF_SCOPE"><i />{counts.OUT_OF_SCOPE} Out of scope</span>}
              <span className="small muted">Detected as a {analysis.projectType} project, so the decision checklist adapts to it.</span>
            </div>
            <div className="grid">
              <Original />
              <Review />
              <Outputs />
            </div>
          </>
        )}
        <footer className="foot">BriefReady · Evidence before assumption: Confirmed points need a real quote that really supports them. AI-assisted drafts - please review before sending.</footer>
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
