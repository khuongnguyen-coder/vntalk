import type { CardState, Grade } from '../types';
import { DAY, MINUTE, addDays, startOfDay } from './date';

/**
 * SM-2 style scheduling, close to what Anki does:
 * - "again" puts the card back into relearning: it is shown again in 10 minutes.
 * - first success: 1 day (easy: 4 days); second: 3/6/8 days for hard/good/easy;
 *   after that the interval grows by the ease factor.
 * Day-based reviews fall due at the start of the target day.
 */

export const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 3650;
export const RELEARN_DELAY = 10 * MINUTE;

export function review(card: CardState | undefined, grade: Grade, now: number): CardState {
  const prev = card ?? { ease: START_EASE, interval: 0, reps: 0, lapses: 0, due: now, last: 0 };
  let { ease, interval, reps, lapses } = prev;

  if (grade === 'again') {
    if (reps > 0) lapses += 1;
    return {
      ease: Math.max(MIN_EASE, ease - 0.2),
      interval: 0,
      reps: 0,
      lapses,
      due: now + RELEARN_DELAY,
      last: now,
    };
  }

  if (reps === 0) {
    interval = grade === 'easy' ? 4 : 1;
  } else if (reps === 1) {
    interval = grade === 'hard' ? 3 : grade === 'good' ? 6 : 8;
  } else {
    const factor = grade === 'hard' ? 1.2 : grade === 'good' ? ease : ease * 1.3;
    // Always move forward by at least one day.
    interval = Math.max(interval + 1, interval * factor);
  }
  if (grade === 'hard') ease -= 0.15;
  if (grade === 'easy') ease += 0.15;

  interval = Math.min(MAX_INTERVAL, Math.round(interval));
  return {
    ease: Math.max(MIN_EASE, Math.round(ease * 100) / 100),
    interval,
    reps: reps + 1,
    lapses,
    due: addDays(startOfDay(now), interval),
    last: now,
  };
}

/** A card the user already knows: skip ahead to a 30-day interval. */
export function knownCard(now: number): CardState {
  return { ease: START_EASE, interval: 30, reps: 3, lapses: 0, due: addDays(startOfDay(now), 30), last: now };
}

export const isDue = (card: CardState, now: number) => card.due <= now;

export type Maturity = 'new' | 'learning' | 'young' | 'mature';

export function maturity(card: CardState | undefined): Maturity {
  if (!card) return 'new';
  if (card.reps === 0 || card.interval < 7) return 'learning';
  if (card.interval < 21) return 'young';
  return 'mature';
}

export const MATURITY_LABEL: Record<Maturity, string> = {
  new: 'Chưa học',
  learning: 'Đang học',
  young: 'Đã nhớ',
  mature: 'Thành thạo',
};

/** Human-readable wait, e.g. "10 phút", "1 ngày", "2,5 tháng". */
export function formatWait(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 60) return `${Math.max(1, minutes)} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 20) return `${hours} giờ`;
  const days = Math.round(ms / (24 * 60 * MINUTE));
  if (days < 30) return `${Math.max(1, days)} ngày`;
  const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
  if (days < 365) return `${fmt(days / 30)} tháng`;
  return `${fmt(days / 365)} năm`;
}

/**
 * When the card comes back, as shown to the learner. Day-based reviews count calendar days
 * ("1 ngày" for tomorrow, even though the card is due at midnight).
 */
export function formatNext(card: CardState, now: number): string {
  if (card.interval === 0) return formatWait(card.due - now);
  const days = Math.max(1, Math.round((startOfDay(card.due) - startOfDay(now)) / DAY));
  return formatWait(days * DAY);
}
