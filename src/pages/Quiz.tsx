import { useEffect, useRef, useState } from 'react';
import { ProgressBar } from '../components/ProgressBar';
import { SpeakButton } from '../components/SpeakButton';
import { TOPICS, WORDS, topicIcon } from '../data/vocab';
import { QUIZ_MODES, checkTyped, makeQuiz, type Question, type QuizMode, type Verdict } from '../lib/quiz';
import { getProgress, recordQuiz, useProgress } from '../lib/store';
import { speak } from '../speech/tts';
import type { Word } from '../types';

type Source = 'all' | 'learned' | string;

interface Answer {
  given: string;
  verdict: Verdict;
}

function poolFor(source: Source): Word[] {
  if (source === 'all') return WORDS;
  if (source === 'learned') {
    const cards = getProgress().cards;
    return WORDS.filter((w) => cards[w.id]);
  }
  return WORDS.filter((w) => w.topic === source);
}

export function Quiz() {
  const p = useProgress();
  const learnedCount = WORDS.filter((w) => p.cards[w.id]).length;
  const [mode, setMode] = useState<QuizMode>('mixed');
  const [source, setSource] = useState<Source>(learnedCount >= 4 ? 'learned' : 'all');
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[] | null>(null);

  const start = (pool: Word[]) => setQuestions(makeQuiz(pool, WORDS, mode, count));

  if (questions) {
    return (
      <QuizRun
        key={questions.map((q) => q.word.id).join()}
        questions={questions}
        onRetry={(wrong) => setQuestions(makeQuiz(wrong, WORDS, mode, wrong.length))}
        onExit={() => setQuestions(null)}
      />
    );
  }

  const pool = poolFor(source);
  return (
    <div className="page">
      <h2 className="page-title">Luyện tập</h2>
      <section className="card">
        <h3>Dạng bài</h3>
        <div className="option-grid">
          {QUIZ_MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              className={`option ${mode === m.mode ? 'selected' : ''}`}
              onClick={() => setMode(m.mode)}
            >
              <strong>{m.title}</strong>
              <span>{m.desc}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h3>Từ vựng</h3>
        <select className="select" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="learned">Các từ đã học ({learnedCount})</option>
          <option value="all">Tất cả ({WORDS.length})</option>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {topicIcon(t)} {t}
            </option>
          ))}
        </select>
        <h3>Số câu</h3>
        <div className="segmented">
          {[10, 20, 30].map((n) => (
            <button key={n} type="button" className={count === n ? 'selected' : ''} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </section>
      {pool.length === 0 ? (
        <p className="warning">Bạn chưa học từ nào. Hãy học vài từ trước, hoặc chọn "Tất cả".</p>
      ) : (
        <button type="button" className="btn btn-primary btn-block btn-large" onClick={() => start(pool)}>
          Bắt đầu ({Math.min(count, pool.length)} câu)
        </button>
      )}
    </div>
  );
}

function QuizRun({
  questions,
  onRetry,
  onExit,
}: {
  questions: Question[];
  onRetry: (wrong: Word[]) => void;
  onExit: () => void;
}) {
  const { speechRate, voiceURI } = useProgress().settings;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const q = questions[index];
  const answer = answers[index];

  useEffect(() => {
    if (!q) return;
    if (q.kind === 'listen' && q.speak) void speak(q.speak, { rate: speechRate, voiceURI });
    if (!q.choices) inputRef.current?.focus();
    // Only when the question changes, not when settings change.
  }, [index]);

  useEffect(() => {
    if (answer) nextRef.current?.focus();
  }, [answer]);

  if (!q) {
    const wrong = questions.filter((_, i) => answers[i]?.verdict !== 'correct').map((x) => x.word);
    const right = questions.length - wrong.length;
    return (
      <div className="page">
        <section className="card center">
          <h2>Kết quả</h2>
          <div className="big-score">
            {right}/{questions.length}
          </div>
          <p>{right === questions.length ? 'Tuyệt vời, đúng hết!' : right >= questions.length * 0.7 ? 'Làm tốt lắm!' : 'Cố lên, luyện thêm nhé!'}</p>
        </section>
        {wrong.length > 0 && (
          <section className="card">
            <h3>Các từ cần xem lại</h3>
            <ul className="word-list">
              {wrong.map((w) => (
                <li key={w.id}>
                  <a href={`#/word/${w.id}`}>
                    <strong>{w.term}</strong> <span className="ipa">{w.ipa}</span>
                    <span className="vi">{w.vi}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="row">
          {wrong.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => onRetry(wrong)}>
              Làm lại các câu sai
            </button>
          )}
          <button type="button" className="btn" onClick={onExit}>
            Bài mới
          </button>
        </div>
      </div>
    );
  }

  const submit = (given: string) => {
    if (answer) return;
    const verdict: Verdict = q.choices ? (given === q.answer ? 'correct' : 'wrong') : checkTyped(q, given);
    recordQuiz(q.word.id, verdict === 'correct');
    setAnswers((a) => {
      const next = [...a];
      next[index] = { given, verdict };
      return next;
    });
  };
  const next = () => {
    setTyped('');
    setIndex((i) => i + 1);
  };

  return (
    <div className="page quiz">
      <div className="session-top">
        <button type="button" className="link-back" onClick={onExit} aria-label="Thoát">
          ✕
        </button>
        <ProgressBar value={index} max={questions.length} />
        <span className="session-count">
          {index + 1}/{questions.length}
        </span>
      </div>

      <section className="card question">
        <span className="question-kind">{QUIZ_MODES.find((m) => m.mode === q.kind)?.title}</span>
        {q.kind === 'listen' ? (
          <div className="listen-prompt">
            <button type="button" className="btn btn-large" onClick={() => speak(q.speak!, { rate: speechRate, voiceURI })}>
              🔊 Nghe lại
            </button>
            <button type="button" className="btn" onClick={() => speak(q.speak!, { rate: 0.6, voiceURI })}>
              🐢 Chậm
            </button>
          </div>
        ) : (
          <p className={`prompt prompt-${q.kind}`}>{q.prompt}</p>
        )}
        {q.hint && q.kind !== 'cloze' && <p className="prompt-hint">{q.hint}</p>}
        {q.kind === 'cloze' && q.hint && <p className="prompt-hint">“{q.hint}”</p>}

        {q.choices ? (
          <div className="choices">
            {q.choices.map((c) => {
              let cls = 'choice';
              if (answer) {
                if (c === q.answer) cls += ' correct';
                else if (c === answer.given) cls += ' wrong';
              }
              return (
                <button key={c} type="button" className={cls} onClick={() => submit(c)} disabled={!!answer}>
                  {c}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            className="typed"
            onSubmit={(e) => {
              e.preventDefault();
              submit(typed);
            }}
          >
            <input
              ref={inputRef}
              className={`input ${answer ? answer.verdict : ''}`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Gõ từ tiếng Anh…"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              disabled={!!answer}
            />
            {!answer && (
              <button type="submit" className="btn btn-primary">
                Kiểm tra
              </button>
            )}
          </form>
        )}

        {answer && (
          <div className={`feedback ${answer.verdict}`}>
            <p>
              {answer.verdict === 'correct' ? '✅ Chính xác!' : answer.verdict === 'close' ? '🟡 Gần đúng — sai chính tả một chút.' : '❌ Chưa đúng.'}
              {answer.verdict !== 'correct' && (
                <>
                  {' '}
                  Đáp án: <strong>{q.answer}</strong>
                </>
              )}
            </p>
            <div className="mini-word">
              <strong>{q.word.term}</strong>
              <span className="ipa">{q.word.ipa}</span>
              <SpeakButton text={q.word.term} small />
              <span className="vi">{q.word.vi}</span>
            </div>
            <button ref={nextRef} type="button" className="btn btn-primary btn-block" onClick={next}>
              {index + 1 < questions.length ? 'Câu tiếp' : 'Xem kết quả'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
