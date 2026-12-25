/** Draws where someone is: on or under a table; in, behind, in front of or beside a box. */
export function Scene({ who, where }: { who: string; where: string }) {
  const table = where === 'sur' || where === 'sous';
  const [x, y] = { sur: [150, 82], sous: [150, 188], dans: [150, 104], devant: [150, 192], derriere: [150, 86], cote: [258, 186] }[where] ?? [150, 100];
  const animal = <text x={x} y={y} fontSize="84" textAnchor="middle">{who}</text>;
  const behind = where === 'derriere' || where === 'dans';
  return (
    <svg viewBox="0 0 310 210" aria-hidden="true">
      <path d="M0 194H310" stroke="#d9b98a" strokeWidth="5" />
      {where === 'dans' && <path d="M82 92h136l-16-26H98z" fill="#8a5a2b" />}
      {behind && animal}
      {table ? <path d="M40 92h220v18h-16v82h-14v-82H70v82H56v-82H40z" fill="#a8703a" />
        : where === 'dans' ? <><path d="M82 92h136v100H82z" fill="#cf9a5b" /><path d="M82 92l-34 24M218 92l34 24" stroke="#b07a3d" strokeWidth="10" strokeLinecap="round" /></>
        : <><path d="M82 82h136v110H82z" fill="#cf9a5b" /><path d="M82 82h136v20H82z" fill="#b98345" /><path d="M140 82h20v44h-20z" fill="#f0dcae" /></>}
      {!behind && animal}
    </svg>
  );
}
