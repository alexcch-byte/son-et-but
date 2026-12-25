import { phrases } from './content';
import { settings } from './settings';
import { db, safe } from './db';

import { clips } from 'virtual:clips';

/** Clip id to its file address, or to base64 MP3 data in the single-file build. */
const builtIn = new Map(Object.entries(clips));
export const builtInClips = [...builtIn.keys()];

const sources = new Map<string, string>();
const own = new Set<string>();
const loading = new Map<string, Promise<string | undefined>>();

/**
 * Safari asks for audio in byte ranges, which a precaching service worker does not answer,
 * so clips are fetched whole and played from blob URLs.
 */
async function load(id: string): Promise<string | undefined> {
  const url = builtIn.get(id);
  if (!url) return undefined;
  if (import.meta.env.MODE === 'single')
    return URL.createObjectURL(new Blob([Uint8Array.from(atob(url), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' }));
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
  } catch {
    return url;
  }
}

async function source(id: string): Promise<string | undefined> {
  const ready = sources.get(id);
  if (ready) return ready;
  if (!loading.has(id)) loading.set(id, load(id));
  const url = await loading.get(id);
  // A clip recorded in the meantime wins.
  if (url && !sources.has(id)) sources.set(id, url);
  return sources.get(id);
}

export async function preload() {
  for (const c of await safe(() => db.clips.toArray(), [])) useOwn(c.id, new Blob([c.data], { type: c.type }));
  // The service worker already keeps every clip for offline use; this only warms the common ones.
  await Promise.all(builtInClips.filter((id) => id.startsWith('son-') || phrases.some((p) => p.id === id)).map(source));
}

function useOwn(id: string, blob: Blob) {
  sources.set(id, URL.createObjectURL(blob));
  own.add(id);
}
export const isOwn = (id: string) => own.has(id);

export async function saveOwn(id: string, blob: Blob) {
  await db.clips.put({ id, type: blob.type, data: await blob.arrayBuffer() });
  useOwn(id, blob);
}
export async function removeOwn(id: string) {
  await db.clips.delete(id);
  own.delete(id);
  sources.delete(id);
  loading.delete(id);
}

// One element for everything: iOS lets it play later once a tap has started it.
const player = new Audio();
const silence = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA';
addEventListener('pointerup', () => {
  player.src = silence;
  player.play().catch(() => {});
}, { once: true, capture: true });
let finish: (() => void) | undefined;
let turn = 0;

export function stop() {
  turn++;
  player.pause();
  finish?.();
}

function playUrl(url: string, rate = 1): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(limit);
      player.onended = player.onerror = null;
      finish = undefined;
      resolve(ok);
    };
    const limit = setTimeout(() => done(false), 8000);
    finish = () => done(true);
    player.onended = () => done(true);
    player.onerror = () => done(false);
    player.src = url;
    player.playbackRate = rate;
    player.play().catch((e) => { if (e?.name !== 'AbortError') done(false); });
  });
}

/** Plays clips in order. A later call to say, playBlob or stop cancels it. False means no sound came out. */
export async function say(...ids: string[]): Promise<boolean> {
  stop();
  const mine = turn;
  ids.forEach((id) => void source(id));
  for (const id of ids) {
    const url = await source(id);
    if (mine !== turn) return true;
    if (!url || !(await playUrl(url, settings().slow && !id.startsWith('en/') ? 0.7 : 1))) {
      if (mine !== turn) return true;
      window.dispatchEvent(new Event('sound-failed'));
      return false;
    }
    if (mine !== turn) return true;
  }
  return true;
}

/** For the lessons: the French, then its English when that is switched on. */
export const hear = (id: string) => say(id, ...(settings().english ? [`en/${id}`] : []));

export async function playBlob(blob: Blob) {
  stop();
  const url = URL.createObjectURL(blob);
  await playUrl(url);
  URL.revokeObjectURL(url);
}
