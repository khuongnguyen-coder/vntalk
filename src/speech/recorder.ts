/** Records the microphone with MediaRecorder so the user can play their voice back. */

export const recorderSupported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg'];

export function supportedMimeTypes(): string[] {
  if (typeof MediaRecorder === 'undefined') return [];
  return MIME_TYPES.filter((t) => MediaRecorder.isTypeSupported?.(t));
}

export interface Recording {
  /** Stops recording and returns the audio, or null if nothing was captured. */
  stop(): Promise<Blob | null>;
  cancel(): void;
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  const mimeType = supportedMimeTypes()[0];
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const release = () => stream.getTracks().forEach((t) => t.stop());
  rec.start();

  return {
    stop: () =>
      new Promise((resolve) => {
        if (rec.state === 'inactive') {
          release();
          resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || mimeType }) : null);
          return;
        }
        rec.onstop = () => {
          release();
          resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || mimeType }) : null);
        };
        rec.stop();
      }),
    cancel: () => {
      if (rec.state !== 'inactive') rec.stop();
      release();
    },
  };
}

/** Peak level 0–1 of a recording; ~0 means the microphone captured silence. */
export async function peakLevel(blob: Blob): Promise<number | null> {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    let peak = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]!));
    }
    void ctx.close();
    return peak;
  } catch {
    return null;
  }
}
