import rawWords from '../content/words.json';
import rawSounds from '../content/sounds.json';
import rawThemes from '../content/themes.json';
import rawLessons from '../content/lessons.json';
import rawGrammar from '../content/grammar.json';
import rawPhrases from '../content/phrases.json';

export interface Word {
  id: string;
  /** le, la, l' or les. Empty only for numbers. */
  article: string;
  graphemes: string[];
  picture: string;
  en: string;
  /** Given where the article hides it (l', les). */
  gender?: string;
}
export interface Sound { id: string; graphemes: string[]; anchor: string; words: string[] }
export interface SoundUnit { id: string; sounds: Sound[] }
export interface Theme { id: string; fr: string; en: string; picture: string; words: string[]; confusable: string[][] }
/** A sentence, action or line of dialogue. */
export interface Line { id: string; fr: string; en: string; picture?: string; who?: string }
export interface Lesson { theme: string; sentences: Line[]; dialogue: { fr: string; en: string; lines: Line[] }; actions: Line[] }
/** A sentence with a missing word. scene draws where the picture is, for the words that say where. */
export interface GrammarItem {
  id: string; before: string; answer: string; after: string; options: string[]; picture: string; en: string; scene?: string;
}
export interface GrammarUnit { id: string; fr: string; en: string; picture: string; grade: number; rule: Line; items: GrammarItem[] }
export interface Content { words: Word[]; units: SoundUnit[]; themes: Theme[] }

export const spelling = (w: Word) => w.graphemes.join('');
export function fullText(i: GrammarItem) { return i.before + i.answer + i.after; }

export const words = rawWords as Word[];
export const units = rawSounds as SoundUnit[];
export const themes = rawThemes as Theme[];
export const lessons = rawLessons as Lesson[];
export const lessonFor = (theme: string) => lessons.find((l) => l.theme === theme)!;
export const linesOf = (l: Lesson) => [...l.sentences, ...l.dialogue.lines, ...l.actions];

/** Colours stay out of le/la practice: they are always "le". */
const nounItems = (): GrammarItem[] => {
  const colours = themes.find((t) => t.id === 'couleurs')!.words;
  return words.filter((w) => (w.article === 'le' || w.article === 'la') && !colours.includes(w.id)).map((w) => (
    { id: w.id, before: '', answer: w.article, after: ` ${spelling(w)}`, options: ['le', 'la'], picture: w.picture, en: w.en }));
};
/** In teaching order. le/la has no items of its own: it uses every le and la noun in the app, and their clips. */
export const grammar: GrammarUnit[] = (rawGrammar as GrammarUnit[]).map((u) => (u.id === 'le-la' ? { ...u, items: nounItems() } : u));
export const grammarLines = (rawGrammar as GrammarUnit[]).flatMap((u): Line[] => [u.rule, ...u.items.map((i) => ({ id: i.id, fr: fullText(i), en: i.en }))]);
export const phrases = rawPhrases as { id: string; fr: string; en: string }[];

export const wordById = new Map(words.map((w) => [w.id, w]));
export const getWord = (id: string) => wordById.get(id)!;
export const withArticle = (w: Word) =>
  !w.article ? spelling(w) : w.article.endsWith("'") ? w.article + spelling(w) : `${w.article} ${spelling(w)}`;
export const phrase = (id: string) => phrases.find((p) => p.id === id)!;

/** What a sentence is built from: words split at spaces, with loose punctuation joined on. */
export const tiles = (fr: string) => fr.replace(/\s+([!?:;])/g, '\u00a0$1').split(' ');
export const buildable = (l: Lesson) =>
  linesOf(l).filter((x) => { const n = tiles(x.fr).length; return n >= 3 && n <= 6 && !/[.!?]\s+\S/.test(x.fr); });
/** Words to build from their graphemes: not too short, not too long, no hyphens. */
export const spellable = (t: Theme) =>
  t.words.map(getWord).filter((w) => w.graphemes.length >= 3 && w.graphemes.length <= 6 && !w.graphemes.includes('-'));

/**
 * The same word is tracked separately for its sound in each unit and for its meaning.
 * The first unit keeps bare word ids, so progress saved by version 0.1 still counts.
 */
export const soundKey = (unit: string, word: string) => (unit === 'ou-u' ? word : `${unit}:${word}`);
export const vocabKey = (word: string) => `v:${word}`;
export const spellKey = (word: string) => `w:${word}`;
export const grammarKey = (unit: string, item: string) => `g:${unit}:${item}`;
export const lineKey = (line: string) => `s:${line}`;

/** Content rules. Run by the tests, so a broken word list fails the build. */
export function contentErrors({ words, units, themes }: Content): string[] {
  const errors: string[] = [];
  const byId = new Map(words.map((w) => [w.id, w]));
  if (byId.size !== words.length) errors.push('two words share an id');
  for (const w of words) {
    if (!['le', 'la', "l'", 'les', ''].includes(w.article)) errors.push(`${w.id}: unexpected article "${w.article}"`);
    if (['les', "l'"].includes(w.article) && !['m', 'f'].includes(w.gender ?? '')) errors.push(`${w.id}: needs a gender`);
    if (!w.article && !themes.find((t) => t.id === 'nombres')?.words.includes(w.id)) errors.push(`${w.id}: needs an article`);
    if (!themes.some((t) => t.words.includes(w.id))) errors.push(`${w.id}: is in no theme`);
  }
  for (const u of units) {
    for (const s of u.sounds) {
      const others = u.sounds.filter((o) => o !== s).flatMap((o) => o.graphemes);
      if (!s.words.includes(s.anchor)) errors.push(`${u.id}/${s.id}: anchor "${s.anchor}" is not one of its words`);
      if (new Set(s.words).size < 8) errors.push(`${u.id}/${s.id}: needs at least 8 words`);
      for (const id of s.words) {
        const w = byId.get(id);
        if (!w) { errors.push(`${u.id}: no word "${id}"`); continue; }
        if (!w.graphemes.some((g) => s.graphemes.includes(g))) errors.push(`${u.id}/${id}: has no "${s.id}"`);
        if (w.graphemes.some((g) => others.includes(g))) errors.push(`${u.id}/${id}: both nets would be right`);
        // "un" and "une" contain target sounds themselves, so only definite articles are used.
        if (!w.article) errors.push(`${u.id}/${id}: needs an article`);
      }
    }
  }
  for (const t of themes) {
    const seen = new Set<string>();
    for (const id of t.words) {
      const w = byId.get(id);
      if (!w) { errors.push(`${t.id}: no word "${id}"`); continue; }
      if (seen.has(w.picture)) errors.push(`${t.id}/${id}: picture is used twice in this theme`);
      seen.add(w.picture);
      if (t.words.length - confusableWith(t, id).size < 4) errors.push(`${t.id}/${id}: too few clear wrong answers`);
    }
    for (const id of t.confusable.flat()) if (!t.words.includes(id)) errors.push(`${t.id}: confusable "${id}" is not in the theme`);
  }
  return errors;
}

/** The word itself and any whose picture could also be a right answer (an owl is a bird too). */
export function confusableWith(t: Theme, id: string): Set<string> {
  return new Set([id, ...t.confusable.filter((g) => g.includes(id)).flat()]);
}

const soundIds = [...new Set(units.flatMap((u) => u.sounds.map((s) => s.id)))];
/** Every clip the app can play, grouped for the parent screen. A word in two themes is listed once. */
export const clipGroups = (() => {
  const seen = new Set<string>();
  return [
    { title: 'Sounds', clips: soundIds.map((s) => ({ id: `son-${s}`, says: `« ${s} » (the sound alone)` })) },
    { title: 'Instructions and theme names', clips: [
      ...phrases.map((p) => ({ id: p.id, says: p.fr })), ...themes.map((t) => ({ id: `theme-${t.id}`, says: t.fr }))] },
    ...themes.map((t) => ({ title: t.fr, clips: t.words.filter((w) => !seen.has(w) && seen.add(w))
      .map((w) => ({ id: w, says: withArticle(getWord(w)) })) })),
    { title: 'Sentences, dialogues and actions', clips: lessons.flatMap(linesOf).map((l) => ({ id: l.id, says: l.fr })) },
    { title: 'Grammar', clips: grammarLines.map((l) => ({ id: l.id, says: l.fr })) },
  ];
})();
