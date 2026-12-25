import { useEffect, useState } from 'react';
import { getWord, themes, units, type SoundUnit } from '../lib/content';
import { say } from '../lib/audio';
import { saveSession } from '../lib/db';
import { loadProgress, toReview } from '../lib/progress';
import { askWord, pickSounds, pickVocab, type SoundTurn, type VocabTurn } from '../lib/scheduler';
import { Game as Nets } from './Game';
import { TopBar } from './Games';
import { Quiz } from './Quiz';
import { Speak } from './Speak';
import { Icon, T } from './parts';

interface Plan { review: VocabTurn[]; pictures: VocabTurn[]; unit: SoundUnit; sounds: SoundTurn[]; say: string[] }
/** The same theme and sounds all day, moving on by one each day. */
const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

async function plan(): Promise<Plan> {
  const p = await loadProgress();
  const theme = themes[dayNumber() % themes.length];
  const unit = units[dayNumber() % units.length];
  const pictures = pickVocab(theme, p.cards, 5, 3).turns;
  return {
    review: toReview(p.attempts).slice(0, 4).map((w) => askWord(themes.find((t) => t.words.includes(w))!, w)),
    pictures, unit, sounds: pickSounds(unit, p.cards, 4), say: [...new Set(pictures.map((t) => t.word))].slice(0, 3),
  };
}

/** About five minutes: missed words, new pictures, sounds, then speaking. Then it stops. */
export function Mission({ onClose, onTeam }: { onClose: () => void; onTeam: () => void }) {
  const [today, setToday] = useState<Plan>();
  const [step, setStep] = useState(0);
  const [first, setFirst] = useState(0);
  useEffect(() => { void plan().then(setToday); }, []);
  if (!today) return <div className="overlay"><TopBar emoji="🚀" title="La mission" close onBack={onClose} /></div>;

  const next = (n = 0) => { setFirst(first + n); setStep(step + 1); };
  const total = today.review.length + today.pictures.length + today.sounds.length;
  const steps = [
    ...(today.review.length ? [{ fr: 'Je révise', view: <Quiz key="r" look="easy" turns={today.review} onDone={next} /> }] : []),
    { fr: 'Les images', view: <Quiz key="p" look="easy" turns={today.pictures} onDone={next} /> },
    { fr: 'Les sons', view: <Nets key="s" unit={today.unit} turns={today.sounds} onDone={next} /> },
    { fr: 'Je parle', view: <Speak key="t" words={today.say.map(getWord)} onDone={() => {
      void saveSession({ game: 'mission', firstTry: first, total });
      void say('mission-finie');
      next();
    }} /> },
  ];
  const now = steps[step];
  return (
    <div className="overlay">
      <TopBar emoji="🚀" title={now ? `${step + 1} de ${steps.length} · ${now.fr}` : 'Mission accomplie !'} close onBack={onClose} />
      {now ? now.view : <div className="body"><div className="win"><span className="picture">🎉🚀⭐</span><h2><T fr="Mission accomplie !" en="Mission complete!" /></h2>
        <div className="row">
          <button className="btn green" onClick={onClose}><Icon name="thumb" /><T fr="C’est fini pour aujourd’hui" en="All done for today" /></button>
          <button className="btn" onClick={onTeam}><T fr="🏅 Mon équipe" en="My team" /></button>
        </div></div></div>}
    </div>
  );
}
