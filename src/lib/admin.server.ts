import { deleteCookie, getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { ADMIN_COOKIE, ADMIN_SESSION_HOURS, type AdminLoginInput, type AdminLoginResult, type AdminSession, type AdminStats, type AdminLevel, type AdminLevels, type AdminEdit, type StudentDetail, type StudentList, bulkSubjectsSchema, levelInputSchema, parseSubjectLines, subjectInputSchema, questionInputSchema, type AdminQuestion, type AdminCreative, type AdminCreatives, creativeInputSchema, resourceInputSchema, resourceUploadSchema, RESOURCE_TYPES, type AdminResource, type AdminResources, type ResourceUploadTicket, type AdminPlans, type AdminQuestions, planInputSchema, type AdminWithdrawals, withdrawDecisionSchema, siteSettingsSchema, type AdminSite } from "./admin";
import { courseInputSchema, type AdminCourse, type AdminCourses } from "./courses";
import { bannerInputSchema, bannerUploadSchema, BANNER_IMAGE_TYPES, type AdminBanner, type AdminBanners, type BannerUploadTicket } from "./banners";
import { readSession, safeEqual, signSession, verifyPassword } from "./admin.crypto";

/**
 * Admin credentials never live in the code or the browser. The owner sets them as server environment variables:
 *   ADMIN_USERNAME, ADMIN_PASSWORD_HASH (or ADMIN_PASSWORD) and ADMIN_SESSION_SECRET (32+ random characters).
 */
function config() {
  const username = process.env['ADMIN_USERNAME']?.trim();
  const hash = process.env['ADMIN_PASSWORD_HASH']?.trim();
  const plain = process.env['ADMIN_PASSWORD'];
  const secret = process.env['ADMIN_SESSION_SECRET'];
  if (!username || !(hash || plain) || !secret || secret.length < 32) return null;
  return { username, hash, plain, secret };
}

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; since: number }>();

function clientKey(): string {
  const request = getRequest();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function adminSessionStatus(): Promise<AdminSession> {
  const cfg = config();
  if (!cfg) return { configured: false, signedIn: false, username: null };
  const session = await readSession(cfg.secret, getCookie(ADMIN_COOKIE));
  return { configured: true, signedIn: Boolean(session), username: session?.username ?? null };
}

export async function adminSignIn(input: AdminLoginInput): Promise<AdminLoginResult> {
  const cfg = config();
  if (!cfg) return { ok: false, reason: "unconfigured" };

  const key = clientKey();
  const now = Date.now();
  const seen = failures.get(key);
  if (seen && now - seen.since > WINDOW_MS) failures.delete(key);
  const current = failures.get(key);
  if (current && current.count >= MAX_FAILURES) {
    return { ok: false, reason: "locked", retryMinutes: Math.max(1, Math.ceil((current.since + WINDOW_MS - now) / 60000)) };
  }

  // Both checks always run, so a wrong username takes as long as a wrong password.
  const userOk = await safeEqual(input.username, cfg.username);
  const passOk = cfg.hash ? await verifyPassword(input.password, cfg.hash) : await safeEqual(input.password, cfg.plain ?? "");
  if (!(userOk && passOk)) {
    failures.set(key, { count: (current?.count ?? 0) + 1, since: current?.since ?? now });
    await sleep(600);
    return { ok: false, reason: "invalid" };
  }

  failures.delete(key);
  const token = await signSession(cfg.secret, cfg.username, ADMIN_SESSION_HOURS * 3600 * 1000);
  setCookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: new URL(getRequest().url).protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_HOURS * 3600,
  });
  return { ok: true };
}

export function adminSignOut(): void {
  deleteCookie(ADMIN_COOKIE, { path: "/" });
}

const ACTIVE_DAYS = 7;

export async function adminStudentStats(): Promise<AdminStats> {
  if (!(await adminSessionStatus()).signedIn) return { ok: false, reason: "unauthorized" };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const since = new Date(Date.now() - ACTIVE_DAYS * 86400000);
    const day = since.toISOString().slice(0, 10);
    const [total, sessions, attempts, subs] = await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("study_sessions").select("user_id").gte("studied_on", day).limit(50000),
      db.from("exam_attempts").select("user_id").gte("taken_at", since.toISOString()).limit(50000),
      db.from("subscriptions").select("user_id, plan, status, current_period_end").limit(50000),
    ]);
    if (total.error || sessions.error || attempts.error || subs.error) return { ok: false, reason: "unavailable" };
    const active = new Set<string>([...(sessions.data ?? []), ...(attempts.data ?? [])].map((row: { user_id: string }) => row.user_id));
    // Everyone starts free; a student is paid while they hold an active, unexpired subscription to a plan other than free.
    const now = Date.now();
    const paid = new Set<string>(((subs.data ?? []) as { user_id: string; plan: string; status: string; current_period_end: string | null }[])
      .filter((s) => s.status === "active" && s.plan !== "free" && (!s.current_period_end || new Date(s.current_period_end).getTime() > now))
      .map((s) => s.user_id));
    const all = total.count ?? 0;
    return { ok: true, total: all, active: active.size, paid: Math.min(paid.size, all), free: Math.max(0, all - paid.size), windowDays: ACTIVE_DAYS };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const adminDb = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;

export async function adminStudentList(): Promise<StudentList> {
  if (!(await adminSessionStatus()).signedIn) return { ok: false, reason: "unauthorized" };
  try {
    const { data, error } = await (await adminDb())
      .from("profiles")
      .select("id, full_name, phone, level, institution, created_at, last_seen_at")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) return { ok: false, reason: "unavailable" };
    const students = (data ?? []).map((row: Record<string, string | null>) => ({
      id: row["id"] as string,
      name: (row["full_name"] ?? "").trim() || "নামহীন",
      phone: row["phone"] ?? null,
      level: row["level"] ?? null,
      institution: row["institution"] ?? null,
      joinedAt: row["created_at"] ?? null,
      lastSeenAt: row["last_seen_at"] ?? null,
    }));
    return { ok: true, now: new Date().toISOString(), students };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminStudentDetail(id: string): Promise<StudentDetail> {
  if (!(await adminSessionStatus()).signedIn) return { ok: false, reason: "unauthorized" };
  if (!UUID.test(id)) return { ok: false, reason: "unavailable" };
  try {
    const db = await adminDb();
    const [sessions, attempts] = await Promise.all([
      db.from("study_sessions").select("subject, minutes, studied_on").eq("user_id", id).limit(20000),
      db.from("exam_attempts").select("id, kind, title, mode, correct, total, percent, seconds, taken_at").eq("user_id", id).order("taken_at", { ascending: false }).limit(500),
    ]);
    if (sessions.error || attempts.error) return { ok: false, reason: "unavailable" };
    const byDay = new Map<string, number>();
    const bySubject = new Map<string, number>();
    let total = 0;
    for (const row of sessions.data ?? []) {
      byDay.set(row.studied_on, (byDay.get(row.studied_on) ?? 0) + row.minutes);
      bySubject.set(row.subject, (bySubject.get(row.subject) ?? 0) + row.minutes);
      total += row.minutes;
    }
    return {
      ok: true,
      summary: {
        total_minutes: total,
        session_count: (sessions.data ?? []).length,
        days: [...byDay].map(([day, minutes]) => ({ day, minutes })),
        subjects: [...bySubject].map(([subject, minutes]) => ({ subject, minutes })).sort((a, b) => b.minutes - a.minutes),
      },
      attempts: (attempts.data ?? []).map((r: any) => ({ id: r.id, at: r.taken_at, kind: r.kind, title: r.title, mode: r.mode, correct: r.correct, total: r.total, percent: r.percent, seconds: r.seconds })),
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Levels and subjects ───────── */

const deny = { ok: false, reason: "unauthorized" } as const;
const isAdmin = async () => (await adminSessionStatus()).signedIn;
const newLevelCode = () => `lv_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;

export async function adminLevelList(): Promise<AdminLevels> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const [levels, subjects, profiles] = await Promise.all([
      db.from("levels").select("value, label, group_name, description, sort_order, active").order("sort_order", { ascending: true }),
      db.from("level_subjects").select("id, level_value, name, group_name, sort_order, book_url, topic_count").order("sort_order", { ascending: true }).limit(20000),
      db.from("profiles").select("level").limit(50000),
    ]);
    if (levels.error || subjects.error || profiles.error) return { ok: false, reason: "unavailable" };
    const counts = new Map<string, number>();
    for (const row of profiles.data ?? []) if (row.level) counts.set(row.level, (counts.get(row.level) ?? 0) + 1);
    const by = new Map<string, AdminLevel["subjects"]>();
    for (const row of subjects.data ?? []) {
      const list = by.get(row.level_value) ?? [];
      list.push({ id: row.id, name: row.name, group: row.group_name ?? "", sort: row.sort_order, bookUrl: (row as { book_url?: string | null }).book_url ?? "", topicCount: (row as { topic_count?: number | null }).topic_count ?? 0 });
      by.set(row.level_value, list);
    }
    return {
      ok: true,
      levels: (levels.data ?? []).map((row: any) => ({
        value: row.value, label: row.label, group: row.group_name, description: row.description ?? "", sort: row.sort_order, active: row.active,
        students: counts.get(row.value) ?? 0, subjects: by.get(row.value) ?? [],
      })),
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

const fail = (error: { code?: string } | null): AdminEdit => ({ ok: false, reason: error?.code === "23505" ? "duplicate" : "unavailable" });

export async function adminLevelSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = levelInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const input = parsed.data;
  try {
    const db = await adminDb();
    const fields = { label: input.label, group_name: input.group, description: input.description, active: input.active };
    if (input.value) {
      const { error } = await db.from("levels").update(fields).eq("value", input.value);
      return error ? fail(error) : { ok: true };
    }
    const { data: last } = await db.from("levels").select("sort_order").order("sort_order", { ascending: false }).limit(1);
    const { error } = await db.from("levels").insert({ value: newLevelCode(), ...fields, sort_order: ((last?.[0]?.sort_order as number | undefined) ?? 0) + 10 });
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminLevelDelete(value: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!/^[a-z0-9_]{2,40}$/.test(value)) return { ok: false, reason: "invalid" };
  try {
    const db = await adminDb();
    const { count, error: countError } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("level", value);
    if (countError) return { ok: false, reason: "unavailable" };
    if ((count ?? 0) > 0) return { ok: false, reason: "in_use", count: count ?? 0 };
    const { error } = await db.from("levels").delete().eq("value", value);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Moves a level one place up or down in the signup list by swapping its order number with the neighbour's. */
export async function adminLevelMove(value: string, direction: "up" | "down"): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { data, error } = await db.from("levels").select("value, sort_order").order("sort_order", { ascending: true });
    if (error || !data) return { ok: false, reason: "unavailable" };
    const index = data.findIndex((row: any) => row.value === value);
    const other = data[index + (direction === "up" ? -1 : 1)];
    if (index < 0 || !other) return { ok: true };
    const mine = data[index];
    await db.from("levels").update({ sort_order: other.sort_order }).eq("value", mine.value);
    await db.from("levels").update({ sort_order: mine.sort_order }).eq("value", other.value);
    if (other.sort_order === mine.sort_order) {
      // Equal order numbers cannot be swapped: renumber the whole list instead.
      for (const [i, row] of data.entries()) await db.from("levels").update({ sort_order: (i + 1) * 10 }).eq("value", row.value);
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminSubjectSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = subjectInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const input = parsed.data;
  try {
    const db = await adminDb();
    if (input.id) {
      const { error } = await db.from("level_subjects").update({ name: input.name, group_name: input.group, book_url: input.bookUrl || null, topic_count: input.topicCount || null }).eq("id", input.id);
      return error ? fail(error) : { ok: true };
    }
    const { data: last } = await db.from("level_subjects").select("sort_order").eq("level_value", input.levelValue).order("sort_order", { ascending: false }).limit(1);
    const { error } = await db.from("level_subjects").insert({ level_value: input.levelValue, name: input.name, group_name: input.group, book_url: input.bookUrl || null, topic_count: input.topicCount || null, sort_order: ((last?.[0]?.sort_order as number | undefined) ?? 0) + 10 });
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminSubjectsAdd(raw: unknown): Promise<AdminEdit & { added?: number }> {
  if (!(await isAdmin())) return deny;
  const parsed = bulkSubjectsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const items = parseSubjectLines(parsed.data.text).slice(0, 200);
  if (items.length === 0) return { ok: false, reason: "invalid" };
  try {
    const db = await adminDb();
    const { data: last } = await db.from("level_subjects").select("sort_order").eq("level_value", parsed.data.levelValue).order("sort_order", { ascending: false }).limit(1);
    const start = (last?.[0]?.sort_order as number | undefined) ?? 0;
    const { data, error } = await db
      .from("level_subjects")
      .upsert(items.map((item, i) => ({ level_value: parsed.data.levelValue, name: item.name, group_name: item.group, sort_order: start + (i + 1) * 10 })), { onConflict: "level_value,name", ignoreDuplicates: true })
      .select("id");
    return error ? fail(error) : { ok: true, added: data?.length ?? 0 };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminSubjectDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, reason: "invalid" };
  try {
    const { error } = await (await adminDb()).from("level_subjects").delete().eq("id", id);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Loads the Bangladesh starter levels and subjects into an empty database. Existing ones are left untouched. */
export async function adminLevelsSeed(): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  try {
    const { DEFAULT_LEVELS } = await import("./levels.seed");
    const db = await adminDb();
    const { error } = await db.from("levels").upsert(DEFAULT_LEVELS.map((l, i) => ({ value: l.value, label: l.label, group_name: l.group, sort_order: (i + 1) * 10 })), { onConflict: "value", ignoreDuplicates: true });
    if (error) return fail(error);
    const rows = DEFAULT_LEVELS.flatMap((l) => l.subjects.map((s, i) => ({ level_value: l.value, name: s.name, group_name: s.group, sort_order: (i + 1) * 10 })));
    for (let i = 0; i < rows.length; i += 500) {
      const part = await db.from("level_subjects").upsert(rows.slice(i, i + 500), { onConflict: "level_value,name", ignoreDuplicates: true });
      if (part.error) return fail(part.error);
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Question bank ───────── */
const toQuestion = (row: any): AdminQuestion => ({
  id: row.id, levelValue: row.level_value, subjectId: row.subject_id, body: row.body, difficulty: row.difficulty,
  options: Array.isArray(row.options) ? row.options.map(String) : [], correct: row.correct_index, explanation: row.explanation ?? "", createdAt: row.created_at,
});

export async function adminQuestionList(): Promise<AdminQuestions> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { data, error } = await db.from("questions").select("id, level_value, subject_id, body, difficulty, options, correct_index, explanation, created_at").order("created_at", { ascending: false }).limit(5000);
    if (error) return { ok: false, reason: "unavailable" };
    return { ok: true, questions: (data ?? []).map(toQuestion) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminQuestionSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = questionInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const q = parsed.data;
  try {
    const db = await adminDb();
    // The subject has to belong to the chosen level.
    const { data: subject } = await db.from("level_subjects").select("id").eq("id", q.subjectId).eq("level_value", q.levelValue).maybeSingle();
    if (!subject) return { ok: false, reason: "invalid" };
    const row = { level_value: q.levelValue, subject_id: q.subjectId, body: q.body, difficulty: q.difficulty, options: q.options, correct_index: q.correct, explanation: q.explanation };
    const { error } = q.id ? await db.from("questions").update(row).eq("id", q.id) : await db.from("questions").insert(row);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminQuestionDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { error } = await db.from("questions").delete().eq("id", id);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Plans ───────── */
export async function adminPlanList(): Promise<AdminPlans> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const [plans, subs, students] = await Promise.all([
      db.from("plans").select("id, name, tagline, monthly, year_months, popular, active, features, sort_order").order("sort_order", { ascending: true }),
      db.from("subscriptions").select("plan, status"),
      db.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    if (plans.error || !plans.data) return { ok: false, reason: "unavailable" };
    const paid = new Map<string, number>();
    for (const row of subs.data ?? []) if (row.status === "active" && row.plan !== "free") paid.set(row.plan, (paid.get(row.plan) ?? 0) + 1);
    const paidTotal = [...paid.values()].reduce((a, b) => a + b, 0);
    return {
      ok: true,
      plans: plans.data.map((row: any) => ({
        id: row.id, name: row.name, tagline: row.tagline ?? "", monthly: row.monthly, yearMonths: row.year_months, popular: row.popular, active: row.active,
        features: Array.isArray(row.features) ? row.features.map(String) : [], sort: row.sort_order,
        // Students without a paid plan are on the free plan.
        subscribers: row.id === "free" ? Math.max(0, (students.count ?? 0) - paidTotal) : (paid.get(row.id) ?? 0),
      })),
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminPlanSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = planInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const p = parsed.data;
  try {
    const db = await adminDb();
    const row = { name: p.name, tagline: p.tagline, monthly: p.monthly, year_months: p.monthly === 0 ? 0 : p.yearMonths, popular: p.popular, active: p.id === "free" ? true : p.active, features: p.features };
    // Only one plan carries the "most popular" ribbon.
    if (p.popular) await db.from("plans").update({ popular: false }).neq("id", p.id ?? "");
    if (p.id) {
      const { error } = await db.from("plans").update(row).eq("id", p.id);
      return error ? fail(error) : { ok: true };
    }
    const { data: last } = await db.from("plans").select("sort_order").order("sort_order", { ascending: false }).limit(1);
    const { error } = await db.from("plans").insert({ ...row, id: `pl_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`, sort_order: ((last?.[0]?.sort_order as number | undefined) ?? 0) + 10 });
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminPlanDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (id === "free") return { ok: false, reason: "invalid" }; // the free plan is where everyone without a paid plan lives
  try {
    const db = await adminDb();
    const { count } = await db.from("subscriptions").select("plan", { count: "exact", head: true }).eq("plan", id).eq("status", "active");
    if ((count ?? 0) > 0) return { ok: false, reason: "in_use", count: count ?? 0 };
    const { error } = await db.from("plans").delete().eq("id", id);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminPlanMove(id: string, direction: "up" | "down"): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { data, error } = await db.from("plans").select("id, sort_order").order("sort_order", { ascending: true });
    if (error || !data) return { ok: false, reason: "unavailable" };
    const index = data.findIndex((row: any) => row.id === id);
    const other = data[index + (direction === "up" ? -1 : 1)];
    if (index < 0 || !other) return { ok: true };
    // Renumber the whole list so equal numbers can never block a swap.
    const order = data.map((row: any) => row.id);
    [order[index], order[index + (direction === "up" ? -1 : 1)]] = [order[index + (direction === "up" ? -1 : 1)], order[index]];
    for (const [i, planId] of order.entries()) await db.from("plans").update({ sort_order: (i + 1) * 10 }).eq("id", planId);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Creative questions ───────── */
const toCreative = (row: any): AdminCreative => ({
  id: row.id, levelValue: row.level_value, subjectId: row.subject_id, difficulty: row.difficulty, stem: row.stem, createdAt: row.created_at,
  parts: (Array.isArray(row.parts) ? row.parts : []).map((p: any) => ({ q: String(p?.q ?? ""), model: String(p?.model ?? "") })),
});

export async function adminCreativeList(): Promise<AdminCreatives> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { data, error } = await db.from("creative_questions").select("id, level_value, subject_id, difficulty, stem, parts, created_at").order("created_at", { ascending: false }).limit(2000);
    if (error) return { ok: false, reason: "unavailable" };
    return { ok: true, items: (data ?? []).map(toCreative) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminCreativeSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = creativeInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const c = parsed.data;
  try {
    const db = await adminDb();
    const { data: subject } = await db.from("level_subjects").select("id").eq("id", c.subjectId).eq("level_value", c.levelValue).maybeSingle();
    if (!subject) return { ok: false, reason: "invalid" };
    const row = { level_value: c.levelValue, subject_id: c.subjectId, difficulty: c.difficulty, stem: c.stem, parts: c.parts };
    const { error } = c.id ? await db.from("creative_questions").update(row).eq("id", c.id) : await db.from("creative_questions").insert(row);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminCreativeDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  try {
    const db = await adminDb();
    const { error } = await db.from("creative_questions").delete().eq("id", id);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Content management: learning resources ───────── */
type ResourceRow = { id: string; kind: "oneshot" | "bullet"; title: string; level_value: string | null; subject_id: string | null; description: string; body: string; link_url: string | null; file_path: string | null; file_name: string | null; file_size: number | null; active: boolean; created_at: string };
const toResource = (r: ResourceRow): AdminResource => ({ id: r.id, kind: r.kind, title: r.title, levelValue: r.level_value ?? "", subjectId: r.subject_id ?? "", description: r.description, body: r.body, linkUrl: r.link_url ?? "", filePath: r.file_path ?? "", fileName: r.file_name ?? "", fileSize: r.file_size ?? 0, active: r.active, createdAt: r.created_at });

export async function adminResourceList(): Promise<AdminResources> {
  if (!(await isAdmin())) return deny;
  try {
    const { data, error } = await (await adminDb()).from("resources").select("id, kind, title, level_value, subject_id, description, body, link_url, file_path, file_name, file_size, active, created_at").order("created_at", { ascending: false }).limit(2000);
    if (error) return { ok: false, reason: "unavailable" };
    return { ok: true, items: (data ?? []).map(toResource) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Hands the browser a one-time upload slot, so the file goes straight to storage and never through this server. */
export async function adminResourceUploadTicket(raw: unknown): Promise<ResourceUploadTicket> {
  if (!(await isAdmin())) return deny;
  const parsed = resourceUploadSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  try {
    const path = `oneshot/${crypto.randomUUID()}.${RESOURCE_TYPES[parsed.data.type]}`;
    const { data, error } = await (await adminDb()).storage.from("resources").createSignedUploadUrl(path);
    if (error || !data?.token) return { ok: false, reason: "unavailable" };
    return { ok: true, path, token: data.token };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminResourceSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = resourceInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const r = parsed.data;
  try {
    const db = await adminDb();
    if (r.subjectId) {
      const { data: subject } = await db.from("level_subjects").select("id").eq("id", r.subjectId).eq("level_value", r.levelValue).maybeSingle();
      if (!subject) return { ok: false, reason: "invalid" };
    }
    const row: Record<string, unknown> = { kind: r.kind, title: r.title, level_value: r.levelValue || null, subject_id: r.subjectId || null, description: r.description, body: r.kind === "bullet" ? r.body : "", link_url: r.kind === "oneshot" ? r.linkUrl || null : null, active: r.active };
    let oldPath: string | null = null;
    if (r.kind === "oneshot" && r.filePath) {
      const folder = "oneshot";
      const { data: listed } = await db.storage.from("resources").list(folder, { search: r.filePath.slice(folder.length + 1) });
      if (!listed?.length) return { ok: false, reason: "invalid" };
      Object.assign(row, { file_path: r.filePath, file_name: r.fileName ?? "", file_size: r.fileSize ?? 0 });
      if (r.id) oldPath = ((await db.from("resources").select("file_path").eq("id", r.id).maybeSingle()).data?.file_path as string | null) ?? null;
    }
    if (r.kind === "oneshot") {
      // A book needs a file, a view link, or both.
      const keptFile = r.filePath || (r.id ? (((await db.from("resources").select("file_path").eq("id", r.id).maybeSingle()).data?.file_path as string | null) ?? "") : "");
      if (!keptFile && !r.linkUrl) return { ok: false, reason: "invalid" };
    }
    const { error } = r.id ? await db.from("resources").update(row).eq("id", r.id) : await db.from("resources").insert(row);
    if (error) return fail(error);
    if (oldPath && oldPath !== r.filePath) await db.storage.from("resources").remove([oldPath]);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminResourceDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!UUID.test(id)) return { ok: false, reason: "invalid" };
  try {
    const db = await adminDb();
    const { data: row } = await db.from("resources").select("file_path").eq("id", id).maybeSingle();
    const { error } = await db.from("resources").delete().eq("id", id);
    if (error) return fail(error);
    if (row?.file_path) await db.storage.from("resources").remove([row.file_path]);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Student dashboard banners and popup ───────── */
type BannerRow = { id: string; kind: "banner" | "popup" | "home"; title: string; description: string; desktop_path: string; mobile_path: string | null; detail_path: string | null; active: boolean; seconds: number; gap_hours: number; created_at: string };
const toBanner = (r: BannerRow): AdminBanner => ({ id: r.id, kind: r.kind, title: r.title, description: r.description, desktopPath: r.desktop_path, mobilePath: r.mobile_path ?? "", detailPath: r.detail_path ?? "", active: r.active, seconds: r.seconds, gapHours: r.gap_hours, createdAt: r.created_at });

export async function adminBannerList(): Promise<AdminBanners> {
  if (!(await isAdmin())) return deny;
  try {
    const { data, error } = await (await adminDb()).from("dashboard_banners").select("id, kind, title, description, desktop_path, mobile_path, detail_path, active, seconds, gap_hours, created_at").order("created_at", { ascending: true }).limit(500);
    if (error) return { ok: false, reason: "unavailable" };
    return { ok: true, items: ((data ?? []) as unknown as BannerRow[]).map(toBanner) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminBannerUploadTicket(raw: unknown): Promise<BannerUploadTicket> {
  if (!(await isAdmin())) return deny;
  const parsed = bannerUploadSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  try {
    const path = `${parsed.data.kind}/${crypto.randomUUID()}.${BANNER_IMAGE_TYPES[parsed.data.type]}`;
    const { data, error } = await (await adminDb()).storage.from("banners").createSignedUploadUrl(path);
    if (error || !data?.token) return { ok: false, reason: "unavailable" };
    return { ok: true, path, token: data.token };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminBannerSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = bannerInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const b = parsed.data;
  try {
    const db = await adminDb();
    for (const path of [b.desktopPath, b.mobilePath, b.detailPath]) {
      if (!path) continue;
      const slash = path.indexOf("/");
      const { data: listed } = await db.storage.from("banners").list(path.slice(0, slash), { search: path.slice(slash + 1) });
      if (!listed?.length) return { ok: false, reason: "invalid" };
    }
    const row: Record<string, unknown> = { kind: b.kind, title: b.title, description: b.description, active: b.active, seconds: b.seconds, gap_hours: b.gapHours };
    let old = null as { desktop_path: string; mobile_path: string | null; detail_path: string | null } | null;
    if (b.id) old = ((await db.from("dashboard_banners").select("desktop_path, mobile_path, detail_path").eq("id", b.id).maybeSingle()).data as typeof old) ?? null;
    if (b.desktopPath) row["desktop_path"] = b.desktopPath;
    if (b.mobilePath) row["mobile_path"] = b.mobilePath;
    else if (b.clearMobile) row["mobile_path"] = null;
    if (b.detailPath) row["detail_path"] = b.detailPath;
    else if (b.clearDetail) row["detail_path"] = null;
    const { error } = b.id ? await db.from("dashboard_banners").update(row).eq("id", b.id) : await db.from("dashboard_banners").insert(row);
    if (error) return fail(error);
    const gone = [b.desktopPath && old?.desktop_path !== b.desktopPath ? old?.desktop_path : null, (b.mobilePath || b.clearMobile) && old?.mobile_path !== (b.mobilePath ?? null) ? old?.mobile_path : null, (b.detailPath || b.clearDetail) && old?.detail_path !== (b.detailPath ?? null) ? old?.detail_path : null].filter((p): p is string => Boolean(p));
    if (gone.length) await db.storage.from("banners").remove(gone);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminBannerDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!UUID.test(id)) return { ok: false, reason: "invalid" };
  try {
    const db = await adminDb();
    const { data: row } = await db.from("dashboard_banners").select("desktop_path, mobile_path, detail_path").eq("id", id).maybeSingle();
    const { error } = await db.from("dashboard_banners").delete().eq("id", id);
    if (error) return fail(error);
    const paths = [row?.desktop_path, row?.mobile_path, row?.detail_path].filter((p): p is string => Boolean(p));
    if (paths.length) await db.storage.from("banners").remove(paths);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Homepage courses ───────── */
type CourseRow = { id: string; title: string; mark: string; code: string; subtitle: string; label: string; badge: string; icon: string; theme: number; description: string; active: boolean; sort: number; created_at: string };
const toCourse = (r: CourseRow): AdminCourse => ({ id: r.id, title: r.title, mark: r.mark, code: r.code, subtitle: r.subtitle, label: r.label, badge: r.badge, icon: r.icon, theme: r.theme, description: r.description, active: r.active, sort: r.sort, createdAt: r.created_at });

export async function adminCourseList(): Promise<AdminCourses> {
  if (!(await isAdmin())) return deny;
  try {
    const { data, error } = await (await adminDb()).from("home_courses").select("id, title, mark, code, subtitle, label, badge, icon, theme, description, active, sort, created_at").order("sort", { ascending: true }).order("created_at", { ascending: true }).limit(200);
    if (error) return { ok: false, reason: "unavailable" };
    return { ok: true, items: ((data ?? []) as unknown as CourseRow[]).map(toCourse) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminCourseSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = courseInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const c = parsed.data;
  try {
    const db = await adminDb();
    const row = { title: c.title, code: c.code, mark: c.mark, subtitle: c.subtitle, label: c.label, badge: c.badge, icon: c.icon, theme: c.theme, description: c.description, active: c.active };
    if (c.id) {
      const { error } = await db.from("home_courses").update(row).eq("id", c.id);
      return error ? fail(error) : { ok: true };
    }
    const { data: last } = await db.from("home_courses").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
    const { error } = await db.from("home_courses").insert({ ...row, sort: ((last?.sort as number | undefined) ?? 0) + 1 });
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminCourseMove(id: string, dir: "up" | "down"): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!UUID.test(id) || (dir !== "up" && dir !== "down")) return { ok: false, reason: "invalid" };
  try {
    const db = await adminDb();
    const { data } = await db.from("home_courses").select("id, sort").order("sort", { ascending: true }).order("created_at", { ascending: true });
    const rows = (data ?? []) as unknown as { id: string; sort: number }[];
    const i = rows.findIndex((r) => r.id === id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= rows.length) return { ok: true };
    const next = rows.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    for (let k = 0; k < next.length; k++) await db.from("home_courses").update({ sort: k + 1 }).eq("id", next[k]!.id);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function adminCourseDelete(id: string): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  if (!UUID.test(id)) return { ok: false, reason: "invalid" };
  try {
    const { error } = await (await adminDb()).from("home_courses").delete().eq("id", id);
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Withdraw requests ───────── */
export async function adminWithdrawList(): Promise<AdminWithdrawals> {
  if (!(await isAdmin())) return deny;
  try {
    const { data, error } = await (await adminDb()).from("withdraw_requests").select("id, user_id, student_name, method, account_number, amount, status, created_at, decided_at").order("created_at", { ascending: false }).limit(1000);
    if (error) return { ok: false, reason: "unavailable" };
    type Row = { id: string; user_id: string; student_name: string; method: "bkash" | "nagad"; account_number: string; amount: number; status: "pending" | "approved" | "rejected"; created_at: string; decided_at: string | null };
    return { ok: true, items: ((data ?? []) as Row[]).map((r) => ({ id: r.id, userId: r.user_id, name: r.student_name, method: r.method, accountNumber: r.account_number, amount: Number(r.amount), status: r.status, createdAt: r.created_at, decidedAt: r.decided_at ?? "" })) };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Approve or reject a pending request. Rejecting returns the amount to the student's balance (done inside the database function). */
export async function adminWithdrawDecide(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = withdrawDecisionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  try {
    const { data, error } = await (await adminDb()).rpc("withdraw_decide", { p_id: parsed.data.id, p_status: parsed.data.status });
    if (error) return fail(error);
    return data === true ? { ok: true } : { ok: false, reason: "invalid" };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/* ───────── Customer support & footer contact ───────── */
const SITE_KEYS = { whatsappUrl: "support_whatsapp", address: "footer_address", email: "footer_email", phone: "footer_phone" } as const;
export async function adminSiteGet(): Promise<AdminSite> {
  if (!(await isAdmin())) return deny;
  try {
    const { data, error } = await (await adminDb()).from("site_settings").select("key, value");
    if (error) return { ok: false, reason: "unavailable" };
    const map = new Map(((data ?? []) as { key: string; value: string }[]).map((r) => [r.key, r.value]));
    return { ok: true, settings: { whatsappUrl: map.get("support_whatsapp") ?? "", address: map.get("footer_address") ?? "", email: map.get("footer_email") ?? "", phone: map.get("footer_phone") ?? "" } };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Saves only the fields that were sent, so the support card and the footer card save independently. */
export async function adminSiteSave(raw: unknown): Promise<AdminEdit> {
  if (!(await isAdmin())) return deny;
  const parsed = siteSettingsSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const rows = (Object.keys(SITE_KEYS) as (keyof typeof SITE_KEYS)[]).filter((k) => parsed.data[k] !== undefined).map((k) => ({ key: SITE_KEYS[k], value: parsed.data[k] as string, updated_at: new Date().toISOString() }));
  if (rows.length === 0) return { ok: false, reason: "invalid" };
  try {
    const { error } = await (await adminDb()).from("site_settings").upsert(rows, { onConflict: "key" });
    return error ? fail(error) : { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
