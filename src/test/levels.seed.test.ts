import { describe, expect, it } from "vitest";
import { parseSubjectLines } from "@/lib/admin";
import { DEFAULT_LEVELS } from "@/lib/levels.seed";

describe("default levels", () => {
  it("covers school to masters, BCS and medical", () => {
    const values = DEFAULT_LEVELS.map((l) => l.value);
    for (const v of ["class_6", "ssc", "hsc", "honours", "masters", "bcs", "medical"]) expect(values).toContain(v);
    expect(new Set(values).size).toBe(values.length);
    for (const l of DEFAULT_LEVELS) expect(l.subjects.length).toBeGreaterThan(0);
  });
});
describe("parseSubjectLines", () => {
  it("reads group:name, trims and removes duplicates", () => {
    expect(parseSubjectLines("বিজ্ঞান:পদার্থ\n\n রসায়ন \nবিজ্ঞান:পদার্থ")).toEqual([{ group: "বিজ্ঞান", name: "পদার্থ" }, { group: "", name: "রসায়ন" }]);
  });
});

import { questionInputSchema } from "@/lib/admin";
describe("questionInputSchema", () => {
  const ok = { levelValue: "ssc", subjectId: "11111111-1111-4111-8111-111111111111", body: "২ + ২ = ?", difficulty: "easy", options: ["৩", "৪"], correct: 1 };
  it("accepts a valid MCQ", () => expect(questionInputSchema.safeParse(ok).success).toBe(true));
  it("rejects a missing correct option, duplicates and too few options", () => {
    expect(questionInputSchema.safeParse({ ...ok, correct: 2 }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...ok, options: ["৪", "৪"] }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...ok, options: ["৪"], correct: 0 }).success).toBe(false);
  });
});

import { subjectInputSchema } from "@/lib/admin";
describe("subject book link", () => {
  const base = { levelValue: "ssc", name: "গণিত" };
  it("accepts an http(s) link or nothing", () => {
    expect(subjectInputSchema.safeParse({ ...base, bookUrl: "https://example.com/book.pdf" }).success).toBe(true);
    expect(subjectInputSchema.safeParse(base).data?.bookUrl).toBe("");
  });
  it("rejects other schemes", () => {
    expect(subjectInputSchema.safeParse({ ...base, bookUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(subjectInputSchema.safeParse({ ...base, bookUrl: "ftp://x.com/a" }).success).toBe(false);
  });
});
