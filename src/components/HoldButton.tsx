import { useEffect, useRef, useState } from 'react';

/** Opens the parent screen after a 1.5 s hold, so a stray tap does nothing. */
export function HoldButton({ onHeld }: { onHeld: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [held, setHeld] = useState(false);
  const down = () => { if (held) return; setHeld(true); timer.current = setTimeout(onHeld, 1500); };
  const up = () => { setHeld(false); clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button className={`hold ${held ? 'held' : ''}`} lang="en" onPointerDown={down} onPointerUp={up} onPointerLeave={up}
      onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onBlur={up}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && down()} onKeyUp={up}>Parents: hold</button>
  );
}
