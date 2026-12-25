import { useEffect, useRef, useState } from 'react';
import { playBlob, say, stop } from '../lib/audio';
import { saveSpeech } from '../lib/db';
import { canRecord, record, type Recording } from '../lib/recorder';
import { Icon, T } from './parts';

export interface Saying { id: string; fr: string; en: string }

/** Hear the model, record yourself, compare. The recording is dropped when this closes. */
export function Recorder({ item, onClose }: { item: Saying; onClose: () => void }) {
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'have' | 'blocked'>(canRecord() ? 'idle' : 'blocked');
  const box = useRef<HTMLDialogElement>(null);
  const take = useRef<Blob | undefined>(undefined);
  const live = useRef<Recording | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    box.current?.showModal();
    say(item.id);
    return () => { alive.current = false; live.current?.stop(); take.current = undefined; stop(); };
  }, [item.id]);

  async function toggle() {
    if (state === 'recording') return live.current?.stop();
    if (state === 'starting') return;
    stop();
    setState('starting');
    try {
      const r = await record(6000);
      live.current = r;
      if (!alive.current) return r.stop();
      setState('recording');
      const blob = await r.result;
      if (!alive.current) return;
      take.current = blob;
      setState('have');
      void saveSpeech(item.id, true); // Counts the try. Nobody marks how it sounded.
      await playBlob(blob);
    } catch { if (alive.current) setState('blocked'); }
  }
  async function compare() { await say(item.id); if (alive.current && take.current) await playBlob(take.current); }

  return (
    <dialog ref={box} className="recorder" onClose={onClose} onClick={(e) => e.target === box.current && box.current?.close()}>
      <p className="big" lang="fr">{item.fr}</p>
      <div className="row">
        <button className="btn green" onClick={() => say(item.id)}><Icon name="speaker" /><T fr="Le modèle" en="Model" /></button>
        {state !== 'blocked' && <button className={`btn red ${state}`} onClick={toggle}><Icon name={state === 'recording' ? 'stop' : 'mic'} />
          {state === 'recording' ? <T fr="Arrête" en="Stop" /> : state === 'have' ? <T fr="Encore" en="Record again" /> : <T fr="Ma voix" en="Record me" />}</button>}
        {state === 'have' && <>
          <button className="btn" onClick={() => playBlob(take.current!)}><Icon name="play" /><T fr="M’écouter" en="My voice" /></button>
          <button className="btn" onClick={compare}><Icon name="again" /><T fr="Comparer" en="Compare" /></button></>}
      </div>
      {state === 'blocked' && <p lang="en">The microphone isn’t available here. A grown-up can allow it in the browser’s settings.</p>}
      <p className="fine" lang="en">Your recording stays on this device and is deleted when you close this.</p>
      <button className="btn plain" onClick={() => box.current?.close()}><Icon name="close" /><T fr="Fermer" en="Close" /></button>
    </dialog>
  );
}
