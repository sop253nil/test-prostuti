import { describe, expect, it } from "vitest";
import { isAcceptablePassword, passwordScore, personalSchema, profileCompleteness } from "@/lib/account";
import { findMorePage } from "@/lib/dashboard-nav";
import { whatsappLink } from "@/lib/support";

const filled = { photo: true, name: "রাফিয়া ইসলাম", level: "hsc", institution: "ঢাকা কলেজ", phone: "01712345678" };

describe("Profile completeness", () => {
  it("counts photo, name, level, institution and phone as five equal parts", () => {
    expect(profileCompleteness(filled, true)).toEqual({ missing: 0, percent: 100 });
    expect(profileCompleteness({ ...filled, photo: false }, true)).toEqual({ missing: 1, percent: 80 });
    expect(profileCompleteness({ ...filled, photo: false, institution: "  " }, true)).toEqual({ missing: 2, percent: 60 });
  });

  it("leaves the phone out for Google and Apple accounts, which have none", () => {
    expect(profileCompleteness({ ...filled, phone: "" }, false)).toEqual({ missing: 0, percent: 100 });
    expect(profileCompleteness({ ...filled, phone: "", photo: false }, false)).toEqual({ missing: 1, percent: 75 });
  });
});

describe("Changing the password", () => {
  it("needs at least 8 characters with both letters and numbers", () => {
    expect(isAcceptablePassword("abc1234")).toBe(false);
    expect(isAcceptablePassword("abcdefgh")).toBe(false);
    expect(isAcceptablePassword("12345678")).toBe(false);
    expect(isAcceptablePassword("abcd1234")).toBe(true);
  });

  it("rates strength from weak to strong", () => {
    expect(passwordScore("")).toBe(0);
    expect(passwordScore("abcdefgh")).toBe(1);
    expect(passwordScore("abcd1234")).toBe(2);
    expect(passwordScore("Abcd1234")).toBe(3);
    expect(passwordScore("Abcd1234!")).toBe(4);
  });
});

describe("Personal information", () => {
  const input = { name: "রাফিয়া", level: "hsc", institution: "ঢাকা কলেজ", phone: "০১৭১২৩৪৫৬৭৮", photo: "keep" };

  it("accepts a Bangladeshi mobile number and stores it in plain digits", () => {
    expect(personalSchema.parse(input).phone).toBe("01712345678");
    expect(personalSchema.parse({ ...input, phone: null }).phone).toBeNull();
  });

  it("rejects a one-letter name, an unknown level and a wrong number", () => {
    expect(personalSchema.safeParse({ ...input, name: "র" }).success).toBe(false);
    expect(personalSchema.safeParse({ ...input, level: "Not A Level!" }).success).toBe(false);
    expect(personalSchema.safeParse({ ...input, phone: "0121234567" }).success).toBe(false);
    expect(personalSchema.safeParse({ ...input, photo: "data:image/png;base64,AAAA" }).success).toBe(false);
  });
});

describe("More page destinations", () => {
  it("opens the five pages the owner supplied and nothing else", () => {
    expect(["personal", "settings", "support", "terms", "privacy"].every((slug) => findMorePage(slug))).toBe(true);
    expect(findMorePage("report")).toBeUndefined();
  });
});

describe("Support WhatsApp link", () => {
  it("has no destination until a number is supplied", () => {
    expect(whatsappLink("")).toBeNull();
  });

  it("adds the country code to a local number", () => {
    expect(whatsappLink("01712-345678")).toMatch(/^https:\/\/wa\.me\/8801712345678\?text=/);
    expect(whatsappLink("8801712345678")).toMatch(/^https:\/\/wa\.me\/8801712345678\?text=/);
  });
});
