import { useEffect, useRef, useState } from 'react';
import { PronunciationPractice, type PracticeTarget } from '../components/PronunciationPractice';
import { recognitionSupported } from '../speech/recognizer';
import { peakLevel, recorderSupported, startRecording, supportedMimeTypes } from '../speech/recorder';
import { useProgress } from '../lib/store';
import { currentVoice, englishVoices, onVoicesChanged, ttsSupported } from '../speech/tts';

const SAMPLES: PracticeTarget[] = [
  { label: 'UART', text: 'UART', kind: 'word' },
  { label: 'I2C', text: 'I2C', kind: 'word' },
  { label: 'GPIO', text: 'GPIO', kind: 'word' },
  { label: 'Câu', text: 'The interrupt handler reads the ADC value over SPI.', kind: 'sentence' },
];

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

type Check = { name: string; ok: boolean | null; detail: string };

/** Shows what this browser supports and lets you try microphone + speech recognition. */
export function Diagnostics() {
  const { voiceURI } = useProgress().settings;
  const [voiceCount, setVoiceCount] = useState(() => englishVoices().length);
  const [log, setLog] = useState<string[]>([]);
  const [micTest, setMicTest] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const t0 = useRef(performance.now());

  useEffect(() => onVoicesChanged(() => setVoiceCount(englishVoices().length)), []);

  const addLog = (name: string) =>
    setLog((l) => [...l.slice(-60), `${((performance.now() - t0.current) / 1000).toFixed(1)}s ${name}`]);

  const checks: Check[] = [
    { name: 'Kết nối bảo mật (HTTPS)', ok: window.isSecureContext, detail: location.protocol },
    { name: 'Mở từ màn hình chính', ok: null, detail: isStandalone() ? 'có' : 'không' },
    { name: 'Nhận dạng giọng nói', ok: recognitionSupported(), detail: recognitionSupported() ? 'có' : 'không hỗ trợ' },
    { name: 'Ghi âm (MediaRecorder)', ok: recorderSupported(), detail: supportedMimeTypes().join(', ') || '—' },
    {
      name: 'Giọng đọc tiếng Anh',
      ok: ttsSupported() && voiceCount > 0,
      detail: `${voiceCount} giọng · đang dùng: ${currentVoice(voiceURI)?.name ?? '—'}`,
    },
    { name: 'Mạng', ok: navigator.onLine, detail: navigator.onLine ? 'online' : 'offline' },
  ];

  const testMic = async () => {
    setMicTest('Đang ghi 3 giây — hãy nói gì đó…');
    addLog('mic test: start');
    try {
      const rec = await startRecording();
      await new Promise((r) => setTimeout(r, 3000));
      const blob = await rec.stop();
      if (!blob) {
        setMicTest('❌ Không thu được âm thanh.');
        addLog('mic test: empty');
        return;
      }
      const peak = await peakLevel(blob);
      addLog(`mic test: ${blob.type} ${Math.round(blob.size / 1024)} KB peak=${peak?.toFixed(3) ?? '?'}`);
      setMicTest(
        peak === null
          ? `✅ Đã ghi ${Math.round(blob.size / 1024)} KB (không đo được âm lượng).`
          : peak < 0.01
            ? '⚠ Micro chỉ thu được im lặng. Kiểm tra quyền micro hoặc micro đang bị tắt tiếng.'
            : `✅ Micro hoạt động (âm lượng đỉnh ${Math.min(100, Math.round(peak * 100))}%).`,
      );
      new Audio(URL.createObjectURL(blob)).play().catch(() => undefined);
    } catch (err) {
      addLog(`mic test: error ${String(err)}`);
      setMicTest(`❌ ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`);
    }
  };

  const report = [
    `VNTalk ${__APP_VERSION__} — ${new Date().toISOString()}`,
    navigator.userAgent,
    ...checks.map((c) => `${c.name}: ${c.detail}`),
    micTest && `Micro: ${micTest}`,
    '--- log ---',
    ...log,
  ]
    .filter(Boolean)
    .join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Sao chép nội dung dưới đây:', report);
    }
  };

  return (
    <div className="page">
      <button type="button" className="link-back text" onClick={() => history.back()}>
        ← Quay lại
      </button>
      <h2 className="page-title">Kiểm tra thiết bị</h2>

      <section className="card">
        <h3>Trình duyệt</h3>
        <ul className="checks">
          {checks.map((c) => (
            <li key={c.name}>
              <span>{c.ok === null ? 'ℹ️' : c.ok ? '✅' : '❌'}</span>
              <span>{c.name}</span>
              <span className="muted">{c.detail}</span>
            </li>
          ))}
        </ul>
        <p className="muted small ua">{navigator.userAgent}</p>
      </section>

      <section className="card">
        <h3>1. Thử micro</h3>
        <p className="small">Ghi 3 giây rồi phát lại, để chắc micro thu được tiếng.</p>
        <button type="button" className="btn" onClick={testMic} disabled={!recorderSupported()}>
          🎙 Ghi thử 3 giây
        </button>
        {micTest && <p className="small">{micTest}</p>}
      </section>

      <section className="card">
        <h3>2. Thử nhận dạng giọng nói</h3>
        <p className="small">
          Đọc các từ viết tắt dưới đây. Đây là phần khó nhất với nhận dạng miễn phí — xem máy có hiểu đúng không.
        </p>
        <PronunciationPractice targets={SAMPLES} onEvent={addLog} />
      </section>

      <section className="card">
        <h3>Nhật ký sự kiện</h3>
        <pre className="log">{log.length ? log.join('\n') : 'Chưa có sự kiện.'}</pre>
        <button type="button" className="btn" onClick={copy}>
          {copied ? '✓ Đã sao chép' : '📋 Sao chép báo cáo'}
        </button>
      </section>
    </div>
  );
}
