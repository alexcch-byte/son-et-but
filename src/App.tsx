import { useEffect, useRef, useState } from 'react';
import { getWord, type SoundUnit, type Theme, type Word } from './lib/content';
import { preload, say } from './lib/audio';
import { db, safe, type CardRow } from './lib/db';
import { pickSounds, pickVocab, type SoundTurn, type VocabTurn } from './lib/scheduler';
import { Choose } from './components/Choose';
import { Game } from './components/Game';
import { Vocab } from './components/Vocab';
import { Speak } from './components/Speak';
import { Parent } from './components/Parent';
import { Icon, Jersey } from './components/parts';

type Screen = 'home' | 'choose' | 'play' | 'speak' | 'done' | 'parent';
type Session =
  | { kind: 'sounds'; unit: SoundUnit; turns: SoundTurn[] }
  | { kind: 'words'; fresh: string[]; turns: VocabTurn[] };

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
  const [session, setSession] = useState<Session>();
  const [toSay, setToSay] = useState<Word[]>([]);
  const [starting, setStarting] = useState(false);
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

  function open() {
    setSilent(false);
    void say('allons-y', 'choisis'); // Runs inside the tap, which is what unlocks sound.
    void navigator.storage?.persist?.().catch(() => false);
    setScreen('choose');
  }
  async function start(plan: (rows: CardRow[]) => { session: Session; toSay: string[] }, ...hello: string[]) {
    if (starting) return;
    setStarting(true);
    const said = say(...hello);
    const next = plan(await safe(() => db.cards.toArray(), []));
    await said;
    setStarting(false);
    setSession(next.session);
    setToSay(next.toSay.map(getWord));
    setScreen('play');
  }
  const startSounds = (unit: SoundUnit) => start((rows) => {
    const turns = pickSounds(unit, rows);
    return { session: { kind: 'sounds', unit, turns }, toSay: unit.sounds.map((s) => turns.find((t) => t.sound === s.id)!.word) };
  }, ...unit.sounds.map((s) => `son-${s.id}`));
  const startTheme = (theme: Theme) => start((rows) => {
    const { fresh, turns } = pickVocab(theme, rows);
    return { session: { kind: 'words', fresh, turns }, toSay: [...new Set([...fresh, ...turns.map((t) => t.word)])].slice(0, 2) };
  }, `theme-${theme.id}`);
  async function finishGame(firstTry: number) {
    setTeam((n) => n + 1);
    setScreen('speak');
    await safe(() => db.sessions.add({ at: Date.now(), firstTry, total: session?.turns.length ?? 0 }), 0);
  }

  const alert = silent && <p className="silent" role="alert" lang="en">No sound came out. Check the volume, or open this page in Chrome or Safari.</p>;
  if (screen === 'parent') return <Parent onClose={() => setScreen('home')} onChange={countTeam} />;
  if (screen === 'choose') return <>{alert}<Choose onSounds={startSounds} onTheme={startTheme} onQuit={() => setScreen('home')} /></>;
  if (screen === 'play' && session) return <>{alert}{session.kind === 'sounds'
    ? <Game unit={session.unit} turns={session.turns} onDone={finishGame} onQuit={() => setScreen('choose')} />
    : <Vocab fresh={session.fresh} turns={session.turns} onDone={finishGame} onQuit={() => setScreen('choose')} />}</>;
  if (screen === 'speak') return <>{alert}<Speak
    words={toSay}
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
        : <button className="start" onClick={open}><Icon name="play" />Allons-y !</button>}
      {!done && <HoldButton onHeld={() => setScreen('parent')} />}
    </main>
  );
}
