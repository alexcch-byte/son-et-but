import { useEffect, useRef, useState } from 'react';
import { phrase, type Word } from '../lib/content';
import { playBlob, say, stop } from '../lib/audio';
import { db, safe } from '../lib/db';
import { canRecord, record, type Recording } from '../lib/recorder';
import { Icon, Round, Written } from './parts';

/** Say it, hear it back, decide together. Nothing here grades pronunciation. */
export function Speak({ words, onDone }: { words: Word[]; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'have'>('idle');
  const [mic, setMic] = useState(canRecord());
  const [help, setHelp] = useState(false);
  const take = useRef<Blob | undefined>(undefined);
  const live = useRef<Recording | undefined>(undefined);
  const alive = useRef(true);
  const word = words[at];

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; live.current?.stop(); take.current = undefined; stop(); };
  }, []);
  useEffect(() => { say(...(at ? [word.id] : ['a-toi', word.id])); }, [at, word.id]);

  async function toggle() {
    if (state === 'recording') return live.current?.stop();
    if (state === 'starting') return;
    stop();
    setState('starting');
    try {
      const r = await record();
      live.current = r;
      if (!alive.current) return r.stop();
      setState('recording');
      take.current = await r.result;
      if (!alive.current) { take.current = undefined; return; }
      setState('have');
      await playBlob(take.current);
    } catch {
      if (alive.current) { setMic(false); setState('idle'); }
    }
  }

  function next(ok?: boolean) {
    if (ok !== undefined) void safe(() => db.speech.add({ wordId: word.id, at: Date.now(), ok }), 0);
    take.current = undefined; // The recording is dropped here and never saved.
    setState('idle');
    if (at + 1 === words.length) onDone(); else setAt(at + 1);
  }

  return (
    <main className="rink speak">
      <header>
        <span />
        <button className="round quiet en" aria-label="Help in English" aria-expanded={help} onClick={() => setHelp(!help)}>EN</button>
      </header>
      <section className="centre">
        <button key={word.id} className="puck" aria-label="Écouter le modèle" onClick={() => state !== 'recording' && say(word.id)}>
          <span className="picture" aria-hidden="true">{word.picture}</span>
          <span className="listen"><Icon name="speaker" /></span>
        </button>
        <p className="caption"><Written word={word} /></p>
        {help && <p className="english" lang="en">{mic ? phrase('a-toi').en : 'Say the word out loud, then go on.'} Tap the picture to hear it again. Together, decide: again, or good.</p>}
      </section>
      <footer className="controls">
        {!mic ? (
          <>
            <p className="english" lang="en">The microphone isn’t available here. Say it out loud together, then go on.</p>
            <Round label="Continuer" className="go" onClick={() => next()}><Icon name="next" /></Round>
          </>
        ) : state === 'have' ? (
          <>
            <Round label="Encore" className="go quietgo" onClick={toggle}><Icon name="again" /></Round>
            <Round label="Écouter ma voix" className="go" onClick={() => playBlob(take.current!)}><Icon name="play" /></Round>
            <Round label="C’est bien !" className="go good" onClick={() => next(true)}><Icon name="thumb" /></Round>
          </>
        ) : (
          <>
            <Round label={state === 'recording' ? 'Arrêter' : 'Enregistrer ma voix'} className={`go mic ${state}`} onClick={toggle}>
              <Icon name={state === 'recording' ? 'stop' : 'mic'} />
            </Round>
            <Round label="Passer" className="quiet" onClick={() => { if (state === 'idle') next(); }}><Icon name="next" /></Round>
          </>
        )}
      </footer>
    </main>
  );
}
