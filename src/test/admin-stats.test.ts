import { describe, expect, it } from "vitest";
import { ADMIN_SECTIONS } from "@/lib/admin";

describe("admin menu", () => {
  it("no longer has AI Management", () => {
    expect((ADMIN_SECTIONS as readonly { slug: string }[]).some((s) => s.slug === "ai")).toBe(false);
  });
});
