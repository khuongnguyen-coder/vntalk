import { useState } from 'react';
import { PronunciationPractice, targetsFor } from '../components/PronunciationPractice';
import { ProgressBar } from '../components/ProgressBar';
import { WordHeader } from '../components/WordDetails';
import { TOPICS, WORDS, topicIcon } from '../data/vocab';
import { shuffle } from '../lib/quiz';
import { href } from '../lib/router';
import { getProgress, useProgress } from '../lib/store';
import { browserScorer } from '../speech/scorer';
import type { Word } from '../types';

type Source = 'learned' | 'weak' | 'all' | string;

const best = (id: string) => {
  const s = getProgress().speech[id];
  return Math.max(s?.word ?? 0, s?.sentence ?? 0);
};

function poolFor(source: Source): Word[] {
  const cards = getProgress().cards;
  if (source === 'learned') return WORDS.filter((w) => cards[w.id]);
  if (source === 'weak') return WORDS.filter((w) => cards[w.id] && best(w.id) < 70);
  if (source === 'all') return WORDS;
  return WORDS.filter((w) => w.topic === source);
}

/** Pronunciation practice: words and their example sentences, one word at a time. */
export function Speaking() {
  const p = useProgress();
  const learned = WORDS.filter((w) => p.cards[w.id]).length;
  const [source, setSource] = useState<Source>(learned > 0 ? 'learned' : 'all');
  const [list, setList] = useState<Word[] | null>(null);
  const [index, setIndex] = useState(0);

  if (list) {
    const word = list[index];
    if (!word) {
      return (
        <div className="page">
          <section className="card center">
            <h2>🎉 Xong lượt luyện nói</h2>
            <p>Bạn đã luyện {list.length} từ.</p>
            <div className="row center">
              <button type="button" className="btn btn-primary" onClick={() => setList(null)}>
                Luyện tiếp
              </button>
              <a className="btn" href={href('/')}>
                Về trang chính
              </a>
            </div>
          </section>
        </div>
      );
    }
    const stat = p.speech[word.id];
    return (
      <div className="page">
        <div className="session-top">
          <button type="button" className="link-back" onClick={() => setList(null)} aria-label="Thoát">
            ✕
          </button>
          <ProgressBar value={index} max={list.length} />
          <span className="session-count">
            {index + 1}/{list.length}
          </span>
        </div>
        <section className="card">
          <WordHeader word={word} />
          <p className="meaning small">{word.vi}</p>
          <PronunciationPractice key={word.id} targets={targetsFor(word)} wordId={word.id} term={word.term} />
          {stat && (
            <p className="practice-note">
              Điểm tốt nhất — từ: {stat.word ?? '–'}, câu: {stat.sentence ?? '–'}
            </p>
          )}
        </section>
        <div className="row spread">
          <button type="button" className="btn" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
            ← Trước
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setIndex((i) => i + 1)}>
            {index + 1 < list.length ? 'Từ tiếp →' : 'Hoàn thành'}
          </button>
        </div>
      </div>
    );
  }

  const pool = poolFor(source);
  return (
    <div className="page">
      <h2 className="page-title">Luyện nói</h2>
      <section className="card">
        <p>
          Nghe giọng mẫu, đọc to từ và câu ví dụ, xem máy nghe ra những từ nào, rồi nghe lại giọng của chính bạn.
        </p>
        {!browserScorer.supported() && (
          <p className="warning">
            Trình duyệt này không có nhận dạng giọng nói nên chưa chấm điểm được — bạn vẫn ghi âm và nghe lại được.
            Trên Android hãy dùng Chrome, trên iPhone hãy dùng Safari.
          </p>
        )}
        <h3>Chọn từ</h3>
        <select className="select" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="learned">Các từ đã học ({learned})</option>
          <option value="weak">Từ đã học, phát âm chưa tốt (dưới 70 điểm)</option>
          <option value="all">Tất cả ({WORDS.length})</option>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {topicIcon(t)} {t}
            </option>
          ))}
        </select>
      </section>
      {pool.length === 0 ? (
        <p className="warning">Không có từ nào trong lựa chọn này.</p>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-block btn-large"
          onClick={() => {
            setIndex(0);
            setList(shuffle(pool).slice(0, 10));
          }}
        >
          Bắt đầu ({Math.min(10, pool.length)} từ)
        </button>
      )}
    </div>
  );
}
