import { shuffle } from './scheduler';

export interface Cell { n: boolean; e: boolean; s: boolean; w: boolean }
export interface Maze { cells: Cell[][]; path: [number, number][] }
type Side = keyof Cell;
const sides: [Side, number, number, Side][] = [['n', 0, -1, 's'], ['e', 1, 0, 'w'], ['s', 0, 1, 'n'], ['w', -1, 0, 'e']];

/** Carves a maze, remembering the way from the top left to the bottom right corner. */
function carve(cols: number, rows: number): Maze {
  const cells: Cell[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ n: true, e: true, s: true, w: true })));
  const seen = new Set(['0,0']);
  const way: [number, number][] = [[0, 0]];
  let path: [number, number][] = [];
  while (way.length) {
    const [c, r] = way.at(-1)!;
    if (c === cols - 1 && r === rows - 1) path = [...way];
    const open = shuffle(sides).find(([, dc, dr]) => cells[r + dr]?.[c + dc] && !seen.has(`${c + dc},${r + dr}`));
    if (!open) { way.pop(); continue; }
    const [side, dc, dr, back] = open;
    cells[r][c][side] = false;
    cells[r + dr][c + dc][back] = false;
    seen.add(`${c + dc},${r + dr}`);
    way.push([c + dc, r + dr]);
  }
  return { cells, path };
}

/** One step for each right answer, so the way through must be 7 to 9 steps. */
export function makeMaze(cols = 5, rows = 4): Maze {
  for (;;) {
    const m = carve(cols, rows);
    if (m.path.length >= 8 && m.path.length <= 10) return m;
  }
}
