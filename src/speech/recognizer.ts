import type { Alternative } from './score';

/**
 * Wrapper around the browser's speech recognition (Chrome sends audio to Google,
 * Safari uses Apple's service; both need a network connection).
 */

interface RecognitionResultList {
  length: number;
  [index: number]: { isFinal: boolean; length: number; [index: number]: { transcript: string; confidence: number } };
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
}

type RecognitionCtor = new () => RecognitionLike;

export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const recognitionSupported = () => getRecognitionCtor() !== null;

const ERROR_TEXT: Record<string, string> = {
  'no-speech': 'Không nghe thấy tiếng nói. Hãy bấm lại và đọc to, rõ hơn.',
  'audio-capture': 'Không lấy được micro. Có thể micro đang bị ứng dụng khác dùng, hoặc đang vừa ghi âm vừa nhận dạng — thử tắt "Ghi âm để nghe lại" trong Cài đặt.',
  'not-allowed': 'Chưa cho phép dùng micro. Hãy cấp quyền micro cho trang này trong cài đặt trình duyệt.',
  'service-not-allowed': 'Trình duyệt không cho dùng dịch vụ nhận dạng giọng nói ở chế độ này (hay gặp trên iPhone khi mở từ màn hình chính). Thử mở bằng Safari.',
  network: 'Nhận dạng giọng nói cần kết nối mạng.',
  aborted: 'Đã dừng.',
  'language-not-supported': 'Trình duyệt không hỗ trợ nhận dạng tiếng Anh (en-US).',
  timeout: 'Hết thời gian chờ.',
};

export class RecognitionError extends Error {
  constructor(public code: string) {
    super(ERROR_TEXT[code] ?? `Lỗi nhận dạng giọng nói (${code}).`);
  }
}

export interface RecognizeOptions {
  onInterim?: (text: string) => void;
  onStart?: () => void;
  onEvent?: (name: string) => void;
  signal?: AbortSignal;
  /** Give up after this many ms (default 12 s). */
  timeoutMs?: number;
}

/** Listens for one utterance and returns the recognizer's alternatives, best first. */
export function recognizeOnce(opts: RecognizeOptions = {}): Promise<Alternative[]> {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return Promise.reject(new RecognitionError('unsupported'));
  return new Promise((resolve, reject) => {
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.continuous = false;
    let finals: Alternative[] = [];
    let lastInterim = '';
    let error: string | null = null;
    let settled = false;
    const timer = setTimeout(() => {
      opts.onEvent?.('timeout');
      rec.stop();
    }, opts.timeoutMs ?? 12_000);

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      if (finals.length) resolve(finals);
      else if (error) reject(new RecognitionError(error));
      // Some browsers end without a final result: use the last interim text.
      else if (lastInterim) resolve([{ transcript: lastInterim }]);
      else reject(new RecognitionError('no-speech'));
    };
    const onAbort = () => {
      error = 'aborted';
      rec.abort();
    };
    opts.signal?.addEventListener('abort', onAbort);

    rec.onstart = () => {
      opts.onEvent?.('start');
      opts.onStart?.();
    };
    rec.onspeechstart = () => opts.onEvent?.('speechstart');
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) {
          const alts: Alternative[] = [];
          for (let k = 0; k < r.length; k++) alts.push({ transcript: r[k]!.transcript.trim(), confidence: r[k]!.confidence });
          finals = alts;
          opts.onEvent?.(`result: ${alts.map((a) => `"${a.transcript}"`).join(' | ')}`);
        } else {
          lastInterim = r[0]!.transcript.trim();
          opts.onInterim?.(lastInterim);
        }
      }
    };
    rec.onerror = (e) => {
      opts.onEvent?.(`error: ${e.error}`);
      error = e.error;
    };
    rec.onend = () => {
      opts.onEvent?.('end');
      finish();
    };
    try {
      rec.start();
    } catch (err) {
      error = 'start-failed';
      opts.onEvent?.(`start failed: ${String(err)}`);
      finish();
    }
  });
}
