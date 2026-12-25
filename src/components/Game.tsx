import { useEffect, useRef, useState } from 'react';
import { phrase, unit, wordById, type SoundId, type Word } from '../lib/content';
import { say, stop } from '../lib/audio';
import { db, safe } from '../lib/db';
import { review } from '../lib/scheduler';
import { Icon, Round, Written } from './parts';

type Phase = 'ask' | 'shoot' | 'goal' | 'rebound';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Game({ words, onDone, onQuit }: {
  words: Word[]; onDone: (firstTry: number) => void; onQuit: () => void;
}) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [misses, setMisses] = useState(0);
  const [shot, setShot] = useState<{ net: SoundId; x: number; y: number }>();
  const [help, setHelp] = useState(false);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const puck = useRef<HTMLButtonElement>(null);
  const nets = useRef<Partial<Record<SoundId, HTMLButtonElement | null>>>({});
  const word = words[at];

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop(); };
  }, []);
  useEffect(() => {
    // The question is spoken for the first two pucks only; after that he knows the game.
    say(...(at < 2 ? [word.id, 'quel-filet'] : [word.id]));
  }, [at, word.id]);

  async function shoot(net: SoundId) {
    if (phase !== 'ask') return;
    const from = puck.current!.getBoundingClientRect();
    const to = nets.current[net]!.getBoundingClientRect();
    setShot({ net, x: to.x + to.width / 2 - from.x - from.width / 2, y: to.y + to.height / 2 - from.y - from.height / 2 });
    setPhase('shoot');
    stop();
    await wait(420);
    if (!alive.current) return;

    if (net !== word.sound) {
      setMisses(misses + 1);
      setShot(undefined);
      setPhase('rebound');
      // Contrast, not a buzzer: the sound he picked, then the word again.
      await say(`son-${net}`, 'ecoute-encore', word.id);
      if (alive.current) setPhase('ask');
      return;
    }

    if (!misses) firstTry.current++;
    setPhase('goal');
    void safe(async () => {
      const row = await db.cards.get(word.id);
      await db.cards.put({ id: word.id, card: review(row?.card, misses) });
      await db.attempts.add({ wordId: word.id, at: Date.now(), misses });
    }, undefined);
    await Promise.all([say(`son-${net}`, word.id, ...(at % 3 ? [] : ['et-le-but'])), wait(1700)]);
    if (!alive.current) return;
    if (at + 1 === words.length) return onDone(firstTry.current);
    setMisses(0);
    setShot(undefined);
    setPhase('ask');
    setAt(at + 1);
  }

  return (
    <main className={`rink game ${phase}`}>
      <header>
        <Round label="Quitter" className="quiet" onClick={onQuit}><Icon name="close" /></Round>
        <ol className="pucks" aria-label={`Rondelle ${at + 1} de ${words.length}`}>
          {words.map((w, i) => <li key={w.id} className={i < at || (i === at && phase === 'goal') ? 'in' : i === at ? 'now' : ''} />)}
        </ol>
        <button className="round quiet en" aria-label="Help in English" aria-expanded={help} onClick={() => setHelp(!help)}>EN</button>
      </header>

      <section className="centre">
        <button ref={puck} key={word.id} className="puck" aria-label="Écouter le mot"
          style={shot && { transform: `translate(${shot.x}px, ${shot.y}px) scale(.3)` }}
          onClick={() => phase === 'ask' && say(word.id)}>
          <span className="picture" aria-hidden="true">{word.picture}</span>
          <span className="listen"><Icon name="speaker" /></span>
        </button>
        <p className="caption" aria-live="polite">
          {phase === 'goal' ? <Written word={word} />
            : help ? <span className="english" lang="en">{phrase('quel-filet').en} This word means <b>{word.en}</b>.</span>
            : null}
        </p>
      </section>

      <div className="nets">
        {unit.sounds.map((s) => (
          <button key={s.id} ref={(el) => { nets.current[s.id] = el; }}
            className={`net s-${s.id} ${phase === 'goal' && word.sound === s.id ? 'scored' : ''} ${misses > 1 && word.sound === s.id && phase === 'ask' ? 'hint' : ''}`}
            aria-label={`Filet ${s.id}`} aria-disabled={phase !== 'ask'} onClick={() => shoot(s.id)}>
            <span className="mesh" aria-hidden="true" />
            <span className="sound" lang="fr">{s.id}</span>
            <span className="anchor" aria-hidden="true">{wordById.get(s.anchor)!.picture}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
