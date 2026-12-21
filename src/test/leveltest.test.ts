import { describe, expect, it } from "vitest";
import { MCQS } from "@/lib/exam/bank";
import { BANDS, bandOf, buildLevelPaper, poolFor, report } from "@/lib/exam/leveltest";

describe("level test", () => {
  it("builds a paper only from the chosen subject and chapters", () => {
    const paper = buildLevelPaper({ level: "ssc", subjectId: "physics", chapterIds: ["phy2"], count: 10 });
    expect(paper.length).toBe(poolFor("physics", ["phy2"]).length);
    expect(paper.every((q) => q.subjectId === "physics" && q.chapterId === "phy2")).toBe(true);
    expect(new Set(paper.map((q) => q.id)).size).toBe(paper.length);
  });
  it("caps the count and covers the whole subject when no chapter is chosen", () => {
    expect(buildLevelPaper({ level: "junior", subjectId: "math", chapterIds: null, count: 5 }).length).toBe(5);
    expect(buildLevelPaper({ level: "junior", subjectId: "math", chapterIds: null, count: 99 }).length).toBe(MCQS.filter((q) => q.subjectId === "math").length);
  });
  it("junior papers lean easy and hsc papers lean hard", () => {
    const hardCount = (level: "junior" | "hsc") => {
      let n = 0;
      for (let i = 0; i < 40; i++) n += buildLevelPaper({ level, subjectId: "math", chapterIds: null, count: 5 }).filter((q) => q.difficulty === "hard").length;
      return n;
    };
    expect(hardCount("hsc")).toBeGreaterThan(hardCount("junior"));
  });
  it("maps percent to bands and reports weak chapters", () => {
    expect([bandOf(90), bandOf(70), bandOf(50), bandOf(10)]).toEqual(["strong", "good", "average", "weak"]);
    const paper = buildLevelPaper({ level: "ssc", subjectId: "chemistry", chapterIds: null, count: 12 });
    const r = report(paper, paper.map(() => null));
    expect(r.percent).toBe(0);
    expect(r.band).toBe("weak");
    expect(r.weak.length).toBeGreaterThan(0);
    expect(BANDS[r.band].text("রসায়ন", "এসএসসি")).toContain("রসায়ন");
    const perfect = report(paper, paper.map((q) => q.answer));
    expect(perfect.percent).toBe(100);
    expect(perfect.weak.length).toBe(0);
  });
});
