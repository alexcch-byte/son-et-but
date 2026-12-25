import { useEffect, useMemo, useRef, useState } from 'react';
import { say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import { shuffle } from '../lib/scheduler';
import { En, Icon, Picture, Pucks, Round } from './parts';

export interface Puzzle { id: string; key: string; pieces: string[]; article?: string; picture?: string; en: string }

/** Put the pieces in order: graphemes into a word, or words into a sentence. */
export function Build({ kind, puzzles, onDone }: { kind: 'word' | 'phrase'; puzzles: Puzzle[]; onDone: (firstTry: number) => void }) {
  const [at, setAt] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const misses = useRef(0);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const p = puzzles[at];
  const bank = useMemo(() => {
    const order = p.pieces.map((_, i) => i);
    for (;;) { const s = shuffle(order); if (s.map((i) => p.pieces[i]).join() !== p.pieces.join()) return s; }
  }, [p]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); }; }, []);
  useEffect(() => { say(...(at ? [p.id] : [kind === 'word' ? 'construis-mot' : 'construis-phrase', p.id])); }, [at, p.id, kind]);

  async function place(i: number) {
    if (phase !== 'ask' || placed.includes(i)) return;
    const now = [...placed, i];
    setPlaced(now);
    if (now.length < p.pieces.length) return;
    // Compared by what is written, so two identical pieces can go either way round.
    const good = p.pieces.findIndex((x, k) => x !== p.pieces[now[k]]);
    if (good >= 0) {
      misses.current++;
      setPhase('wrong');
      await Promise.all([say('ecoute-encore', p.id), new Promise((r) => setTimeout(r, 900))]);
      if (!alive.current) return;
      setPlaced(now.slice(0, good)); // Keep the part that was right.
      setPhase('ask');
      return;
    }
    if (!misses.current) firstTry.current++;
    setPhase('right');
    void saveAnswer(p.key, misses.current);
    await Promise.all([say(p.id, ...(at % 2 ? ['super'] : [])), new Promise((r) => setTimeout(r, 1900))]);
    if (!alive.current) return;
    if (at + 1 === puzzles.length) return onDone(firstTry.current);
    misses.current = 0;
    setPlaced([]);
    setPhase('ask');
    setAt(at + 1);
  }

  return (
    <div className={`stage build ${kind} ${phase}`}>
      <Pucks total={puzzles.length} at={at} filled={phase === 'right'} />
      <div className="model">
        {p.picture && <Picture of={p.picture} />}
        <Round label="Écouter" className="hear" onClick={() => phase === 'ask' && say(p.id)}><Icon name="speaker" /></Round>
      </div>
      <En>{p.en}</En>
      <div className="slots" lang="fr" aria-live="polite">
        {p.article && <span className="given">{p.article}</span>}
        {p.pieces.map((_, k) => {
          const i = placed[k];
          return i === undefined ? <span key={k} className="tile empty" />
            : <button key={k} className={`tile ${phase}`} onClick={() => phase === 'ask' && setPlaced(placed.filter((x) => x !== i))}>{p.pieces[i]}</button>;
        })}
      </div>
      <div className="bank" lang="fr">
        {bank.map((i) => <button key={i} className={`tile ${placed.includes(i) ? 'used' : ''}`} disabled={placed.includes(i)} onClick={() => place(i)}>{p.pieces[i]}</button>)}
      </div>
    </div>
  );
}
