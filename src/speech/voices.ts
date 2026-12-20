/**
 * Picks a clear English voice from what the device offers.
 * Apple devices list novelty voices (Albert, Bubbles, Zarvox, …) and robotic Eloquence voices
 * (Grandpa, Eddy, …) next to the good ones; sorted by name, Albert comes first. Those are dropped,
 * and higher-quality voices are ranked first.
 */

export interface VoiceInfo {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
  default?: boolean;
}

const NOVELTY = new Set([
  // Apple novelty / old MacinTalk voices
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'good news', 'hysterical',
  'jester', 'junior', 'kathy', 'organ', 'pipe organ', 'princess', 'ralph', 'superstar', 'trinoids', 'whisper',
  'wobble', 'zarvox', 'fred', 'agnes', 'bruce', 'vicki', 'victoria',
  // Apple Eloquence voices (robotic)
  'eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley',
]);

/** Natural-sounding standard voices on Apple devices. */
const KNOWN_GOOD = /^(samantha|alex|ava|allison|susan|zoe|evan|nathan|tom|nicky|aaron|joelle|noelle|daniel|karen|moira|serena|kate|oliver)$/;

const normLang = (lang: string) => lang.replace('_', '-').toLowerCase();

/** "Samantha (Enhanced)" → "samantha", "Eddy (English (US))" → "eddy". */
const baseName = (name: string) =>
  name
    .replace(/\s*\(.*$/, '')
    .replace(/^(microsoft|google|apple)\s+/i, '')
    .trim()
    .toLowerCase();

export function isNoveltyVoice(v: VoiceInfo): boolean {
  return /eloquence/i.test(v.voiceURI) || NOVELTY.has(baseName(v.name));
}

export function voiceScore(v: VoiceInfo): number {
  const lang = normLang(v.lang);
  const id = `${v.name} ${v.voiceURI}`.toLowerCase();
  let score = lang === 'en-us' ? 20 : lang === 'en-gb' ? 10 : 0;
  if (id.includes('premium')) score += 50;
  else if (id.includes('enhanced') || id.includes('natural')) score += 40;
  else if (id.startsWith('google')) score += 30; // Chrome's online voices
  if (KNOWN_GOOD.test(baseName(v.name))) score += 15;
  if (v.default) score += 2;
  return score;
}

/** English voices, best first, without novelty voices (unless nothing else exists). */
export function rankVoices<T extends VoiceInfo>(voices: readonly T[]): T[] {
  const en = voices.filter((v) => normLang(v.lang).startsWith('en'));
  const clean = en.filter((v) => !isNoveltyVoice(v));
  return (clean.length ? clean : en).sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
}
