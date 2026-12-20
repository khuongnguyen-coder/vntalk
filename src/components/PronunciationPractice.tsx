import { useEffect, useRef, useState } from 'react';
import { recordSpeech, updateSettings, useProgress } from '../lib/store';
import { recorderSupported, startRecording, type Recording } from '../speech/recorder';
import { scoreLabel } from '../speech/score';
import { browserScorer, type Attempt } from '../speech/scorer';
import { speak, stopSpeaking } from '../speech/tts';
import type { Word } from '../types';

export interface PracticeTarget {
  label: string;
  text: string;
  kind: 'word' | 'sentence';
}

export function targetsFor(word: Word): PracticeTarget[] {
  return [
    { label: 'Từ', text: word.term, kind: 'word' },
    ...word.examples.map((e) => ({
      label: e.kind === 'tech' ? 'Câu kỹ thuật' : 'Câu giao tiếp',
      text: e.en,
      kind: 'sentence' as const,
    })),
  ];
}

interface Props {
  targets: PracticeTarget[];
  /** When set, best scores are saved for this word. */
  wordId?: string;
  term?: string;
  onEvent?: (name: string) => void;
}

type Phase = 'idle' | 'starting' | 'listening' | 'processing' | 'recording';

/**
 * Listen to the model, read it aloud, see which words were understood and play back your own voice.
 * Mount with a `key` per word so state resets when the word changes.
 */
export function PronunciationPractice({ targets, wordId, term, onEvent }: Props) {
  const settings = useProgress().settings;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [interim, setInterim] = useState('');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recordingRef = useRef<Recording | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const target = targets[Math.min(index, targets.length - 1)];
  const canScore = browserScorer.supported();
  const canRecord = recorderSupported();

  // Release the previous recording when a new one replaces it or on unmount.
  useEffect(() => {
    const url = attempt?.audioUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [attempt]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      recordingRef.current?.cancel();
      audioRef.current?.pause();
    },
    [],
  );

  if (!target) return null;

  const choose = (i: number) => {
    if (phase !== 'idle') return;
    setIndex(i);
    setAttempt(null);
    setInterim('');
  };

  const listenModel = () => speak(target.text, { rate: settings.speechRate, voiceURI: settings.voiceURI });

  const startScoring = async (record = settings.recordWhileScoring) => {
    stopSpeaking();
    audioRef.current?.pause();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setAttempt(null);
    setInterim('');
    const result = await browserScorer.assess(target.text, {
      term,
      record,
      signal: ctrl.signal,
      onPhase: setPhase,
      onInterim: setInterim,
      onEvent,
    });
    abortRef.current = null;
    setPhase('idle');
    setAttempt(result);
    if (result.result && wordId) recordSpeech(wordId, target.kind, result.result.score);
  };

  // Fallback when the browser has no speech recognition: record and play back only.
  const startRecordingOnly = async () => {
    stopSpeaking();
    setAttempt(null);
    try {
      recordingRef.current = await startRecording();
      setPhase('recording');
      onEvent?.('recording started');
    } catch (err) {
      setAttempt({ recordError: `Không ghi âm được: ${err instanceof Error ? err.message : String(err)}` });
    }
  };
  const stopRecordingOnly = async () => {
    const blob = await recordingRef.current?.stop();
    recordingRef.current = null;
    setPhase('idle');
    onEvent?.(`recording stopped: ${blob ? `${Math.round(blob.size / 1024)} KB` : 'empty'}`);
    setAttempt(blob ? { audioUrl: URL.createObjectURL(blob) } : { recordError: 'Không thu được âm thanh.' });
  };

  const playMine = () => {
    if (!attempt?.audioUrl) return;
    audioRef.current?.pause();
    const audio = new Audio(attempt.audioUrl);
    audioRef.current = audio;
    void audio.play();
  };

  const busy = phase !== 'idle';
  const result = attempt?.result;
  const verdict = result ? scoreLabel(result.score) : null;

  return (
    <div className="practice">
      {targets.length > 1 && (
        <div className="segmented" role="tablist">
          {targets.map((t, i) => (
            <button
              key={t.label + i}
              type="button"
              role="tab"
              aria-selected={i === index}
              className={i === index ? 'selected' : ''}
              onClick={() => choose(i)}
              disabled={busy && i !== index}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <p className={`practice-target ${target.kind}`}>
        {result
          ? result.marks.map((m, i) => (
              <span key={i} className={`mark-${m.status}`}>
                {m.text}{' '}
              </span>
            ))
          : target.text}
      </p>

      <div className="practice-actions">
        <button type="button" className="btn" onClick={listenModel} disabled={busy}>
          🔊 Nghe mẫu
        </button>
        {canScore ? (
          busy ? (
            <button type="button" className="btn btn-danger" onClick={() => abortRef.current?.abort()}>
              ⏹ Hủy
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => startScoring()}>
              🎙 Đọc & chấm
            </button>
          )
        ) : canRecord ? (
          phase === 'recording' ? (
            <button type="button" className="btn btn-danger" onClick={stopRecordingOnly}>
              ⏹ Dừng ghi
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={startRecordingOnly}>
              🎙 Ghi âm
            </button>
          )
        ) : null}
        {attempt?.audioUrl && !busy && (
          <button type="button" className="btn" onClick={playMine}>
            ▶ Giọng tôi
          </button>
        )}
      </div>

      {phase === 'starting' && <p className="practice-status">Đang bật micro…</p>}
      {phase === 'listening' && (
        <p className="practice-status listening">
          <span className="pulse" /> Đang nghe — hãy đọc to và rõ{interim ? `: “${interim}”` : ''}
        </p>
      )}
      {phase === 'processing' && <p className="practice-status">Đang chấm…</p>}
      {phase === 'recording' && (
        <p className="practice-status listening">
          <span className="pulse" /> Đang ghi âm… bấm Dừng khi đọc xong
        </p>
      )}

      {result && verdict && (
        <div className={`practice-result tone-${verdict.tone}`}>
          <div className="score-badge">{result.score}</div>
          <div>
            <strong>{verdict.label}</strong>
            <p className="heard">Máy nghe được: “{result.heard || '…'}”</p>
            {result.score < 85 && <p className="hint">Nghe lại mẫu và chú ý các từ màu đỏ, rồi thử lại.</p>}
          </div>
        </div>
      )}
      {attempt?.error && <p className="practice-error">{attempt.error}</p>}
      {attempt?.errorCode === 'audio-capture' && settings.recordWhileScoring && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            updateSettings({ recordWhileScoring: false });
            void startScoring(false);
          }}
        >
          Tắt ghi âm & thử lại
        </button>
      )}
      {attempt?.recordError && <p className="practice-note">{attempt.recordError}</p>}
      {!canScore && (
        <p className="practice-note">
          Trình duyệt này không hỗ trợ nhận dạng giọng nói nên không chấm điểm được. Bạn vẫn có thể ghi âm và tự so
          với giọng mẫu.
        </p>
      )}
    </div>
  );
}
