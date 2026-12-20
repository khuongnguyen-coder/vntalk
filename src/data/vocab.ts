import csvText from '../../vocab/vocab.csv?raw';
import { parseVocab } from '../lib/parseVocab';
import type { Word } from '../types';

const parsed = parseVocab(csvText);

export const WORDS: Word[] = parsed.words;
export const VOCAB_ISSUES = parsed.issues;
export const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));
/** Topics in the order they first appear in the CSV. */
export const TOPICS: string[] = [...new Set(WORDS.map((w) => w.topic))];

const TOPIC_ICONS: Record<string, string> = {
  'Vi điều khiển & phần cứng': '🔲',
  'Điện tử cơ bản': '⚡',
  'Giao thức truyền thông': '🔌',
  'Bộ nhớ': '💾',
  'RTOS & hệ điều hành': '⏱️',
  'Lập trình firmware & C': '🧩',
  'Gỡ lỗi & công cụ': '🐞',
  'Mạng & IoT': '📡',
  'Kỹ thuật phần mềm': '🛠️',
  'Giao tiếp công việc': '💬',
  'Linux nhúng & driver': '🐧',
  'Ô tô & công nghiệp': '🚗',
  'Cảm biến, động cơ & nguồn': '⚙️',
};

export const topicIcon = (topic: string) => TOPIC_ICONS[topic] ?? '📘';
