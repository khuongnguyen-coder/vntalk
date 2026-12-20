/**
 * How abbreviations are said aloud. `say` is what text-to-speech reads; `heard` lists
 * phrases a speech recognizer may return for them, mapped back to the written form
 * when scoring. Spelled-out letters ("g p i o") are merged automatically, so only
 * abbreviations that are read as a word need `heard`.
 */
export const SPOKEN: Record<string, { say: string; heard?: string[] }> = {
  UART: { say: 'you art', heard: ['you art', 'you are t', 'u art'] },
  I2C: { say: 'I squared C', heard: ['i squared c', 'i square c', 'i squared see', 'i two c', 'i 2 c', 'eye squared c'] },
  RTOS: { say: 'are toss', heard: ['are toss', 'r toss', 'our toss', 'artos', 'r tos'] },
  EEPROM: { say: 'E E prom', heard: ['e e prom', 'e prom', 'double e prom', 'eprom', 'ee prom'] },
  JTAG: { say: 'jay tag', heard: ['j tag', 'jay tag', 'jtag'] },
  DAC: { say: 'dack', heard: ['dack', 'dak'] },
  HAL: { say: 'hal', heard: ['hall'] },
  Modbus: { say: 'mod bus', heard: ['mod bus'] },
  'Wi-Fi': { say: 'Wi-Fi', heard: ['wi fi', 'wifi'] },
  GPIO: { say: 'G P I O' },
  SPI: { say: 'S P I' },
  ADC: { say: 'A D C' },
  DMA: { say: 'D M A' },
  PWM: { say: 'P W M' },
  PCB: { say: 'P C B' },
  ESD: { say: 'E S D' },
  CRC: { say: 'C R C' },
  ISR: { say: 'I S R' },
  SWD: { say: 'S W D' },
  MQTT: { say: 'M Q T T' },
  BLE: { say: 'B L E' },
  RSSI: { say: 'R S S I' },
  API: { say: 'A P I' },
  IoT: { say: 'I O T' },
  OTA: { say: 'O T A' },
  CI: { say: 'C I' },
  MCU: { say: 'M C U' },
  LED: { say: 'L E D' },
  LEDs: { say: 'L E Ds' },
  SDA: { say: 'S D A' },
  SCL: { say: 'S C L' },
  ECU: { say: 'E C U' },
  PLC: { say: 'P L C' },
  SDK: { say: 'S D K' },
  TLS: { say: 'T L S' },
  GND: { say: 'ground' },
  VCC: { say: 'V C C' },
  UI: { say: 'U I' },
  SRAM: { say: 'S RAM' },
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sayKeys = Object.keys(SPOKEN).sort((a, b) => b.length - a.length);
const sayRe = new RegExp(`(?<![A-Za-z0-9])(${sayKeys.map(escapeRe).join('|')})(?![A-Za-z0-9])`, 'g');

/** Rewrites abbreviations in a sentence the way an engineer would say them, for text-to-speech. */
export function toSpeakable(text: string): string {
  return text.replace(sayRe, (m) => SPOKEN[m]?.say ?? m);
}

/** [heard phrase, written form] pairs, longest phrase first, all lower-case. */
export const HEARD_ALIASES: [string, string][] = Object.entries(SPOKEN)
  .flatMap(([written, v]) => (v.heard ?? []).map((h) => [h, written.toLowerCase().replace(/-/g, '')] as [string, string]))
  .sort((a, b) => b[0].length - a[0].length);
