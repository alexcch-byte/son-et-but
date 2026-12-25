import { useEffect, useRef, useState } from 'react';
import { getWord, phrase, soundKey, type SoundUnit } from '../lib/content';
import { say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import type { SoundTurn } from '../lib/scheduler';
import { Icon, Picture, Pucks, Round, Written } from './parts';

type Phase = 'ask' | 'shoot' | 'goal' | 'rebound';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Game({ unit, turns, onDone, onQuit }: {
  unit: SoundUnit; turns: SoundTurn[]; onDone: (firstTry: number) => void; onQuit: () => void;
}) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [misses, setMisses] = useState(0);
  const [shot, setShot] = useState<{ net: string; x: number; y: number }>();
  const [help, setHelp] = useState(false);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const puck = useRef<HTMLButtonElement>(null);
  const nets = useRef<Record<string, HTMLButtonElement | null>>({});
  const { word: id, sound } = turns[at];
  const word = getWord(id);
  const target = unit.sounds.findIndex((s) => s.id === sound);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop(); };
  }, []);
  useEffect(() => {
    // The question is spoken for the first two pucks only; after that he knows the game.
    say(...(at < 2 ? [word.id, 'quel-filet'] : [word.id]));
  }, [at, word.id]);

  async function shoot(net: string) {
    if (phase !== 'ask') return;
    const from = puck.current!.getBoundingClientRect();
    const to = nets.current[net]!.getBoundingClientRect();
    setShot({ net, x: to.x + to.width / 2 - from.x - from.width / 2, y: to.y + to.height / 2 - from.y - from.height / 2 });
    setPhase('shoot');
    stop();
    await wait(420);
    if (!alive.current) return;

    if (net !== sound) {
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
    void saveAnswer(soundKey(unit.id, word.id), misses);
    await Promise.all([say(`son-${net}`, word.id, ...(at % 3 ? [] : ['et-le-but'])), wait(1700)]);
    if (!alive.current) return;
    if (at + 1 === turns.length) return onDone(firstTry.current);
    setMisses(0);
    setShot(undefined);
    setPhase('ask');
    setAt(at + 1);
  }

  return (
    <main className={`rink game ${phase}`}>
      <header>
        <Round label="Quitter" className="quiet" onClick={onQuit}><Icon name="close" /></Round>
        <Pucks total={turns.length} at={at} filled={phase === 'goal'} />
        <button className="round quiet en" aria-label="Help in English" aria-expanded={help} onClick={() => setHelp(!help)}>EN</button>
      </header>

      <section className="centre">
        <button ref={puck} key={word.id} className="puck" aria-label="Écouter le mot"
          style={shot && { transform: `translate(${shot.x}px, ${shot.y}px) scale(.3)` }}
          onClick={() => phase === 'ask' && say(word.id)}>
          <Picture of={word.picture} />
          <span className="listen"><Icon name="speaker" /></span>
        </button>
        <p className="caption" aria-live="polite">
          {phase === 'goal' ? <Written word={word} mark={{ graphemes: unit.sounds[target].graphemes, net: target }} />
            : help ? <span className="english" lang="en">{phrase('quel-filet').en} This word means <b>{word.en}</b>.</span>
            : null}
        </p>
      </section>

      <div className="nets">
        {unit.sounds.map((s, i) => (
          <button key={s.id} ref={(el) => { nets.current[s.id] = el; }}
            className={`net net${i} ${phase === 'goal' && i === target ? 'scored' : ''} ${misses > 1 && i === target && phase === 'ask' ? 'hint' : ''}`}
            aria-label={`Filet ${s.id}`} aria-disabled={phase !== 'ask'} onClick={() => shoot(s.id)}>
            <span className="mesh" aria-hidden="true" />
            <span className="sound" lang="fr">{s.id}</span>
            <span className="anchor" aria-hidden="true">{getWord(s.anchor).picture}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
