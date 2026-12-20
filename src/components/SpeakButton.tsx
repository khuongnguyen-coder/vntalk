import { useState } from 'react';
import { useProgress } from '../lib/store';
import { speak, ttsSupported } from '../speech/tts';

interface Props {
  text: string;
  label?: string;
  small?: boolean;
  className?: string;
}

/** Plays the model pronunciation of an English word or sentence. */
export function SpeakButton({ text, label, small, className = '' }: Props) {
  const { speechRate, voiceURI } = useProgress().settings;
  const [playing, setPlaying] = useState(false);
  if (!ttsSupported()) return null;
  const play = async () => {
    setPlaying(true);
    await speak(text, { rate: speechRate, voiceURI });
    setPlaying(false);
  };
  return (
    <button
      type="button"
      className={`btn-icon ${small ? 'small' : ''} ${playing ? 'active' : ''} ${className}`}
      onClick={play}
      aria-label={`Nghe phát âm: ${text}`}
      title="Nghe phát âm"
    >
      🔊{label ? <span>{label}</span> : null}
    </button>
  );
}

/** Plays a phrase when tapped (used for collocation chips). */
export function useSpeak() {
  const { speechRate, voiceURI } = useProgress().settings;
  return (text: string) => speak(text, { rate: speechRate, voiceURI });
}
