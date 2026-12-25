import { db, safe } from './db';

const files = import.meta.glob<string>('../audio/*.mp3', { eager: true, query: '?url', import: 'default' });
const builtIn = new Map(Object.entries(files).map(([p, url]) => [p.split('/').pop()!.slice(0, -4), url]));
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
  if (!url || url.startsWith('data:')) return url;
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
  await Promise.all(builtInClips.map(source));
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
let finish: (() => void) | undefined;
let turn = 0;

export function stop() {
  turn++;
  player.pause();
  finish?.();
}

function playUrl(url: string): Promise<boolean> {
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
    player.play().catch((e) => { if (e?.name !== 'AbortError') done(false); });
  });
}

/** Plays clips in order. A later call to say, playBlob or stop cancels it. False means no sound came out. */
export async function say(...ids: string[]): Promise<boolean> {
  stop();
  const mine = turn;
  for (const id of ids) {
    const url = await source(id);
    if (mine !== turn) return true;
    if (!url || !(await playUrl(url))) {
      if (mine !== turn) return true;
      window.dispatchEvent(new Event('sound-failed'));
      return false;
    }
    if (mine !== turn) return true;
  }
  return true;
}

export async function playBlob(blob: Blob) {
  stop();
  const url = URL.createObjectURL(blob);
  await playUrl(url);
  URL.revokeObjectURL(url);
}
