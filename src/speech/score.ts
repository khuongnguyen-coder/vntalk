import { HEARD_ALIASES } from '../data/spoken';

/**
 * Scores what the speech recognizer heard against the text the user meant to read.
 * This measures whether each word was understood, not how each sound was pronounced.
 */

export type MarkStatus = 'ok' | 'miss' | 'skip';

export interface WordMark {
  /** The word as written in the target text (with punctuation). */
  text: string;
  status: MarkStatus;
}

export interface ScoreResult {
  /** 0–100. */
  score: number;
  marks: WordMark[];
  /** The recognizer transcript that gave the best score. */
  heard: string;
}

export interface Alternative {
  transcript: string;
  confidence?: number;
}

const UNITS = new Set(['v', 'mv', 'a', 'ma', 'ua', 'µa', 'mhz', 'khz', 'hz', 'kb', 'mb', 'ms', 'nf', 'uh', 'µh', 'mbps', 'dbm', 'c', 'ohm', 'k']);

/** Lower-cases, maps spoken forms of abbreviations to their written form and merges spelled letters. */
export function canonicalTokens(text: string): string[] {
  let s = ` ${text.normalize('NFC').toLowerCase().replace(/[‐-―-]/g, ' ').replace(/[’]/g, "'")} `;
  s = s.replace(/[^a-z0-9µ.' ]+/g, ' ').replace(/(?<![0-9])\.|\.(?![0-9])/g, ' ');
  for (const [heard, written] of HEARD_ALIASES) {
    s = s.replace(new RegExp(` ${heard} `, 'g'), ` ${written} `);
  }
  const raw = s.split(/\s+/).filter(Boolean).map((t) => t.replace(/^'+|'+$/g, ''));
  // "g p i o" -> "gpio": merge runs of two or more single letters.
  const out: string[] = [];
  let letters = '';
  const flush = () => {
    if (letters) out.push(letters);
    letters = '';
  };
  for (const t of raw) {
    if (/^[a-z]$/.test(t)) letters += t;
    else {
      flush();
      if (t) out.push(t);
    }
  }
  flush();
  return out;
}

const singular = (t: string) => t.replace(/(?<=..)(es|s)$/, '');
const same = (a: string, b: string) => a === b || singular(a) === singular(b);

interface TargetToken {
  norm: string;
  display: number;
  optional: boolean;
}

function targetTokens(target: string, term?: string): { display: string[]; tokens: TargetToken[] } {
  const display = target.split(/\s+/).filter(Boolean);
  const termTokens = new Set(term ? canonicalTokens(term) : []);
  const tokens: TargetToken[] = [];
  let prevNumeric = false;
  display.forEach((d, i) => {
    for (const norm of canonicalTokens(d)) {
      const numeric = /[0-9]/.test(norm) && !termTokens.has(norm);
      const unit = prevNumeric && UNITS.has(norm);
      tokens.push({ norm, display: i, optional: numeric || unit });
      prevNumeric = numeric;
    }
  });
  return { display, tokens };
}

/** Longest common subsequence; returns which target tokens were matched. */
function align(target: TargetToken[], heard: string[]): boolean[] {
  const n = target.length;
  const m = heard.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = same(target[i]!.norm, heard[j]!) ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const matched = new Array<boolean>(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(target[i]!.norm, heard[j]!)) {
      matched[i] = true;
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  return matched;
}

const RANK_FACTOR = [1, 0.9, 0.85, 0.8, 0.75];

export function scoreAttempt(target: string, alternatives: Alternative[], term?: string): ScoreResult {
  const { display, tokens } = targetTokens(target, term);
  const required = tokens.filter((t) => !t.optional).length;
  let best: ScoreResult = {
    score: 0,
    marks: display.map((text) => ({ text, status: 'miss' as MarkStatus })),
    heard: alternatives[0]?.transcript ?? '',
  };
  let bestValue = -1;

  alternatives.slice(0, RANK_FACTOR.length).forEach((alt, rank) => {
    const heard = canonicalTokens(alt.transcript);
    const matched = align(tokens, heard);
    const hits = tokens.filter((t, i) => matched[i] && !t.optional).length;
    const raw = required === 0 ? (heard.length ? 100 : 0) : (100 * hits) / required;
    const value = raw * RANK_FACTOR[rank]!;
    if (value <= bestValue) return;
    bestValue = value;
    const marks: WordMark[] = display.map((text, d) => {
      const own = tokens.map((t, i) => ({ t, ok: matched[i] })).filter((x) => x.t.display === d);
      let status: MarkStatus = 'ok';
      if (own.length === 0 || own.every((x) => x.t.optional && !x.ok)) status = 'skip';
      else if (own.some((x) => !x.t.optional && !x.ok)) status = 'miss';
      return { text, status };
    });
    best = { score: Math.round(value), marks, heard: alt.transcript };
  });
  return best;
}

export function scoreLabel(score: number): { label: string; tone: 'good' | 'ok' | 'bad' } {
  if (score >= 85) return { label: 'Tốt lắm', tone: 'good' };
  if (score >= 60) return { label: 'Khá', tone: 'ok' };
  return { label: 'Cần luyện thêm', tone: 'bad' };
}
