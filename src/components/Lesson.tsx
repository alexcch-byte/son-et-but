import { useMemo, useState } from 'react';
import { getWord, lessonFor, lineKey, vocabKey, withArticle, type Line, type Theme } from '../lib/content';
import { hear, say } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import { useProgress } from '../lib/progress';
import { isKnown, shuffle } from '../lib/scheduler';
import type { Saying } from './Recorder';
import { Trace } from './Trace';
import { En, Icon, Picture, SayButton, T, Written } from './parts';

export const tabs = [
  { id: 'mots', emoji: '📚', fr: 'Les mots', en: 'Vocabulary' },
  { id: 'phrases', emoji: '🧩', fr: 'Les phrases', en: 'Sentences' },
  { id: 'dialogue', emoji: '💬', fr: 'Le dialogue', en: 'Dialogue' },
  { id: 'actions', emoji: '🙋', fr: 'Bouge !', en: 'Actions' },
  { id: 'ecrire', emoji: '✍️', fr: 'Écris', en: 'Writing' },
  { id: 'pratique', emoji: '🎯', fr: 'Pratique', en: 'Practice' },
] as const;
export type TabId = (typeof tabs)[number]['id'];
type Props = { theme: Theme; onRecord: (s: Saying) => void };

export function Lesson({ theme, tab, onRecord }: Props & { tab: TabId }) {
  const lesson = lessonFor(theme.id);
  switch (tab) {
    case 'mots': return <Words theme={theme} onRecord={onRecord} />;
    case 'phrases': return <Panel fr="Je parle en phrases" en="Sentence patterns">
      <div className="lines">{lesson.sentences.map((l) => <LineCard key={l.id} line={l} onRecord={onRecord} />)}</div></Panel>;
    case 'dialogue': return <Dialogue theme={theme} onRecord={onRecord} />;
    case 'actions': return <Panel fr="Écoute et bouge !" en="Listen and do it!">
      <div className="cardgrid">{lesson.actions.map((l) => (
        <button key={l.id} className="wordcard action" onClick={() => hear(l.id)}><Picture of={l.picture!} /><b lang="fr">{l.fr}</b><En>{l.en}</En></button>))}</div></Panel>;
    case 'ecrire': return <Panel fr="Je trace le mot" en="Trace the word"><Trace key={theme.id} theme={theme} /></Panel>;
    case 'pratique': return <><Flashcards key={theme.id} theme={theme} onRecord={onRecord} /><ListenPick key={`${theme.id}-l`} lines={[...lesson.sentences, ...lesson.actions]} /></>;
  }
}

const Panel = ({ fr, en, children }: { fr: string; en: string; children: React.ReactNode }) => (
  <section className="panel"><h2><T fr={fr} en={en} /></h2>{children}</section>
);

function Words({ theme, onRecord }: Props) {
  const { cards } = useProgress();
  const known = useMemo(() => new Set(cards.filter((c) => isKnown(c.card)).map((c) => c.id)), [cards]);
  return (
    <Panel fr={theme.fr} en={theme.en}>
      <div className="cardgrid">{theme.words.map((id) => {
        const w = getWord(id);
        return <div key={id} className="wordcard">
          {known.has(vocabKey(id)) && <span className="known" role="img" aria-label="Je le sais">⭐</span>}
          <button className="face" aria-label={withArticle(w)} onClick={() => hear(id)}><Picture of={w.picture} /><Written word={w} /><En>{w.en}</En></button>
          <SayButton id={id} says={withArticle(w)} onMic={() => onRecord({ id, fr: withArticle(w), en: w.en })} />
        </div>;
      })}</div>
    </Panel>
  );
}

const LineCard = ({ line, onRecord }: { line: Line; onRecord: (s: Saying) => void }) => (
  <div className="line"><Picture of={line.picture!} /><button className="face" onClick={() => hear(line.id)}><b lang="fr">{line.fr}</b><En>{line.en}</En></button>
    <SayButton id={line.id} says={line.fr} onMic={() => onRecord(line)} /></div>
);

function Dialogue({ theme, onRecord }: Props) {
  const { dialogue } = lessonFor(theme.id);
  const [now, setNow] = useState('');
  async function playAll() {
    for (const l of dialogue.lines) {
      setNow(l.id);
      if (!(await hear(l.id))) break; // Another button was pressed, or there is no sound.
    }
    setNow('');
  }
  return (
    <Panel fr={dialogue.fr} en={dialogue.en}>
      <button className="btn green" onClick={playAll}><Icon name="play" /><T fr="Écoute tout" en="Play the whole conversation" /></button>
      <div className="lines dialogue">{dialogue.lines.map((l) => (
        <div key={l.id} className={`line ${now === l.id ? 'speaking' : ''}`}><span className="who" lang="fr">{l.who}</span>
          <button className="face" onClick={() => hear(l.id)}><b lang="fr">{l.fr}</b><En>{l.en}</En></button>
          <SayButton id={l.id} says={l.fr} onMic={() => onRecord(l)} /></div>))}</div>
    </Panel>
  );
}

function Flashcards({ theme, onRecord }: Props) {
  const [queue, setQueue] = useState(theme.words);
  const [flipped, setFlipped] = useState(false);
  const w = getWord(queue[0]);
  const go = (next: string[]) => { setQueue(next); setFlipped(false); };
  const flip = () => { if (!flipped) hear(w.id); setFlipped(!flipped); };
  return (
    <Panel fr="Les cartes" en="Flashcards: read it, say it, then tap to check">
      <button className={`flash ${flipped ? 'flipped' : ''}`} aria-label={flipped ? w.en : withArticle(w)} onClick={flip}>
        {flipped && <Picture of={w.picture} />}<Written word={w} />{flipped && <En>{w.en}</En>}
        {!flipped && <T fr="Lis le mot, puis touche la carte." en="Read the word, then tap the card." />}
      </button>
      <div className="row centre">
        {flipped && <><button className="btn" onClick={() => { void saveAnswer(vocabKey(w.id), 1); go([...queue.slice(1, 4), w.id, ...queue.slice(4)]); }}><Icon name="again" /><T fr="Pas encore" en="Not yet" /></button>
          <button className="btn green" onClick={() => { void saveAnswer(vocabKey(w.id), 0); go([...queue.slice(1), w.id]); }}><Icon name="thumb" /><T fr="Je le sais" en="I knew it" /></button></>}
        <button className="btn plain" onClick={() => hear(w.id)}><Icon name="speaker" /><T fr="Écoute" en="Hear it" /></button>
        <button className="btn plain" onClick={() => onRecord({ id: w.id, fr: withArticle(w), en: w.en })}><Icon name="mic" /><T fr="Dis-le" en="Say it" /></button>
        <button className="btn plain" onClick={() => go(shuffle(queue))}><T fr="🔀 Mélange" en="Shuffle" /></button>
      </div>
    </Panel>
  );
}

function ListenPick({ lines }: { lines: Line[] }) {
  // One line for each picture, so only one answer can be right.
  const [items] = useState(() => shuffle(lines.filter((l, i) => lines.findIndex((x) => x.picture === l.picture) === i)).slice(0, 4)
    .map((l) => ({ l, options: shuffle([l, ...shuffle(lines.filter((x) => x.picture !== l.picture)).filter((x, i, a) => a.findIndex((y) => y.picture === x.picture) === i).slice(0, 2)]) })));
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  return (
    <Panel fr="Écoute et choisis" en="Listen and choose the picture">
      <div className="lines">{items.map(({ l, options }) => {
        const mine = picked[l.id] ?? [];
        const done = mine.includes(l.id);
        return <div key={l.id} className="line pick"><SayButton id={l.id} says="la phrase" />
          {options.map((o) => <button key={o.id} className={`choice ${mine.includes(o.id) ? (o.id === l.id ? 'found' : 'tried') : ''}`} aria-label={o.en} disabled={done || mine.includes(o.id)}
            onClick={() => {
              setPicked({ ...picked, [l.id]: [...mine, o.id] });
              if (o.id === l.id) { void saveAnswer(lineKey(l.id), mine.length); void say(l.id); } else void say('ecoute-encore', l.id);
            }}><Picture of={o.picture!} /></button>)}
          {done && <span className="face"><b lang="fr">{l.fr}</b><En>{l.en}</En></span>}
        </div>;
      })}</div>
    </Panel>
  );
}
