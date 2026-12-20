import { describe, expect, it } from 'vitest';
import { toSpeakable } from '../data/spoken';
import { canonicalTokens, scoreAttempt } from './score';

describe('canonicalTokens', () => {
  it('maps how new terms are heard to how they are written', () => {
    const same = (written: string, heard: string) => expect(canonicalTokens(heard)).toEqual(canonicalTokens(written));
    same('U-Boot', 'you boot');
    same('op-amp', 'op amp');
    same('JSON payload', 'jason payload');
    same('LoRa gateway', 'Laura gateway');
    same('check dmesg', 'check d message');
    same('a systemd service', 'a system d service');
    same('the daemon', 'the demon');
    same('AUTOSAR stack', 'auto star stack');
    same('power MOSFET', 'power moss fet');
    same('LIN bus', 'Lynn bus');
    same('the SCADA system', 'the skada system');
  });

  it('maps spoken abbreviations to their written form', () => {
    expect(canonicalTokens('the I squared C bus')).toEqual(['the', 'i2c', 'bus']);
    expect(canonicalTokens('over you art at 115200 baud')).toEqual(['over', 'uart', 'at', '115200', 'baud']);
    expect(canonicalTokens('configure the G P I O')).toEqual(['configure', 'the', 'gpio']);
    expect(canonicalTokens('Wi-Fi and wifi')).toEqual(['wifi', 'and', 'wifi']);
    expect(canonicalTokens('3.6 V.')).toEqual(['3.6', 'v']);
  });
});

describe('scoreAttempt', () => {
  it('gives 100 when every word is heard', () => {
    const r = scoreAttempt('The UART raises an interrupt.', [{ transcript: 'the UART raises an interrupt' }]);
    expect(r.score).toBe(100);
    expect(r.marks.every((m) => m.status === 'ok')).toBe(true);
  });

  it('marks missed words and scores the share heard', () => {
    const r = scoreAttempt('Enable the clock for each peripheral', [{ transcript: 'enable the clock for each paraffin' }]);
    expect(r.score).toBe(83);
    expect(r.marks.find((m) => m.text === 'peripheral')?.status).toBe('miss');
  });

  it('does not penalise numbers and units the recognizer writes differently', () => {
    const r = scoreAttempt('The maximum supply voltage is 3.6 V.', [{ transcript: 'the maximum supply voltage is three point six volts' }]);
    expect(r.score).toBe(100);
    expect(r.marks.find((m) => m.text === '3.6')?.status).toBe('skip');
  });

  it('keeps digits that belong to the term', () => {
    expect(scoreAttempt('I2C', [{ transcript: 'I squared C' }], 'I2C').score).toBe(100);
    expect(scoreAttempt('I2C', [{ transcript: 'I see' }], 'I2C').score).toBe(0);
  });

  it('uses a lower-ranked alternative with a small penalty', () => {
    const r = scoreAttempt('semaphore', [{ transcript: 'cemetery' }, { transcript: 'semaphore' }], 'semaphore');
    expect(r.score).toBe(90);
    expect(r.heard).toBe('semaphore');
  });

  it('tolerates plural differences', () => {
    expect(scoreAttempt('peripherals', [{ transcript: 'peripheral' }]).score).toBe(100);
  });
});

describe('toSpeakable', () => {
  it('rewrites abbreviations for text-to-speech without touching other words', () => {
    expect(toSpeakable('The UART and the I2C bus')).toBe('The you art and the I squared C bus');
    expect(toSpeakable('SPI flash; GPIOs; DISPLAY')).toBe('S P I flash; GPIOs; DISPLAY');
  });
});
