import { describe, expect, it } from "vitest";
import { goalPercent, podium, rank } from "@/lib/leaderboard";

describe("leaderboard", () => {
  const list = [{ id: "a", name: "ক", streak: 3 }, { id: "b", name: "খ", streak: 10 }, { id: "c", name: "গ", streak: 5 }, { id: "d", name: "ঘ", streak: 5 }];
  it("ranks by streak and keeps ties in order", () => {
    expect(rank(list).map((e) => [e.id, e.place])).toEqual([["b", 1], ["c", 2], ["d", 3], ["a", 4]]);
  });
  it("lays the podium out as 2, 1, 3 and leaves missing places empty", () => {
    expect(podium(rank(list)).map((p) => p.entry?.id)).toEqual(["c", "b", "d"]);
    expect(podium(rank(list.slice(0, 1))).map((p) => p.entry?.id ?? null)).toEqual([null, "a", null]);
  });
  it("caps goal progress at 100", () => {
    expect([goalPercent(0), goalPercent(2), goalPercent(9)]).toEqual([0, 29, 100]);
  });
});

import { sampleStudents, withMe } from "@/lib/leaderboard";
describe("sample list", () => {
  it("gives 14 distinct students, stable within a day and different on another day", () => {
    const a = sampleStudents("2026-12-18");
    expect(a.length).toBe(14);
    expect(new Set(a.map((e) => e.name)).size).toBe(14);
    expect(sampleStudents("2026-12-18")).toEqual(a);
    expect(sampleStudents("2026-12-19").map((e) => e.name)).not.toEqual(a.map((e) => e.name));
  });
  it("always lists the signed-in student and never more than 15 rows", () => {
    const me = { id: "me", name: "আমি", streak: 0, me: true };
    const rows = withMe(sampleStudents("x", 30), me);
    expect(rows.length).toBe(15);
    expect(rows.some((e) => e.me)).toBe(true);
    expect(rank(rows).find((e) => e.me)?.place).toBe(15);
  });
});
