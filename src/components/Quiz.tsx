import { useEffect, useMemo, useRef, useState } from 'react';
import { getWord, vocabKey } from '../lib/content';
import { say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import { makeMaze, type Maze } from '../lib/maze';
import type { VocabTurn } from '../lib/scheduler';
import { En, Icon, Picture, Pucks, Round, Written } from './parts';

export type Look = 'easy' | 'balloon' | 'maze';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Hear a word and find its picture: on cards, on balloons, or to move through a maze. */
export function Quiz({ look, turns, maze, onDone }: { look: Look; turns: VocabTurn[]; maze?: Maze; onDone: (firstTry: number) => void }) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [tried, setTried] = useState<string[]>([]);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const word = getWord(turns[at].word);
  const choices = useMemo(() => {
    const all = turns[at].choices;
    if (look !== 'balloon') return all;
    const drop = all.find((c) => c !== turns[at].word); // Three balloons, always with the right one.
    return all.filter((c) => c !== drop);
  }, [turns, at, look]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); }; }, []);
  useEffect(() => { say(...(at ? [word.id] : ['quelle-image', word.id])); }, [at, word.id]);

  async function choose(id: string) {
    if (phase !== 'ask' || tried.includes(id)) return;
    if (id !== word.id) {
      setTried([...tried, id]);
      setPhase('wrong');
      await say(id, 'ecoute-encore', word.id); // Name what he touched, so a miss still teaches a word.
      if (alive.current) setPhase('ask');
      return;
    }
    if (!tried.length) firstTry.current++;
    setPhase('right');
    void saveAnswer(vocabKey(word.id), tried.length);
    await Promise.all([say(word.id, ...(at % 3 === 2 ? ['super'] : [])), wait(1500)]);
    if (!alive.current) return;
    if (at + 1 === turns.length) return onDone(firstTry.current);
    setTried([]);
    setPhase('ask');
    setAt(at + 1);
  }

  return (
    <div className={`stage quiz ${look} ${phase}`}>
      <Pucks total={turns.length} at={at} filled={phase === 'right'} />
      {maze && <MazeView maze={maze} step={at + (phase === 'right' ? 1 : 0)} />}
      <section className="choices" key={at}>
        {choices.map((id, i) => {
          const w = getWord(id);
          const state = id === word.id ? (phase === 'right' ? 'found' : tried.length > 1 && phase === 'ask' ? 'hint' : '') : tried.includes(id) ? 'tried' : '';
          return (
            <button key={id} className={`choice ${state}`} style={{ animationDelay: `${i * -0.7}s` }} aria-label={w.en}
              aria-disabled={phase !== 'ask' || tried.includes(id)} onClick={() => choose(id)}><Picture of={w.picture} /></button>
          );
        })}
      </section>
      <footer className="answer">
        {phase === 'right' ? <p aria-live="polite"><Written word={word} /> <En>{word.en}</En></p>
          : <Round label="Écouter le mot" className="hear" onClick={() => phase === 'ask' && say(word.id)}><Icon name="speaker" /></Round>}
      </footer>
    </div>
  );
}

const CELL = 56;
export const newMaze = () => makeMaze();
function MazeView({ maze, step }: { maze: Maze; step: number }) {
  const centre = ([c, r]: number[]) => [c * CELL + CELL / 2, r * CELL + CELL / 2];
  const w = maze.cells[0].length * CELL, h = maze.cells.length * CELL;
  const [x, y] = centre(maze.path[step]);
  const [ex, ey] = centre(maze.path.at(-1)!);
  return (
    <svg className="mazeview" viewBox={`-5 -5 ${w + 10} ${h + 10}`} role="img" aria-label="Le labyrinthe">
      <rect width={w} height={h} fill="#fff" />
      <polyline points={maze.path.slice(0, step + 1).map((p) => centre(p).join()).join(' ')} fill="none" stroke="#ffc93c" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path stroke="#8a5a2b" strokeWidth="5" strokeLinecap="round" d={maze.cells.flatMap((row, r) => row.map((c, i) => {
        const l = i * CELL, t = r * CELL;
        return `${c.n ? `M${l} ${t}h${CELL}` : ''}${c.w ? `M${l} ${t}v${CELL}` : ''}${c.s ? `M${l} ${t + CELL}h${CELL}` : ''}${c.e ? `M${l + CELL} ${t}v${CELL}` : ''}`;
      })).join('')} />
      <text x={ex} y={ey + 12} fontSize="34" textAnchor="middle">🥅</text>
      <g className="player" style={{ transform: `translate(${x}px, ${y}px)` }}><text y="12" fontSize="34" textAnchor="middle">🐧</text></g>
    </svg>
  );
}
