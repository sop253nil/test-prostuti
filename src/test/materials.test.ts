import { describe, expect, it } from "vitest";
import { ADMIN_SECTIONS, resourceInputSchema } from "@/lib/admin";

const base = { kind: "oneshot", title: "পদার্থ ওয়ান শট", levelValue: "ssc", subjectId: "", description: "", body: "", active: true };
describe("study materials", () => {
  it("has Manage Books and Study Materials sections", () => {
    const slugs = ADMIN_SECTIONS.map((s) => s.slug);
    expect(slugs).toContain("books");
    expect(slugs).toContain("materials");
  });
  it("accepts a one-shot book with only a view link", () => {
    expect(resourceInputSchema.safeParse({ ...base, linkUrl: "https://drive.google.com/file/d/1" }).success).toBe(true);
  });
  it("rejects a one-shot book with neither file nor link", () => {
    expect(resourceInputSchema.safeParse({ ...base, linkUrl: "" }).success).toBe(false);
  });
  it("rejects a non-http link", () => {
    expect(resourceInputSchema.safeParse({ ...base, linkUrl: "javascript:alert(1)" }).success).toBe(false);
  });
  it("needs a description for a bullet note", () => {
    expect(resourceInputSchema.safeParse({ ...base, kind: "bullet", body: "" }).success).toBe(false);
    expect(resourceInputSchema.safeParse({ ...base, kind: "bullet", body: "এক\nদুই" }).success).toBe(true);
  });
});
