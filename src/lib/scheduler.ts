import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import { confusableWith, soundKey, vocabKey, type SoundUnit, type Theme } from './content';
import type { CardRow } from './db';

const engine = fsrs();

export function review(card: Card | undefined, misses: number, now = new Date()): Card {
  return engine.next(card ?? createEmptyCard(now), now, misses ? Rating.Again : Rating.Good).card;
}
/** Remembered well enough to be left alone for about a week. */
export const isKnown = (card?: Card) => !!card && card.stability >= 7;

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ids in the order they are needed: due, then new, then the ones due soonest. */
function byNeed(ids: string[], key: (id: string) => string, rows: CardRow[], now: Date, random: () => number) {
  const due = new Map(rows.map((r) => [r.id, +r.card.due]));
  const at = (id: string) => due.get(key(id));
  const rank = (id: string) => (at(id) === undefined ? 1 : at(id)! <= +now ? 0 : 2);
  return {
    isNew: (id: string) => at(id) === undefined,
    order: shuffle(ids, random).sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? 0 : at(a)! - at(b)!)),
  };
}

export interface SoundTurn { word: string; sound: string }

/** Ten pucks with the same number for each sound, so guessing one net never pays. */
export function pickSounds(unit: SoundUnit, rows: CardRow[], size = 10, now = new Date(), random = Math.random): SoundTurn[] {
  return shuffle(unit.sounds.flatMap((s) =>
    byNeed(s.words, (w) => soundKey(unit.id, w), rows, now, random).order
      .slice(0, Math.floor(size / unit.sounds.length)).map((word) => ({ word, sound: s.id }))), random);
}

export interface VocabTurn { word: string; choices: string[]; first: boolean }

/**
 * Up to four new words are shown first, then eight questions mix them with older ones.
 * With few words to ask, each comes round again rather than the session getting harder.
 */
export function pickVocab(theme: Theme, rows: CardRow[], size = 8, maxNew = 4, now = new Date(), random = Math.random) {
  const { order, isNew } = byNeed(theme.words, vocabKey, rows, now, random);
  // New words come in the order the theme lists them, so 1 to 4 before 18.
  const fresh = theme.words.filter(isNew).slice(0, maxNew);
  const old = order.filter((w) => !isNew(w)).slice(0, size - fresh.length);
  const chosen = [...fresh, ...old];
  const asked: string[] = [];
  while (asked.length < size) {
    let round = shuffle(chosen, random);
    if (round[0] === asked.at(-1)) round = [...round.slice(1), round[0]];
    asked.push(...round);
  }
  const turns: VocabTurn[] = asked.slice(0, size).map((word, i) => {
    const clash = confusableWith(theme, word);
    const wrong: string[] = [];
    // Words he has met make better wrong answers than ones he hasn't.
    const pool = shuffle(theme.words, random).sort((a, b) =>
      Number(isNew(a) && !fresh.includes(a)) - Number(isNew(b) && !fresh.includes(b)));
    for (const w of pool) if (wrong.length < 3 && !clash.has(w)) wrong.push(w);
    return { word, choices: shuffle([word, ...wrong], random), first: asked.indexOf(word) === i };
  });
  return { fresh, turns };
}
