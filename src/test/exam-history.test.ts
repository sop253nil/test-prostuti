import { describe, expect, it } from "vitest";
import { formatDuration, formatTime, gradeOf, toneOf } from "@/lib/exam/history";

describe("exam history helpers", () => {
  it("formats durations in Bengali", () => {
    expect(formatDuration(45)).toBe("৪৫ সেকেন্ড");
    expect(formatDuration(120)).toBe("২ মিনিট");
    expect(formatDuration(1100)).toBe("১৮ মিনিট ২০ সেকেন্ড");
  });
  it("names the part of the day", () => {
    expect(formatTime(new Date(2026, 11, 17, 21, 40).toISOString())).toBe("রাত ৯:৪০");
    expect(formatTime(new Date(2026, 11, 17, 9, 5).toISOString())).toBe("সকাল ৯:০৫");
  });
  it("sorts results into tones and grades", () => {
    expect([toneOf(80), toneOf(55), toneOf(20)]).toEqual(["good", "mid", "low"]);
    expect(gradeOf(95)).toBe("অসাধারণ");
    expect(gradeOf(10)).toBe("আরও অনুশীলন দরকার");
  });
});
