import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import { confusableWith, grammarKey, soundKey, vocabKey, type GrammarItem, type GrammarUnit, type SoundUnit, type Theme } from './content';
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

/** Eight questions, most needed first. le/la gets four of each, so always tapping one never pays. */
export function pickGrammar(unit: GrammarUnit, rows: CardRow[], size = 8, now = new Date(), random = Math.random): GrammarItem[] {
  const byId = new Map(unit.items.map((i) => [i.id, i]));
  const order = byNeed(unit.items.map((i) => i.id), (id) => grammarKey(unit.id, id), rows, now, random).order.map((id) => byId.get(id)!);
  const answers = [...new Set(unit.items.map((i) => i.answer))];
  const picked = answers.length === 2 ? answers.flatMap((a) => order.filter((i) => i.answer === a).slice(0, size / 2)) : order.slice(0, size);
  return shuffle(picked, random);
}

export interface VocabTurn { word: string; choices: string[] }

/** One question: the word and three pictures from its theme that can't also be right. */
export function askWord(theme: Theme, word: string, prefer: (id: string) => boolean = () => true, random = Math.random): VocabTurn {
  const clash = confusableWith(theme, word);
  const wrong = shuffle(theme.words, random).filter((w) => !clash.has(w))
    .sort((a, b) => Number(prefer(b)) - Number(prefer(a))).slice(0, 3);
  return { word, choices: shuffle([word, ...wrong], random) };
}

/** Fills n places from the items, going round again as needed, never the same one twice running. */
export function goRound<T>(items: T[], n: number, random = Math.random): T[] {
  const out: T[] = [];
  while (out.length < n) {
    let round = shuffle(items, random);
    if (items.length > 1 && round[0] === out.at(-1)) round = [...round.slice(1), round[0]];
    out.push(...round);
  }
  return out.slice(0, n);
}

/** Up to four new words, introduced in the theme's own order, mixed with older ones that are due. */
export function pickVocab(theme: Theme, rows: CardRow[], size = 8, maxNew = 4, now = new Date(), random = Math.random) {
  const { order, isNew } = byNeed(theme.words, vocabKey, rows, now, random);
  const fresh = theme.words.filter(isNew).slice(0, maxNew);
  const old = order.filter((w) => !isNew(w)).slice(0, size - fresh.length);
  // Words he has met make better wrong answers than ones he hasn't.
  const met = (w: string) => !isNew(w) || fresh.includes(w);
  return { fresh, turns: goRound([...fresh, ...old], size, random).map((w) => askWord(theme, w, met, random)) };
}
