import { describe, expect, it } from "vitest";
import { trackerSubject, ALL_DEPARTMENTS, departmentsOf, subjectsFor, validDepartment, allocate, bump, doneCounts, loadProgress, MAX_DAILY_TOPICS, planFor, standingOf, subjectPerformance, topicsOf, type SubjectPerf, type TaskSubject } from "@/lib/daily-task";
import type { Attempt } from "@/lib/exam/engine";

const subjects: TaskSubject[] = [
  { id: "p", name: "পদার্থবিজ্ঞান", topics: 12 },
  { id: "c", name: "রসায়ন", topics: 10 },
  { id: "m", name: "গণিত", topics: 0 },
];
const none = {};
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

describe("daily task planner", () => {
  it("treats a missing topic count as ten", () => {
    expect(topicsOf({ topics: 0 })).toBe(10);
    expect(topicsOf({ topics: 7 })).toBe(7);
  });

  it("classifies by accuracy", () => {
    expect(standingOf(undefined)).toBe("new");
    expect(standingOf({ accuracy: 40, questions: 9 })).toBe("weak");
    expect(standingOf({ accuracy: 60, questions: 9 })).toBe("mid");
    expect(standingOf({ accuracy: 90, questions: 9 })).toBe("strong");
  });

  it("allocates exactly the budget and respects caps", () => {
    const r = allocate(5, [{ id: "a", score: 3, cap: 10 }, { id: "b", score: 1, cap: 10 }, { id: "c", score: 1, cap: 1 }]);
    expect(sum(r)).toBe(5);
    expect(r["c"]).toBeLessThanOrEqual(1);
    expect(r["a"]).toBeGreaterThan(r["b"]!);
    expect(sum(allocate(9, [{ id: "a", score: 1, cap: 2 }, { id: "b", score: 1, cap: 3 }]))).toBe(5);
  });

  it("spreads the syllabus over the days left and gives weak subjects more", () => {
    const perf: Record<string, SubjectPerf> = { p: { accuracy: 30, questions: 20 }, c: { accuracy: 90, questions: 20 } };
    const plan = planFor({ subjects, done: none, perf, daysLeft: 10 });
    expect(plan.mode).toBe("normal");
    // 32 topics over 10 days -> about 4 a day, never more than the cap
    expect(plan.targetTotal).toBeGreaterThanOrEqual(3);
    expect(plan.targetTotal).toBeLessThanOrEqual(MAX_DAILY_TOPICS);
    const p = plan.tasks.find((t) => t.id === "p")!;
    const c = plan.tasks.find((t) => t.id === "c");
    expect(p.standing).toBe("weak");
    expect(p.target).toBeGreaterThanOrEqual(c?.target ?? 0);
    expect(plan.tasks[0]!.id).toBe("p"); // weakest first
    expect(plan.minutes).toBe(plan.targetTotal * 25);
  });

  it("asks for more per day as the exam gets closer", () => {
    const far = planFor({ subjects, done: none, perf: none, daysLeft: 60 });
    const near = planFor({ subjects, done: none, perf: none, daysLeft: 8 });
    expect(near.targetTotal).toBeGreaterThan(far.targetTotal);
  });

  it("keeps today's targets steady while topics are ticked off", () => {
    const before = planFor({ subjects, done: { p: { before: 2, today: 0 } }, perf: none, daysLeft: 20 });
    const first = before.tasks[0]!.id;
    const after = planFor({ subjects, done: { p: { before: 2, today: 0 }, [first]: { before: first === "p" ? 2 : 0, today: 1 } }, perf: none, daysLeft: 20 });
    expect(after.tasks.map((t) => [t.id, t.target])).toEqual(before.tasks.map((t) => [t.id, t.target]));
    expect(after.doneTotal).toBe(before.doneTotal + 1);
  });

  it("drops finished subjects and flags a finished syllabus", () => {
    const plan = planFor({ subjects, done: { p: { before: 12, today: 0 }, c: { before: 10, today: 0 }, m: { before: 10, today: 0 } }, perf: none, daysLeft: 30 });
    expect(plan.tasks).toHaveLength(0);
    expect(plan.openAll).toBe(0);
  });

  it("switches to revision in the last days and to nothing on exam day", () => {
    const rev = planFor({ subjects, done: none, perf: { p: { accuracy: 30, questions: 9 } }, daysLeft: 3 });
    expect(rev.mode).toBe("revision");
    expect(rev.tasks.find((t) => t.id === "p")!.total).toBe(12); // weak subject: all topics
    expect(planFor({ subjects, done: none, perf: none, daysLeft: 0 }).tasks).toHaveLength(0);
  });

  it("still makes a plan with no exam date or a past one", () => {
    expect(planFor({ subjects, done: none, perf: none, daysLeft: null }).mode).toBe("nodate");
    const past = planFor({ subjects, done: none, perf: none, daysLeft: -3 });
    expect(past.mode).toBe("past");
    expect(past.targetTotal).toBeGreaterThan(0);
  });

  it("warns when the pace cannot be kept", () => {
    const big = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, topics: 40 }));
    const plan = planFor({ subjects: big, done: none, perf: none, daysLeft: 6 });
    expect(plan.behind).toBe(true);
    expect(plan.targetTotal).toBe(MAX_DAILY_TOPICS);
  });

  it("never schedules more than four subjects a day and rotates through them", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `s${String(i).padStart(2, "0")}`, name: `S${i}`, topics: 10 }));
    const done: Record<string, { before: number; today: number }> = {};
    const seen = new Set<string>();
    for (let day = 0; day < 6; day++) {
      const plan = planFor({ subjects: many, done, perf: none, daysLeft: 30 });
      expect(plan.tasks.length).toBeLessThanOrEqual(4);
      for (const t of plan.tasks) { seen.add(t.id); done[t.id] = { before: t.doneBefore + t.target, today: 0 }; }
    }
    expect(seen.size).toBe(12); // everybody got a turn
  });

  it("reads performance from answer sheets and creative marks", () => {
    const attempts = [
      { id: "1", at: "", kind: "mcq", title: "x", mode: "exam", correct: 1, total: 4, percent: 25, seconds: 1, review: [
        { q: "", options: [], answer: 1, given: 1, explain: "", chapter: "পদার্থবিজ্ঞান" },
        { q: "", options: [], answer: 1, given: 0, explain: "", chapter: "পদার্থবিজ্ঞান" },
        { q: "", options: [], answer: 1, given: null, explain: "", chapter: "পদার্থবিজ্ঞান" },
        { q: "", options: [], answer: 1, given: 1, explain: "", chapter: "রসায়ন" },
      ] },
      { id: "2", at: "", kind: "cq", title: "রসায়ন — সৃজনশীল", mode: "exam", correct: 9, total: 10, percent: 90, seconds: 1 },
    ] as Attempt[];
    const perf = subjectPerformance(subjects, attempts);
    expect(perf["p"]).toEqual({ questions: 3, accuracy: 33 });
    expect(perf["c"]!.accuracy).toBe(92); // 1 right + 3.6 CQ-equivalent out of 1 + 4
    expect(perf["m"]!.accuracy).toBeNull();
  });

  it("keeps progress per day and never goes below zero", () => {
    let p = loadProgress("nobody");
    p = bump(p, "study", "p", "2026-12-20", 2);
    p = bump(p, "study", "p", "2026-12-21", 1);
    p = bump(p, "study", "p", "2026-12-21", -5);
    expect(doneCounts(p, "study", [{ id: "p" }], "2026-12-21")["p"]).toEqual({ before: 2, today: 0 });
    expect(doneCounts(p, "revise", [{ id: "p" }], "2026-12-21")["p"]).toEqual({ before: 0, today: 0 });
  });

  it("offers departments from subject groups and keeps common subjects for everyone", () => {
    const list = [{ group: "" }, { group: "বিজ্ঞান" }, { group: "বিজ্ঞান" }, { group: "মানবিক" }, { group: " মানবিক " }];
    expect(departmentsOf(list)).toEqual([{ name: "বিজ্ঞান", count: 3 }, { name: "মানবিক", count: 3 }]);
    expect(subjectsFor(list, "বিজ্ঞান")).toHaveLength(3);
    expect(subjectsFor(list, ALL_DEPARTMENTS)).toHaveLength(5);
    expect(subjectsFor(list, null)).toHaveLength(5);
    expect(departmentsOf([{ group: "" }])).toEqual([]);
    // "সাধারণ" (general) and "ধর্মীয়" (religious) are shared, never a department of their own
    const ssc = [{ group: "সাধারণ" }, { group: "সাধারণ" }, { group: "ধর্মীয়" }, { group: "বিজ্ঞান" }, { group: "মানবিক" }];
    expect(departmentsOf(ssc)).toEqual([{ name: "বিজ্ঞান", count: 4 }, { name: "মানবিক", count: 4 }]);
    expect(subjectsFor(ssc, "মানবিক")).toHaveLength(4);
  });

  it("only trusts a saved department for the same level and an existing group", () => {
    const deps = [{ name: "বিজ্ঞান" }];
    expect(validDepartment({ level: "ssc", department: "বিজ্ঞান" }, "ssc", deps)).toBe("বিজ্ঞান");
    expect(validDepartment({ level: "hsc", department: "বিজ্ঞান" }, "ssc", deps)).toBeNull();
    expect(validDepartment({ level: "ssc", department: "কলা" }, "ssc", deps)).toBeNull();
    expect(validDepartment({ level: "ssc", department: ALL_DEPARTMENTS }, "ssc", deps)).toBe(ALL_DEPARTMENTS);
    expect(validDepartment(null, "ssc", deps)).toBeNull();
  });

  it("labels a finished topic with its subject name for the study tracker", () => {
    expect(trackerSubject("  পদার্থবিজ্ঞান ১ম পত্র ")).toBe("পদার্থবিজ্ঞান ১ম পত্র");
    expect(trackerSubject("ক".repeat(100))).toHaveLength(60);
    expect(trackerSubject("   ")).toBe("অন্যান্য");
  });
});
