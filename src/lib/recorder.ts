const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];

export const canRecord = () =>
  typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export interface Recording { stop: () => void; result: Promise<Blob> }

/** Records until stop() or the time limit, then turns the microphone off. Nothing is stored or sent. */
export async function record(maxMs = 4000): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const parts: Blob[] = [];
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    const limit = setTimeout(stop, maxMs);
    const result = new Promise<Blob>((resolve, reject) => {
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => {
        clearTimeout(limit);
        off();
        parts.length ? resolve(new Blob(parts, { type: rec.mimeType })) : reject(new Error('empty recording'));
      };
      rec.onerror = () => { clearTimeout(limit); off(); reject(new Error('recording failed')); };
    });
    rec.start();
    return { stop, result };
  } catch (e) {
    off();
    throw e;
  }
}
