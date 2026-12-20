import type { Word } from '../types';
import { findTerm, termRegex } from './parseVocab';

export type QuizKind = 'en-vi' | 'vi-en' | 'def-term' | 'cloze' | 'listen';
export type QuizMode = QuizKind | 'mixed';

export const QUIZ_MODES: { mode: QuizMode; title: string; desc: string }[] = [
  { mode: 'mixed', title: 'Trộn lẫn', desc: 'Kết hợp tất cả các dạng bên dưới' },
  { mode: 'en-vi', title: 'Anh → Việt', desc: 'Thấy từ tiếng Anh, chọn nghĩa tiếng Việt' },
  { mode: 'vi-en', title: 'Việt → Anh', desc: 'Thấy nghĩa tiếng Việt, chọn từ tiếng Anh' },
  { mode: 'def-term', title: 'Định nghĩa → Từ', desc: 'Đọc định nghĩa tiếng Anh, chọn đúng thuật ngữ' },
  { mode: 'cloze', title: 'Điền vào câu', desc: 'Gõ từ còn thiếu trong câu ví dụ' },
  { mode: 'listen', title: 'Nghe & gõ', desc: 'Nghe phát âm rồi gõ lại từ' },
];

export interface Question {
  kind: QuizKind;
  word: Word;
  /** Main text shown to the learner. */
  prompt: string;
  /** Secondary hint (e.g. translation of the cloze sentence). */
  hint?: string;
  /** Multiple-choice options; absent for typed answers. */
  choices?: string[];
  /** The expected answer (one of choices, or the text to type). */
  answer: string;
  /** Extra accepted typed answers. */
  accept?: string[];
  /** Text to read aloud for listening questions. */
  speak?: string;
}

type Rng = () => number;

export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Three wrong options, preferring the same topic, with no duplicate labels. */
function distractors(word: Word, all: Word[], label: (w: Word) => string, rng: Rng): string[] {
  const right = label(word).toLowerCase();
  const seen = new Set([right]);
  const out: string[] = [];
  const sameTopic = shuffle(all.filter((w) => w.topic === word.topic && w.id !== word.id), rng);
  const others = shuffle(all.filter((w) => w.topic !== word.topic), rng);
  for (const w of [...sameTopic, ...others]) {
    const l = label(w);
    if (!l || seen.has(l.toLowerCase())) continue;
    seen.add(l.toLowerCase());
    out.push(l);
    if (out.length === 3) break;
  }
  return out;
}

const blank = (text: string) => '_'.repeat(Math.max(4, Math.min(10, text.length)));

function makeQuestion(word: Word, kind: QuizKind, all: Word[], rng: Rng): Question {
  switch (kind) {
    case 'en-vi':
      return {
        kind,
        word,
        prompt: word.term,
        hint: word.ipa,
        answer: word.vi,
        choices: shuffle([word.vi, ...distractors(word, all, (w) => w.vi, rng)], rng),
      };
    case 'vi-en':
      return {
        kind,
        word,
        prompt: word.vi,
        answer: word.term,
        choices: shuffle([word.term, ...distractors(word, all, (w) => w.term, rng)], rng),
      };
    case 'def-term': {
      // Hide the term if the definition happens to contain it.
      return {
        kind,
        word,
        prompt: word.def.replace(termRegex(word.term, true), blank),
        answer: word.term,
        choices: shuffle([word.term, ...distractors(word, all, (w) => w.term, rng)], rng),
      };
    }
    case 'cloze': {
      const examples = shuffle(word.examples, rng);
      for (const ex of examples) {
        const hit = findTerm(word.term, ex.en);
        if (!hit) continue;
        // Blank every occurrence so a second one does not give the answer away.
        return {
          kind,
          word,
          prompt: ex.en.replace(termRegex(word.term, true), blank),
          hint: ex.vi,
          answer: hit.text,
          accept: [word.term],
        };
      }
      return makeQuestion(word, 'en-vi', all, rng);
    }
    case 'listen':
      return { kind, word, prompt: 'Nghe và gõ lại từ', speak: word.term, answer: word.term };
  }
}

const KINDS: QuizKind[] = ['en-vi', 'vi-en', 'def-term', 'cloze', 'listen'];

export function makeQuiz(pool: Word[], all: Word[], mode: QuizMode, count: number, rng: Rng = Math.random): Question[] {
  return shuffle(pool, rng)
    .slice(0, count)
    .map((w) => makeQuestion(w, mode === 'mixed' ? KINDS[Math.floor(rng() * KINDS.length)]! : mode, all, rng));
}

/** Lower-case, trim, treat hyphens like spaces, collapse spaces. */
export function normalizeAnswer(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‐-―-]/g, ' ')
    .replace(/[.,!?;:"'’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length]!;
}

export type Verdict = 'correct' | 'close' | 'wrong';

/** Checks a typed answer. "close" means one typo away: shown as a hint, counted as wrong. */
export function checkTyped(q: Question, input: string): Verdict {
  const given = normalizeAnswer(input);
  if (!given) return 'wrong';
  const targets = [q.answer, ...(q.accept ?? [])].map(normalizeAnswer);
  if (targets.includes(given)) return 'correct';
  if (targets.some((t) => t.length >= 4 && levenshtein(t, given) <= 1)) return 'close';
  return 'wrong';
}
