import { describe, expect, it } from "vitest";
import { isProfileComplete, LEVELS, normalizePhone, profileSchema, registerSchema } from "@/lib/account";

const base = { phone: "01712345678", name: "রাকিব", level: "ssc", institution: "ঢাকা কলেজ", password: "secret1" };

describe("Account rules", () => {
  it("accepts Bangladeshi mobile numbers in common spellings", () => {
    expect(normalizePhone("01712345678")).toBe("01712345678");
    expect(normalizePhone("+8801712345678")).toBe("01712345678");
    expect(normalizePhone("০১৭১২-৩৪৫৬৭৮")).toBe("01712345678");
  });
  it("rejects numbers that are not mobile numbers", () => {
    expect(normalizePhone("0171234567")).toBeNull();
    expect(normalizePhone("02123456789")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });
  it("offers class 6 to 10, then SSC and HSC", () => {
    expect(LEVELS.map((level) => level.label)).toEqual(["ষষ্ঠ শ্রেণি", "সপ্তম শ্রেণি", "অষ্টম শ্রেণি", "নবম শ্রেণি", "দশম শ্রেণি", "SSC", "HSC"]);
  });
  it("requires name, level, institution and password to create an account", () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, level: "Class 11!" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, name: "" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, institution: "" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "123" }).success).toBe(false);
  });
  it("asks a new Google account for name, level and institution but no password", () => {
    const { name, level, institution } = base;
    expect(profileSchema.safeParse({ name, level, institution }).success).toBe(true);
    expect(profileSchema.safeParse({ name, institution }).success).toBe(false);
    expect(profileSchema.safeParse({ name, level }).success).toBe(false);
  });
  it("treats an account without level and institution as new, and a filled one as existing", () => {
    expect(isProfileComplete({ level: null, institution: null })).toBe(false);
    expect(isProfileComplete(null)).toBe(false);
    expect(isProfileComplete({ level: "hsc", institution: "ঢাকা কলেজ" })).toBe(true);
  });
});

import { linkBlocker } from "@/lib/account";

describe("Binding Google or Apple to an existing account", () => {
  const free = { provider: "google", loginProvider: "google", ownerHasProvider: false, loginHasAccount: false, loginLinkedElsewhere: false } as const;
  it("allows a login nobody uses yet", () => {
    expect(linkBlocker(free)).toBeNull();
  });
  it("refuses a login that is already a student account of its own", () => {
    expect(linkBlocker({ ...free, loginHasAccount: true })).toBe("account");
  });
  it("refuses a login bound to somebody else", () => {
    expect(linkBlocker({ ...free, loginLinkedElsewhere: true })).toBe("taken");
  });
  it("allows one login per provider", () => {
    expect(linkBlocker({ ...free, ownerHasProvider: true })).toBe("own");
  });
  it("refuses a login from a different provider than the one asked for", () => {
    expect(linkBlocker({ ...free, loginProvider: "apple" })).toBe("provider");
  });
});
