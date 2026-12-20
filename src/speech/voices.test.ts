import { describe, expect, it } from 'vitest';
import { isNoveltyVoice, rankVoices, type VoiceInfo } from './voices';

const v = (name: string, lang: string, voiceURI = name, localService = true): VoiceInfo => ({ name, lang, voiceURI, localService });

describe('rankVoices', () => {
  it('never auto-picks Albert or other novelty voices on iPhone', () => {
    const ios = [
      v('Albert', 'en-US', 'com.apple.speech.synthesis.voice.Albert'),
      v('Bad News', 'en-US', 'com.apple.speech.synthesis.voice.BadNews'),
      v('Bubbles', 'en-US', 'com.apple.speech.synthesis.voice.Bubbles'),
      v('Fred', 'en-US', 'com.apple.speech.synthesis.voice.Fred'),
      v('Grandpa (English (US))', 'en-US', 'com.apple.eloquence.en-US.Grandpa'),
      v('Daniel', 'en-GB', 'com.apple.voice.compact.en-GB.Daniel'),
      v('Linh', 'vi-VN', 'com.apple.voice.compact.vi-VN.Linh'),
      v('Samantha', 'en-US', 'com.apple.voice.compact.en-US.Samantha'),
      v('Zarvox', 'en-US', 'com.apple.speech.synthesis.voice.Zarvox'),
    ];
    const ranked = rankVoices(ios).map((x) => x.name);
    expect(ranked[0]).toBe('Samantha');
    expect(ranked).toEqual(['Samantha', 'Daniel']);
  });

  it('prefers downloaded premium / enhanced voices', () => {
    const ios = [
      v('Samantha', 'en-US', 'com.apple.voice.compact.en-US.Samantha'),
      v('Samantha (Enhanced)', 'en-US', 'com.apple.voice.enhanced.en-US.Samantha'),
      v('Ava (Premium)', 'en-US', 'com.apple.voice.premium.en-US.Ava'),
    ];
    expect(rankVoices(ios).map((x) => x.name)).toEqual(['Ava (Premium)', 'Samantha (Enhanced)', 'Samantha']);
  });

  it('prefers Google / Natural voices on desktop browsers and en-US on Android', () => {
    const chrome = [v('Microsoft David - English (United States)', 'en-US'), v('Google UK English Female', 'en-GB', 'Google UK English Female', false), v('Google US English', 'en-US', 'Google US English', false)];
    expect(rankVoices(chrome)[0]!.name).toBe('Google US English');
    const edge = [v('Microsoft David - English (United States)', 'en-US'), v('Microsoft Aria Online (Natural) - English (United States)', 'en-US')];
    expect(rankVoices(edge)[0]!.name).toContain('Aria');
    const android = [v('English United Kingdom', 'en_GB'), v('English United States', 'en_US'), v('Tiếng Việt', 'vi_VN')];
    expect(rankVoices(android).map((x) => x.name)).toEqual(['English United States', 'English United Kingdom']);
  });

  it('falls back to novelty voices only when nothing else exists', () => {
    expect(rankVoices([v('Albert', 'en-US')]).map((x) => x.name)).toEqual(['Albert']);
    expect(isNoveltyVoice(v('Eddy (English (US))', 'en-US', 'com.apple.eloquence.en-US.Eddy'))).toBe(true);
    expect(isNoveltyVoice(v('Samantha', 'en-US'))).toBe(false);
  });
});
