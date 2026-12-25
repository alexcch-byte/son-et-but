import { useEffect, useState } from 'react';
import { themes } from './lib/content';
import { preload, stop } from './lib/audio';
import { missionDone, useProgress } from './lib/progress';
import { change, useSettings } from './lib/settings';
import { Games } from './components/Games';
import { HoldButton } from './components/HoldButton';
import { Lesson, tabs, type TabId } from './components/Lesson';
import { Mission } from './components/Mission';
import { Parent } from './components/Parent';
import { Recorder, type Saying } from './components/Recorder';
import { Team } from './components/Team';
import { T } from './components/parts';

export function App() {
  const { slow, english, lesson } = useSettings();
  const [view, setView] = useState<'games' | 'grammar' | 'team' | 'mission' | 'parent'>();
  const [tab, setTab] = useState<TabId>('mots');
  const [saying, setSaying] = useState<Saying>();
  const [silent, setSilent] = useState(false);
  const progress = useProgress();
  const theme = themes.find((t) => t.id === lesson) ?? themes[0];
  const done = missionDone(progress.sessions);

  useEffect(() => {
    void preload();
    const failed = () => setSilent(true);
    addEventListener('sound-failed', failed);
    return () => removeEventListener('sound-failed', failed);
  }, []);
  const open = (v: typeof view) => {
    stop();
    setSilent(false);
    void navigator.storage?.persist?.().catch(() => false);
    setView(v);
  };
  const close = () => { stop(); setView(undefined); };

  if (view === 'parent') return <Parent onClose={close} />;
  return (
    <>
      {silent && <p className="silent" role="alert" lang="en">No sound came out. Check the volume, or open this page in Chrome or Safari. <button onClick={() => setSilent(false)}>OK</button></p>}
      <header className="appbar"><div>
        <h1><span aria-hidden="true">🐧</span> Son et but !</h1>
        <button className="pill purple" onClick={() => open('games')}><T fr="🎮 Les jeux" en="Games" /></button>
        <button className="pill blue" onClick={() => open('grammar')}><T fr="🧠 La grammaire" en="Grammar" /></button>
        <button className="pill red" onClick={() => open('team')}><T fr="🏅 Mon équipe" en="My team" /></button>
        <button className={`pill ${slow ? 'on' : ''}`} aria-pressed={slow} onClick={() => change({ slow: !slow })}><T fr={`🐢 Lent : ${slow ? 'oui' : 'non'}`} en={`Slow: ${slow ? 'on' : 'off'}`} /></button>
        <button className={`pill ${english ? 'on' : ''}`} aria-pressed={english} lang="en" onClick={() => change({ english: !english })}>🇬🇧 English: {english ? 'on' : 'off'}</button>
        <label><T fr="Leçon" en="Lesson" /><select value={theme.id} onChange={(e) => { stop(); change({ lesson: e.target.value }); }}>
          {themes.map((t, i) => <option key={t.id} value={t.id}>{i + 1}. {/^\d+$/.test(t.picture) ? '🔢' : t.picture} {t.fr}{english ? ` (${t.en})` : ''}</option>)}</select></label>
      </div></header>
      <main className="lesson">
        <button className={`mission ${done ? 'done' : ''}`} onClick={() => open('mission')}>
          {done ? <T fr="✅ Mission accomplie ! Encore ?" en="Today’s mission is done. Play again?" /> : <T fr="🚀 La mission du jour : 5 minutes !" en="Today’s mission: 5 minutes of fun!" />}</button>
        <nav className="tabs">{tabs.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => { stop(); setTab(t.id); }}><span aria-hidden="true">{t.emoji}</span><T fr={t.fr} en={t.en} /></button>))}</nav>
        <Lesson theme={theme} tab={tab} onRecord={setSaying} />
        <HoldButton onHeld={() => open('parent')} />
      </main>
      {view === 'games' && <Games onClose={close} />}
      {view === 'grammar' && <Games first="grammar" onClose={close} />}
      {view === 'team' && <Team onClose={close} onMission={() => open('mission')} onParents={() => open('parent')} />}
      {view === 'mission' && <Mission onClose={close} onTeam={() => open('team')} />}
      {saying && <Recorder item={saying} onClose={() => setSaying(undefined)} />}
    </>
  );
}
