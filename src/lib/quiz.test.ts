import { describe, expect, it } from 'vitest';
import { WORDS } from '../data/vocab';
import { checkTyped, levenshtein, makeQuiz, normalizeAnswer, type Question } from './quiz';

// Deterministic pseudo-random numbers.
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe('makeQuiz', () => {
  it('builds multiple-choice questions with 4 distinct options including the answer', () => {
    const qs = makeQuiz(WORDS, WORDS, 'en-vi', 30, seeded(1));
    expect(qs).toHaveLength(30);
    for (const q of qs) {
      expect(q.choices).toHaveLength(4);
      expect(q.choices).toContain(q.answer);
      expect(new Set(q.choices!.map((c) => c.toLowerCase())).size).toBe(4);
    }
  });

  it('blanks the term in cloze sentences', () => {
    for (const q of makeQuiz(WORDS, WORDS, 'cloze', WORDS.length, seeded(2))) {
      expect(q.kind).toBe('cloze');
      expect(q.prompt).toContain('____');
      expect(q.prompt.toLowerCase().split(/[^a-z0-9]+/)).not.toContain(q.answer.toLowerCase());
      expect(q.hint).toBeTruthy();
    }
  });

  it('hides the term inside definitions', () => {
    for (const q of makeQuiz(WORDS, WORDS, 'def-term', WORDS.length, seeded(3))) {
      expect(q.prompt.toLowerCase().split(/[^a-z0-9]+/)).not.toContain(q.answer.toLowerCase());
    }
  });

  it('mixes question kinds', () => {
    const kinds = new Set(makeQuiz(WORDS, WORDS, 'mixed', 60, seeded(4)).map((q) => q.kind));
    expect(kinds.size).toBe(5);
  });
});

describe('typed answers', () => {
  const q: Question = { kind: 'cloze', word: WORDS[0]!, prompt: '', answer: 'timers', accept: ['timer'] };

  it('accepts the inflected form or the base term, ignoring case and hyphens', () => {
    expect(checkTyped(q, ' Timers ')).toBe('correct');
    expect(checkTyped(q, 'timer')).toBe('correct');
    expect(normalizeAnswer('Pull-Up  Resistor')).toBe('pull up resistor');
  });

  it('flags one-letter typos as close', () => {
    expect(checkTyped(q, 'timmers')).toBe('close');
    expect(checkTyped(q, 'clock')).toBe('wrong');
    expect(checkTyped(q, '')).toBe('wrong');
    expect(levenshtein('kitten', 'sitting')).toBe(3);
  });
});
