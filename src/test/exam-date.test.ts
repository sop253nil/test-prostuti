import { describe, expect, it } from "vitest";
import { countdown, daysUntil, formatExamDate, parseExamDate, toBn, toIsoDay } from "@/lib/exam-date";

describe("exam date helpers", () => {
  const now = new Date(2026, 11, 17, 23, 59);
  it("counts whole calendar days, ignoring the time of day", () => {
    expect(daysUntil("2026-12-17", now)).toBe(0);
    expect(daysUntil("2026-12-18", now)).toBe(1);
    expect(daysUntil("2027-01-31", now)).toBe(45);
    expect(daysUntil("2026-12-10", now)).toBe(-7);
  });
  it("rejects impossible or malformed days", () => {
    expect(parseExamDate("2026-02-31")).toBeNull();
    expect(parseExamDate("17-12-2026")).toBeNull();
    expect(parseExamDate(42)).toBeNull();
    expect(daysUntil("nope", now)).toBeNull();
  });
  it("round-trips and formats in Bengali", () => {
    expect(toIsoDay(new Date(2027, 0, 5))).toBe("2027-01-05");
    expect(formatExamDate("2027-01-05")).toBe("৫ জানুয়ারি ২০২৭");
    expect(toBn(1048)).toBe("১০৪৮");
  });
  it("words the countdown for every case", () => {
    expect(countdown(45)).toEqual({ tone: "future", number: "৪৫", text: "দিন বাকি" });
    expect(countdown(1).tone).toBe("tomorrow");
    expect(countdown(0).tone).toBe("today");
    expect(countdown(-3).tone).toBe("past");
  });
});
