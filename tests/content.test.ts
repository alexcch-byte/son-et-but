import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipGroups, contentErrors, themes, units, words, type Content, type Word } from '../src/lib/content';

const clips = clipGroups.flatMap((g) => g.clips.map((c) => c.id));

describe('content', () => {
  it('follows the content rules', () => expect(contentErrors({ words, units, themes })).toEqual([]));
  it('has a voice clip for everything it says, and no strays', () => {
    expect(clips.filter((c) => !existsSync(`src/audio/${c}.mp3`))).toEqual([]);
    expect(new Set(clips).size).toBe(clips.length);
    expect(readdirSync('src/audio').length).toBe(clips.length);
  });
  it('catches bad entries', () => {
    const bad = (over: Partial<Word>): Content => ({ words: words.map((w) => (w.id === 'loup' ? { ...w, ...over } : w)), units, themes });
    expect(contentErrors(bad({ article: 'un' })).join()).toMatch(/loup: unexpected article/);
    expect(contentErrors(bad({ article: '' })).join()).toMatch(/loup: needs an article/);
    expect(contentErrors(bad({ graphemes: ['ou', 'u'] })).join()).toMatch(/ou-u\/loup: both nets/);
    expect(contentErrors(bad({ graphemes: ['l'] })).join()).toMatch(/loup: has no "ou"/);
    expect(contentErrors(bad({ picture: '🐻' })).join()).toMatch(/picture is used twice/);
  });
});
