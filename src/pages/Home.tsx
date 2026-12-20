import { ProgressBar } from '../components/ProgressBar';
import { TOPICS, VOCAB_ISSUES, WORDS, topicIcon } from '../data/vocab';
import { addDays, dayKey } from '../lib/date';
import { href } from '../lib/router';
import { dueWords, newLeftToday, streak, unseenWords } from '../lib/session';
import { maturity } from '../lib/srs';
import { useProgress } from '../lib/store';

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function Home() {
  const p = useProgress();
  const now = Date.now();
  const due = dueWords(WORDS, p, now).length;
  const unseen = unseenWords(WORDS, p).length;
  const fresh = Math.min(newLeftToday(p, now), unseen);
  const learned = WORDS.filter((w) => p.cards[w.id]).length;
  const mastered = WORDS.filter((w) => maturity(p.cards[w.id]) === 'mature').length;
  const days = streak(p, now);

  const week = Array.from({ length: 7 }, (_, i) => {
    const t = addDays(now, i - 6);
    const a = p.activity[dayKey(t)];
    return { label: WEEKDAY[new Date(t).getDay()]!, count: a ? a.reviews + a.quiz + a.speak : 0, today: i === 6 };
  });
  const weekMax = Math.max(10, ...week.map((d) => d.count));

  return (
    <div className="page">
      <section className="hero card">
        <h2>Hôm nay</h2>
        {due + fresh > 0 ? (
          <>
            <div className="hero-numbers">
              <div>
                <strong>{due}</strong>
                <span>từ cần ôn</span>
              </div>
              <div>
                <strong>{fresh}</strong>
                <span>từ mới</span>
              </div>
            </div>
            <a className="btn btn-primary btn-block btn-large" href={href('/review')}>
              Bắt đầu học
            </a>
          </>
        ) : (
          <>
            <p className="done">🎉 Bạn đã học xong phần hôm nay.</p>
            <div className="row">
              {unseen > 0 && (
                <a className="btn" href={href('/review?extra=5')}>
                  Học thêm 5 từ mới
                </a>
              )}
              <a className="btn" href={href('/quiz')}>
                Luyện tập
              </a>
              <a className="btn" href={href('/speak')}>
                Luyện nói
              </a>
            </div>
          </>
        )}
      </section>

      <section className="stats">
        <div className="stat card">
          <strong>
            {learned}
            <small>/{WORDS.length}</small>
          </strong>
          <span>Đã học</span>
        </div>
        <div className="stat card">
          <strong>{mastered}</strong>
          <span>Thành thạo</span>
        </div>
        <div className="stat card">
          <strong>{days}🔥</strong>
          <span>Chuỗi ngày</span>
        </div>
      </section>

      <section className="card">
        <h3>7 ngày qua</h3>
        <div className="week">
          {week.map((d) => (
            <div key={d.label + d.today} className={`week-day ${d.today ? 'today' : ''}`} title={`${d.count} lượt`}>
              <div className="week-bar">
                <div style={{ height: `${(100 * d.count) / weekMax}%` }} />
              </div>
              <span>{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>Chủ đề</h3>
        <ul className="topic-list">
          {TOPICS.map((topic) => {
            const words = WORDS.filter((w) => w.topic === topic);
            const done = words.filter((w) => p.cards[w.id]).length;
            return (
              <li key={topic}>
                <a href={href(`/words?topic=${encodeURIComponent(topic)}`)}>
                  <span className="topic-icon">{topicIcon(topic)}</span>
                  <span className="topic-name">{topic}</span>
                  <span className="topic-count">
                    {done}/{words.length}
                  </span>
                  <ProgressBar value={done} max={words.length} label={topic} />
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      {VOCAB_ISSUES.length > 0 && (
        <p className="warning">
          File từ vựng có {VOCAB_ISSUES.length} lỗi. <a href={href('/settings')}>Xem chi tiết</a>
        </p>
      )}
    </div>
  );
}
