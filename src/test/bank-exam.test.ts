import { describe, expect, it } from "vitest";
import { liveTestsFor, modelTestsFor } from "@/lib/exam/banktests";
import type { BankSubject } from "@/lib/exam/bankdb";
import { buildMixedPaper, matchingQuestions, prepare, seededRandom, summarize, type PoolMcq } from "@/lib/exam/engine";

const mk = (i: number, subjectId: string, options = ["ক", "খ", "গ", "ঘ", "ঙ"]): PoolMcq => ({ id: `q${String(i).padStart(3, "0")}`, subjectId, chapterId: subjectId, q: `প্রশ্ন ${i}`, options, answer: 2, explain: "", difficulty: "easy", topic: subjectId === "a" ? "বিষয় এ" : "বিষয় বি" });
const pool = [...Array.from({ length: 12 }, (_, i) => mk(i, "a")), ...Array.from({ length: 9 }, (_, i) => mk(20 + i, "b", ["১", "২", "৩"]))];

describe("question bank papers", () => {
  it("keeps the right answer for questions with any number of options", () => {
    for (const q of pool) {
      const p = prepare(q, seededRandom(3));
      expect(p.options).toHaveLength(q.options.length);
      expect(p.options[p.answer]).toBe(q.options[q.answer]);
      expect(p.topic).toBe(q.topic);
    }
  });
  it("gives everybody the same mixed paper, whatever order the rows arrive in", () => {
    const one = buildMixedPaper(["a", "b"], 10, 99, pool).map((q) => q.id);
    const two = buildMixedPaper(["a", "b"], 10, 99, [...pool].reverse()).map((q) => q.id);
    expect(one).toEqual(two);
    expect(new Set(one).size).toBe(10);
  });
  it("filters a bank pool by subject and difficulty", () => {
    expect(matchingQuestions({ subjectId: "b", chapterIds: null, difficulty: "all" }, pool)).toHaveLength(9);
    expect(matchingQuestions({ subjectId: "b", chapterIds: null, difficulty: "hard" }, pool)).toHaveLength(0);
  });
  it("names subjects in the result breakdown", () => {
    const paper = buildMixedPaper(["a", "b"], 6, 1, pool);
    expect(summarize(paper, paper.map((q) => q.answer)).byChapter.map((c) => c.name).sort()).toEqual(["বিষয় এ", "বিষয় বি"]);
  });
});

const subject = (id: string, total: number): BankSubject => ({ id, name: id, group: "", total, easy: total, medium: 0, hard: 0 });
describe("model and live tests from the bank", () => {
  it("offers nothing when the level has too few questions", () => {
    expect(modelTestsFor("ssc", [subject("a", 2)])).toEqual([]);
    expect(liveTestsFor("ssc", [subject("a", 2)])).toEqual([]);
  });
  it("sizes tests to what exists and keeps levels apart", () => {
    const tests = modelTestsFor("ssc", [subject("a", 30), subject("b", 8)]);
    expect(tests.map((t) => t.count)).toEqual([20, 20, 15, 8]);
    expect(modelTestsFor("hsc", [subject("a", 30), subject("b", 8)])[0]!.id).not.toBe(tests[0]!.id);
    expect(liveTestsFor("ssc", [subject("a", 30), subject("b", 8)]).map((t) => t.subjectIds.length)).toEqual([2, 2]);
  });
});

import { CQ_PARTS, creativeInputSchema } from "@/lib/admin";
import { CQS } from "@/lib/exam/bank";
describe("creative questions", () => {
  const ok = { levelValue: "ssc", subjectId: "11111111-1111-4111-8111-111111111111", difficulty: "medium", stem: "একটি উদ্দীপক", parts: ["ক", "খ", "গ", "ঘ"].map((q) => ({ q: `${q} প্রশ্ন`, model: "" })) };
  it("needs exactly four parts, each with a question", () => {
    expect(creativeInputSchema.safeParse(ok).success).toBe(true);
    expect(creativeInputSchema.safeParse({ ...ok, parts: ok.parts.slice(0, 3) }).success).toBe(false);
    expect(creativeInputSchema.safeParse({ ...ok, parts: ok.parts.map((p, i) => (i === 2 ? { ...p, q: " " } : p)) }).success).toBe(false);
    expect(creativeInputSchema.safeParse({ ...ok, stem: "" }).success).toBe(false);
  });
  it("splits marks 1, 2, 3, 4 like the built-in questions", () => {
    expect(CQ_PARTS.map((p) => p.marks)).toEqual(CQS[0]!.parts.map((p) => p.marks));
    expect(CQ_PARTS.map((p) => p.label)).toEqual(CQS[0]!.parts.map((p) => p.label));
  });
});
