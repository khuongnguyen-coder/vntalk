import { useMemo, useState } from 'react';
import { TOPICS, WORDS, topicIcon } from '../data/vocab';
import { href } from '../lib/router';
import { MATURITY_LABEL, maturity, type Maturity } from '../lib/srs';
import { useProgress } from '../lib/store';
import { foldText } from '../lib/text';

type StatusFilter = 'all' | Maturity;

export function Dictionary({ initialTopic }: { initialTopic: string }) {
  const p = useProgress();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState(initialTopic);
  const [status, setStatus] = useState<StatusFilter>('all');

  const index = useMemo(
    () => new Map(WORDS.map((w) => [w.id, foldText([w.term, w.vi, w.def, ...w.collocations].join(' '))])),
    [],
  );

  const q = foldText(query.trim());
  const list = WORDS.filter(
    (w) =>
      (!topic || w.topic === topic) &&
      (status === 'all' || maturity(p.cards[w.id]) === status) &&
      (!q || index.get(w.id)!.includes(q)),
  );

  return (
    <div className="page">
      <h2 className="page-title">Từ điển</h2>
      <div className="filters">
        <input
          className="input"
          type="search"
          placeholder="Tìm tiếng Anh hoặc tiếng Việt…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
        />
        <div className="row">
          <select className="select" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Tất cả chủ đề</option>
            {TOPICS.map((t) => (
              <option key={t} value={t}>
                {topicIcon(t)} {t}
              </option>
            ))}
          </select>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="all">Mọi trạng thái</option>
            {(Object.keys(MATURITY_LABEL) as Maturity[]).map((m) => (
              <option key={m} value={m}>
                {MATURITY_LABEL[m]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="muted">
        {list.length}/{WORDS.length} từ
      </p>
      <ul className="word-list card">
        {list.map((w) => {
          const m = maturity(p.cards[w.id]);
          return (
            <li key={w.id}>
              <a href={href(`/word/${w.id}`)}>
                <span className={`dot dot-${m}`} title={MATURITY_LABEL[m]} />
                <strong>{w.term}</strong>
                <span className="ipa">{w.ipa}</span>
                <span className="vi">{w.vi}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
