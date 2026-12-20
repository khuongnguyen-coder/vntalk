import { useEffect, useRef, useState } from 'react';
import { TOPICS, VOCAB_ISSUES, WORDS, topicIcon } from '../data/vocab';
import { dayKey } from '../lib/date';
import { href } from '../lib/router';
import { exportProgress, importProgress, parseProgressFile, resetProgress, updateSettings, useProgress } from '../lib/store';
import { englishVoices, onVoicesChanged, speak, ttsSupported } from '../speech/tts';

function useEnglishVoices() {
  const [voices, setVoices] = useState(() => englishVoices());
  useEffect(() => onVoicesChanged(() => setVoices(englishVoices())), []);
  return voices;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Settings() {
  const p = useProgress();
  const s = p.settings;
  const voices = useEnglishVoices();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const learned = Object.keys(p.cards).length;

  const toggleTopic = (topic: string) => {
    const current = s.topics.length ? s.topics : TOPICS;
    const next = current.includes(topic) ? current.filter((t) => t !== topic) : [...current, topic];
    if (next.length === 0) return; // keep at least one topic
    // Everything selected is stored as [] ("all topics", including topics added to the CSV later).
    updateSettings({ topics: next.length === TOPICS.length ? [] : next });
  };
  const topicOn = (topic: string) => s.topics.length === 0 || s.topics.includes(topic);

  const exportName = () => `vntalk-tien-do-${dayKey(Date.now())}.json`;
  const onExport = () => download(exportName(), exportProgress());
  const shareFile = () => new File([exportProgress()], exportName(), { type: 'application/json' });
  // Phones: the share sheet sends the file straight to Zalo / Drive / Files.
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] });
  const onShare = async () => {
    try {
      await navigator.share({ files: [shareFile()], title: 'Tiến độ VNTalk' });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') onExport();
    }
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseProgressFile(await file.text());
      const count = Object.keys(parsed.cards).length;
      if (
        learned > 0 &&
        !confirm(`Tệp có ${count} từ đã học. Dữ liệu này sẽ thay thế toàn bộ tiến độ hiện tại (${learned} từ) trên máy này. Tiếp tục?`)
      )
        return;
      importProgress(parsed);
      setMessage({ ok: true, text: `Đã nhập tiến độ: ${count} từ đã học.` });
    } catch (err) {
      setMessage({ ok: false, text: `Không nhập được: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onReset = () => {
    if (confirm('Xóa toàn bộ tiến độ học (giữ lại cài đặt)? Không thể hoàn tác — nên xuất file sao lưu trước.')) {
      resetProgress();
      setMessage({ ok: true, text: 'Đã xóa tiến độ.' });
    }
  };

  return (
    <div className="page">
      <h2 className="page-title">Cài đặt</h2>

      <section className="card">
        <h3>Học mỗi ngày</h3>
        <label className="field">
          <span>Số từ mới mỗi ngày</span>
          <div className="segmented">
            {[5, 10, 15, 20].map((n) => (
              <button
                key={n}
                type="button"
                className={s.newPerDay === n ? 'selected' : ''}
                onClick={() => updateSettings({ newPerDay: n })}
              >
                {n}
              </button>
            ))}
          </div>
        </label>
        <div className="field">
          <span>Chủ đề lấy từ mới</span>
          <p className="muted small">Từ đã học vẫn được ôn đủ, kể cả khi bỏ chọn chủ đề của nó.</p>
          <div className="chips">
            {TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${topicOn(t) ? 'on' : 'off'}`}
                aria-pressed={topicOn(t)}
                onClick={() => toggleTopic(t)}
              >
                {topicIcon(t)} {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Giọng đọc & phát âm</h3>
        {ttsSupported() ? (
          <>
            <label className="field">
              <span>Giọng đọc mẫu</span>
              <select
                className="select"
                value={voices.some((v) => v.voiceURI === s.voiceURI) ? s.voiceURI : ''}
                onChange={(e) => updateSettings({ voiceURI: e.target.value })}
              >
                <option value="">Tự chọn giọng tốt nhất{voices[0] ? ` (${voices[0].name})` : ''}</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Tốc độ đọc: {s.speechRate.toFixed(2).replace('.', ',')}×</span>
              <input
                type="range"
                min={0.5}
                max={1.3}
                step={0.05}
                value={s.speechRate}
                onChange={(e) => updateSettings({ speechRate: Number(e.target.value) })}
              />
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => speak('Configure the UART baud rate before you enable the interrupt.', { rate: s.speechRate, voiceURI: s.voiceURI })}
            >
              🔊 Nghe thử
            </button>
            <details className="help">
              <summary>Giọng đọc nghe chưa rõ?</summary>
              <p className="small">
                App chỉ dùng được các giọng có sẵn trong máy. Hãy tải thêm giọng tiếng Anh chất lượng cao, sau đó đóng
                hẳn app rồi mở lại. App sẽ tự ưu tiên giọng tốt nhất, hoặc bạn tự chọn trong danh sách trên.
              </p>
              <p className="small">
                <strong>iPhone:</strong> Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Anh → chọn giọng
                có ghi <em>Nâng cao</em> hoặc <em>Cao cấp</em> (Enhanced / Premium), ví dụ Ava, Zoe, Samantha → tải về.
              </p>
              <p className="small">
                <strong>Android:</strong> Cài đặt → tìm “Chuyển văn bản thành giọng nói” → chọn công cụ{' '}
                <em>Dịch vụ lời nói của Google</em> → cài dữ liệu giọng Tiếng Anh (Mỹ).
              </p>
            </details>
          </>
        ) : (
          <p className="warning">Trình duyệt này không có giọng đọc (text-to-speech).</p>
        )}
        <label className="switch">
          <input
            type="checkbox"
            checked={s.recordWhileScoring}
            onChange={(e) => updateSettings({ recordWhileScoring: e.target.checked })}
          />
          <span>
            <strong>Ghi âm để nghe lại</strong>
            <small>Vừa chấm điểm vừa ghi lại giọng bạn. Nếu chấm điểm báo lỗi micro trên điện thoại, hãy tắt mục này.</small>
          </span>
        </label>
        <a className="btn" href={href('/diagnostics')}>
          🩺 Kiểm tra micro & nhận dạng giọng nói
        </a>
      </section>

      <section className="card">
        <h3>Sao lưu & đồng bộ</h3>
        <p className="muted small">
          Tiến độ chỉ lưu trên máy này. Để chuyển sang máy khác: <strong>Xuất file</strong> ở máy cũ, gửi file sang máy mới
          (Zalo, Drive, email…), rồi <strong>Nhập file</strong> ở máy mới.
        </p>
        <p className="muted small">
          Đã học {learned}/{WORDS.length} từ.
        </p>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={onExport}>
            ⬆ Xuất file
          </button>
          {canShare && (
            <button type="button" className="btn" onClick={onShare}>
              📤 Gửi file…
            </button>
          )}
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            ⬇ Nhập file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => onImport(e.target.files?.[0])}
          />
        </div>
        {message && <p className={message.ok ? 'success' : 'warning'}>{message.text}</p>}
        <button type="button" className="btn btn-danger-outline" onClick={onReset}>
          Xóa tiến độ học
        </button>
      </section>

      <section className="card">
        <h3>Cài lên màn hình chính</h3>
        <p className="small">
          <strong>Android (Chrome):</strong> menu ⋮ → <em>Thêm vào màn hình chính</em> / <em>Cài đặt ứng dụng</em>.
        </p>
        <p className="small">
          <strong>iPhone (Safari):</strong> nút Chia sẻ <span aria-hidden>⎋</span> → <em>Thêm vào MH chính</em>.
        </p>
        <p className="muted small">Sau khi mở một lần có mạng, ứng dụng dùng được cả khi offline (trừ chấm điểm phát âm, cần mạng).</p>
      </section>

      <section className="card">
        <h3>Dữ liệu từ vựng</h3>
        <p className="small">
          {WORDS.length} từ, {TOPICS.length} chủ đề — từ file <code>vocab/vocab.csv</code>.
        </p>
        {VOCAB_ISSUES.length === 0 ? (
          <p className="success small">File từ vựng hợp lệ, không có lỗi.</p>
        ) : (
          <>
            <p className="warning small">Có {VOCAB_ISSUES.length} lỗi trong file từ vựng:</p>
            <ul className="issues">
              {VOCAB_ISSUES.map((i, k) => (
                <li key={k}>
                  Dòng {i.line}
                  {i.term ? ` (${i.term})` : ''}: {i.message}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <p className="muted small center">VNTalk · phiên bản {__APP_VERSION__}</p>
    </div>
  );
}
