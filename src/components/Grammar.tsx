import { useEffect, useMemo, useRef, useState } from 'react';
import { fullText, grammarKey, type GrammarItem, type GrammarUnit } from '../lib/content';
import { hear, say, stop } from '../lib/audio';
import { saveAnswer } from '../lib/db';
import { shuffle } from '../lib/scheduler';
import { En, Icon, Pucks, T } from './parts';
import { Scene } from './Scene';

const colour: Record<string, string> = { le: 'm', un: 'm', il: 'm', mon: 'm', la: 'f', une: 'f', elle: 'f', ma: 'f', les: 'pl', mes: 'pl' };
const colourOf = (word: string) => colour[word.toLowerCase()] ?? '';

const Shown = ({ item }: { item: GrammarItem }) => (
  <div className="shown" aria-hidden="true">{item.scene ? <Scene who={item.picture} where={item.scene} />
    : <span className={[...new Intl.Segmenter().segment(item.picture)].length > 1 ? 'long' : ''}>{item.picture}</span>}</div>
);
const Sentence = ({ item }: { item: GrammarItem }) => <span lang="fr">{item.before}<b className={colourOf(item.answer)}>{item.answer}</b>{item.after}</span>;

/** Hear the rule and tap the examples, then finish eight sentences. */
export function Grammar({ unit, turns, onDone }: { unit: GrammarUnit; turns: GrammarItem[]; onDone: (firstTry: number) => void }) {
  const [intro, setIntro] = useState(true);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [tried, setTried] = useState<string[]>([]);
  const helped = useRef(false);
  const firstTry = useRef(0);
  const alive = useRef(true);
  const item = turns[at];
  // Two choices keep their places all through; three are mixed so the place gives nothing away.
  const options = useMemo(() => (item.options.length === 2 ? item.options : shuffle(item.options)), [item]);
  const examples = useMemo(() => {
    const seen = new Set<string>(); // One example for each answer, four at most.
    return unit.items.filter((i) => !seen.has(i.answer) && seen.add(i.answer)).slice(0, unit.id === 'ou-est' ? 6 : 4);
  }, [unit]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); }; }, []);
  useEffect(() => { void hear(unit.rule.id); }, [unit]);
  useEffect(() => { if (!intro && !at) void say('choisis-mot'); }, [intro, at]);

  async function choose(option: string) {
    if (phase !== 'ask' || tried.includes(option)) return;
    if (option !== item.answer) {
      setTried([...tried, option]);
      setPhase('wrong');
      await say('ecoute-encore', item.id); // Only the correct sentence is ever said aloud.
      if (alive.current) setPhase('ask');
      return;
    }
    const misses = tried.length + Number(helped.current);
    if (!misses) firstTry.current++;
    setPhase('right');
    void saveAnswer(grammarKey(unit.id, item.id), misses);
    await Promise.all([say(item.id, ...(at % 3 === 2 ? ['super'] : [])), new Promise((r) => setTimeout(r, 1900))]);
    if (!alive.current) return;
    if (at + 1 === turns.length) return onDone(firstTry.current);
    helped.current = false;
    setTried([]);
    setPhase('ask');
    setAt(at + 1);
  }

  if (intro) return (
    <div className="rule">
      <div className="ruletext"><button className="say" aria-label="Écouter la règle" onClick={() => hear(unit.rule.id)}><Icon name="speaker" /></button>
        <T fr={unit.rule.fr} en={unit.rule.en} /></div>
      <div className="examples">{examples.map((i) => (
        <button key={i.id} className="example" aria-label={fullText(i)} onClick={() => hear(i.id)}><Shown item={i} /><Sentence item={i} /><En>{i.en}</En></button>))}</div>
      <button className="btn green" onClick={() => setIntro(false)}><Icon name="play" /><T fr="Je joue !" en="Play" /></button>
    </div>
  );

  return (
    <div className={`stage grammar ${phase}`}>
      <Pucks total={turns.length} at={at} filled={phase === 'right'} />
      <Shown item={item} />
      <p className="gap" lang="fr" aria-live="polite" style={{ margin: 0 }}>
        {phase === 'right' ? <Sentence item={item} /> : <>{item.before}<span className="blank" role="img" aria-label="mot manquant" />{item.after}</>}<br /><En>{item.en}</En></p>
      <div className="picks" lang="fr">
        {options.map((o) => (
          <button key={o} className={`tile ${o === item.answer && phase === 'right' ? 'found' : tried.includes(o) ? 'tried' : ''}`}
            aria-disabled={phase !== 'ask' || tried.includes(o)} onClick={() => choose(o)}>{o}</button>))}
        <button className="btn hintbtn" onClick={() => { if (phase === 'ask') { helped.current = true; void say(item.id); } }}>💡 <T fr="Un indice" en="Hint" /></button>
      </div>
    </div>
  );
}
