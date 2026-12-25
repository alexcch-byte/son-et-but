import { useEffect, useRef, useState } from 'react';
import { unit, type Word } from './lib/content';
import { preload, say } from './lib/audio';
import { db, safe } from './lib/db';
import { pickSession } from './lib/scheduler';
import { Game } from './components/Game';
import { Speak } from './components/Speak';
import { Parent } from './components/Parent';
import { Icon, Jersey } from './components/parts';

type Screen = 'home' | 'game' | 'speak' | 'done' | 'parent';

/** Opens the parent screen after a 1.5 s hold, so a stray tap does nothing. */
function HoldButton({ onHeld }: { onHeld: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [held, setHeld] = useState(false);
  const down = () => { if (held) return; setHeld(true); timer.current = setTimeout(onHeld, 1500); };
  const up = () => { setHeld(false); clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button className={`hold ${held ? 'held' : ''}`} lang="en" onPointerDown={down} onPointerUp={up} onPointerLeave={up}
      onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onBlur={up}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && down()} onKeyUp={up}>Parents: hold</button>
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [words, setWords] = useState<Word[]>([]);
  const [team, setTeam] = useState(0);
  const [silent, setSilent] = useState(false);

  const countTeam = () => safe(() => db.sessions.count(), team).then(setTeam);
  useEffect(() => {
    void preload();
    void countTeam();
    const failed = () => setSilent(true);
    addEventListener('sound-failed', failed);
    return () => removeEventListener('sound-failed', failed);
  }, []);

  async function start() {
    setSilent(false);
    const hello = say('allons-y'); // Runs inside the tap, which is what unlocks sound.
    void navigator.storage?.persist?.().catch(() => false);
    const rows = await safe(() => db.cards.toArray(), []);
    setWords(pickSession(unit.words, rows));
    await hello;
    setScreen('game');
  }
  async function finishGame(firstTry: number) {
    setTeam((n) => n + 1);
    setScreen('speak');
    await safe(() => db.sessions.add({ at: Date.now(), firstTry, total: words.length }), 0);
  }

  const alert = silent && <p className="silent" role="alert" lang="en">No sound came out. Check the volume, or open this page in Chrome or Safari.</p>;
  if (screen === 'parent') return <Parent onClose={() => setScreen('home')} onChange={countTeam} />;
  if (screen === 'game') return <>{alert}<Game words={words} onDone={finishGame} onQuit={() => setScreen('home')} /></>;
  if (screen === 'speak') return <>{alert}<Speak
    words={unit.sounds.map((s) => words.find((w) => w.sound === s.id)!)}
    onDone={() => { setScreen('done'); void say('bravo'); }} /></>;

  const done = screen === 'done';
  const shown = Array.from({ length: Math.min(team, 12) }, (_, i) => team - Math.min(team, 12) + i + 1);
  return (
    <main className={`rink home ${done ? 'finished' : ''}`}>
      {alert}
      <h1>{done ? 'Bravo !' : 'Son et but !'}</h1>
      {done ? <p className="sub">Un nouveau joueur dans ton équipe</p> : null}
      <div className="bench" aria-label={`Ton équipe : ${team}`}>
        {shown.length ? shown.map((n) => <Jersey key={n} n={n} />) : <p>Marque des buts pour bâtir ton équipe.</p>}
      </div>
      {done
        ? <button className="start plain" onClick={() => setScreen('home')}>C’est fini pour aujourd’hui</button>
        : <button className="start" onClick={start}><Icon name="play" />Allons-y !</button>}
      {!done && <HoldButton onHeld={() => setScreen('parent')} />}
    </main>
  );
}
