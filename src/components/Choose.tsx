import { useEffect, useState } from 'react';
import type { Card } from 'ts-fsrs';
import { getWord, phrase, soundKey, themes, units, vocabKey, type SoundUnit, type Theme } from '../lib/content';
import { say } from '../lib/audio';
import { db, safe } from '../lib/db';
import { isKnown } from '../lib/scheduler';
import { Icon, Picture, Round } from './parts';

/** Pale for words met, solid for words known. */
const Bar = ({ keys, cards }: { keys: string[]; cards: Map<string, Card> }) => {
  const share = (n: number) => `${(100 * n) / keys.length}%`;
  return <span className="tilebar" aria-hidden="true">
    <i style={{ width: share(keys.filter((k) => cards.has(k)).length) }} />
    <b style={{ width: share(keys.filter((k) => isKnown(cards.get(k))).length) }} />
  </span>;
};

export function Choose({ onSounds, onTheme, onQuit }: {
  onSounds: (u: SoundUnit) => void; onTheme: (t: Theme) => void; onQuit: () => void;
}) {
  const [cards, setCards] = useState(new Map<string, Card>());
  const [help, setHelp] = useState(false);
  useEffect(() => {
    void safe(() => db.cards.toArray(), []).then((rows) => setCards(new Map(rows.map((r) => [r.id, r.card]))));
  }, []);
  return (
    <main className="choose">
      <header>
        <Round label="Retour" className="quiet" onClick={onQuit}><Icon name="close" /></Round>
        <h1>Choisis un jeu !</h1>
        <Round label="Écouter" className="quiet" onClick={() => say('choisis')}><Icon name="speaker" /></Round>
        <button className="round quiet en" aria-label="Help in English" aria-expanded={help} onClick={() => setHelp(!help)}>EN</button>
      </header>
      {help && <p className="english" lang="en">{phrase('choisis').en} The bar fills as words are learned.</p>}
      <h2>Les sons</h2>
      <div className="tiles sounds">
        {units.map((u) => (
          <button key={u.id} onClick={() => onSounds(u)} aria-label={u.sounds.map((s) => s.id).join(' ou bien ')}>
            <span className="pair">{u.sounds.map((s, i) => (
              <span key={s.id} className={`net${i}`}><b>{s.id}</b><Picture of={getWord(s.anchor).picture} /></span>))}</span>
            <Bar cards={cards} keys={u.sounds.flatMap((s) => s.words.map((w) => soundKey(u.id, w)))} />
          </button>
        ))}
      </div>
      <h2>Les mots</h2>
      <div className="tiles">
        {themes.map((t) => (
          <button key={t.id} onClick={() => onTheme(t)}>
            <Picture of={t.picture} />
            <span className="name">{t.fr}{help && <small lang="en">{t.en}</small>}</span>
            <Bar cards={cards} keys={t.words.map(vocabKey)} />
          </button>
        ))}
      </div>
    </main>
  );
}
