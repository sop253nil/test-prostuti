import { CHAPTERS, MCQS, SUBJECTS, chapterById, type Cq, type Difficulty, type Mcq } from "./bank";

export type Mode = "practice" | "exam";
export type McqConfig = {
  subjectId: string;
  /** null = the whole subject */
  chapterIds: string[] | null;
  count: number;
  difficulty: Difficulty | "all";
  mode: Mode;
};

/** A question ready to show: options are shuffled and `answer` points at the right one. */
export type QuizQuestion = {
  id: string;
  subjectId: string;
  chapterId: string;
  difficulty: Difficulty;
  q: string;
  options: string[];
  answer: number;
  explain: string;
  /** Subject or chapter name shown under the question (questions from the Question Bank carry their subject here). */
  topic?: string;
};

/** Any MCQ the engine can build a paper from: the built-in starter bank or a row of the Question Bank. */
export type PoolMcq = {
  id: string;
  subjectId: string;
  chapterId: string;
  q: string;
  options: readonly string[];
  answer: number;
  explain: string;
  difficulty: Difficulty;
  topic?: string;
};

/** Small seeded generator so model and live tests give everybody the same paper. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function matchingQuestions<T extends PoolMcq = Mcq>(config: Pick<McqConfig, "subjectId" | "chapterIds" | "difficulty">, bank: readonly T[] = MCQS as unknown as readonly T[]): T[] {
  return bank.filter(
    (question) =>
      question.subjectId === config.subjectId &&
      (config.chapterIds === null || config.chapterIds.includes(question.chapterId)) &&
      (config.difficulty === "all" || question.difficulty === config.difficulty),
  );
}

export function prepare(question: PoolMcq, random: () => number = Math.random): QuizQuestion {
  const order = shuffle(question.options.map((_, index) => index), random);
  return {
    id: question.id,
    subjectId: question.subjectId,
    chapterId: question.chapterId,
    difficulty: question.difficulty,
    q: question.q,
    options: order.map((index) => question.options[index] as string),
    answer: order.indexOf(question.answer),
    explain: question.explain,
    ...(question.topic ? { topic: question.topic } : {}),
  };
}

export function buildQuiz(pool: readonly PoolMcq[], count: number, random: () => number = Math.random): QuizQuestion[] {
  return shuffle(pool, random).slice(0, Math.max(0, count)).map((question) => prepare(question, random));
}

/** A paper that mixes subjects evenly, used by model and live tests. */
export function buildMixedPaper(subjectIds: string[], count: number, seed: number, bank: readonly PoolMcq[] = MCQS): QuizQuestion[] {
  const random = seededRandom(seed);
  // Sorted by id first, so everybody who sits the same test gets the same paper whatever order the rows arrive in.
  const ordered = [...bank].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const queues = subjectIds.map((id) => shuffle(ordered.filter((question) => question.subjectId === id), random));
  const picked: PoolMcq[] = [];
  for (let round = 0; picked.length < count && queues.some((queue) => queue.length > round); round++) {
    for (const queue of queues) {
      const next = queue[round];
      if (next && picked.length < count) picked.push(next);
    }
  }
  return shuffle(picked, random).map((question) => prepare(question, random));
}

export type Answers = (number | null)[];
export type Summary = {
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  percent: number;
  byChapter: { chapterId: string; name: string; correct: number; total: number }[];
};

export function summarize(questions: readonly QuizQuestion[], answers: Answers): Summary {
  let correct = 0;
  let wrong = 0;
  const chapters = new Map<string, { correct: number; total: number }>();
  const names = new Map<string, string>();
  questions.forEach((question, index) => {
    if (question.topic) names.set(question.chapterId, question.topic);
    const given = answers[index] ?? null;
    const entry = chapters.get(question.chapterId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (given === null) {
      /* skipped */
    } else if (given === question.answer) {
      correct += 1;
      entry.correct += 1;
    } else wrong += 1;
    chapters.set(question.chapterId, entry);
  });
  const total = questions.length;
  return {
    total,
    correct,
    wrong,
    skipped: total - correct - wrong,
    percent: total ? Math.round((correct / total) * 100) : 0,
    byChapter: [...chapters].map(([chapterId, value]) => ({ chapterId, name: names.get(chapterId) || chapterById(chapterId)?.name || "", ...value })),
  };
}

export function verdict(percent: number): { title: string; text: string } {
  if (percent >= 90) return { title: "অসাধারণ!", text: "দারুণ প্রস্তুতি—এই ধারাটা ধরে রাখো।" };
  if (percent >= 70) return { title: "খুব ভালো!", text: "আর একটু অনুশীলনেই শতভাগের কাছাকাছি পৌঁছে যাবে।" };
  if (percent >= 50) return { title: "ভালো চেষ্টা", text: "ভুল উত্তরগুলোর ব্যাখ্যা দেখে নিয়ে আবার চেষ্টা করো।" };
  return { title: "চালিয়ে যাও", text: "প্র্যাকটিস মোডে ব্যাখ্যা পড়ে পড়ে এগোলে ফল বদলাবে।" };
}

/** Exam time: one minute per question. */
export const examSeconds = (count: number) => count * 60;

export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------- Model and live tests ---------- */

export type ModelTest = { id: string; title: string; note: string; subjectIds: string[]; count: number; minutes: number };
export const MODEL_TESTS: ModelTest[] = [
  { id: "mix-1", title: "মিশ্র মডেল টেস্ট ১", note: "চার বিষয় মিলিয়ে পূর্ণাঙ্গ অনুশীলন", subjectIds: SUBJECTS.map((s) => s.id), count: 20, minutes: 20 },
  { id: "mix-2", title: "মিশ্র মডেল টেস্ট ২", note: "আরেকটি ভিন্ন প্রশ্নসেট, একই মান", subjectIds: SUBJECTS.map((s) => s.id), count: 20, minutes: 20 },
  { id: "science", title: "বিজ্ঞান মডেল টেস্ট", note: "পদার্থবিজ্ঞান ও রসায়ন", subjectIds: ["physics", "chemistry"], count: 16, minutes: 16 },
  { id: "ict-math", title: "আইসিটি ও গণিত মডেল টেস্ট", note: "তথ্যপ্রযুক্তি ও গণিতের ঝালাই", subjectIds: ["ict", "math"], count: 16, minutes: 16 },
];

export type LiveSchedule = { id: string; title: string; note: string; weekday: number; hour: number; subjectIds: string[]; count: number; minutes: number };
/** Weekly live tests: they open at the start time and stay open for an hour. */
export const LIVE_TESTS: LiveSchedule[] = [
  { id: "live-fri", title: "শুক্রবার রাতের লাইভ টেস্ট", note: "সব বিষয় মিলিয়ে সাপ্তাহিক প্রতিযোগিতা", weekday: 5, hour: 20, subjectIds: SUBJECTS.map((s) => s.id), count: 20, minutes: 20 },
  { id: "live-tue", title: "মঙ্গলবারের বিজ্ঞান লাইভ", note: "পদার্থবিজ্ঞান ও রসায়ন", weekday: 2, hour: 20, subjectIds: ["physics", "chemistry"], count: 16, minutes: 16 },
];
export const LIVE_WINDOW_MS = 60 * 60 * 1000;

export type LiveState = { start: Date; state: "upcoming" | "live"; msLeft: number };
/** The occurrence that is open now, or the next one to come. */
export function liveState(test: Pick<LiveSchedule, "weekday" | "hour">, now: Date): LiveState {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), test.hour, 0, 0, 0);
  start.setDate(start.getDate() + ((test.weekday - start.getDay() + 7) % 7));
  if (start.getTime() - now.getTime() < -LIVE_WINDOW_MS) start.setDate(start.getDate() + 7);
  const delta = start.getTime() - now.getTime();
  if (delta <= 0) return { start, state: "live", msLeft: start.getTime() + LIVE_WINDOW_MS - now.getTime() };
  return { start, state: "upcoming", msLeft: delta };
}
export const liveSeed = (test: LiveSchedule, start: Date) => hashSeed(`${test.id}:${start.getFullYear()}-${start.getMonth()}-${start.getDate()}`);

export function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/* ---------- Saved results ---------- */

export type Attempt = {
  id: string;
  at: string;
  kind: "mcq" | "model" | "live" | "cq";
  title: string;
  mode: Mode;
  correct: number;
  total: number;
  percent: number;
  seconds: number;
  /** Every question with the student's answer, so the answer sheet can be opened later (MCQ-style papers only). */
  review?: ReviewItem[];
};

/** One question as the student saw it. `given` is the chosen option, or null when skipped. */
export type ReviewItem = { q: string; options: string[]; answer: number; given: number | null; explain: string; chapter: string };

export function buildReview(questions: readonly QuizQuestion[], answers: Answers): ReviewItem[] {
  return questions.map((question, i) => ({
    q: question.q,
    options: question.options,
    answer: question.answer,
    given: answers[i] ?? null,
    explain: question.explain,
    chapter: question.topic ?? chapterById(question.chapterId)?.name ?? "",
  }));
}

const key = (userId: string) => `prostuti-exam-attempts:${userId}`;
export function loadAttempts(userId: string): Attempt[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(userId)) ?? "[]") as unknown;
    return Array.isArray(raw) ? (raw as Attempt[]).filter((a) => typeof a?.percent === "number") : [];
  } catch {
    return [];
  }
}
export const ATTEMPTS_EVENT = "prostuti-attempts";
export const attemptsKey = key;
const MAX_ATTEMPTS = 300;
/** Answer sheets are bulky, so only the latest ones keep their questions in this browser. */
const MAX_SHEETS = 40;
export function saveAttempt(userId: string, attempt: Attempt): Attempt[] {
  const next = [attempt, ...loadAttempts(userId)].slice(0, MAX_ATTEMPTS).map((item, index) => {
    if (index < MAX_SHEETS || !item.review) return item;
    const { review: _dropped, ...rest } = item;
    return rest;
  });
  try {
    localStorage.setItem(key(userId), JSON.stringify(next));
    window.dispatchEvent(new Event(ATTEMPTS_EVENT));
  } catch {
    /* Results still show for this visit. */
  }
  return next;
}
export function clearAttempts(userId: string): void {
  try {
    localStorage.removeItem(key(userId));
    window.dispatchEvent(new Event(ATTEMPTS_EVENT));
  } catch {
    /* Nothing to clear. */
  }
}

export const CQ_TOTAL = (cq: Cq) => cq.parts.reduce((sum, part) => sum + part.marks, 0);
export { CHAPTERS };
