import { toSpeakable } from '../data/spoken';

/** Text-to-speech with the browser's built-in voices. */

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

let voices: SpeechSynthesisVoice[] = [];
const voiceListeners = new Set<() => void>();

function loadVoices() {
  if (!ttsSupported()) return;
  voices = window.speechSynthesis.getVoices();
  voiceListeners.forEach((l) => l());
}

if (ttsSupported()) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

export function onVoicesChanged(listener: () => void): () => void {
  voiceListeners.add(listener);
  return () => voiceListeners.delete(listener);
}

export function englishVoices(): SpeechSynthesisVoice[] {
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => Number(b.lang === 'en-US') - Number(a.lang === 'en-US') || a.name.localeCompare(b.name));
}

function pickVoice(voiceURI: string): SpeechSynthesisVoice | undefined {
  const en = englishVoices();
  return (
    en.find((v) => v.voiceURI === voiceURI) ??
    en.find((v) => v.lang === 'en-US' && v.localService) ??
    en.find((v) => v.lang === 'en-US') ??
    en[0]
  );
}

export interface SpeakOptions {
  rate?: number;
  voiceURI?: string;
}

/** Reads English text aloud. Resolves when speech ends (or fails). */
export function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (!ttsSupported()) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(toSpeakable(text));
    u.lang = 'en-US';
    const voice = pickVoice(opts.voiceURI ?? '');
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 0.9;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}
