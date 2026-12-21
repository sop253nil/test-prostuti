import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/exam/engine";
import { buildPerformance, examStats, heatGrid, heatLevel, streaks, windowOf } from "@/lib/performance";

const attempt = (id: string, at: string, percent: number): Attempt => ({ id, at, kind: "mcq", title: "t", mode: "exam", correct: percent, total: 100, percent, seconds: 60 });

describe("performance", () => {
  it("finds the longest and the current streak", () => {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-10", "2026-12-16", "2026-12-17"];
    expect(streaks(days, "2026-12-17")).toEqual({ current: 2, best: 3 });
    expect(streaks(days, "2026-12-18")).toEqual({ current: 2, best: 3 }); // yesterday still counts
    expect(streaks(days, "2026-12-20")).toEqual({ current: 0, best: 3 });
  });

  it("builds a fixed window with zeros for missing days", () => {
    const w = windowOf(new Map([["2026-12-17", 30]]), "2026-12-17", 7);
    expect(w).toHaveLength(7);
    expect(w[0]?.day).toBe("2026-12-11");
    expect(w[6]).toEqual({ day: "2026-12-17", minutes: 30 });
  });

  it("scales heat levels and leaves future days empty", () => {
    expect(heatLevel(0, 60)).toBe(0);
    expect(heatLevel(60, 60)).toBe(4);
    expect(heatLevel(5, 60)).toBe(1);
    const grid = heatGrid(new Map([["2026-12-17", 40]]), "2026-12-17"); // a Thursday
    expect(grid.cells).toHaveLength(84);
    expect(grid.cells.filter((c) => c === null)).toHaveLength(2);
    expect(grid.cells.at(-3)).toEqual({ day: "2026-12-17", minutes: 40 });
    expect(grid.max).toBe(40);
  });

  it("counts passes, averages and the trend", () => {
    const list = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p, i) => attempt(String(i), `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00Z`, p));
    const s = examStats(list);
    expect(s).toMatchObject({ count: 10, passed: 6, failed: 4, passRate: 60, average: 55, best: 100 });
    expect(s.trend).toBe(50);
    expect(examStats(list.slice(0, 3)).trend).toBeNull();
    expect(examStats([])).toMatchObject({ count: 0, passRate: 0, best: 0 });
  });

  it("compares this week with the week before and handles an empty student", () => {
    const summary = {
      total_minutes: 150, session_count: 4,
      days: [{ day: "2026-12-17", minutes: 60 }, { day: "2026-12-16", minutes: 30 }, { day: "2026-12-10", minutes: 60 }],
      subjects: [{ subject: "গণিত", minutes: 90 }, { subject: "বাংলা", minutes: 60 }],
    };
    const p = buildPerformance(summary, [], "2026-12-17");
    expect(p).toMatchObject({ weekMinutes: 90, prevWeekMinutes: 60, weekDelta: 50, studyDays: 3, avgPerStudyDay: 50, current: 2 });
    expect(p.subjects.map((s) => s.share)).toEqual([60, 40]);
    const empty = buildPerformance(undefined, [], "2026-12-17");
    expect(empty).toMatchObject({ totalMinutes: 0, weekDelta: null, bestWeekday: null, current: 0 });
  });
});
