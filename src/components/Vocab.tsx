import { useEffect, useRef, useState } from 'react';
import { getWord, phrase, vocabKey } from '../lib/content';
import { say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import type { VocabTurn } from '../lib/scheduler';
import { Icon, Picture, Pucks, Round, Written } from './parts';

type Phase = 'ask' | 'right' | 'wrong';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Meet the new words, then hear a word and find its picture. */
export function Vocab({ fresh, turns, onDone, onQuit }: {
  fresh: string[]; turns: VocabTurn[]; onDone: (firstTry: number) => void; onQuit: () => void;
}) {
  const [met, setMet] = useState(0);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [tried, setTried] = useState<string[]>([]);
  const [help, setHelp] = useState(false);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const meeting = met < fresh.length;
  const turn = turns[at];
  const word = getWord(meeting ? fresh[met] : turn.word);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop(); };
  }, []);
  useEffect(() => {
    if (meeting) say(...(met ? [word.id] : ['mot-nouveau', word.id]));
    else say(...(at ? [word.id] : ['quelle-image', word.id]));
  }, [meeting, met, at, word.id]);

  async function choose(id: string) {
    if (phase !== 'ask' || tried.includes(id)) return;
    if (id !== word.id) {
      setTried([...tried, id]);
      setPhase('wrong');
      // Name what he touched, so a miss still teaches a word.
      await say(id, 'ecoute-encore', word.id);
      if (alive.current) setPhase('ask');
      return;
    }
    if (!tried.length) firstTry.current++;
    setPhase('right');
    // A word that comes round again in one session is practice, not a new review.
    if (turn.first) void saveAnswer(vocabKey(word.id), tried.length);
    await Promise.all([say(word.id, ...(at % 3 === 2 ? ['super'] : [])), wait(1700)]);
    if (!alive.current) return;
    if (at + 1 === turns.length) return onDone(firstTry.current);
    setTried([]);
    setPhase('ask');
    setAt(at + 1);
  }

  const header = (
    <header>
      <Round label="Quitter" className="quiet" onClick={onQuit}><Icon name="close" /></Round>
      {!meeting && <Pucks total={turns.length} at={at} filled={phase === 'right'} />}
      <button className="round quiet en" aria-label="Help in English" aria-expanded={help} onClick={() => setHelp(!help)}>EN</button>
    </header>
  );

  if (meeting) return (
    <main className="rink speak meet">
      {header}
      <section className="centre">
        <button key={word.id} className="puck" aria-label="Écouter le mot" onClick={() => say(word.id)}>
          <Picture of={word.picture} />
          <span className="listen"><Icon name="speaker" /></span>
        </button>
        <p className="caption"><Written word={word} /></p>
        {help && <p className="english" lang="en">{phrase('mot-nouveau').en} This word means <b>{word.en}</b>.</p>}
      </section>
      <footer className="controls">
        <Round label="Suivant" className="go" onClick={() => setMet(met + 1)}><Icon name="next" /></Round>
      </footer>
    </main>
  );

  return (
    <main className={`rink vocab ${phase}`}>
      {header}
      <section className="choices" key={at}>
        {turn.choices.map((id) => {
          const w = getWord(id);
          const state = id === word.id ? (phase === 'right' ? 'found' : tried.length > 1 && phase === 'ask' ? 'hint' : '') : tried.includes(id) ? 'tried' : '';
          return (
            <button key={id} className={`puck ${state}`} aria-label={w.en} aria-disabled={phase !== 'ask' || tried.includes(id)} onClick={() => choose(id)}>
              <Picture of={w.picture} />
            </button>
          );
        })}
      </section>
      <footer className="controls">
        {phase === 'right' ? <p className="caption" aria-live="polite"><Written word={word} /></p>
          : <Round label="Écouter le mot" className="go hear" onClick={() => phase === 'ask' && say(word.id)}><Icon name="speaker" /></Round>}
        {help && <p className="english" lang="en">{phase === 'right' ? <>This word means <b>{word.en}</b>.</> : phrase('quelle-image').en}</p>}
      </footer>
    </main>
  );
}
