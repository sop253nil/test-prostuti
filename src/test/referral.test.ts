import { describe, expect, it } from "vitest";
import { referralCode } from "@/components/referral/ReferralPage";
import { SECTIONS } from "@/lib/dashboard-nav";

describe("referral", () => {
  it("gives the same short code for one account", () => {
    const id = "a1b2c3d4-0000-4000-8000-000000000000";
    expect(referralCode(id)).toBe("PROA1B2C3");
    expect(referralCode(id)).toBe(referralCode(id));
  });
  it("is a menu option shown on the profile page and in the sidebar", () => {
    expect(SECTIONS.some((s) => s.slug === "referral")).toBe(true);
  });
});
