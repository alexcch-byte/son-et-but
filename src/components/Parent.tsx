import { useEffect, useRef, useState } from 'react';
import { clipList, unit, withArticle } from '../lib/content';
import { isOwn, playBlob, removeOwn, say, saveOwn, stop } from '../lib/audio';
import { clearProgress, db, exportProgress, importProgress, safe, type Attempt } from '../lib/db';
import { canRecord, record, type Recording } from '../lib/recorder';

type Check = [name: string, state: 'ok' | 'no' | 'unknown', detail: string];

async function deviceChecks(): Promise<Check[]> {
  const store = await safe(async () => { await db.sessions.count(); return true; }, false);
  const kept = await navigator.storage?.persisted?.().catch(() => false);
  const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const offline = !!navigator.serviceWorker?.controller;
  return [
    ['Saved progress', store ? 'ok' : 'no', store ? 'Working on this device.' : 'Blocked. Results will be lost when the page closes.'],
    ['Protected from clean-up', kept ? 'ok' : 'unknown', kept ? 'The browser has agreed to keep it.' : 'Not guaranteed. Install to the home screen and keep a backup.'],
    ['Installed', installed ? 'ok' : 'unknown', installed ? 'Opened as an app.' : 'Opened in a browser tab. Use Add to Home Screen.'],
    ['Offline', offline ? 'ok' : 'unknown', offline ? 'Ready. Test it in airplane mode.' : 'Not active yet. It needs the HTTPS build and one reload.'],
    ['Microphone', canRecord() ? 'unknown' : 'no', canRecord() ? 'Supported. Use Test microphone below.' : 'Not available in this browser, or the page is not on HTTPS.'],
  ];
}

export function Parent({ onClose, onChange }: { onClose: () => void; onChange: () => void }) {
  const [checks, setChecks] = useState<Check[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [sessions, setSessions] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [backup, setBackup] = useState('');
  const [sure, setSure] = useState(false);
  const [, redraw] = useState(0);
  const live = useRef<Recording | undefined>(undefined);

  async function refresh() {
    setChecks(await deviceChecks());
    setAttempts(await safe(() => db.attempts.toArray(), []));
    setSessions(await safe(() => db.sessions.count(), 0));
  }
  useEffect(() => { void refresh(); return () => { live.current?.stop(); stop(); }; }, []);

  async function capture(id: string, use: (b: Blob) => Promise<void>) {
    if (busy) { if (busy === id) live.current?.stop(); return; }
    stop();
    setBusy(id);
    setNote('');
    try {
      live.current = await record(5000);
      await use(await live.current.result);
    } catch (e) {
      setNote(`Recording didn’t work: ${(e as Error).message}. Check that this site may use the microphone.`);
    }
    live.current = undefined;
    setBusy('');
    redraw((n) => n + 1);
  }

  async function makeBackup() {
    try {
      const text = await exportProgress();
      setBackup(text);
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: 'son-et-but-backup.json' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setNote('If no file was saved, copy the text below instead.');
    } catch { setNote('There is no saved progress to back up here.'); }
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      await importProgress(await file.text());
      setNote('Backup restored.');
      onChange();
      void refresh();
    } catch (e) { setNote(`Not restored: ${(e as Error).message}. Nothing was changed.`); }
  }

  const bySound = unit.sounds.map((s) => {
    const ids = new Set(unit.words.filter((w) => w.sound === s.id).map((w) => w.id));
    const mine = attempts.filter((a) => ids.has(a.wordId));
    return { id: s.id, n: mine.length, right: mine.filter((a) => !a.misses).length };
  });
  const words = unit.words.map((w) => {
    const mine = attempts.filter((a) => a.wordId === w.id);
    return { w, n: mine.length, right: mine.filter((a) => !a.misses).length };
  }).filter((r) => r.n).sort((a, b) => a.right / a.n - b.right / b.n);

  return (
    <main className="parent" lang="en">
      <header><h1>For parents</h1><button onClick={onClose}>Back to the game</button></header>
      {note && <p className="note" role="status">{note}</p>}

      <h2>Results</h2>
      {attempts.length === 0 ? <p>Nothing yet. Results appear after the first puck.</p> : <>
        <p>{sessions} finished {sessions === 1 ? 'session' : 'sessions'}. Scores count first tries only; guessing gives about 50%.</p>
        {bySound.map((s) => (
          <div className="bar" key={s.id}><b className={`s-${s.id}`} lang="fr">{s.id}</b>
            <span><i className={`s-${s.id}`} style={{ width: `${s.n ? (100 * s.right) / s.n : 0}%` }} /></span>
            <em>{s.right} of {s.n}</em></div>
        ))}
        <h3>Words, hardest first</h3>
        <ul className="wordlist">{words.map(({ w, n, right }) => (
          <li key={w.id}><span lang="fr">{withArticle(w)}</span><em>{right} of {n}</em></li>))}</ul>
      </>}

      <h2>Device check</h2>
      <ul className="checks">{checks.map(([name, state, detail]) => (
        <li key={name} className={state}><b>{name}</b><span>{detail}</span></li>))}</ul>
      <div className="row">
        <button onClick={() => say('son-ou', 'son-u')}>Test sound</button>
        <button onClick={() => capture('test', async (b) => { await playBlob(b); setNote('You should have heard yourself. If so, the microphone works.'); })}>
          {busy === 'test' ? 'Stop' : 'Test microphone'}</button>
        <button onClick={async () => {
          const ok = await navigator.storage?.persist?.().catch(() => false);
          setNote(ok ? 'The browser agreed to keep the data.' : 'The browser did not agree. Installing to the home screen usually helps.');
          void refresh();
        }}>Ask browser to keep data</button>
      </div>

      <h2>Voices</h2>
      <p>The built-in voice is synthetic and has a France accent. For a Canadian accent, have a fluent speaker record over each clip. Recordings stay on this device and are not part of the backup.</p>
      <ul className="clips">{clipList.map((c) => (
        <li key={c.id}><span lang="fr">{c.says}</span>
          <button onClick={() => say(c.id)}>Play</button>
          <button className={busy === c.id ? 'live' : ''} disabled={!canRecord() || (!!busy && busy !== c.id)}
            onClick={() => capture(c.id, async (b) => { await saveOwn(c.id, b); void say(c.id); })}>
            {busy === c.id ? 'Stop' : isOwn(c.id) ? 'Record again' : 'Record'}</button>
          {isOwn(c.id) && <button onClick={async () => { await removeOwn(c.id); redraw((n) => n + 1); }}>Use built-in</button>}
        </li>))}</ul>

      <h2>Backup</h2>
      <div className="row">
        <button onClick={makeBackup}>Save a backup</button>
        <label className="button">Restore a backup<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <button className="danger" onClick={async () => {
          if (!sure) { setSure(true); return; }
          setSure(false);
          await safe(clearProgress, undefined);
          setNote('Progress erased.');
          onChange();
          void refresh();
        }}>{sure ? 'Tap again to erase all progress' : 'Erase progress'}</button>
      </div>
      {backup && <textarea readOnly rows={4} value={backup} aria-label="Backup text" onFocus={(e) => e.target.select()} />}
      <p className="credit">Voice: Piper “siwis”, trained on the SIWIS French corpus (University of Edinburgh, CC BY 4.0). Font: Andika, SIL (OFL).</p>
    </main>
  );
}
