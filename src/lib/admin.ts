import { z } from "zod";

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200),
});
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export type AdminLoginResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "locked" | "unconfigured"; retryMinutes?: number };

export type AdminSession = { configured: boolean; signedIn: boolean; username: string | null };

export const ADMIN_COOKIE = "prostuti_admin";
/** Hours an admin stays signed in. */
export const ADMIN_SESSION_HOURS = 8;

/** Sidebar sections of the admin panel. Each opens `/admin/<slug>`; the pages are filled in one by one. */
export const ADMIN_SECTIONS = [
  { slug: "students", label: "Students Management", bn: "শিক্ষার্থী ব্যবস্থাপনা", icon: "users" },
  { slug: "courses", label: "Courses", bn: "কোর্স ব্যবস্থাপনা", icon: "graduation" },
  { slug: "levels", label: "Level & Sub", bn: "লেভেল ও বিষয়", icon: "layers" },
  { slug: "books", label: "Manage Books", bn: "বই ব্যবস্থাপনা", icon: "book" },
  { slug: "materials", label: "Study Materials", bn: "স্টাডি ম্যাটেরিয়ালস", icon: "library" },
  { slug: "content", label: "Content Management", bn: "কনটেন্ট ব্যবস্থাপনা", icon: "megaphone" },
  { slug: "questions", label: "Question Bank", bn: "প্রশ্ন ব্যাংক", icon: "database" },
  { slug: "exams", label: "Exam Setup", bn: "পরীক্ষা সেটআপ", icon: "clipboard" },
  { slug: "withdrawals", label: "Withdraw Management", bn: "উইথড্র ব্যবস্থাপনা", icon: "banknote" },
  { slug: "plans", label: "Plans Management", bn: "প্ল্যান ব্যবস্থাপনা", icon: "wallet" },
  { slug: "notifications", label: "Push Notification", bn: "পুশ নোটিফিকেশন", icon: "bell" },
  { slug: "support", label: "Customer Support", bn: "কাস্টমার সাপোর্ট", icon: "headset" },
] as const;
export type AdminSlug = (typeof ADMIN_SECTIONS)[number]["slug"];

/** Student counts for the overview. "Active" = studied or took an exam in the last 7 days. */
export type AdminStats =
  | { ok: true; total: number; active: number; paid: number; free: number; windowDays: number }
  | { ok: false; reason: "unauthorized" | "unavailable" };

/** A student counts as Active while the app has pinged within this window (the dashboard pings about once a minute). */
export const ONLINE_WINDOW_MS = 3 * 60 * 1000;

export type StudentRow = {
  id: string;
  name: string;
  phone: string | null;
  level: string | null;
  institution: string | null;
  joinedAt: string | null;
  lastSeenAt: string | null;
};
export type StudentList =
  | { ok: true; now: string; students: StudentRow[] }
  | { ok: false; reason: "unauthorized" | "unavailable" };

export type StudentDetail =
  | {
      ok: true;
      summary: { total_minutes: number; session_count: number; days: { day: string; minutes: number }[]; subjects: { subject: string; minutes: number }[] };
      attempts: { id: string; at: string; kind: "mcq" | "model" | "live" | "cq"; title: string; mode: "practice" | "exam"; correct: number; total: number; percent: number; seconds: number }[];
    }
  | { ok: false; reason: "unauthorized" | "unavailable" };

/** Active only if seen recently; `now` comes from the server so a wrong device clock cannot skew it. */
export const isOnline = (lastSeenAt: string | null, now: number) => Boolean(lastSeenAt) && now - new Date(lastSeenAt as string).getTime() < ONLINE_WINDOW_MS;

/** A level with its subjects, as the admin sees it. `students` counts accounts that picked it. */
export type AdminLevel = {
  value: string;
  label: string;
  group: string;
  description: string;
  sort: number;
  active: boolean;
  students: number;
  subjects: { id: string; name: string; group: string; sort: number; bookUrl: string; topicCount: number }[];
};
export type AdminLevels = { ok: true; levels: AdminLevel[] } | { ok: false; reason: "unauthorized" | "unavailable" };
export type AdminEdit = { ok: true } | { ok: false; reason: "unauthorized" | "invalid" | "duplicate" | "in_use" | "unavailable"; count?: number };

export const levelInputSchema = z.object({
  value: z.string().regex(/^[a-z0-9_]{2,40}$/).optional(),
  label: z.string().trim().min(1).max(60),
  group: z.string().trim().min(1).max(40),
  description: z.string().trim().max(200).default(""),
  active: z.boolean().default(true),
});
export type LevelInput = z.input<typeof levelInputSchema>;

export const subjectInputSchema = z.object({
  id: z.string().uuid().optional(),
  levelValue: z.string().regex(/^[a-z0-9_]{2,40}$/),
  name: z.string().trim().min(1).max(80),
  group: z.string().trim().max(40).default(""),
  /** Link the student's "View" button opens; empty means no book yet. */
  bookUrl: z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v)).default(""),
  /** How many topics the subject has in total; 0 leaves it unset (Daily Task then assumes 10). */
  topicCount: z.coerce.number().int().min(0).max(300).default(0),
});
export type SubjectInput = z.input<typeof subjectInputSchema>;

/** Several subjects at once: one per line, optionally written as `group:name`. */
export const bulkSubjectsSchema = z.object({ levelValue: z.string().regex(/^[a-z0-9_]{2,40}$/), text: z.string().max(8000) });

export function parseSubjectLines(text: string): { name: string; group: string }[] {
  const seen = new Set<string>();
  const out: { name: string; group: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const at = line.indexOf(":");
    const group = (at > 0 ? line.slice(0, at) : "").trim().slice(0, 40);
    const name = (at > 0 ? line.slice(at + 1) : line).trim().slice(0, 80);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, group });
  }
  return out;
}

/* Question bank */
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_BN: Record<Difficulty, string> = { easy: "সহজ", medium: "মাঝারি", hard: "কঠিন" };

export const questionInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    levelValue: z.string().regex(/^[a-z0-9_]{2,40}$/),
    subjectId: z.string().uuid(),
    body: z.string().trim().min(3).max(1000),
    difficulty: z.enum(DIFFICULTIES),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
    correct: z.number().int().min(0).max(5),
    explanation: z.string().trim().max(1000).default(""),
  })
  .refine((q) => q.correct < q.options.length, { path: ["correct"] })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, { path: ["options"] });
export type QuestionInput = z.input<typeof questionInputSchema>;

export type AdminQuestion = { id: string; levelValue: string; subjectId: string; body: string; difficulty: Difficulty; options: string[]; correct: number; explanation: string; createdAt: string };
export type AdminQuestions = { ok: true; questions: AdminQuestion[] } | { ok: false; reason: "unauthorized" | "unavailable" };

/* Plans management */
export const planInputSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]{2,40}$/).optional(),
    name: z.string().trim().min(1).max(40),
    tagline: z.string().trim().max(120).default(""),
    monthly: z.number().int().min(0).max(100000),
    yearMonths: z.number().int().min(0).max(12),
    popular: z.boolean(),
    active: z.boolean(),
    features: z.array(z.string().trim().min(1).max(120)).min(1).max(12),
  })
  .refine((p) => p.monthly === 0 || p.yearMonths >= 1, { path: ["yearMonths"] })
  .refine((p) => p.id !== "free" || p.monthly === 0, { path: ["monthly"] });
export type PlanInput = z.input<typeof planInputSchema>;
export type AdminPlan = { id: string; name: string; tagline: string; monthly: number; yearMonths: number; popular: boolean; active: boolean; features: string[]; sort: number; subscribers: number };
export type AdminPlans = { ok: true; plans: AdminPlan[] } | { ok: false; reason: "unauthorized" | "unavailable" };

/* Exam setup: creative (সৃজনশীল) questions */
export const CQ_LABELS = ["ক", "খ", "গ", "ঘ"] as const;
/** The standard creative-question split: each part has its own kind and marks. */
export const CQ_PARTS = [
  { label: "ক", kind: "জ্ঞানমূলক", marks: 1 },
  { label: "খ", kind: "অনুধাবনমূলক", marks: 2 },
  { label: "গ", kind: "প্রয়োগমূলক", marks: 3 },
  { label: "ঘ", kind: "উচ্চতর দক্ষতা", marks: 4 },
] as const;

export const creativeInputSchema = z.object({
  id: z.string().uuid().optional(),
  levelValue: z.string().regex(/^[a-z0-9_]{2,40}$/),
  subjectId: z.string().uuid(),
  difficulty: z.enum(DIFFICULTIES),
  stem: z.string().trim().min(3).max(1500),
  parts: z.array(z.object({ q: z.string().trim().min(3).max(500), model: z.string().trim().max(1500).default("") })).length(4),
});
export type CreativeInput = z.input<typeof creativeInputSchema>;
export type AdminCreative = { id: string; levelValue: string; subjectId: string; difficulty: Difficulty; stem: string; parts: { q: string; model: string }[]; createdAt: string };
export type AdminCreatives = { ok: true; items: AdminCreative[] } | { ok: false; reason: "unauthorized" | "unavailable" };

/* Content management: learning resources (শিক্ষা উপকরণ) */
export const RESOURCE_KINDS = ["oneshot", "bullet"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export const RESOURCE_KIND_BN: Record<ResourceKind, string> = { oneshot: "ওয়ান শট বই", bullet: "বুলেট পয়েন্টস" };
export const RESOURCE_MAX_BYTES = 50 * 1024 * 1024;
/** File types the resources bucket accepts, and the extension each is stored under. */
export const RESOURCE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "image/png": "png",
  "image/jpeg": "jpg",
};
export const RESOURCE_ACCEPT = ".pdf,.docx,.pptx,.png,.jpg,.jpeg";

export const resourceUploadSchema = z.object({
  type: z.string().max(120).refine((t) => t in RESOURCE_TYPES),
  size: z.number().int().min(1).max(RESOURCE_MAX_BYTES),
});
export type ResourceUploadTicket = { ok: true; path: string; token: string } | { ok: false; reason: "unauthorized" | "invalid" | "unavailable" };

export const resourceInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    kind: z.enum(RESOURCE_KINDS),
    title: z.string().trim().min(2).max(120),
    /** "" means every level. */
    levelValue: z.string().regex(/^([a-z0-9_]{2,40})?$/).default(""),
    /** "" means no particular subject. */
    subjectId: z.string().uuid().or(z.literal("")).default(""),
    description: z.string().trim().max(300).default(""),
    body: z.string().trim().max(6000).default(""),
    /** A web link where the book can be viewed (Drive, website …); "" means none. */
    linkUrl: z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v)).default(""),
    filePath: z.string().regex(/^oneshot\/[0-9a-f-]{36}\.(pdf|docx|pptx|png|jpg)$/).optional(),
    fileName: z.string().trim().max(200).optional(),
    fileSize: z.number().int().min(0).max(RESOURCE_MAX_BYTES).optional(),
    active: z.boolean().default(true),
  })
  .refine((r) => r.kind !== "bullet" || r.body.length > 0, { path: ["body"] })
  .refine((r) => r.kind !== "oneshot" || Boolean(r.filePath) || Boolean(r.linkUrl) || Boolean(r.id), { path: ["filePath"] })
  .refine((r) => r.subjectId === "" || r.levelValue !== "", { path: ["subjectId"] });
export type ResourceInput = z.input<typeof resourceInputSchema>;
export type AdminResource = { id: string; kind: ResourceKind; title: string; levelValue: string; subjectId: string; description: string; body: string; linkUrl: string; filePath: string; fileName: string; fileSize: number; active: boolean; createdAt: string };
export type AdminResources = { ok: true; items: AdminResource[] } | { ok: false; reason: "unauthorized" | "unavailable" };

/** Bullet points are typed one per line; a leading "-", "•" or "*" is optional. */
export const bulletLines = (body: string) => body.split(/\r?\n/).map((l) => l.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean);

export const formatBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/* ───────── Withdraw requests ───────── */
export const WITHDRAW_STATUSES = ["pending", "approved", "rejected"] as const;
export type AdminWithdrawal = { id: string; userId: string; name: string; method: "bkash" | "nagad"; accountNumber: string; amount: number; status: (typeof WITHDRAW_STATUSES)[number]; createdAt: string; decidedAt: string };
export type AdminWithdrawals = { ok: true; items: AdminWithdrawal[] } | { ok: false; reason: "unauthorized" | "unavailable" };
export const withdrawDecisionSchema = z.object({ id: z.string().uuid().or(z.string().min(1).max(60)), status: z.enum(["approved", "rejected"]) });

/* ───────── Customer support & homepage footer contact ───────── */
const BN = "০১২৩৪৫৬৭৮৯";
export const toEnDigits = (v: string) => v.replace(/[০-৯]/g, (c) => String(BN.indexOf(c)));
/** A WhatsApp chat link: https://wa.me/…, https://api.whatsapp.com/… or a whatsapp.com group/channel link. */
export const isWhatsappUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.hostname === "wa.me" || u.hostname === "whatsapp.com" || u.hostname.endsWith(".whatsapp.com"));
  } catch { return false; }
};
export const siteSettingsSchema = z.object({
  whatsappUrl: z.string().trim().max(300).refine((v) => v === "" || isWhatsappUrl(v)),
  address: z.string().trim().max(200),
  email: z.string().trim().max(120).refine((v) => v === "" || /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v)),
  phone: z.string().trim().max(30).refine((v) => v === "" || /^\+?[0-9০-৯][0-9০-৯\s-]{5,}$/.test(v)),
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;
export type AdminSite = { ok: true; settings: SiteSettings } | { ok: false; reason: "unauthorized" | "unavailable" };
