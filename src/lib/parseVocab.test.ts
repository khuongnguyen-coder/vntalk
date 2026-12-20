import { describe, expect, it } from 'vitest';
import csvText from '../../vocab/vocab.csv?raw';
import { findTerm, parseVocab, slugify } from './parseVocab';

describe('vocab/vocab.csv', () => {
  const { words, issues } = parseVocab(csvText);

  it('has no data problems', () => {
    // If this fails after editing the CSV, the message lists the line and the problem.
    expect(issues.map((i) => `dòng ${i.line} (${i.term}): ${i.message}`)).toEqual([]);
  });

  it('has about 200 words in 10 topics, each with IPA, meaning and two examples', () => {
    expect(words.length).toBeGreaterThanOrEqual(200);
    expect(new Set(words.map((w) => w.topic)).size).toBe(10);
    for (const w of words) {
      expect(w.ipa, w.term).toMatch(/^\/.+\/$/);
      expect(w.vi, w.term).not.toBe('');
      expect(w.def, w.term).not.toBe('');
      expect(w.examples, w.term).toHaveLength(2);
      expect(w.collocations.length, w.term).toBeGreaterThanOrEqual(2);
    }
  });

  it('has unique ids', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
  });
});

describe('parseVocab', () => {
  const header = 'chủ đề,từ,IPA,loại từ,nghĩa tiếng Việt,định nghĩa tiếng Anh,cụm từ đi kèm,câu kỹ thuật,dịch câu kỹ thuật,câu giao tiếp,dịch câu giao tiếp,cấp độ';

  it('reports missing required columns', () => {
    const { words, issues } = parseVocab('từ,IPA\nstack,/stæk/');
    expect(words).toEqual([]);
    expect(issues[0]!.message).toContain('chủ đề');
  });

  it('reports a bad level, duplicates and examples without the term', () => {
    const csv = [
      header,
      'Bộ nhớ,stack,/stæk/,danh từ,ngăn xếp,def,a; b,The stack grows.,x,Check the stack.,y,5',
      'Bộ nhớ,Stack,/stæk/,danh từ,ngăn xếp,def,a; b,No match here.,x,,,1',
    ].join('\n');
    const { words, issues } = parseVocab(csv);
    expect(words.map((w) => w.id)).toEqual(['stack', 'stack-2']);
    expect(words[0]!.level).toBe(1);
    const messages = issues.map((i) => `${i.line}: ${i.message}`);
    expect(messages).toContain('2: Cấp độ "5" không hợp lệ (phải là 1, 2 hoặc 3)');
    expect(messages).toContain('3: Từ bị trùng với một dòng phía trên');
    expect(messages).toContain('3: Câu ví dụ không chứa từ "Stack": No match here.');
  });

  it('accepts columns in any order', () => {
    const csv = 'nghĩa tiếng Việt,từ,chủ đề\nngắt,interrupt,MCU';
    expect(parseVocab(csv).words[0]).toMatchObject({ term: 'interrupt', vi: 'ngắt', topic: 'MCU' });
  });
});

describe('findTerm', () => {
  it('matches inflections but not parts of other words', () => {
    expect(findTerm('timer', 'All the timers are busy')?.text).toBe('timers');
    expect(findTerm('retry', 'If every device retries')?.text).toBe('retries');
    expect(findTerm('allocate', 'Buffers are allocated at startup')?.text).toBe('allocated');
    expect(findTerm('thread', 'Is this thread-safe?')?.text).toBe('thread');
    expect(findTerm('tick', 'Use tickless idle')).toBeNull();
    expect(findTerm('I2C', 'The I2C bus hangs')?.text).toBe('I2C');
  });
});

describe('slugify', () => {
  it('makes url-safe ids', () => {
    expect(slugify('pull-up resistor')).toBe('pull-up-resistor');
    expect(slugify('I2C')).toBe('i2c');
    expect(slugify('OTA update')).toBe('ota-update');
  });
});
