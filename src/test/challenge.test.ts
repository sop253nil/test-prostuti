import { describe, expect, it } from "vitest";
import { cleanCode, cleanPassword, countdown, countOptions, makeCode, makePassword, ranking, roomSeconds, validCode, validPassword, type RoomMember } from "@/lib/challenge";

const m = (name: string, o: Partial<RoomMember> = {}): RoomMember => ({ userId: name, name, host: false, finished: true, score: 0, total: 10, seconds: 100, ...o });

describe("challenge room helpers", () => {
  it("makes valid codes and passwords", () => {
    for (let i = 0; i < 50; i++) {
      expect(validCode(makeCode())).toBe(true);
      expect(validPassword(makePassword())).toBe(true);
    }
    expect(makeCode(() => 0)).toBe("AAAAAA");
    expect(makePassword(() => 0.0042)).toBe("0042");
  });
  it("cleans typed input", () => {
    expect(cleanCode(" ab-c 12x9 ")).toBe("ABC12X");
    expect(cleanPassword("12a3 456")).toBe("1234");
  });
  it("offers sensible counts and time", () => {
    expect(countOptions("cq")).toEqual([1, 2, 3, 4, 5]);
    expect(Math.max(...countOptions("mcq"))).toBe(30);
    expect(roomSeconds("mcq", 10)).toBe(600);
    expect(roomSeconds("cq", 2)).toBe(1800);
  });
  it("ranks by score, then time, unfinished last", () => {
    const list = ranking([m("c", { score: 5, seconds: 50 }), m("u", { finished: false, score: null }), m("a", { score: 8, seconds: 90 }), m("b", { score: 8, seconds: 60 })]);
    expect(list.map((x) => x.name)).toEqual(["b", "a", "c", "u"]);
  });
  it("counts down against the server clock", () => {
    const start = "2026-01-01T00:00:10.000Z";
    // the phone clock is 5s ahead of the server clock
    const received = new Date("2026-01-01T00:00:05.000Z").getTime();
    expect(countdown(start, "2026-01-01T00:00:00.000Z", received, received)).toBe(10);
    expect(countdown(start, "2026-01-01T00:00:00.000Z", received, received + 4000)).toBe(6);
    expect(countdown(start, "2026-01-01T00:00:00.000Z", received, received + 99000)).toBe(0);
    expect(countdown(null, "2026-01-01T00:00:00.000Z", 0)).toBe(0);
  });
});
