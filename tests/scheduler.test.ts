import { describe, expect, it } from 'vitest';
import { confusableWith, soundKey, themes, units, vocabKey } from '../src/lib/content';
import { isKnown, pickSounds, pickVocab, review } from '../src/lib/scheduler';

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
      expect(turns.filter((q) => q.first).map((q) => q.word).sort()).toEqual([...fresh].sort());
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
