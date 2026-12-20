import { PronunciationPractice, targetsFor } from '../components/PronunciationPractice';
import { WordDetails, WordHeader } from '../components/WordDetails';
import { WORD_BY_ID } from '../data/vocab';
import { href } from '../lib/router';
import { MATURITY_LABEL, formatNext, maturity } from '../lib/srs';
import { forgetCard, markKnown, useProgress } from '../lib/store';

export function WordPage({ id }: { id: string }) {
  const p = useProgress();
  const word = WORD_BY_ID.get(id);
  if (!word) {
    return (
      <div className="page">
        <p className="warning">Không tìm thấy từ này.</p>
        <a className="btn" href={href('/words')}>
          ← Từ điển
        </a>
      </div>
    );
  }
  const card = p.cards[id];
  const m = maturity(card);
  const quiz = p.quiz[id];
  const speech = p.speech[id];
  const now = Date.now();

  return (
    <div className="page">
      <button type="button" className="link-back text" onClick={() => history.back()}>
        ← Quay lại
      </button>
      <section className="card">
        <WordHeader word={word} />
        <WordDetails word={word} />
      </section>

      <section className="card">
        <h3>🎙 Luyện phát âm</h3>
        <PronunciationPractice key={word.id} targets={targetsFor(word)} wordId={word.id} term={word.term} />
      </section>

      <section className="card">
        <h3>Tiến độ</h3>
        <dl className="facts">
          <dt>Trạng thái</dt>
          <dd>
            <span className={`dot dot-${m}`} /> {MATURITY_LABEL[m]}
          </dd>
          {card && (
            <>
              <dt>Ôn lại</dt>
              <dd>{card.due <= now ? 'Đến hạn' : `sau ${formatNext(card, now)}`}</dd>
              <dt>Số lần quên</dt>
              <dd>{card.lapses}</dd>
            </>
          )}
          <dt>Luyện tập</dt>
          <dd>{quiz ? `${quiz.right} đúng · ${quiz.wrong} sai` : 'Chưa làm'}</dd>
          <dt>Phát âm tốt nhất</dt>
          <dd>{speech ? `từ ${speech.word ?? '–'} · câu ${speech.sentence ?? '–'}` : 'Chưa luyện'}</dd>
        </dl>
        <div className="row">
          {m !== 'mature' && (
            <button type="button" className="btn" onClick={() => markKnown(id)}>
              ✓ Tôi đã biết từ này
            </button>
          )}
          {card && (
            <button type="button" className="btn" onClick={() => forgetCard(id)}>
              ↺ Học lại từ đầu
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
