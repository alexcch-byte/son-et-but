import type { ReactNode } from 'react';
import type { Word } from '../lib/content';
import { hear } from '../lib/audio';
import { useSettings } from '../lib/settings';

const paths = {
  speaker: 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5Zm-2-7.8v2.1a6 6 0 0 1 0 11.4v2.1a8 8 0 0 0 0-15.6Z',
  mic: 'M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.9V22h2v-2.6a8 8 0 0 0 7-7.9h-2Z',
  play: 'M7 4v16l13-8L7 4Z',
  stop: 'M6 6h12v12H6z',
  back: 'M20 10.5v3H10V19l-7-7 7-7v5.5h10Z',
  next: 'M4 10.5v3h10V19l7-7-7-7v5.5H4Z',
  again: 'M12 5V1L6 6l6 5V7a5.5 5.5 0 1 1-5.5 5.5h-2A7.5 7.5 0 1 0 12 5Z',
  thumb: 'M2 10h4v11H2V10Zm6 11h9a2 2 0 0 0 2-1.4l2.8-7.2A2 2 0 0 0 20 9.6h-6l1-4.8c.2-1.3-1.7-3-2.6-1.9L8 9v12Z',
  close: 'm6 4.6 6 6 6-6L19.4 6l-6 6 6 6-1.4 1.4-6-6-6 6L4.6 18l6-6-6-6L6 4.6Z',
};
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
);

/** The word as it is written, with the target sound picked out in its net's colour. */
export const Written = ({ word, mark }: { word: Word; mark?: { graphemes: string[]; net: number } }) => (
  <span className="written" lang="fr">
    {word.article && <small>{word.article}{!word.article.endsWith("'") && ' '}</small>}
    {word.graphemes.map((g, i) => (mark?.graphemes.includes(g) ? <b key={i} className={`net${mark.net}`}>{g}</b> : g))}
  </span>
);

/** Emoji, or digits for the numbers theme. */
export const Picture = ({ of }: { of: string }) => (
  <span className={`picture ${/^\d+$/.test(of) ? 'digits' : ''}`} aria-hidden="true">{of}</span>
);

export const Round = ({ label, onClick, children, className = '' }: {
  label: string; onClick: () => void; children: ReactNode; className?: string;
}) => <button className={`round ${className}`} aria-label={label} onClick={onClick}>{children}</button>;

/** One dot per question. */
export const Pucks = ({ total, at, filled }: { total: number; at: number; filled: boolean }) => (
  <ol className="pucks" aria-label={`Rondelle ${at + 1} de ${total}`}>
    {Array.from({ length: total }, (_, i) => <li key={i} className={i < at || (i === at && filled) ? 'in' : i === at ? 'now' : ''} />)}
  </ol>
);

/** French first; the English appears under it only when English is switched on. */
export const T = ({ fr, en }: { fr: ReactNode; en: string }) => {
  const { english } = useSettings();
  return <span className="t"><span lang="fr">{fr}</span>{english && <small lang="en">{en}</small>}</span>;
};
export const En = ({ children }: { children: ReactNode }) => (useSettings().english ? <span className="en-text" lang="en">{children}</span> : null);

export const SayButton = ({ id, says, onMic }: { id: string; says: string; onMic?: () => void }) => (
  <span className="says">
    <button className="say" aria-label={`Écouter : ${says}`} onClick={() => hear(id)}><Icon name="speaker" /></button>
    {onMic && <button className="say mic" aria-label={`Enregistrer : ${says}`} onClick={onMic}><Icon name="mic" /></button>}
  </span>
);
export const Stars = ({ n }: { n: number }) => (
  <span className="stars" role="img" aria-label={`${n} sur 3`}>{[1, 2, 3].map((i) => <span key={i} className={i <= n ? '' : 'off'}>⭐</span>)}</span>
);
