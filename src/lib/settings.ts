import { useSyncExternalStore } from 'react';

/** Small per-device choices. Progress lives in the database, not here. */
export interface Settings { slow: boolean; english: boolean; lesson: string; reward: { text: string; target: number; base: number } | null }
const KEY = 'son-et-but';
let now: Settings = { slow: false, english: false, lesson: 'ferme', reward: null };
try { now = { ...now, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* storage blocked: use the defaults */ }

const listeners = new Set<() => void>();
export const settings = () => now;
export function change(part: Partial<Settings>) {
  now = { ...now, ...part };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* keeps working for this visit */ }
  listeners.forEach((f) => f());
}
export const useSettings = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, settings);
