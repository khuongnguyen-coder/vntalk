import { describe, expect, it } from 'vitest';
import type { Progress, Word } from '../types';
import { DAY, MINUTE, addDays, dayKey, startOfDay } from './date';
import { buildSession, interleave, newLeftToday, streak, unseenWords } from './session';
import { RELEARN_DELAY, formatNext, formatWait, knownCard, maturity, review } from './srs';
import { emptyProgress } from './store';

const NOW = new Date(2026, 11, 20, 9, 30).getTime();

describe('review (SM-2)', () => {
  it('schedules a new card 1 day ahead for good, 4 days for easy', () => {
    expect(review(undefined, 'good', NOW)).toMatchObject({ interval: 1, reps: 1, due: addDays(startOfDay(NOW), 1) });
    expect(review(undefined, 'easy', NOW).interval).toBe(4);
  });

  it('grows intervals with successive good answers', () => {
    let c = review(undefined, 'good', NOW);
    c = review(c, 'good', NOW + DAY);
    expect(c.interval).toBe(6);
    c = review(c, 'good', NOW + 7 * DAY);
    expect(c.interval).toBe(15); // 6 * 2.5
    expect(maturity(c)).toBe('young');
  });

  it('sends a failed card back to relearning in 10 minutes and lowers ease', () => {
    let c = review(undefined, 'good', NOW);
    c = review(c, 'good', NOW + DAY);
    const failed = review(c, 'again', NOW + 7 * DAY);
    expect(failed).toMatchObject({ interval: 0, reps: 0, lapses: 1, due: NOW + 7 * DAY + RELEARN_DELAY });
    expect(failed.ease).toBeCloseTo(2.3);
    expect(maturity(failed)).toBe('learning');
  });

  it('never lets ease drop below 1.3 and hard still moves forward', () => {
    let c = review(undefined, 'good', NOW);
    for (let i = 0; i < 20; i++) c = review(c, 'hard', NOW);
    expect(c.ease).toBe(1.3);
    const before = c.interval;
    expect(review(c, 'hard', NOW).interval).toBeGreaterThan(before);
  });

  it('marks known words as mature', () => {
    expect(maturity(knownCard(NOW))).toBe('mature');
  });
});

describe('formatNext', () => {
  it('counts calendar days for day-based reviews, minutes when relearning', () => {
    const evening = new Date(2026, 0, 10, 21, 30).getTime();
    expect(formatNext(review(undefined, 'good', evening), evening)).toBe('1 ngày');
    expect(formatNext(review(undefined, 'easy', evening), evening)).toBe('4 ngày');
    expect(formatNext(review(undefined, 'again', evening), evening)).toBe('10 phút');
    expect(formatNext(knownCard(evening), evening)).toBe('1 tháng');
  });
});

describe('formatWait', () => {
  it('formats in Vietnamese', () => {
    expect(formatWait(10 * MINUTE)).toBe('10 phút');
    expect(formatWait(DAY)).toBe('1 ngày');
    expect(formatWait(45 * DAY)).toBe('1,5 tháng');
    expect(formatWait(400 * DAY)).toBe('1,1 năm');
  });
});

const word = (id: string, topic: string, level: 1 | 2 | 3 = 1): Word => ({
  id, topic, term: id, ipa: '', pos: '', vi: id, def: '', collocations: [], examples: [], level,
});

describe('session', () => {
  const words = [word('a1', 'A'), word('a2', 'A', 2), word('a3', 'A'), word('b1', 'B'), word('b2', 'B')];

  it('orders new words by level and mixes topics', () => {
    expect(unseenWords(words, emptyProgress()).map((w) => w.id)).toEqual(['a1', 'b1', 'a3', 'b2', 'a2']);
  });

  it('respects the topic filter for new words', () => {
    const p = emptyProgress();
    p.settings.topics = ['B'];
    expect(unseenWords(words, p).map((w) => w.id)).toEqual(['b1', 'b2']);
  });

  it('limits new words per day, counting ones already introduced', () => {
    const p: Progress = emptyProgress();
    p.settings.newPerDay = 3;
    p.activity[dayKey(NOW)] = { reviews: 2, newCards: 2, quiz: 0, speak: 0 };
    expect(newLeftToday(p, NOW)).toBe(1);
    expect(newLeftToday(p, NOW, 5)).toBe(6);
  });

  it('puts due reviews first and interleaves new words', () => {
    const p = emptyProgress();
    p.settings.newPerDay = 2;
    p.cards.a3 = { ...review(undefined, 'good', NOW - 3 * DAY) };
    p.cards.b2 = { ...review(undefined, 'good', NOW - 2 * DAY) };
    expect(buildSession(words, p, NOW)).toEqual(['a3', 'b2', 'a1', 'b1']);
    expect(interleave(['r1', 'r2', 'r3'], ['n1', 'n2'])).toEqual(['r1', 'r2', 'n1', 'r3', 'n2']);
  });

  it('counts the study streak', () => {
    const p = emptyProgress();
    const day = (n: number) => dayKey(addDays(NOW, -n));
    p.activity[day(1)] = { reviews: 3, newCards: 0, quiz: 0, speak: 0 };
    p.activity[day(2)] = { reviews: 0, newCards: 0, quiz: 4, speak: 0 };
    p.activity[day(4)] = { reviews: 1, newCards: 0, quiz: 0, speak: 0 };
    expect(streak(p, NOW)).toBe(2); // nothing yet today: count from yesterday
    p.activity[day(0)] = { reviews: 0, newCards: 0, quiz: 0, speak: 1 };
    expect(streak(p, NOW)).toBe(3);
  });
});
