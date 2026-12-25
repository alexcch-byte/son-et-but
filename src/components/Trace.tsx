import { useEffect, useRef, useState } from 'react';
import { getWord, spelling, type Theme } from '../lib/content';
import { say } from '../lib/audio';
import { Icon, Picture, T, Written } from './parts';

/** Trace a word over its pale shape. Nothing is marked right or wrong. */
export function Trace({ theme }: { theme: Theme }) {
  const [id, setId] = useState(theme.words[0]);
  const [ghost, setGhost] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | undefined>(undefined);
  const w = getWord(id);
  const clear = () => { const c = canvas.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); };
  useEffect(clear, [id]);

  function draw(e: React.PointerEvent, start: boolean) {
    const c = canvas.current!;
    if (start) { c.setPointerCapture(e.pointerId); last.current = undefined; } else if (!last.current) return;
    const box = c.getBoundingClientRect();
    const p: [number, number] = [((e.clientX - box.x) / box.width) * c.width, ((e.clientY - box.y) / box.height) * c.height];
    const g = c.getContext('2d')!;
    g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = '#1457c4';
    g.beginPath(); g.moveTo(...(last.current ?? p)); g.lineTo(...p); g.stroke();
    last.current = p;
  }
  const end = () => { last.current = undefined; };
  return (
    <div className="writing">
      <div className="chips">{theme.words.map((x) => (
        <button key={x} className={x === id ? 'on' : ''} aria-pressed={x === id} onClick={() => { setId(x); void say(x); }}><Picture of={getWord(x).picture} />{spelling(getWord(x))}</button>))}</div>
      <div className="paper">
        <div className="sheet">
          <svg viewBox="0 0 1200 420" aria-hidden="true"><path className="guide" d="M0 145H1200M0 330H1200" /><path className="guide dash" d="M0 206H1200" />
            {ghost && <text x="600" y="330" textAnchor="middle" fontSize="250" {...(spelling(w).length > 7 && { textLength: 1100, lengthAdjust: 'spacingAndGlyphs' })}>{spelling(w)}</text>}</svg>
          <canvas ref={canvas} width="1200" height="420" aria-label={`Trace le mot ${spelling(w)}`}
            onPointerDown={(e) => draw(e, true)} onPointerMove={(e) => draw(e, false)} onPointerUp={end} onPointerCancel={end} />
        </div>
        <div className="row centre">
          <button className="btn green" onClick={() => say(id)}><Icon name="speaker" /><Written word={w} /></button>
          <button className="btn" onClick={clear}><Icon name="again" /><T fr="Efface" en="Clear" /></button>
          <button className="btn plain" aria-pressed={!ghost} onClick={() => setGhost(!ghost)}>{ghost ? <T fr="Cache le modèle" en="Hide the model" /> : <T fr="Montre le modèle" en="Show the model" />}</button>
        </div>
      </div>
    </div>
  );
}
