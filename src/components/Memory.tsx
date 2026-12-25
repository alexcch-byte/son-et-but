import { useEffect, useRef, useState } from 'react';
import { getWord, vocabKey } from '../lib/content';
import { say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import { shuffle } from '../lib/scheduler';
import { Picture } from './parts';

/** Turn over two cards and find the pairs. Every card says its word. */
export function Memory({ words, onDone }: { words: string[]; onDone: (stars: number) => void }) {
  const [deck] = useState(() => shuffle([...words, ...words]));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const turnsTaken = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; say('trouve-paires'); return () => { alive.current = false; stop(); }; }, []);

  async function flip(i: number) {
    if (open.length === 2 || open.includes(i) || found.includes(deck[i])) return;
    const now = [...open, i];
    setOpen(now);
    const said = say(deck[i]);
    if (now.length < 2) return;
    turnsTaken.current++;
    await Promise.all([said, new Promise((r) => setTimeout(r, 900))]);
    if (!alive.current) return;
    if (deck[now[0]] === deck[now[1]]) {
      const all = [...found, deck[i]];
      setFound(all);
      void saveAnswer(vocabKey(deck[i]), 0);
      if (all.length === words.length) onDone(turnsTaken.current <= words.length + 2 ? 3 : turnsTaken.current <= words.length * 2 + 1 ? 2 : 1);
    }
    setOpen([]);
  }
  return (
    <div className="stage memory">
      <div className="cards">
        {deck.map((id, i) => {
          const up = open.includes(i) || found.includes(id);
          return <button key={i} className={`card ${up ? 'up' : ''} ${found.includes(id) ? 'found' : ''}`} aria-label={up ? getWord(id).en : `Carte ${i + 1}`} onClick={() => flip(i)}>
            {up ? <Picture of={getWord(id).picture} /> : <span aria-hidden="true">❓</span>}</button>;
        })}
      </div>
    </div>
  );
}
