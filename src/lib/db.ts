import Dexie, { type Table } from 'dexie';
import type { Card } from 'ts-fsrs';
import { review } from './scheduler';

export interface CardRow { id: string; card: Card }
/** wordId is a key from soundKey or vocabKey. Speech and Clip use plain word ids. */
export interface Attempt { id?: number; wordId: string; at: number; misses: number }
export interface Session { id?: number; at: number; firstTry: number; total: number }
export interface Speech { id?: number; wordId: string; at: number; ok: boolean }
/** A voice clip recorded on the parent screen. It replaces the built-in clip. */
export interface Clip { id: string; type: string; data: ArrayBuffer }

class GameDb extends Dexie {
  cards!: Table<CardRow, string>;
  attempts!: Table<Attempt, number>;
  sessions!: Table<Session, number>;
  speech!: Table<Speech, number>;
  clips!: Table<Clip, string>;
  constructor() {
    super('son-et-but');
    this.version(1).stores({
      cards: 'id', attempts: '++id, wordId', sessions: '++id', speech: '++id, wordId', clips: 'id',
    });
  }
}
export const db = new GameDb();

/** The game must keep working when storage is blocked or full. */
export async function safe<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (e) {
    console.warn('storage unavailable', e);
    return fallback;
  }
}

/** Records a first answer: the review schedule moves on and the attempt is logged. */
export const saveAnswer = (key: string, misses: number) => safe(async () => {
  const row = await db.cards.get(key);
  await db.cards.put({ id: key, card: review(row?.card, misses) });
  await db.attempts.add({ wordId: key, at: Date.now(), misses });
}, undefined);

export async function exportProgress() {
  return JSON.stringify({
    app: 'son-et-but', format: 1, exportedAt: new Date().toISOString(),
    cards: await db.cards.toArray(), attempts: await db.attempts.toArray(),
    sessions: await db.sessions.toArray(), speech: await db.speech.toArray(),
  });
}

/** Replaces saved progress. Voice clips are left alone. */
export async function importProgress(text: string) {
  const d = JSON.parse(text);
  if (d?.app !== 'son-et-but' || d.format !== 1 ||
      ![d.cards, d.attempts, d.sessions, d.speech].every(Array.isArray))
    throw new Error('Not a Son et but backup');
  const cards: CardRow[] = d.cards.map((r: any) => ({
    id: String(r.id),
    card: { ...r.card, due: new Date(r.card.due),
      last_review: r.card.last_review ? new Date(r.card.last_review) : undefined },
  }));
  if (cards.some((c) => isNaN(+c.card.due))) throw new Error('Backup has a bad date');
  await db.transaction('rw', db.cards, db.attempts, db.sessions, db.speech, async () => {
    await clearProgress();
    await db.cards.bulkPut(cards);
    await db.attempts.bulkPut(d.attempts);
    await db.sessions.bulkPut(d.sessions);
    await db.speech.bulkPut(d.speech);
  });
}

export async function clearProgress() {
  await Promise.all([db.cards.clear(), db.attempts.clear(), db.sessions.clear(), db.speech.clear()]);
}
