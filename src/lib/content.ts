import raw from '../content/sounds-ou-u.json';

export type SoundId = 'ou' | 'u';
export interface Word {
  id: string;
  sound: SoundId;
  article: string;
  graphemes: string[];
  picture: string;
  en: string;
}
export interface Unit {
  id: string;
  version: number;
  sounds: { id: SoundId; anchor: string }[];
  words: Word[];
  phrases: { id: string; fr: string; en: string }[];
}

export const unit = raw as Unit;
export const wordById = new Map(unit.words.map((w) => [w.id, w]));
export const spelling = (w: Word) => w.graphemes.join('');
export const withArticle = (w: Word) =>
  w.article.endsWith("'") ? w.article + spelling(w) : `${w.article} ${spelling(w)}`;
export const phrase = (id: string) => unit.phrases.find((p) => p.id === id)!;

/** Content rules. Run by the tests, so a broken word list fails the build. */
export function contentErrors(u: Unit): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const sounds = u.sounds.map((s) => s.id);
  for (const w of u.words) {
    if (seen.has(w.id)) errors.push(`${w.id}: duplicate id`);
    seen.add(w.id);
    if (!w.graphemes.includes(w.sound)) errors.push(`${w.id}: has no "${w.sound}"`);
    for (const other of sounds)
      if (other !== w.sound && w.graphemes.includes(other))
        errors.push(`${w.id}: also contains "${other}", so both nets would be right`);
    // "une" contains the u sound, which would give away or spoil the answer.
    if (!['le', 'la', "l'"].includes(w.article))
      errors.push(`${w.id}: article must be le, la or l', got "${w.article}"`);
  }
  for (const s of u.sounds)
    if (!seen.has(s.anchor)) errors.push(`${s.id}: anchor "${s.anchor}" is not a word`);
  return errors;
}

/** Every clip the app can play: id and what is said. */
export const clipList = [
  ...unit.sounds.map((s) => ({ id: `son-${s.id}`, says: `« ${s.id} » (the sound alone)` })),
  ...unit.words.map((w) => ({ id: w.id, says: withArticle(w) })),
  ...unit.phrases.map((p) => ({ id: p.id, says: p.fr })),
];
