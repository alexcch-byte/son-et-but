import { useEffect, useRef, useState } from 'react';
import { clipGroups, getWord, grammar, grammarKey, soundKey, themes, units, vocabKey, withArticle } from '../lib/content';
import { isOwn, playBlob, removeOwn, say, saveOwn, stop } from '../lib/audio';
import { clearProgress, db, exportProgress, importProgress, safe, type Attempt, type CardRow } from '../lib/db';
import { countStars, loadProgress } from '../lib/progress';
import { isKnown } from '../lib/scheduler';
import { change, useSettings } from '../lib/settings';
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

export function Parent({ onClose }: { onClose: () => void }) {
  const [checks, setChecks] = useState<Check[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [sessions, setSessions] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const { reward } = useSettings();
  const [treat, setTreat] = useState(reward?.text ?? '');
  const [stars, setStars] = useState(0);
  const [backup, setBackup] = useState('');
  const [sure, setSure] = useState(false);
  const [, redraw] = useState(0);
  const live = useRef<Recording | undefined>(undefined);

  async function refresh() {
    setChecks(await deviceChecks());
    setStars(countStars(await loadProgress()));
    setAttempts(await safe(() => db.attempts.toArray(), []));
    setCards(await safe(() => db.cards.toArray(), []));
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
      void refresh();
    } catch (e) { setNote(`Not restored: ${(e as Error).message}. Nothing was changed.`); }
  }

  const score = (keys: string[]) => {
    const mine = attempts.filter((a) => keys.includes(a.wordId));
    return { n: mine.length, right: mine.filter((a) => !a.misses).length };
  };
  const byUnit = units.map((u) => ({ id: u.id, sounds: u.sounds.map((s) => ({ id: s.id, ...score(s.words.map((w) => soundKey(u.id, w))) })) }))
    .filter((u) => u.sounds.some((s) => s.n));
  const byRule = grammar.map((u) => ({ u, ...score(u.items.map((i) => grammarKey(u.id, i.id))) })).filter((r) => r.n);
  const cardOf = new Map(cards.map((r) => [r.id, r.card]));
  const byTheme = themes.map((t) => {
    const mine = t.words.map((w) => cardOf.get(vocabKey(w)));
    return { t, met: mine.filter(Boolean).length, known: mine.filter(isKnown).length };
  });
  const hardest = [...new Set(attempts.map((a) => a.wordId))].map((key) => {
    const [head, id] = key.includes(':') ? key.split(':') : ['ou-u', key];
    return { key, id, what: head === 'v' ? 'meaning' : head === 'w' ? 'spelling' : head.replace('-', '/'), ...score([key]) };
  }).filter((r) => r.right < r.n && getWord(r.id)).sort((a, b) => a.right / a.n - b.right / b.n).slice(0, 12);

  return (
    <main className="parent" lang="en">
      <header><h1>For parents</h1><button onClick={onClose}>Back to the app</button></header>
      {note && <p className="note" role="status">{note}</p>}

      <h2>Results</h2>
      {attempts.length === 0 ? <p>Nothing yet. Results appear after the first puck.</p> : <>
        <p>{sessions} finished {sessions === 1 ? 'session' : 'sessions'}.</p>
        {byUnit.length > 0 && <><h3>Sounds</h3>
          <p>Right on the first try. Guessing gives about 50%, so look for well above that.</p>
          {byUnit.map((u) => <div className="barset" key={u.id}>{u.sounds.map((s, i) => (
            <div className="bar" key={s.id}><b className={`net${i}`} lang="fr">{s.id}</b>
              <span><i className={`net${i}`} style={{ width: `${s.n ? (100 * s.right) / s.n : 0}%` }} /></span>
              <em>{s.right} of {s.n}</em></div>))}</div>)}</>}
        {byRule.length > 0 && <><h3>Grammar</h3>
          <p>Right on the first try, without the hint. With two choices, guessing gives about 50%.</p>
          <ul className="wordlist themes">{byRule.map(({ u, n, right }) => (
            <li key={u.id}><span><span lang="fr">{u.fr}</span> <small>{u.en}, about Grade {u.grade}</small></span><em>{right} of {n}</em></li>))}</ul></>}
        <h3>Vocabulary</h3>
        <p>“Known” means the review schedule expects the word to be remembered for about a week.</p>
        <ul className="wordlist themes">{byTheme.map(({ t, met, known }) => (
          <li key={t.id}><span lang="fr">{t.fr}</span><em>{met} met, {known} known, of {t.words.length}</em></li>))}</ul>
        {hardest.length > 0 && <><h3>Needs practice</h3>
          <ul className="wordlist">{hardest.map((r) => (
            <li key={r.key}><span><span lang="fr">{withArticle(getWord(r.id))}</span> <small>{r.what}</small></span><em>{r.right} of {r.n}</em></li>))}</ul></>}
      </>}

      <h2>Reward goal</h2>
      <p>{reward ? `Working towards “${reward.text}”: ${Math.max(0, stars - reward.base)} of ${reward.target} stars.` : 'Pick a real-life treat. A progress bar shows on the team page while stars are earned.'}</p>
      <div className="row">
        <input id="treat" value={treat} maxLength={40} placeholder="e.g. a trip for ice cream" aria-label="Reward" onChange={(e) => setTreat(e.target.value)} />
        {[50, 100, 200, 300].map((n) => <button key={n} disabled={!treat.trim()} onClick={() => change({ reward: { text: treat.trim(), target: n, base: stars } })}>⭐ {n}</button>)}
        {reward && <button onClick={() => { change({ reward: null }); setTreat(''); }}>Remove goal</button>}
      </div>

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
      <p>The built-in voice is synthetic and has a France accent. For a Canadian accent, have a fluent speaker record over the clips; the sounds and the words in the net games matter most. Recordings stay on this device and are not part of the backup.</p>
      {clipGroups.map((g) => (
        <details key={g.title}><summary lang="fr">{g.title} ({g.clips.length})</summary>
        <ul className="clips">{g.clips.map((c) => (
        <li key={c.id}><span lang="fr">{c.says}</span>
          <button onClick={() => say(c.id)}>Play</button>
          <button className={busy === c.id ? 'live' : ''} disabled={!canRecord() || (!!busy && busy !== c.id)}
            onClick={() => capture(c.id, async (b) => { await saveOwn(c.id, b); void say(c.id); })}>
            {busy === c.id ? 'Stop' : isOwn(c.id) ? 'Record again' : 'Record'}</button>
          {isOwn(c.id) && <button onClick={async () => { await removeOwn(c.id); redraw((n) => n + 1); }}>Use built-in</button>}
        </li>))}</ul></details>))}

      <h2>Backup</h2>
      <div className="row">
        <button onClick={makeBackup}>Save a backup</button>
        <label className="button">Restore a backup<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <button className="danger" onClick={async () => {
          if (!sure) { setSure(true); return; }
          setSure(false);
          await safe(clearProgress, undefined);
          setNote('Progress erased.');
          void refresh();
        }}>{sure ? 'Tap again to erase all progress' : 'Erase progress'}</button>
      </div>
      {backup && <textarea readOnly rows={4} value={backup} aria-label="Backup text" onFocus={(e) => e.target.select()} />}
      <p className="credit">Voice: Piper “siwis”, trained on the SIWIS French corpus (University of Edinburgh, CC BY 4.0). English: Piper “ljspeech” (public domain). Fonts: Andika, SIL, and Baloo 2 (OFL).</p>
    </main>
  );
}
