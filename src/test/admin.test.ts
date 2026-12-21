import { describe, expect, it } from "vitest";
import { hashPassword, readSession, safeEqual, signSession, verifyPassword } from "@/lib/admin.crypto";

const secret = "x".repeat(40);

describe("admin sign-in helpers", () => {
  it("compares strings safely", async () => {
    expect(await safeEqual("abc", "abc")).toBe(true);
    expect(await safeEqual("abc", "abd")).toBe(false);
    expect(await safeEqual("abc", "abcd")).toBe(false);
  });
  it("accepts a fresh token and rejects tampered, foreign and expired ones", async () => {
    const token = await signSession(secret, "boss", 60_000, 1_000);
    expect(await readSession(secret, token, 2_000)).toEqual({ username: "boss" });
    expect(await readSession(secret, token, 70_000)).toBeNull();
    expect(await readSession("y".repeat(40), token, 2_000)).toBeNull();
    const [payload, sig] = token.split(".");
    expect(await readSession(secret, `${payload}x.${sig}`, 2_000)).toBeNull();
    expect(await readSession(secret, `${payload}.${sig}.extra`, 2_000)).toBeNull();
    expect(await readSession(secret, undefined, 2_000)).toBeNull();
    expect(await readSession(secret, "garbage", 2_000)).toBeNull();
  });
  it("hashes and verifies a password", async () => {
    const hash = await hashPassword("correct horse battery", undefined, 20_000);
    expect(hash.startsWith("pbkdf2$20000$")).toBe(true);
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong password!", hash)).toBe(false);
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
  });
});
