export type Level = 1 | 2 | 3;

export interface Example {
  en: string;
  vi: string;
  kind: 'tech' | 'work';
}

export interface Word {
  /** Stable id derived from the term; saved progress is keyed by it. */
  id: string;
  topic: string;
  term: string;
  ipa: string;
  pos: string;
  vi: string;
  def: string;
  collocations: string[];
  examples: Example[];
  level: Level;
}

export type Grade = 'again' | 'hard' | 'good' | 'easy';

/** Spaced-repetition state of one word (SM-2 style). */
export interface CardState {
  ease: number;
  /** Days until the next review (0 while relearning). */
  interval: number;
  /** Successful reviews in a row. */
  reps: number;
  lapses: number;
  /** Epoch ms when the card is due again. */
  due: number;
  /** Epoch ms of the last review. */
  last: number;
}

export interface Settings {
  newPerDay: number;
  /** Topics included in daily study; empty means all topics. */
  topics: string[];
  speechRate: number;
  /** Preferred voice; empty means pick an en-US voice automatically. */
  voiceURI: string;
  /** Record the user's voice while scoring so it can be played back. */
  recordWhileScoring: boolean;
}

export interface SpeechStat {
  /** Best score (0–100) when reading the word alone. */
  word?: number;
  /** Best score (0–100) when reading an example sentence. */
  sentence?: number;
  attempts: number;
  last: number;
}

export interface DayActivity {
  reviews: number;
  newCards: number;
  quiz: number;
  speak: number;
}

export interface Progress {
  version: 1;
  cards: Record<string, CardState>;
  quiz: Record<string, { right: number; wrong: number }>;
  speech: Record<string, SpeechStat>;
  /** Keyed by local date YYYY-MM-DD. */
  activity: Record<string, DayActivity>;
  settings: Settings;
}
