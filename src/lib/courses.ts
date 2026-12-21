import { z } from "zod";

/** Homepage courses ("তোমার লক্ষ্য অনুযায়ী কোর্স বেছে নাও"), managed from Admin → Courses. */
export type PublicCourse = { id: string; title: string; mark: string; code: string; subtitle: string; label: string; badge: string; icon: string; theme: number; description: string };
export type AdminCourse = PublicCourse & { active: boolean; sort: number; createdAt: string };
export type AdminCourses = { ok: true; items: AdminCourse[] } | { ok: false; reason: "unauthorized" | "unavailable" };
export const COURSE_THEMES = [1, 2, 3, 4, 5, 6] as const;
export const COURSE_THEME_BG: Record<number, string> = {
  1: "linear-gradient(150deg,#ff5f6d,#ff9a44)",
  2: "linear-gradient(150deg,#2a2fa8,#7b4dff)",
  3: "linear-gradient(150deg,#06937f,#4be08f)",
  4: "linear-gradient(150deg,#0a2f5c,#1e88e5)",
  5: "linear-gradient(150deg,#b3126b,#ff6fb5)",
  6: "linear-gradient(150deg,#e8590c,#fbbf24)",
};

export const courseInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(24),
  mark: z.string().trim().max(3).default(""),
  subtitle: z.string().trim().max(60).default(""),
  label: z.string().trim().max(50).default(""),
  badge: z.string().trim().max(16).default(""),
  icon: z.string().trim().min(1).max(8).default("📘"),
  theme: z.number().int().min(1).max(6).default(1),
  description: z.string().trim().max(4000).default(""),
  active: z.boolean().default(true),
});
export type CourseInput = z.input<typeof courseInputSchema>;

const D = (id: number, c: Omit<PublicCourse, "id">): PublicCourse => ({ id: `default-${id}`, ...c });
/** Shown until the admin has saved courses (and whenever the list cannot be loaded). */
export const DEFAULT_COURSES: PublicCourse[] = [
  D(1, { title: "Class 6–8 Foundation", mark: "F", code: "Class 6–8", subtitle: "Strong Foundation", label: "Junior Level", badge: "New", icon: "🌱", theme: 3, description: "ষষ্ঠ থেকে অষ্টম শ্রেণির শিক্ষার্থীদের জন্য শক্ত ভিত্তি গড়ার কোর্স।\n\n• বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও সামাজিক বিজ্ঞানের অধ্যায়ভিত্তিক অনুশীলন\n• প্রতিটি অধ্যায়ের পর ছোট মডেল টেস্ট\n• সহজ ভাষায় নোট ও বুলেট পয়েন্ট\n• ভুল উত্তরের ব্যাখ্যা ও প্রতিদিনের পড়ার টাস্ক" }),
  D(2, { title: "SSC Complete Preparation", mark: "S", code: "SSC", subtitle: "Complete Preparation", label: "Class 9–10", badge: "Popular", icon: "📘", theme: 1, description: "নবম–দশম শ্রেণি ও এসএসসি পরীক্ষার পূর্ণ প্রস্তুতি।\n\n• সব বিষয়ের অধ্যায়ভিত্তিক MCQ ও সৃজনশীল প্রশ্ন\n• বোর্ড প্রশ্নের আদলে মডেল টেস্ট\n• ওয়ান শট বই ও বুলেট পয়েন্টস দিয়ে দ্রুত রিভিশন\n• পরীক্ষার ফলাফল, উত্তরপত্র ও পারফরম্যান্স বিশ্লেষণ" }),
  D(3, { title: "HSC Academic", mark: "H", code: "HSC", subtitle: "Academic Course", label: "Class 11–12", badge: "New", icon: "🎓", theme: 2, description: "একাদশ–দ্বাদশ শ্রেণি ও এইচএসসির একাডেমিক কোর্স।\n\n• বিভাগ অনুযায়ী বিষয়ভিত্তিক প্রস্তুতি\n• অধ্যায় শেষে পরীক্ষা ও লিডারবোর্ডে প্রতিযোগিতা\n• কঠিন টপিকের সহজ নোট\n• AI টিউটরের সাহায্যে যেকোনো সময় প্রশ্নের উত্তর" }),
  D(4, { title: "Admission Test Preparation", mark: "A", code: "Admission", subtitle: "Exam Preparation", label: "Medical & University", badge: "", icon: "🩺", theme: 3, description: "মেডিকেল ও বিশ্ববিদ্যালয় ভর্তি পরীক্ষার প্রস্তুতি।\n\n• ভর্তি পরীক্ষার ধরনে MCQ অনুশীলন\n• সময় ধরে মডেল টেস্ট ও নেগেটিভ মার্কিং অভ্যাস\n• গুরুত্বপূর্ণ টপিকের দ্রুত রিভিশন নোট" }),
  D(5, { title: "BCS Prelim & Written", mark: "B", code: "BCS", subtitle: "Complete Guideline", label: "Graduate & above", badge: "", icon: "🏛️", theme: 4, description: "বিসিএস প্রিলি, লিখিত ও ভাইভার সম্পূর্ণ গাইডলাইন।\n\n• বাংলা, ইংরেজি, গণিত, সাধারণ জ্ঞান ও বর্তমান বিষয়াবলি\n• বিগত বছরের প্রশ্ন ও মডেল টেস্ট\n• লিখিত পরীক্ষার জন্য উত্তর লেখার অনুশীলন" }),
  D(6, { title: "English Language Skills", mark: "Aa", code: "English", subtitle: "Language Course", label: "Class 6–8", badge: "", icon: "💬", theme: 5, description: "ইংরেজি বলা, লেখা ও গ্রামারে আত্মবিশ্বাসী হওয়ার কোর্স।\n\n• Spoken English ও দৈনন্দিন কথোপকথন\n• Grammar-এর সহজ নিয়ম ও অনুশীলন\n• শব্দভান্ডার ও Writing অভ্যাস" }),
  D(7, { title: "Bank & Government Jobs", mark: "J", code: "Jobs", subtitle: "Preparation", label: "Open to everyone", badge: "", icon: "💼", theme: 6, description: "ব্যাংক ও সরকারি চাকরির পরীক্ষার প্রস্তুতি।\n\n• গণিত, ইংরেজি, বাংলা ও সাধারণ জ্ঞান\n• নিয়োগ পরীক্ষার ধরনে মডেল টেস্ট\n• দ্রুত সমাধানের কৌশল" }),
];

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** One homepage card, in the same markup the page was built with. Every visitor-visible string is escaped. */
export function courseCardHtml(c: PublicCourse, i: number): string {
  const theme = COURSE_THEMES.includes(c.theme as 1) ? c.theme : 1;
  const mark = c.mark || c.code.slice(0, 1).toUpperCase();
  return `<div class="gl cc rv${c.badge ? " hot" : ""}" style="--i:${Math.min(i, 8)}" role="button" tabindex="0" data-course="${esc(c.id)}" aria-label="${esc(c.title)} — বিস্তারিত দেখো"><div class="cv v${theme}">${c.badge ? `<span class="tagh">${esc(c.badge)}</span>` : ""}<u aria-hidden="true">${esc(mark)}</u><i class="cvi" aria-hidden="true">${esc(c.icon)}</i><div class="cvt"><small>${esc(c.label || c.code)}</small><b>${esc(c.code)}</b><em>${esc(c.subtitle)}</em></div></div><h4>${esc(c.title)}</h4><span>${esc(c.label)}</span></div>`;
}

export function parseCourses(data: unknown): PublicCourse[] {
  if (!Array.isArray(data)) return [];
  const out: PublicCourse[] = [];
  for (const r of data as Record<string, unknown>[]) {
    if (!r || typeof r !== "object" || typeof r["id"] !== "string" || typeof r["title"] !== "string" || typeof r["code"] !== "string") continue;
    const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
    out.push({ id: r["id"], title: r["title"], code: r["code"], mark: s("mark"), subtitle: s("subtitle"), label: s("label"), badge: s("badge"), icon: s("icon") || "📘", theme: typeof r["theme"] === "number" ? r["theme"] : 1, description: s("description") });
  }
  return out;
}
