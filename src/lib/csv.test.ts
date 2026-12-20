import { describe, expect, it } from 'vitest';
import { detectDelimiter, parseCsv } from './csv';

describe('parseCsv', () => {
  it('parses quoted fields, escaped quotes and CRLF', () => {
    const text = '\ufeffa,b,c\r\n1,"x, y","say ""hi"""\r\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x, y', 'say "hi"'],
    ]);
  });

  it('keeps newlines inside quoted fields and skips blank lines', () => {
    expect(parseCsv('a,b\n"line1\nline2",2\n\n')).toEqual([
      ['a', 'b'],
      ['line1\nline2', '2'],
    ]);
  });

  it('detects semicolon CSV saved by Excel in Vietnamese locale', () => {
    const text = 'chủ đề;từ;nghĩa\nBộ nhớ;"stack; heap";ngăn xếp';
    expect(detectDelimiter(text)).toBe(';');
    expect(parseCsv(text)[1]).toEqual(['Bộ nhớ', 'stack; heap', 'ngăn xếp']);
  });

  it('handles a last line without newline', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});
