import { describe, expect, it } from 'vitest';
import { confusableWith, grammar, soundKey, themes, units, vocabKey } from '../src/lib/content';
import { makeMaze } from '../src/lib/maze';
import { countStars, missionDone, noProgress, team, toReview } from '../src/lib/progress';
import { isKnown, pickGrammar, pickSounds, pickVocab, review } from '../src/lib/scheduler';

const now = new Date('2027-01-10T17:00:00Z');
const day = 86400000;
const row = (id: string, days: number) => ({ id, card: { ...review(undefined, 0, now), due: new Date(+now + days * day) } });

describe('sound sessions', () => {
  it.each(units)('$id gives ten different words, five for each net', (u) => {
    const s = pickSounds(u, [], 10, now);
    expect(new Set(s.map((t) => t.word)).size).toBe(10);
    expect(s.filter((t) => t.sound === u.sounds[0].id)).toHaveLength(5);
  });
  it('asks due words first and leaves words not due until last', () => {
    const [u] = units;
    const ou = u.sounds[0].words;
    const s = pickSounds(u, [row(ou[0], -1), ...ou.slice(1, 9).map((w) => row(w, 9))], 10, now).map((t) => t.word);
    expect(s).toContain(ou[0]);
    expect(s.filter((w) => ou.slice(1, 9).includes(w))).toHaveLength(0);
  });
  it('keeps progress saved by version 0.1 and separates the units', () => {
    expect(soundKey('ou-u', 'loup')).toBe('loup');
    expect(soundKey('oi-ou', 'loup')).toBe('oi-ou:loup');
  });
});

describe('vocabulary sessions', () => {
  it.each(themes)('$id: eight questions, four clear choices, no repeats back to back', (t) => {
    for (let i = 0; i < 40; i++) {
      const { fresh, turns } = pickVocab(t, [], 8, 4, now);
      expect(fresh).toHaveLength(4);
      expect(turns).toHaveLength(8);
      turns.forEach((q, n) => {
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices.filter((c) => confusableWith(t, q.word).has(c))).toEqual([q.word]);
        if (n) expect(q.word).not.toBe(turns[n - 1].word);
      });
expect(new Set(turns.map((q) => q.word))).toEqual(new Set(fresh));
    }
  });
  it('introduces new words in list order', () => {
    const t = themes.find((x) => x.id === 'nombres')!;
    expect(pickVocab(t, [], 8, 4, now).fresh).toEqual(['un', 'deux', 'trois', 'quatre']);
  });
  it('mixes four new words with older ones, due ones first', () => {
    const [t] = themes;
    const rows = t.words.slice(0, 6).map((w, i) => row(vocabKey(w), i < 4 ? -1 : 9));
    const { fresh, turns } = pickVocab(t, rows, 8, 4, now);
    expect(fresh.every((w) => !t.words.slice(0, 6).includes(w))).toBe(true);
    expect(new Set(turns.map((q) => q.word))).toEqual(new Set([...fresh, ...t.words.slice(0, 4)]));
  });
});

describe('review', () => {
  it('brings a missed word back sooner, and calls a word known only after spaced success', () => {
    const later = new Date(+now + 3 * day);
    const once = review(undefined, 0, now);
    expect(isKnown(once)).toBe(false);
    expect(isKnown(review(once, 0, later))).toBe(true);
    expect(+review(once, 1, later).due).toBeLessThan(+review(once, 0, later).due);
  });
});

describe('progress', () => {
  const a = (wordId: string, misses: number) => ({ wordId, misses, at: +now });
  it('keeps a missed word on the review list until it is right twice', () => {
    expect(toReview([a('v:chat', 1)])).toEqual(['chat']);
    expect(toReview([a('v:chat', 1), a('v:chat', 0)])).toEqual(['chat']);
    expect(toReview([a('v:chat', 1), a('v:chat', 0), a('v:chat', 0)])).toEqual([]);
    expect(toReview([a('v:chat', 1), a('v:chat', 0), a('v:chat', 1), a('v:chat', 0), a('loup', 1)])).toEqual(['chat']);
  });
  it('counts stars and teammates from history saved by earlier versions', () => {
    const old = { ...noProgress, attempts: Array.from({ length: 23 }, () => a('loup', 0)), sessions: [{ at: +now, firstTry: 9, total: 10 }] };
    expect(countStars(old)).toBe(26);
    expect(team.filter((t) => t.has(old)).map((t) => t.name)).toEqual(['le manchot', 'l’écureuil']);
  });
  it('knows whether today’s mission is done', () => {
    const s = [{ at: +now, firstTry: 5, total: 9, game: 'mission' }];
    expect(missionDone(s, now)).toBe(true);
    expect(missionDone(s, new Date(+now + day))).toBe(false);
  });
});

it('makes mazes whose way through has no walls', () => {
  for (let i = 0; i < 50; i++) {
    const { cells, path } = makeMaze();
    expect(path.at(-1)).toEqual([4, 3]);
    path.slice(1).forEach(([c, r], k) => {
      const [pc, pr] = path[k];
      expect(cells[pr][pc][c > pc ? 'e' : c < pc ? 'w' : r > pr ? 's' : 'n']).toBe(false);
    });
  }
});

it.each(grammar)('grammar $id: eight different questions, balanced when there are two answers', (u) => {
  const turns = pickGrammar(u, [], 8, now);
  expect(new Set(turns.map((t) => t.id)).size).toBe(8);
  const answers = [...new Set(u.items.map((i) => i.answer))];
  if (answers.length === 2) expect(turns.filter((t) => t.answer === answers[0])).toHaveLength(4);
});
