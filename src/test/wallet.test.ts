import { describe, expect, it } from "vitest";
import { cleanNumber, validNumber, methodOf } from "@/lib/wallet";

describe("wallet helpers", () => {
  it("normalises Bangla digits, spaces and +88", () => {
    expect(cleanNumber("০১৭১১-২২৩৩৪৪")).toBe("01711223344");
    expect(cleanNumber("+880 1711 223344")).toBe("01711223344");
  });
  it("accepts only Bangladeshi mobile numbers", () => {
    expect(validNumber("01711223344")).toBe(true);
    expect(validNumber("01211223344")).toBe(false);
    expect(validNumber("0171122334")).toBe(false);
  });
  it("knows both methods", () => {
    expect(methodOf("nagad").en).toBe("Nagad");
    expect(methodOf("bkash").en).toBe("bKash");
  });
});
