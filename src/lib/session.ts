import type { Progress, Word } from '../types';
import { DAY, dayKey, startOfDay } from './date';
import { todayActivity } from './store';

/** Learned words that are due now, most overdue first. Reviews cover every topic. */
export function dueWords(words: Word[], p: Progress, now: number): Word[] {
  return words
    .filter((w) => {
      const c = p.cards[w.id];
      return c !== undefined && c.due <= now;
    })
    .sort((a, b) => p.cards[a.id]!.due - p.cards[b.id]!.due);
}

/** Words never studied, limited to the chosen topics, easiest first and mixed across topics. */
export function unseenWords(words: Word[], p: Progress): Word[] {
  const topics = p.settings.topics;
  const pool = words.filter((w) => !p.cards[w.id] && (topics.length === 0 || topics.includes(w.topic)));
  const topicOrder = new Map<string, number>();
  // Position of each word among words of the same level and topic, for round-robin mixing.
  const rank = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const w of pool) {
    if (!topicOrder.has(w.topic)) topicOrder.set(w.topic, topicOrder.size);
    const key = `${w.level}|${w.topic}`;
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    rank.set(w.id, n);
  }
  return [...pool].sort(
    (a, b) =>
      a.level - b.level ||
      rank.get(a.id)! - rank.get(b.id)! ||
      topicOrder.get(a.topic)! - topicOrder.get(b.topic)!,
  );
}

/** How many new words may still be introduced today. */
export function newLeftToday(p: Progress, now: number, extra = 0): number {
  return Math.max(0, p.settings.newPerDay + extra - todayActivity(p, now).newCards);
}

/** Interleave new words into reviews: one new word after every two reviews. */
export function interleave(due: string[], fresh: string[]): string[] {
  const out: string[] = [];
  let d = 0;
  let f = 0;
  while (d < due.length || f < fresh.length) {
    for (let k = 0; k < 2 && d < due.length; k++) out.push(due[d++]!);
    if (f < fresh.length) out.push(fresh[f++]!);
  }
  return out;
}

export function buildSession(words: Word[], p: Progress, now: number, extra = 0): string[] {
  const due = dueWords(words, p, now).map((w) => w.id);
  const fresh = unseenWords(words, p)
    .slice(0, newLeftToday(p, now, extra))
    .map((w) => w.id);
  return interleave(due, fresh);
}

/** Consecutive days with any study activity, ending today (or yesterday if nothing yet today). */
export function streak(p: Progress, now: number): number {
  const active = (t: number) => {
    const a = p.activity[dayKey(t)];
    return !!a && a.reviews + a.quiz + a.speak > 0;
  };
  let day = startOfDay(now);
  if (!active(day)) day -= DAY;
  let n = 0;
  // Step back by calendar days; add 12 h before truncating to stay safe across DST changes.
  while (active(day)) {
    n++;
    day = startOfDay(day - DAY + 12 * 3_600_000);
  }
  return n;
}
