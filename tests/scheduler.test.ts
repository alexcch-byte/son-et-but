import { describe, expect, it } from 'vitest';
import { unit } from '../src/lib/content';
import { pickSession, review } from '../src/lib/scheduler';

const now = new Date('2027-01-10T17:00:00Z');
const day = 86400000;

describe('session picker', () => {
  it('gives ten different words, five for each sound', () => {
    const s = pickSession(unit.words, [], 10, now);
    expect(new Set(s.map((w) => w.id)).size).toBe(10);
    expect(s.filter((w) => w.sound === 'ou')).toHaveLength(5);
  });
  it('puts due words ahead of new ones, and new ones ahead of words not due', () => {
    const at = (id: string, d: number) => ({ id, card: { ...review(undefined, 0, now), due: new Date(+now + d) } });
    const s = pickSession(unit.words, [at('fourmi', -day), at('loup', 9 * day), at('poule', 9 * day), at('souris', 9 * day)], 10, now)
      .filter((w) => w.sound === 'ou').map((w) => w.id);
    expect(s).toContain('fourmi');
    expect(s).not.toContain('loup');
  });
});

describe('review', () => {
  it('brings a missed word back sooner than a correct one', () => {
    let good = review(undefined, 0, now), missed = review(undefined, 1, now);
    good = review(good, 0, new Date(+now + day));
    missed = review(missed, 1, new Date(+now + day));
    expect(+good.due).toBeGreaterThan(+missed.due);
  });
});
