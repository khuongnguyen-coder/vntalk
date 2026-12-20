import { toSpeakable } from '../data/spoken';
import { rankVoices } from './voices';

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

/** English voices, best first (novelty voices such as Albert are left out). */
export function englishVoices(): SpeechSynthesisVoice[] {
  return rankVoices(voices);
}

/** The voice that will be used: the chosen one if available, otherwise the best English voice. */
export function currentVoice(voiceURI = ''): SpeechSynthesisVoice | undefined {
  const en = englishVoices();
  return (voiceURI && en.find((v) => v.voiceURI === voiceURI)) || en[0];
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
    const voice = currentVoice(opts.voiceURI);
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
