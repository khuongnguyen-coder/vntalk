import { useSyncExternalStore } from 'react';
import type { CardState, DayActivity, Grade, Progress, Settings, SpeechStat } from '../types';
import { dayKey } from './date';
import { knownCard, review } from './srs';

/**
 * All learning progress lives in one object saved to localStorage.
 * Components read it with useProgress(); every change goes through the functions below.
 */

const STORAGE_KEY = 'vntalk:progress:v1';

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 10,
  topics: [],
  speechRate: 0.9,
  voiceURI: '',
  recordWhileScoring: true,
};

export function emptyProgress(): Progress {
  return { version: 1, cards: {}, quiz: {}, speech: {}, activity: {}, settings: { ...DEFAULT_SETTINGS } };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates data loaded from storage or an imported file, dropping anything malformed. */
export function normalizeProgress(raw: unknown): Progress {
  if (!isObj(raw) || !isObj(raw.cards)) throw new Error('Tệp không phải dữ liệu tiến độ của VNTalk');
  const p = emptyProgress();

  for (const [id, c] of Object.entries(raw.cards)) {
    if (isObj(c) && isNum(c.ease) && isNum(c.interval) && isNum(c.reps) && isNum(c.due)) {
      p.cards[id] = {
        ease: c.ease,
        interval: c.interval,
        reps: c.reps,
        lapses: isNum(c.lapses) ? c.lapses : 0,
        due: c.due,
        last: isNum(c.last) ? c.last : 0,
      };
    }
  }
  if (isObj(raw.quiz)) {
    for (const [id, q] of Object.entries(raw.quiz)) {
      if (isObj(q) && isNum(q.right) && isNum(q.wrong)) p.quiz[id] = { right: q.right, wrong: q.wrong };
    }
  }
  if (isObj(raw.speech)) {
    for (const [id, s] of Object.entries(raw.speech)) {
      if (!isObj(s)) continue;
      const stat: SpeechStat = { attempts: isNum(s.attempts) ? s.attempts : 0, last: isNum(s.last) ? s.last : 0 };
      if (isNum(s.word)) stat.word = s.word;
      if (isNum(s.sentence)) stat.sentence = s.sentence;
      p.speech[id] = stat;
    }
  }
  if (isObj(raw.activity)) {
    for (const [day, a] of Object.entries(raw.activity)) {
      if (!isObj(a)) continue;
      p.activity[day] = {
        reviews: isNum(a.reviews) ? a.reviews : 0,
        newCards: isNum(a.newCards) ? a.newCards : 0,
        quiz: isNum(a.quiz) ? a.quiz : 0,
        speak: isNum(a.speak) ? a.speak : 0,
      };
    }
  }
  if (isObj(raw.settings)) {
    const s = raw.settings;
    if (isNum(s.newPerDay) && s.newPerDay >= 0) p.settings.newPerDay = Math.round(s.newPerDay);
    if (Array.isArray(s.topics)) p.settings.topics = s.topics.filter((t): t is string => typeof t === 'string');
    if (isNum(s.speechRate)) p.settings.speechRate = Math.min(1.5, Math.max(0.5, s.speechRate));
    if (typeof s.voiceURI === 'string') p.settings.voiceURI = s.voiceURI;
    if (typeof s.recordWhileScoring === 'boolean') p.settings.recordWhileScoring = s.recordWhileScoring;
  }
  return p;
}

function load(): Progress {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? normalizeProgress(JSON.parse(saved)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

let state: Progress = typeof localStorage === 'undefined' ? emptyProgress() : load();
const listeners = new Set<() => void>();

function commit(next: Progress) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable (e.g. tests): keep working in memory.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const getProgress = () => state;
export const useProgress = (): Progress => useSyncExternalStore(subscribe, getProgress, getProgress);

const EMPTY_DAY: DayActivity = { reviews: 0, newCards: 0, quiz: 0, speak: 0 };

function bump(activity: Progress['activity'], now: number, field: keyof DayActivity): Progress['activity'] {
  const key = dayKey(now);
  const day = activity[key] ?? EMPTY_DAY;
  return { ...activity, [key]: { ...day, [field]: day[field] + 1 } };
}

export function todayActivity(p: Progress, now: number): DayActivity {
  return p.activity[dayKey(now)] ?? EMPTY_DAY;
}

export function gradeCard(id: string, grade: Grade, now = Date.now()): CardState {
  const prev = state.cards[id];
  const next = review(prev, grade, now);
  let activity = bump(state.activity, now, 'reviews');
  if (!prev) activity = bump(activity, now, 'newCards');
  commit({ ...state, cards: { ...state.cards, [id]: next }, activity });
  return next;
}

export function markKnown(id: string, now = Date.now()) {
  commit({ ...state, cards: { ...state.cards, [id]: knownCard(now) } });
}

export function forgetCard(id: string) {
  const cards = { ...state.cards };
  delete cards[id];
  commit({ ...state, cards });
}

export function recordQuiz(id: string, correct: boolean, now = Date.now()) {
  const q = state.quiz[id] ?? { right: 0, wrong: 0 };
  commit({
    ...state,
    quiz: { ...state.quiz, [id]: correct ? { ...q, right: q.right + 1 } : { ...q, wrong: q.wrong + 1 } },
    activity: bump(state.activity, now, 'quiz'),
  });
}

export function recordSpeech(id: string, kind: 'word' | 'sentence', score: number, now = Date.now()) {
  const s: SpeechStat = state.speech[id] ?? { attempts: 0, last: 0 };
  const best = Math.max(s[kind] ?? 0, score);
  commit({
    ...state,
    speech: { ...state.speech, [id]: { ...s, [kind]: best, attempts: s.attempts + 1, last: now } },
    activity: bump(state.activity, now, 'speak'),
  });
}

export function updateSettings(patch: Partial<Settings>) {
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function exportProgress(): string {
  return JSON.stringify({ app: 'vntalk', exportedAt: new Date().toISOString(), ...state }, null, 2);
}

/** Reads an exported progress file. Throws a readable error if the file is invalid. */
export function parseProgressFile(text: string): Progress {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Tệp không phải JSON hợp lệ');
  }
  return normalizeProgress(raw);
}

/** Replaces all progress with an exported file (text or already parsed). Throws if the file is invalid. */
export function importProgress(data: string | Progress) {
  commit(typeof data === 'string' ? parseProgressFile(data) : data);
}

export function resetProgress() {
  commit({ ...emptyProgress(), settings: state.settings });
}

/** Test helper. */
export function __setProgress(p: Progress) {
  commit(p);
}
