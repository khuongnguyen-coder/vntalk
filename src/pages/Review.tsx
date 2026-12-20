import { useCallback, useEffect, useState } from 'react';
import { PronunciationPractice, targetsFor } from '../components/PronunciationPractice';
import { ProgressBar } from '../components/ProgressBar';
import { WordDetails, WordHeader } from '../components/WordDetails';
import { WORDS, WORD_BY_ID } from '../data/vocab';
import { href } from '../lib/router';
import { buildSession } from '../lib/session';
import { formatNext, review } from '../lib/srs';
import { getProgress, gradeCard, useProgress } from '../lib/store';
import type { Grade } from '../types';

const GRADES: { grade: Grade; label: string; key: string }[] = [
  { grade: 'again', label: 'Quên', key: '1' },
  { grade: 'hard', label: 'Khó', key: '2' },
  { grade: 'good', label: 'Nhớ', key: '3' },
  { grade: 'easy', label: 'Dễ', key: '4' },
];

/** Flashcard session: due reviews plus today's new words, graded with spaced repetition. */
export function Review({ extra }: { extra: number }) {
  const p = useProgress();
  const [queue, setQueue] = useState<string[]>(() => buildSession(WORDS, getProgress(), Date.now(), extra));
  const [total, setTotal] = useState(queue.length);
  const [flipped, setFlipped] = useState(false);
  const [practice, setPractice] = useState(false);
  const [stats, setStats] = useState({ done: 0, again: 0, fresh: 0 });

  const id = queue[0];
  const word = id ? WORD_BY_ID.get(id) : undefined;
  const card = id ? p.cards[id] : undefined;

  const grade = useCallback(
    (g: Grade) => {
      if (!id) return;
      const isNew = !getProgress().cards[id];
      gradeCard(id, g);
      setStats((s) => ({ done: s.done + 1, again: s.again + (g === 'again' ? 1 : 0), fresh: s.fresh + (isNew ? 1 : 0) }));
      setQueue((q) => {
        const rest = q.slice(1);
        if (g !== 'again') return rest;
        // Show a forgotten word again a few cards later.
        const at = Math.min(3, rest.length);
        return [...rest.slice(0, at), id, ...rest.slice(at)];
      });
      if (g === 'again') setTotal((t) => t + 1);
      setFlipped(false);
      setPractice(false);
    },
    [id],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped) {
        const g = GRADES.find((x) => x.key === e.key);
        if (g) grade(g.grade);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, grade]);

  if (!word) {
    return (
      <div className="page">
        <section className="card center">
          {stats.done === 0 ? (
            <>
              <h2>Không có từ nào cần học lúc này</h2>
              <p>Bạn đã ôn hết các từ đến hạn và học đủ số từ mới hôm nay.</p>
            </>
          ) : (
            <>
              <h2>🎉 Xong phiên học!</h2>
              <p>
                Đã ôn {stats.done} lượt, trong đó {stats.fresh} từ mới. Quên {stats.again} lần.
              </p>
            </>
          )}
          <div className="row center">
            <a className="btn" href={href('/')}>
              Về trang chính
            </a>
            <a className="btn" href={href('/review?extra=5')}>
              Học thêm 5 từ
            </a>
            <a className="btn btn-primary" href={href('/quiz')}>
              Luyện tập
            </a>
          </div>
        </section>
      </div>
    );
  }

  const now = Date.now();
  return (
    <div className="page review">
      <div className="session-top">
        <a href={href('/')} className="link-back">
          ✕
        </a>
        <ProgressBar value={stats.done} max={total} label="Tiến độ phiên học" />
        <span className="session-count">
          {stats.done}/{total}
        </span>
      </div>

      <section className="card flashcard">
        <WordHeader word={word} badge={!card ? <span className="badge-new">Từ mới</span> : null} />
        {!flipped ? (
          <button type="button" className="btn btn-primary btn-block btn-large reveal" onClick={() => setFlipped(true)}>
            Hiện nghĩa <kbd>Space</kbd>
          </button>
        ) : (
          <>
            <WordDetails word={word} />
            <div className="section">
              {practice ? (
                <PronunciationPractice key={word.id} targets={targetsFor(word)} wordId={word.id} term={word.term} />
              ) : (
                <button type="button" className="btn btn-block" onClick={() => setPractice(true)}>
                  🎙 Luyện phát âm từ này
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {flipped && (
        <div className="grade-bar">
          {GRADES.map(({ grade: g, label, key }) => (
            <button key={g} type="button" className={`grade grade-${g}`} onClick={() => grade(g)}>
              <strong>{label}</strong>
              <small>{formatNext(review(card, g, now), now)}</small>
              <kbd>{key}</kbd>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
