import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildable, clipGroups, contentErrors, fullText, grammar, grammarLines, lessonFor, lessons, linesOf, spellable, themes, tiles, units, words, type Content, type Word } from '../src/lib/content';

const clips = clipGroups.flatMap((g) => g.clips.map((c) => c.id));

describe('content', () => {
  it('follows the content rules', () => expect(contentErrors({ words, units, themes })).toEqual([]));
  it('has a voice clip for everything it says, and no strays', () => {
    expect(clips.filter((c) => !existsSync(`src/audio/${c}.mp3`))).toEqual([]);
    expect(new Set(clips).size).toBe(clips.length);
    const files = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
    expect(files('src/audio')).toEqual([...clips].sort());
    expect(files('src/audio/en')).toEqual([...words.map((w) => w.id), ...lessons.flatMap(linesOf).map((l) => l.id), ...grammarLines.map((l) => l.id)].sort());
  });
  it('catches bad entries', () => {
    const bad = (over: Partial<Word>): Content => ({ words: words.map((w) => (w.id === 'loup' ? { ...w, ...over } : w)), units, themes });
    expect(contentErrors(bad({ article: 'un' })).join()).toMatch(/loup: unexpected article/);
    expect(contentErrors(bad({ article: '' })).join()).toMatch(/loup: needs an article/);
    expect(contentErrors(bad({ graphemes: ['ou', 'u'] })).join()).toMatch(/ou-u\/loup: both nets/);
    expect(contentErrors(bad({ graphemes: ['l'] })).join()).toMatch(/loup: has no "ou"/);
    expect(contentErrors(bad({ picture: '🐻' })).join()).toMatch(/picture is used twice/);
  });
  it('gives every theme a full lesson', () => {
    expect(lessons.map((l) => l.theme)).toEqual(themes.map((t) => t.id));
    for (const l of lessons) {
      expect(l.sentences.length, l.theme).toBeGreaterThanOrEqual(4);
      expect(l.dialogue.lines.length, l.theme).toBeGreaterThanOrEqual(3);
      expect(new Set([...l.sentences, ...l.actions].map((x) => x.picture)).size, l.theme).toBeGreaterThanOrEqual(4);
    }
  });
  it('can build words in every theme and sentences in most', () => {
    expect(tiles('Où est mon sac ?')).toEqual(['Où', 'est', 'mon', 'sac\u00a0?']);
    expect(themes.filter((t) => buildable(lessonFor(t.id)).length >= 3).length).toBeGreaterThanOrEqual(12);
    expect(themes.filter((t) => spellable(t).length >= 5).length).toBe(themes.length);
  });
  it.each(grammar)('grammar $id: enough clear questions', (u) => {
    expect(u.items.length).toBeGreaterThanOrEqual(10);
    expect(new Set(u.items.map((i) => i.answer)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(u.items.map(fullText)).size).toBe(u.items.length);
    for (const i of u.items) {
      expect(i.options, i.id).toContain(i.answer);
      expect(new Set(i.options).size, i.id).toBe(i.options.length);
      expect(fullText(i), i.id).not.toMatch(/ {2}|^ | $/);
    }
  });
});
