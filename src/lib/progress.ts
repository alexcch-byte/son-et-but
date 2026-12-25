import { useEffect, useState } from 'react';
import { wordById } from './content';
import { db, safe, type Attempt, type CardRow, type Session, type Speech } from './db';

export interface Progress { cards: CardRow[]; attempts: Attempt[]; sessions: Session[]; speech: Speech[] }
export const noProgress: Progress = { cards: [], attempts: [], sessions: [], speech: [] };

export const loadProgress = () => safe(async (): Promise<Progress> => ({
  cards: await db.cards.toArray(), attempts: await db.attempts.toArray(),
  sessions: await db.sessions.toArray(), speech: await db.speech.toArray(),
}), noProgress);

/** Stars are counted from the history, so nothing earned before this version is lost. */
export const countStars = (p: Progress) => p.attempts.length + p.speech.length + 3 * p.sessions.length;

/** Best result, 1 to 3, for each game and level. */
export function bestStars(sessions: Session[]) {
  const best = new Map<string, number>();
  for (const s of sessions) if (s.level && s.stars) best.set(s.level, Math.max(best.get(s.level) ?? 0, s.stars));
  return best;
}
export const starsFor = (mistakes: number) => (mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1);

/** Words missed in a picture game, until they are right twice. Most recent first. */
export function toReview(attempts: Attempt[]): string[] {
  const left = new Map<string, number>();
  for (const a of attempts) {
    const id = a.wordId.startsWith('v:') ? a.wordId.slice(2) : '';
    if (!wordById.has(id)) continue;
    if (a.misses) { left.delete(id); left.set(id, 2); }
    else if (left.has(id)) { const n = left.get(id)! - 1; if (n) left.set(id, n); else left.delete(id); }
  }
  return [...left.keys()].reverse();
}

const sameDay = (a: number, b: Date) => new Date(a).toDateString() === b.toDateString();
export const missionDone = (sessions: Session[], day = new Date()) =>
  sessions.some((s) => s.game === 'mission' && sameDay(s.at, day));

export interface Teammate { emoji: string; name: string; how: string; has: (p: Progress) => boolean }
const byStars = (emoji: string, name: string, n: number): Teammate =>
  ({ emoji, name, how: n === 1 ? 'Gagne ta première étoile' : `Gagne ${n} étoiles`, has: (p) => countStars(p) >= n });
/** The sticker book: a hockey team of animals. Nothing here can be lost. */
export const team: Teammate[] = [
  byStars('🐧', 'le manchot', 1), byStars('🐿️', 'l’écureuil', 25), byStars('🦊', 'le renard', 50), byStars('🐰', 'le lapin', 80),
  byStars('🦉', 'le hibou', 120), byStars('🐺', 'le loup', 170), byStars('🐻', 'l’ours', 230), byStars('🦌', 'le cerf', 300),
  byStars('🐢', 'la tortue', 400), byStars('🐯', 'le tigre', 520), byStars('🐋', 'la baleine', 650), byStars('🐉', 'le dragon', 1000),
  { emoji: '🎤', name: 'le chanteur', how: 'Dis un mot au micro', has: (p) => p.speech.length > 0 },
  { emoji: '🚀', name: 'le pilote', how: 'Finis une mission', has: (p) => p.sessions.some((s) => s.game === 'mission') },
  { emoji: '🛰️', name: 'le commandant', how: 'Finis 7 missions', has: (p) => p.sessions.filter((s) => s.game === 'mission').length >= 7 },
  { emoji: '🥅', name: 'le gardien', how: 'Gagne 3 étoiles aux filets', has: (p) => p.sessions.some((s) => s.game === 'nets' && s.stars === 3) },
  { emoji: '🧱', name: 'le constructeur', how: 'Construis des mots', has: (p) => p.sessions.some((s) => s.game === 'word') },
  { emoji: '🦫', name: 'le castor', how: 'Finis une leçon de grammaire', has: (p) => p.sessions.some((s) => s.game === 'grammar') },
  { emoji: '🎓', name: 'le professeur', how: 'Gagne 3 étoiles à 6 leçons de grammaire', has: (p) => [...bestStars(p.sessions)].filter(([l, n]) => l.startsWith('grammar:') && n === 3).length >= 6 },
  { emoji: '⭐', name: 'l’étoile du match', how: 'Gagne 3 étoiles à 5 jeux', has: (p) => [...bestStars(p.sessions).values()].filter((n) => n === 3).length >= 5 },
];

/** Reloads whenever an answer or a finished game is saved. */
export function useProgress() {
  const [p, set] = useState<Progress>(noProgress);
  useEffect(() => {
    let live = true;
    const load = () => void loadProgress().then((x) => { if (live) set(x); });
    load();
    addEventListener('progress', load);
    return () => { live = false; removeEventListener('progress', load); };
  }, []);
  return p;
}
