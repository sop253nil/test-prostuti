import { describe, expect, it } from "vitest";
import { bannerInputSchema, parseBanners, popupDue, popupsPerDay } from "@/lib/banners";

describe("dashboard banners", () => {
  const path = "banner/11111111-1111-4111-8111-111111111111.jpg";
  it("needs a title and a picture for a new banner", () => {
    expect(bannerInputSchema.safeParse({ kind: "banner", title: "মডেল টেস্ট", desktopPath: path }).success).toBe(true);
    expect(bannerInputSchema.safeParse({ kind: "banner", title: "", desktopPath: path }).success).toBe(false);
    expect(bannerInputSchema.safeParse({ kind: "banner", title: "মডেল টেস্ট" }).success).toBe(false);
    expect(bannerInputSchema.safeParse({ kind: "popup", desktopPath: path }).success).toBe(true);
    expect(bannerInputSchema.safeParse({ kind: "banner", title: "মডেল টেস্ট", desktopPath: "../x.jpg" }).success).toBe(false);
  });
  it("keeps popup time and gap in range, with defaults 5 s and 8 h", () => {
    const ok = bannerInputSchema.parse({ kind: "popup", desktopPath: path.replace("banner", "popup") });
    expect([ok.seconds, ok.gapHours]).toEqual([5, 8]);
    expect(bannerInputSchema.safeParse({ kind: "popup", desktopPath: path, seconds: 2 }).success).toBe(false);
    expect(bannerInputSchema.safeParse({ kind: "popup", desktopPath: path, gapHours: 25 }).success).toBe(false);
  });
  it("shows a popup three times a day with an 8 hour gap", () => {
    expect(popupsPerDay(8)).toBe(3);
    expect(popupsPerDay(12)).toBe(2);
    const h = 3_600_000, t0 = 1_000_000_000_000;
    expect(popupDue(null, 8, t0)).toBe(true);
    expect(popupDue(t0, 8, t0 + 7 * h)).toBe(false);
    expect(popupDue(t0, 8, t0 + 8 * h)).toBe(true);
    expect(popupDue(t0 + h, 8, t0)).toBe(true);
  });
  it("reads the public list safely", () => {
    expect(parseBanners(null)).toEqual([]);
    const [b] = parseBanners([{ id: "a", kind: "popup", title: "হ্যালো", description: "", desktop_path: "popup/x.jpg", mobile_path: null, seconds: 99, gap_hours: 0 }]);
    expect(b).toMatchObject({ kind: "popup", mobilePath: "", seconds: 30, gapHours: 1 });
    expect(parseBanners([{ id: 1 }, "x"])).toEqual([]);
  });
});

import { courseCardHtml, courseInputSchema, DEFAULT_COURSES, parseCourses } from "@/lib/courses";
describe("homepage banner and courses", () => {
  const p = "home/11111111-1111-4111-8111-111111111111.jpg";
  it("homepage banners need a title and may carry a detail picture", () => {
    expect(bannerInputSchema.safeParse({ kind: "home", title: "অফার", desktopPath: p, detailPath: p }).success).toBe(true);
    expect(bannerInputSchema.safeParse({ kind: "home", title: "", desktopPath: p }).success).toBe(false);
  });
  it("starts with a Class 6–8 course before SSC", () => {
    expect(DEFAULT_COURSES[0]!.code).toBe("Class 6–8");
    expect(DEFAULT_COURSES[1]!.code).toBe("SSC");
    expect(DEFAULT_COURSES.every((c) => c.description.length > 20)).toBe(true);
  });
  it("escapes course text in the card markup", () => {
    const html = courseCardHtml({ id: "x", title: "<img onerror=1>", code: "A&B", mark: "", subtitle: "", label: "", badge: "", icon: "📘", theme: 9, description: "" }, 0);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("cv v1");
  });
  it("validates and parses courses", () => {
    expect(courseInputSchema.safeParse({ title: "ক", code: "X" }).success).toBe(false);
    expect(courseInputSchema.safeParse({ title: "নতুন কোর্স", code: "X" }).success).toBe(true);
    expect(parseCourses([{ id: "a", title: "T", code: "C", theme: 3 }, { id: 1 }])).toHaveLength(1);
  });
});
