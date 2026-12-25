import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import type { SoundId, Word } from './content';
import type { CardRow } from './db';

const engine = fsrs();

export function review(card: Card | undefined, misses: number, now = new Date()): Card {
  return engine.next(card ?? createEmptyCard(now), now, misses ? Rating.Again : Rating.Good).card;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks a session: due words first, then new ones, then whatever is due soonest,
 * with the same number for each sound so guessing one net never pays.
 */
export function pickSession(
  words: Word[], rows: CardRow[], size = 10, now = new Date(), random = Math.random,
): Word[] {
  const due = new Map(rows.map((r) => [r.id, +r.card.due]));
  const rank = (w: Word) => {
    const d = due.get(w.id);
    return d === undefined ? 1 : d <= +now ? 0 : 2;
  };
  const sounds = [...new Set(words.map((w) => w.sound))] as SoundId[];
  const picked = sounds.flatMap((s) =>
    shuffle(words.filter((w) => w.sound === s), random)
      .sort((a, b) => rank(a) - rank(b) ||
        (rank(a) === 1 ? 0 : due.get(a.id)! - due.get(b.id)!))
      .slice(0, Math.floor(size / sounds.length)));
  return shuffle(picked, random);
}
