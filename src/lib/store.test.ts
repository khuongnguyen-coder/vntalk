import { beforeEach, describe, expect, it } from 'vitest';
import {
  __setProgress,
  emptyProgress,
  exportProgress,
  getProgress,
  gradeCard,
  importProgress,
  parseProgressFile,
  recordQuiz,
  recordSpeech,
  resetProgress,
  updateSettings,
} from './store';

const NOW = new Date(2026, 5, 1, 9, 0).getTime();

describe('progress store', () => {
  beforeEach(() => __setProgress(emptyProgress()));

  it('counts reviews and new cards per day', () => {
    gradeCard('uart', 'good', NOW);
    gradeCard('uart', 'good', NOW + 1000);
    gradeCard('spi', 'again', NOW);
    const day = Object.values(getProgress().activity)[0]!;
    expect(day).toMatchObject({ reviews: 3, newCards: 2 });
  });

  it('keeps the best pronunciation score', () => {
    recordSpeech('uart', 'word', 80, NOW);
    recordSpeech('uart', 'word', 40, NOW);
    recordSpeech('uart', 'sentence', 65, NOW);
    expect(getProgress().speech.uart).toMatchObject({ word: 80, sentence: 65, attempts: 3 });
  });

  it('round-trips an export file', () => {
    gradeCard('uart', 'good', NOW);
    recordQuiz('uart', true, NOW);
    updateSettings({ newPerDay: 15 });
    const file = exportProgress();
    resetProgress();
    expect(getProgress().cards).toEqual({});
    expect(getProgress().settings.newPerDay).toBe(15); // reset keeps settings
    __setProgress(emptyProgress());
    importProgress(file);
    expect(Object.keys(getProgress().cards)).toEqual(['uart']);
    expect(getProgress().quiz.uart).toEqual({ right: 1, wrong: 0 });
    expect(getProgress().settings.newPerDay).toBe(15);
  });

  it('rejects files that are not VNTalk progress', () => {
    expect(() => parseProgressFile('not json')).toThrow('JSON');
    expect(() => parseProgressFile('{"foo":1}')).toThrow('VNTalk');
    expect(() => parseProgressFile('[]')).toThrow('VNTalk');
  });

  it('drops malformed entries instead of failing', () => {
    const p = parseProgressFile(
      JSON.stringify({ cards: { ok: { ease: 2.5, interval: 1, reps: 1, due: NOW }, bad: { ease: 'x' } }, settings: { speechRate: 9 } }),
    );
    expect(Object.keys(p.cards)).toEqual(['ok']);
    expect(p.settings.speechRate).toBe(1.5);
  });
});
