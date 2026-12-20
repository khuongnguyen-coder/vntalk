import type { Level, Word } from '../types';
import { parseCsv } from './csv';

/** Column headers of vocab/vocab.csv. Columns are found by name, so their order may change. */
export const COLUMNS = {
  topic: 'chủ đề',
  term: 'từ',
  ipa: 'IPA',
  pos: 'loại từ',
  vi: 'nghĩa tiếng Việt',
  def: 'định nghĩa tiếng Anh',
  collocations: 'cụm từ đi kèm',
  exTech: 'câu kỹ thuật',
  exTechVi: 'dịch câu kỹ thuật',
  exWork: 'câu giao tiếp',
  exWorkVi: 'dịch câu giao tiếp',
  level: 'cấp độ',
} as const;

type ColumnKey = keyof typeof COLUMNS;
const REQUIRED: ColumnKey[] = ['topic', 'term', 'vi'];

export interface VocabIssue {
  /** 1-based line number in the CSV (header is line 1). */
  line: number;
  term: string;
  message: string;
}

const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();

export function slugify(term: string): string {
  return term
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Finds the term (or a simple inflection: -s, -es, -ed, -d, -ing, y→ies/ied) in a sentence.
 * Returns the matched text and its position, or null.
 */
export function termRegex(term: string, global = false): RegExp {
  const t = term.toLowerCase();
  const alternatives = [`${escapeRe(t)}(?:s|es|ed|d|ing)?`];
  if (t.endsWith('y')) alternatives.push(`${escapeRe(t.slice(0, -1))}(?:ies|ied)`);
  return new RegExp(`(?<![a-z0-9])(?:${alternatives.join('|')})(?![a-z0-9])`, global ? 'gi' : 'i');
}

export function findTerm(term: string, sentence: string): { index: number; text: string } | null {
  const m = termRegex(term).exec(sentence);
  return m ? { index: m.index, text: m[0] } : null;
}

export function parseVocab(csvText: string): { words: Word[]; issues: VocabIssue[] } {
  const rows = parseCsv(csvText);
  const issues: VocabIssue[] = [];
  const header = rows[0] ?? [];
  const index = {} as Record<ColumnKey, number>;
  for (const key of Object.keys(COLUMNS) as ColumnKey[]) {
    index[key] = header.findIndex((h) => norm(h) === norm(COLUMNS[key]));
  }
  const missing = REQUIRED.filter((k) => index[k] < 0);
  if (missing.length) {
    issues.push({
      line: 1,
      term: '',
      message: `Thiếu cột bắt buộc: ${missing.map((k) => `"${COLUMNS[k]}"`).join(', ')}`,
    });
    return { words: [], issues };
  }

  const words: Word[] = [];
  const seen = new Map<string, number>();
  rows.slice(1).forEach((row, i) => {
    const line = i + 2;
    const get = (k: ColumnKey) => (index[k] >= 0 ? (row[index[k]] ?? '').trim() : '');
    const term = get('term');
    if (!term) return;
    const problem = (message: string) => issues.push({ line, term, message });

    const topic = get('topic') || 'Khác';
    const vi = get('vi');
    if (!vi) problem('Thiếu nghĩa tiếng Việt');

    const levelRaw = get('level');
    let level: Level = 1;
    if (levelRaw === '1' || levelRaw === '2' || levelRaw === '3') level = Number(levelRaw) as Level;
    else if (levelRaw) problem(`Cấp độ "${levelRaw}" không hợp lệ (phải là 1, 2 hoặc 3)`);

    const examples: Word['examples'] = [];
    const tech = get('exTech');
    const work = get('exWork');
    if (tech) examples.push({ en: tech, vi: get('exTechVi'), kind: 'tech' });
    if (work) examples.push({ en: work, vi: get('exWorkVi'), kind: 'work' });
    for (const ex of examples) {
      if (!findTerm(term, ex.en)) problem(`Câu ví dụ không chứa từ "${term}": ${ex.en}`);
    }

    let id = slugify(term) || `word-${line}`;
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    if (count > 0) {
      problem(`Từ bị trùng với một dòng phía trên`);
      id = `${id}-${count + 1}`;
    }

    words.push({
      id,
      topic,
      term,
      ipa: get('ipa'),
      pos: get('pos'),
      vi,
      def: get('def'),
      collocations: get('collocations')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean),
      examples,
      level,
    });
  });
  return { words, issues };
}
