import type { ReactNode } from 'react';
import { topicIcon } from '../data/vocab';
import { termRegex } from '../lib/parseVocab';
import type { Word } from '../types';
import { SpeakButton, useSpeak } from './SpeakButton';

/** Wraps every occurrence of the term in <mark>. */
export function highlightTerm(sentence: string, term: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = termRegex(term, true);
  let last = 0;
  for (const m of sentence.matchAll(re)) {
    out.push(sentence.slice(last, m.index));
    out.push(<mark key={m.index}>{m[0]}</mark>);
    last = m.index + m[0].length;
  }
  out.push(sentence.slice(last));
  return out;
}

export function Level({ level }: { level: number }) {
  return (
    <span className="level" title={`Cấp độ ${level}`}>
      {'●'.repeat(level)}
      <span className="dim">{'●'.repeat(3 - level)}</span>
    </span>
  );
}

export function WordHeader({ word, badge }: { word: Word; badge?: ReactNode }) {
  return (
    <div className="word-header">
      <div className="word-meta">
        <span className="chip-static">
          {topicIcon(word.topic)} {word.topic}
        </span>
        <Level level={word.level} />
        {badge}
      </div>
      <div className="word-title">
        <h2 className="term">{word.term}</h2>
        <SpeakButton text={word.term} />
      </div>
      <div className="pron">
        <span className="ipa">{word.ipa}</span>
        {word.pos ? <span className="pos">{word.pos}</span> : null}
      </div>
    </div>
  );
}

export function WordDetails({ word }: { word: Word }) {
  const say = useSpeak();
  return (
    <div className="word-details">
      <p className="meaning">{word.vi}</p>
      {word.def ? <p className="definition">{word.def}</p> : null}

      {word.collocations.length > 0 && (
        <section className="section">
          <h4>Cụm từ hay đi kèm</h4>
          <div className="chips">
            {word.collocations.map((c) => (
              <button type="button" key={c} className="chip" onClick={() => say(c)} title="Bấm để nghe">
                {c}
              </button>
            ))}
          </div>
        </section>
      )}

      {word.examples.length > 0 && (
        <section className="section">
          <h4>Câu ví dụ thường dùng</h4>
          {word.examples.map((ex) => (
            <div className="example" key={ex.en}>
              <div className="example-row">
                <span className={`tag tag-${ex.kind}`}>{ex.kind === 'tech' ? 'Kỹ thuật' : 'Giao tiếp'}</span>
                <SpeakButton text={ex.en} small />
              </div>
              <p className="example-en">{highlightTerm(ex.en, word.term)}</p>
              <p className="example-vi">{ex.vi}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
