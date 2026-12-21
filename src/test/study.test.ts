import { describe, expect, it } from "vitest";
import { buildStats, formatMinutes, shiftDay, timerMinutes } from "@/lib/study";

describe("study statistics", () => {
  const today = "2026-12-15";

  it("counts today's minutes and the last seven days", () => {
    const stats = buildStats(
      [
        { day: "2026-12-15", minutes: 40 },
        { day: "2026-12-09", minutes: 30 },
        { day: "2026-12-08", minutes: 500 },
      ],
      today,
    );
    expect(stats.todayMinutes).toBe(40);
    expect(stats.weekMinutes).toBe(70);
    expect(stats.week.map((entry) => entry.day)).toEqual([
      "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
    ]);
  });

  it("counts consecutive study days as the streak", () => {
    const days = ["2026-12-15", "2026-12-14", "2026-12-13", "2026-12-11"].map((day) => ({ day, minutes: 10 }));
    expect(buildStats(days, today).streak).toBe(3);
  });

  it("keeps the streak when today has no entry yet but yesterday has", () => {
    const days = ["2026-12-14", "2026-12-13"].map((day) => ({ day, minutes: 10 }));
    expect(buildStats(days, today).streak).toBe(2);
  });

  it("ends the streak after a missed day", () => {
    expect(buildStats([{ day: "2026-12-13", minutes: 10 }], today).streak).toBe(0);
  });

  it("moves across month and year boundaries", () => {
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
  });
});

describe("study timer", () => {
  it("records whole minutes and nothing under one minute", () => {
    expect(timerMinutes(59_000)).toBe(0);
    expect(timerMinutes(25 * 60_000 + 40_000)).toBe(25);
  });

  it("caps one entry at 600 minutes", () => {
    expect(timerMinutes(20 * 3_600_000)).toBe(600);
  });
});

describe("formatMinutes", () => {
  it("writes hours and minutes in Bengali", () => {
    expect(formatMinutes(45)).toBe("৪৫ মিনিট");
    expect(formatMinutes(120)).toBe("২ ঘণ্টা");
    expect(formatMinutes(135)).toBe("২ ঘণ্টা ১৫ মিনিট");
  });
});
