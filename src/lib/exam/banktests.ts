import type { BankSubject } from "./bankdb";
import { hashSeed, type LiveSchedule, type ModelTest } from "./engine";

/** Fewer questions than this make a poor full test, so the test is not offered. */
export const MIN_TEST_QUESTIONS = 5;

const take = (subjects: BankSubject[]) => [...subjects].sort((a, b) => b.total - a.total);

/**
 * Model tests for one level, made from whatever the Question Bank holds: two mixed papers and a paper per big subject.
 * Ids carry the level, so every level gets its own papers.
 */
export function modelTestsFor(level: string, subjects: BankSubject[]): ModelTest[] {
  const total = subjects.reduce((sum, s) => sum + s.total, 0);
  const tests: ModelTest[] = [];
  if (subjects.length >= 2 && total >= MIN_TEST_QUESTIONS) {
    const count = Math.min(20, total);
    const ids = subjects.map((s) => s.id);
    tests.push({ id: `mix-1:${level}`, title: "মিশ্র মডেল টেস্ট ১", note: `${subjects.length}টি বিষয় মিলিয়ে পূর্ণাঙ্গ অনুশীলন`, subjectIds: ids, count, minutes: count });
    tests.push({ id: `mix-2:${level}`, title: "মিশ্র মডেল টেস্ট ২", note: "আরেকটি ভিন্ন প্রশ্নসেট, একই মান", subjectIds: ids, count, minutes: count });
  }
  for (const subject of take(subjects).slice(0, 4)) {
    if (subject.total < MIN_TEST_QUESTIONS) continue;
    const count = Math.min(15, subject.total);
    tests.push({ id: `sub:${level}:${subject.id}`, title: `${subject.name} মডেল টেস্ট`, note: "এক বিষয়ে গভীর ঝালাই", subjectIds: [subject.id], count, minutes: count });
  }
  return tests;
}

/** Weekly live tests for one level: a Friday paper over every subject and a Tuesday paper over the two biggest. */
export function liveTestsFor(level: string, subjects: BankSubject[]): LiveSchedule[] {
  const total = subjects.reduce((sum, s) => sum + s.total, 0);
  const tests: LiveSchedule[] = [];
  if (total >= MIN_TEST_QUESTIONS) {
    const count = Math.min(20, total);
    tests.push({ id: `live-fri:${level}`, title: "শুক্রবার রাতের লাইভ টেস্ট", note: "সব বিষয় মিলিয়ে সাপ্তাহিক প্রতিযোগিতা", weekday: 5, hour: 20, subjectIds: subjects.map((s) => s.id), count, minutes: count });
  }
  const top = take(subjects).slice(0, 2);
  if (top.length === 2 && top[0]!.total + top[1]!.total >= MIN_TEST_QUESTIONS) {
    const count = Math.min(16, top[0]!.total + top[1]!.total);
    tests.push({ id: `live-tue:${level}`, title: "মঙ্গলবারের বিষয়ভিত্তিক লাইভ", note: top.map((s) => s.name).join(" ও "), weekday: 2, hour: 20, subjectIds: top.map((s) => s.id), count, minutes: count });
  }
  return tests;
}

export const testSeed = (id: string) => hashSeed(id);
