import { CHAPTERS, MCQS, chapterById, type Difficulty, type Mcq } from "./bank";
import { prepare, shuffle, summarize, type Answers, type QuizQuestion, type Summary } from "./engine";

export type LevelId = "junior" | "ssc" | "hsc";
export type Level = { id: LevelId; name: string; short: string; note: string; order: Difficulty[]; spread: number };

/** The shared starter bank has no per-class split, so a level only changes which difficulty is asked first. */
export const LEVELS: Level[] = [
  { id: "junior", name: "ষষ্ঠ–অষ্টম শ্রেণি", short: "ষষ্ঠ–অষ্টম", note: "ভিত্তি যাচাই — সহজ থেকে শুরু", order: ["easy", "medium", "hard"], spread: 0.8 },
  { id: "ssc", name: "নবম–দশম / এসএসসি", short: "এসএসসি", note: "সহজ, মাঝারি আর কঠিনের মিশ্রণ", order: ["easy", "medium", "hard"], spread: 3 },
  { id: "hsc", name: "একাদশ–দ্বাদশ / এইচএসসি", short: "এইচএসসি", note: "চ্যালেঞ্জিং প্রশ্নে বেশি জোর", order: ["hard", "medium", "easy"], spread: 0.8 },
];
export const levelById = (id: LevelId) => LEVELS.find((level) => level.id === id) ?? (LEVELS[1] as Level);

export type LevelTestConfig = { level: LevelId; subjectId: string; chapterIds: string[] | null; count: number };

export const poolFor = (subjectId: string, chapterIds: string[] | null): Mcq[] =>
  MCQS.filter((q) => q.subjectId === subjectId && (chapterIds === null || chapterIds.includes(q.chapterId)));

/** Picks `count` questions, leaning on the difficulty the level prefers, then shuffles the paper. */
export function buildLevelPaper(config: LevelTestConfig, random: () => number = Math.random): QuizQuestion[] {
  const level = levelById(config.level);
  const ranked = poolFor(config.subjectId, config.chapterIds)
    .map((q) => ({ q, score: level.order.indexOf(q.difficulty) + random() * level.spread }))
    .sort((a, b) => a.score - b.score)
    .slice(0, Math.max(0, config.count))
    .map((item) => item.q);
  return shuffle(ranked, random).map((q) => prepare(q, random));
}

export type Band = "strong" | "good" | "average" | "weak";
export function bandOf(percent: number): Band {
  if (percent >= 85) return "strong";
  if (percent >= 65) return "good";
  if (percent >= 40) return "average";
  return "weak";
}
export const BANDS: Record<Band, { title: string; text: (subject: string, level: string) => string }> = {
  strong: { title: "শক্তিশালী অবস্থা", text: (s, l) => `${l} স্তরে ${s}-এ তোমার প্রস্তুতি দারুণ। এবার কঠিন প্রশ্ন আর মডেল টেস্টে নিজেকে পরখ করো।` },
  good: { title: "ভালো অবস্থা", text: (s, l) => `${l} স্তরে ${s}-এর ভিত্তি মজবুত। কয়েকটি জায়গা ঝালিয়ে নিলেই শীর্ষে পৌঁছাবে।` },
  average: { title: "মাঝারি অবস্থা", text: (s, l) => `${l} স্তরে ${s}-এ কিছু ধারণা পরিষ্কার, কিছু এখনও অস্পষ্ট। নিয়মিত অনুশীলন দরকার।` },
  weak: { title: "আরও অনুশীলন দরকার", text: (s, l) => `${l} স্তরে ${s}-এ এখন গোড়ার ধারণা মজবুত করার সময়। অধ্যায় ধরে ধরে ধাপে ধাপে এগোও।` },
};

export type LevelReport = Summary & {
  band: Band;
  weak: Summary["byChapter"];
  strong: Summary["byChapter"];
  byDifficulty: { difficulty: Difficulty; correct: number; total: number }[];
};

export function report(questions: readonly QuizQuestion[], answers: Answers): LevelReport {
  const s = summarize(questions, answers);
  const ratio = (c: { correct: number; total: number }) => (c.total ? c.correct / c.total : 0);
  const byDifficulty = (["easy", "medium", "hard"] as Difficulty[])
    .map((difficulty) => {
      const subset = questions.map((q, i) => ({ q, i })).filter(({ q }) => q.difficulty === difficulty);
      return { difficulty, total: subset.length, correct: subset.filter(({ q, i }) => answers[i] === q.answer).length };
    })
    .filter((d) => d.total > 0);
  return {
    ...s,
    band: bandOf(s.percent),
    weak: s.byChapter.filter((c) => ratio(c) < 0.6).sort((a, b) => ratio(a) - ratio(b)),
    strong: s.byChapter.filter((c) => ratio(c) >= 0.8),
    byDifficulty,
  };
}
export const chapterName = (id: string) => chapterById(id)?.name ?? "";
export { CHAPTERS };
