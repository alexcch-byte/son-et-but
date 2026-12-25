import { countStars, missionDone, team, toReview, useProgress } from '../lib/progress';
import { useSettings } from '../lib/settings';
import { TopBar } from './Games';
import { HoldButton } from './HoldButton';
import { T } from './parts';

export function Team({ onClose, onMission, onParents }: { onClose: () => void; onMission: () => void; onParents: () => void }) {
  const p = useProgress();
  const { reward } = useSettings();
  const stars = countStars(p);
  const have = team.filter((t) => t.has(p)).length;
  const next = [1, 25, 50, 80, 120, 170, 230, 300, 400, 520, 650, 1000].find((n) => n > stars);
  const got = reward ? Math.min(reward.target, Math.max(0, stars - reward.base)) : 0;
  const review = toReview(p.attempts).length;
  return (
    <div className="overlay">
      <TopBar emoji="🏅" title="Mon équipe" close onBack={onClose} />
      <div className="body">
        <div className="starcount"><b>⭐ {stars}</b>
          {next && <><span className="meter"><i style={{ width: `${(100 * stars) / next}%` }} /></span><T fr={`Encore ${next - stars} pour un nouveau joueur`} en={`${next - stars} more for a new teammate`} /></>}</div>
        {reward && <div className="starcount reward"><b>🎁 {reward.text}</b><span className="meter"><i style={{ width: `${(100 * got) / reward.target}%` }} /></span>
          {got >= reward.target ? <T fr="Tu as réussi ! Demande ta surprise." en="You did it! Ask for your reward." /> : <T fr={`${got} de ${reward.target} étoiles`} en={`${got} of ${reward.target} stars`} />}</div>}
        <button className={`mission ${missionDone(p.sessions) ? 'done' : ''}`} onClick={onMission}>
          <T fr={missionDone(p.sessions) ? '✅ Mission accomplie ! Encore ?' : `🚀 La mission du jour${review ? ` · ${review} à réviser` : ''}`} en={missionDone(p.sessions) ? 'Done today. Play again?' : `Today’s mission${review ? `, with ${review} to review` : ''}`} /></button>
        <h2><T fr={`Mes joueurs : ${have} de ${team.length}`} en="My teammates" /></h2>
        <div className="team">{team.map((t) => {
          const mine = t.has(p);
          return <div key={t.name} className={mine ? 'mine' : ''}><span className="picture" aria-hidden="true">{mine ? t.emoji : '❔'}</span><b lang="fr">{mine ? t.name : '???'}</b><small lang="fr">{t.how}</small></div>;
        })}</div>
        <HoldButton onHeld={onParents} />
      </div>
    </div>
  );
}
