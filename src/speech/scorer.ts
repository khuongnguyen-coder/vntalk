import { RecognitionError, recognitionSupported, recognizeOnce } from './recognizer';
import { recorderSupported, startRecording, type Recording } from './recorder';
import { scoreAttempt, type ScoreResult } from './score';

/**
 * A pronunciation scorer listens to the user reading `target` and returns a score.
 * Only the free browser scorer exists today; an Azure Pronunciation Assessment scorer
 * (per-phoneme scores, user's own key) can implement the same interface later.
 */
export interface PronunciationScorer {
  id: string;
  name: string;
  supported(): boolean;
  assess(target: string, opts: AssessOptions): Promise<Attempt>;
}

export interface AssessOptions {
  /** The vocabulary term, so digits inside it (I2C) are not treated as optional. */
  term?: string;
  /** Also record audio for playback. */
  record: boolean;
  signal?: AbortSignal;
  onPhase?: (phase: 'starting' | 'listening' | 'processing') => void;
  onInterim?: (text: string) => void;
  onEvent?: (name: string) => void;
}

export interface Attempt {
  result?: ScoreResult;
  /** Object URL of the user's recording, if recording worked. */
  audioUrl?: string;
  /** Why scoring failed. */
  error?: string;
  errorCode?: string;
  /** Why recording failed (scoring may still have worked). */
  recordError?: string;
}

export const browserScorer: PronunciationScorer = {
  id: 'browser',
  name: 'Nhận dạng giọng nói của trình duyệt',
  supported: recognitionSupported,
  async assess(target, opts) {
    const attempt: Attempt = {};
    let recording: Recording | null = null;
    opts.onPhase?.('starting');
    if (opts.record && recorderSupported()) {
      try {
        recording = await startRecording();
        opts.onEvent?.('recording started');
      } catch (err) {
        attempt.recordError = `Không ghi âm được: ${err instanceof Error ? err.message : String(err)}`;
        opts.onEvent?.(`recording failed: ${String(err)}`);
      }
    }
    try {
      const alternatives = await recognizeOnce({
        signal: opts.signal,
        onStart: () => opts.onPhase?.('listening'),
        onInterim: opts.onInterim,
        onEvent: opts.onEvent,
      });
      opts.onPhase?.('processing');
      attempt.result = scoreAttempt(target, alternatives, opts.term);
    } catch (err) {
      attempt.error = err instanceof Error ? err.message : String(err);
      attempt.errorCode = err instanceof RecognitionError ? err.code : 'unknown';
    }
    if (recording) {
      const blob = await recording.stop();
      if (blob) attempt.audioUrl = URL.createObjectURL(blob);
      opts.onEvent?.(`recording stopped: ${blob ? `${Math.round(blob.size / 1024)} KB ${blob.type}` : 'empty'}`);
    }
    return attempt;
  },
};
