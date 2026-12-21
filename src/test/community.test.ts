import { describe, expect, it } from "vitest";
import { arrange, authorName, dayLabel, hueOf, initialOf } from "@/lib/community";

const at = (iso: string) => new Date(iso).toISOString();
const msg = (id: string, userId: string, when: string) => ({ id, userId, author: userId, body: id, at: at(when) });

describe("community chat helpers", () => {
  it("groups consecutive messages from one student and adds day separators", () => {
    const now = new Date("2026-12-20T12:00:00");
    const blocks = arrange([msg("a", "u1", "2026-12-19T10:00:00"), msg("b", "u1", "2026-12-19T10:02:00"), msg("c", "u2", "2026-12-19T10:03:00"), msg("d", "u2", "2026-12-20T09:00:00")], now);
    expect(blocks.map((b) => b.kind)).toEqual(["day", "msg", "msg", "msg", "day", "msg"]);
    const flags = blocks.filter((b) => b.kind === "msg").map((b) => (b.kind === "msg" ? [b.first, b.last] : []));
    expect(flags).toEqual([[true, false], [false, true], [true, true], [true, true]]);
  });
  it("labels today and yesterday", () => {
    const now = new Date("2026-12-20T12:00:00");
    expect(dayLabel("2026-12-20T01:00:00", now)).toBe("আজ");
    expect(dayLabel("2026-12-19T23:00:00", now)).toBe("গতকাল");
    expect(dayLabel("2026-11-05T09:00:00", now)).toContain("নভেম্বর");
  });
  it("hides the name when the student chose to", () => {
    expect(authorName("রিফাত", false)).toBe("রিফাত");
    expect(authorName("রিফাত", true)).toBe("শিক্ষার্থী");
    expect(authorName("  ", false)).toBe("শিক্ষার্থী");
  });
  it("gives a stable avatar colour and initial", () => {
    expect(hueOf("abc")).toBe(hueOf("abc"));
    expect(hueOf("abc")).toBeLessThan(5);
    expect(initialOf(" রিফাত")).toBe("র");
  });
});
