import { describe, expect, it } from "vitest";
import { isWhatsappUrl, siteSettingsSchema } from "@/lib/admin";
import { supportLink, telHref } from "@/lib/site";

describe("site contact settings", () => {
  it("accepts only https WhatsApp links", () => {
    expect(isWhatsappUrl("https://wa.me/8801712345678")).toBe(true);
    expect(isWhatsappUrl("https://chat.whatsapp.com/abc")).toBe(true);
    expect(isWhatsappUrl("http://wa.me/8801712345678")).toBe(false);
    expect(isWhatsappUrl("https://evil.example/wa.me")).toBe(false);
    expect(isWhatsappUrl("javascript:alert(1)")).toBe(false);
  });
  it("validates footer fields but lets them be empty", () => {
    expect(siteSettingsSchema.safeParse({ whatsappUrl: "", address: "", email: "", phone: "" }).success).toBe(true);
    expect(siteSettingsSchema.safeParse({ whatsappUrl: "", address: "ঢাকা", email: "a@b.com", phone: "+8801712345678" }).success).toBe(true);
    expect(siteSettingsSchema.safeParse({ whatsappUrl: "", address: "", email: "nope", phone: "" }).success).toBe(false);
    expect(siteSettingsSchema.safeParse({ whatsappUrl: "", address: "", email: "", phone: "abc" }).success).toBe(false);
  });
  it("adds a greeting to chat links and builds tel links", () => {
    expect(supportLink("https://wa.me/8801712345678")).toContain("text=");
    expect(supportLink("https://chat.whatsapp.com/abc")).toBe("https://chat.whatsapp.com/abc");
    expect(supportLink("https://example.com")).toBeNull();
    expect(telHref("+৮৮০ ১৭১২-৩৪৫৬৭৮")).toBe("tel:+8801712345678");
  });
});
