import { describe, expect, it } from "vitest";
import { CHAPTERS, CQS, MCQS } from "@/lib/exam/bank";
import { buildMixedPaper, buildQuiz, liveState, matchingQuestions, prepare, seededRandom, summarize } from "@/lib/exam/engine";

describe("question bank", () => {
  it("is consistent", () => {
    expect(MCQS.length).toBeGreaterThanOrEqual(48);
    for (const q of MCQS) {
      expect(CHAPTERS.some((c) => c.id === q.chapterId && c.subjectId === q.subjectId)).toBe(true);
      expect(new Set(q.options).size).toBe(4);
    }
    for (const cq of CQS) expect(cq.parts.map((p) => p.marks)).toEqual([1, 2, 3, 4]);
  });
});

describe("quiz engine", () => {
  it("keeps the right answer when options are shuffled", () => {
    for (const q of MCQS) {
      const p = prepare(q, seededRandom(7));
      expect(p.options[p.answer]).toBe(q.options[q.answer]);
    }
  });
  it("filters by subject, chapter and difficulty", () => {
    const all = matchingQuestions({ subjectId: "ict", chapterIds: null, difficulty: "all" });
    expect(all.every((q) => q.subjectId === "ict")).toBe(true);
    const one = matchingQuestions({ subjectId: "ict", chapterIds: ["ict2"], difficulty: "easy" });
    expect(one.every((q) => q.chapterId === "ict2" && q.difficulty === "easy")).toBe(true);
    expect(buildQuiz(all, 100)).toHaveLength(all.length);
  });
  it("builds the same mixed paper for the same seed", () => {
    const a = buildMixedPaper(["ict", "math"], 10, 42).map((q) => q.id);
    expect(a).toEqual(buildMixedPaper(["ict", "math"], 10, 42).map((q) => q.id));
    expect(new Set(a).size).toBe(10);
  });
  it("scores correct, wrong and skipped", () => {
    const paper = buildMixedPaper(["math"], 4, 1);
    const result = summarize(paper, [paper[0]!.answer, paper[1]!.answer === 0 ? 1 : 0, null, paper[3]!.answer]);
    expect(result).toMatchObject({ total: 4, correct: 2, wrong: 1, skipped: 1, percent: 50 });
  });
});

describe("live schedule", () => {
  const test = { weekday: 5, hour: 20 };
  it("counts down to the next Friday 8 pm", () => {
    const s = liveState(test, new Date(2026, 11, 17, 12, 0)); // Thursday
    expect(s.state).toBe("upcoming");
    expect(s.start.getDay()).toBe(5);
    expect(s.start.getHours()).toBe(20);
  });
  it("is live for an hour, then rolls to next week", () => {
    expect(liveState(test, new Date(2026, 11, 18, 20, 30)).state).toBe("live");
    const after = liveState(test, new Date(2026, 11, 18, 21, 30));
    expect(after.state).toBe("upcoming");
    expect(after.start.getDate()).toBe(25);
  });
});
