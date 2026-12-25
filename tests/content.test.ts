import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipList, contentErrors, unit, type Unit } from '../src/lib/content';

describe('word list', () => {
  it('follows the content rules', () => expect(contentErrors(unit)).toEqual([]));
  it('has a voice clip for everything it says', () =>
    expect(clipList.filter((c) => !existsSync(`src/audio/${c.id}.mp3`))).toEqual([]));
  it('rejects "une", a word with both sounds, and a missing sound', () => {
    const bad = (over: object): Unit => ({ ...unit, words: [{ ...unit.words[0], ...over }, ...unit.words.slice(1)] });
    expect(contentErrors(bad({ article: 'un' }))[0]).toMatch(/article/);
    expect(contentErrors(bad({ graphemes: ['ou', 'u'] }))[0]).toMatch(/both nets/);
    expect(contentErrors(bad({ graphemes: ['l'] }))[0]).toMatch(/has no/);
  });
});
