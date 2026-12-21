/**
 * Demo stand-in for the admin sign-in. A real site checks secrets held on the server; this page has no server,
 * so the first username and password typed here are kept in this browser only and must match from then on.
 */
import { readFiles, readResources, writeFiles, writeResources, readCreatives, readLevels, readPlans, readQuestions, writeCreatives, writeLevels, writePlans, writeQuestions } from "./levels-store";
import { resourceInputSchema, resourceUploadSchema, RESOURCE_TYPES, creativeInputSchema, planInputSchema, questionInputSchema, bulkSubjectsSchema, levelInputSchema, parseSubjectLines, subjectInputSchema } from "../../src/lib/admin";
export { adminCourses, adminSaveCourse, adminMoveCourse, adminRemoveCourse } from "./courses";
export { adminBanners, adminBannerTicket, adminSaveBanner, adminRemoveBanner } from "./banners";
import { adminWithdrawDecide, adminWithdrawList } from "./wallet";
import { withdrawDecisionSchema, siteSettingsSchema, type AdminSite } from "../../src/lib/admin";
import { adminSiteGet as siteGet, readSite, writeSite } from "./site";
import type { AdminWithdrawals, AdminResources, ResourceUploadTicket, AdminLoginResult, AdminSession, AdminEdit, AdminCreatives, AdminLevels, AdminPlans, AdminQuestions, AdminStats, StudentDetail, StudentList } from "../../src/lib/admin";

const CREDS = "prostuti-demo-admin";
const SESSION = "prostuti-demo-admin-session";
const read = <T,>(storage: Storage, key: string): T | null => {
  try {
    return JSON.parse(storage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
};

export async function adminSession(): Promise<AdminSession> {
  const user = sessionStorage.getItem(SESSION);
  return { configured: true, signedIn: Boolean(user), username: user };
}

export async function adminLogin({ data }: { data: { username: string; password: string } }): Promise<AdminLoginResult> {
  await new Promise((done) => setTimeout(done, 450));
  const saved = read<{ u: string; p: string }>(localStorage, CREDS);
  if (!saved) {
    if (data.password.length < 6) return { ok: false, reason: "invalid" };
    localStorage.setItem(CREDS, JSON.stringify({ u: data.username, p: data.password }));
  } else if (saved.u !== data.username || saved.p !== data.password) {
    return { ok: false, reason: "invalid" };
  }
  sessionStorage.setItem(SESSION, data.username);
  return { ok: true };
}

export async function adminLogout() {
  sessionStorage.removeItem(SESSION);
  return { ok: true as const };
}

/** Demo numbers come from this browser's own demo accounts, not a real database. */
export async function adminStats(): Promise<AdminStats> {
  if (!sessionStorage.getItem(SESSION)) return { ok: false, reason: "unauthorized" };
  const db = read<{ users?: { id: string }[]; subscriptions?: { user_id: string; plan: string; status: string }[]; study_sessions?: { user_id: string; studied_on: string }[] }>(localStorage, "prostuti-demo-db");
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const active = new Set((db?.study_sessions ?? []).filter((row) => row.studied_on >= since).map((row) => row.user_id));
  const total = db?.users?.length ?? 0;
  const paid = new Set((db?.subscriptions ?? []).filter((s) => s.status === "active" && s.plan !== "free").map((s) => s.user_id)).size;
  return { ok: true, total, active: active.size, paid, free: Math.max(0, total - paid), windowDays: 7 };
}

type DemoDb = { users?: { id: string; full_name: string; created_at: string }[]; profiles?: { id: string; full_name: string | null; phone: string | null; level: string | null; institution: string | null }[]; study_sessions?: { user_id: string; subject: string; minutes: number; studied_on: string }[] };

/** Demo: the account signed in on this browser counts as online; the others show as last seen a while ago. */
export async function adminStudents(): Promise<StudentList> {
  if (!sessionStorage.getItem(SESSION)) return { ok: false, reason: "unauthorized" };
  const db = read<DemoDb>(localStorage, "prostuti-demo-db");
  const here = localStorage.getItem("prostuti-demo-session");
  const now = Date.now();
  const students = (db?.users ?? []).map((user, index) => {
    const profile = db?.profiles?.find((row) => row.id === user.id);
    const online = user.id === here || index % 3 === 1;
    return {
      id: user.id,
      name: profile?.full_name?.trim() || user.full_name || "নামহীন",
      phone: profile?.phone ?? null,
      level: profile?.level ?? null,
      institution: profile?.institution ?? null,
      joinedAt: user.created_at,
      lastSeenAt: new Date(now - (online ? 20_000 : (index + 1) * 47 * 60_000)).toISOString(),
    };
  });
  return { ok: true, now: new Date(now).toISOString(), students };
}

export async function adminStudent({ data }: { data: { id: string } }): Promise<StudentDetail> {
  if (!sessionStorage.getItem(SESSION)) return { ok: false, reason: "unauthorized" };
  const db = read<DemoDb>(localStorage, "prostuti-demo-db");
  const rows = (db?.study_sessions ?? []).filter((row) => row.user_id === data.id);
  const byDay = new Map<string, number>();
  const bySubject = new Map<string, number>();
  for (const row of rows) {
    byDay.set(row.studied_on, (byDay.get(row.studied_on) ?? 0) + row.minutes);
    bySubject.set(row.subject, (bySubject.get(row.subject) ?? 0) + row.minutes);
  }
  const attempts = read<StudentDetail extends { ok: true; attempts: infer A } ? A : never>(localStorage, `prostuti-exam-attempts:${data.id}`) ?? [];
  return {
    ok: true,
    summary: {
      total_minutes: rows.reduce((sum, row) => sum + row.minutes, 0),
      session_count: rows.length,
      days: [...byDay].map(([day, minutes]) => ({ day, minutes })),
      subjects: [...bySubject].map(([subject, minutes]) => ({ subject, minutes })).sort((a, b) => b.minutes - a.minutes),
    },
    attempts: Array.isArray(attempts) ? attempts : [],
  };
}

/* Demo levels and subjects: same rules as the server, stored in this browser. */
const signedIn = () => Boolean(sessionStorage.getItem(SESSION));
const deny = { ok: false, reason: "unauthorized" } as const;
const demoStudentsByLevel = () => {
  const db = read<{ profiles?: { level: string | null }[] }>(localStorage, "prostuti-demo-db");
  const counts = new Map<string, number>();
  for (const row of db?.profiles ?? []) if (row.level) counts.set(row.level, (counts.get(row.level) ?? 0) + 1);
  return counts;
};

export async function adminLevels(): Promise<AdminLevels> {
  if (!signedIn()) return deny;
  const { levels, subjects } = readLevels();
  const counts = demoStudentsByLevel();
  return {
    ok: true,
    levels: [...levels].sort((a, b) => a.sort_order - b.sort_order).map((l) => ({
      value: l.value, label: l.label, group: l.group_name, description: l.description, sort: l.sort_order, active: l.active, students: counts.get(l.value) ?? 0,
      subjects: subjects.filter((s) => s.level_value === l.value).sort((a, b) => a.sort_order - b.sort_order).map((s) => ({ id: s.id, name: s.name, group: s.group_name, sort: s.sort_order, bookUrl: s.book_url ?? "", topicCount: s.topic_count ?? 0 })),
    })),
  };
}
export async function adminSaveLevel({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = levelInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const input = parsed.data;
  const store = readLevels();
  const fields = { label: input.label, group_name: input.group, description: input.description, active: input.active };
  if (input.value) {
    const index = store.levels.findIndex((l) => l.value === input.value);
    if (index < 0) return { ok: false, reason: "invalid" };
    store.levels[index] = { ...store.levels[index]!, ...fields };
  } else {
    store.levels.push({ value: `lv_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`, ...fields, sort_order: Math.max(0, ...store.levels.map((l) => l.sort_order)) + 10 });
  }
  writeLevels(store);
  return { ok: true };
}
export async function adminRemoveLevel({ data }: { data: { value: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const count = demoStudentsByLevel().get(data.value) ?? 0;
  if (count > 0) return { ok: false, reason: "in_use", count };
  const store = readLevels();
  writeLevels({ levels: store.levels.filter((l) => l.value !== data.value), subjects: store.subjects.filter((s) => s.level_value !== data.value) });
  return { ok: true };
}
export async function adminShiftLevel({ data }: { data: { value: string; direction: "up" | "down" } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const store = readLevels();
  const list = [...store.levels].sort((a, b) => a.sort_order - b.sort_order);
  const i = list.findIndex((l) => l.value === data.value);
  const j = i + (data.direction === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j]!, list[i]!];
  list.forEach((l, n) => { l.sort_order = (n + 1) * 10; });
  writeLevels({ levels: list, subjects: store.subjects });
  return { ok: true };
}
export async function adminSaveSubject({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = subjectInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const input = parsed.data;
  const store = readLevels();
  if (store.subjects.some((s) => s.level_value === input.levelValue && s.name === input.name && s.id !== input.id)) return { ok: false, reason: "duplicate" };
  if (input.id) {
    const index = store.subjects.findIndex((s) => s.id === input.id);
    if (index < 0) return { ok: false, reason: "invalid" };
    store.subjects[index] = { ...store.subjects[index]!, name: input.name, group_name: input.group, book_url: input.bookUrl || null, topic_count: input.topicCount || null };
  } else {
    const top = Math.max(0, ...store.subjects.filter((s) => s.level_value === input.levelValue).map((s) => s.sort_order));
    store.subjects.push({ id: crypto.randomUUID(), level_value: input.levelValue, name: input.name, group_name: input.group, book_url: input.bookUrl || null, topic_count: input.topicCount || null, sort_order: top + 10 });
  }
  writeLevels(store);
  return { ok: true };
}
export async function adminAddSubjects({ data }: { data: unknown }): Promise<AdminEdit & { added?: number }> {
  if (!signedIn()) return deny;
  const parsed = bulkSubjectsSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const store = readLevels();
  let top = Math.max(0, ...store.subjects.filter((s) => s.level_value === parsed.data.levelValue).map((s) => s.sort_order));
  let added = 0;
  for (const item of parseSubjectLines(parsed.data.text).slice(0, 200)) {
    if (store.subjects.some((s) => s.level_value === parsed.data.levelValue && s.name === item.name)) continue;
    top += 10; added += 1;
    store.subjects.push({ id: crypto.randomUUID(), level_value: parsed.data.levelValue, name: item.name, group_name: item.group, sort_order: top });
  }
  writeLevels(store);
  return { ok: true, added };
}
export async function adminRemoveSubject({ data }: { data: { id: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const store = readLevels();
  writeLevels({ levels: store.levels, subjects: store.subjects.filter((s) => s.id !== data.id) });
  return { ok: true };
}
export async function adminSeedLevels(): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  localStorage.removeItem("prostuti-demo-levels");
  readLevels();
  return { ok: true };
}

export async function adminQuestions(): Promise<AdminQuestions> {
  if (!signedIn()) return deny;
  return { ok: true, questions: readQuestions().sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
export async function adminSaveQuestion({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = questionInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const q = parsed.data;
  if (!readLevels().subjects.some((s) => s.id === q.subjectId && s.level_value === q.levelValue)) return { ok: false, reason: "invalid" };
  const list = readQuestions();
  if (q.id) {
    const i = list.findIndex((x) => x.id === q.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    list[i] = { ...list[i]!, levelValue: q.levelValue, subjectId: q.subjectId, body: q.body, difficulty: q.difficulty, options: q.options, correct: q.correct, explanation: q.explanation };
  } else {
    list.push({ id: crypto.randomUUID(), levelValue: q.levelValue, subjectId: q.subjectId, body: q.body, difficulty: q.difficulty, options: q.options, correct: q.correct, explanation: q.explanation, createdAt: new Date().toISOString() });
  }
  writeQuestions(list);
  return { ok: true };
}
export async function adminRemoveQuestion({ data }: { data: { id: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  writeQuestions(readQuestions().filter((q) => q.id !== data.id));
  return { ok: true };
}

export async function adminPlans(): Promise<AdminPlans> {
  if (!signedIn()) return deny;
  const db = read<{ profiles?: unknown[] }>(localStorage, "prostuti-demo-db");
  return {
    ok: true,
    plans: readPlans().sort((a, b) => a.sort_order - b.sort_order).map((p) => ({ id: p.id, name: p.name, tagline: p.tagline, monthly: p.monthly, yearMonths: p.year_months, popular: p.popular, active: p.active, features: p.features, sort: p.sort_order, subscribers: p.id === "free" ? (db?.profiles?.length ?? 0) : 0 })),
  };
}
export async function adminSavePlan({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = planInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const p = parsed.data;
  let list = readPlans();
  const row = { name: p.name, tagline: p.tagline, monthly: p.monthly, year_months: p.monthly === 0 ? 0 : p.yearMonths, popular: p.popular, active: p.id === "free" ? true : p.active, features: p.features };
  if (p.popular) list = list.map((x) => ({ ...x, popular: false }));
  if (p.id) {
    const i = list.findIndex((x) => x.id === p.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    list[i] = { ...list[i]!, ...row };
  } else {
    list.push({ ...row, id: `pl_${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`, sort_order: Math.max(0, ...list.map((x) => x.sort_order)) + 10 });
  }
  writePlans(list);
  return { ok: true };
}
export async function adminRemovePlan({ data }: { data: { id: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  if (data.id === "free") return { ok: false, reason: "invalid" };
  writePlans(readPlans().filter((p) => p.id !== data.id));
  return { ok: true };
}
export async function adminShiftPlan({ data }: { data: { id: string; direction: "up" | "down" } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const list = readPlans().sort((a, b) => a.sort_order - b.sort_order);
  const i = list.findIndex((p) => p.id === data.id);
  const j = i + (data.direction === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return { ok: true };
  [list[i], list[j]] = [list[j]!, list[i]!];
  list.forEach((p, n) => { p.sort_order = (n + 1) * 10; });
  writePlans(list);
  return { ok: true };
}

export async function adminCreatives(): Promise<AdminCreatives> {
  if (!signedIn()) return deny;
  return { ok: true, items: readCreatives().sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
export async function adminSaveCreative({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = creativeInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const c = parsed.data;
  if (!readLevels().subjects.some((s) => s.id === c.subjectId && s.level_value === c.levelValue)) return { ok: false, reason: "invalid" };
  const list = readCreatives();
  if (c.id) {
    const i = list.findIndex((x) => x.id === c.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    list[i] = { ...list[i]!, levelValue: c.levelValue, subjectId: c.subjectId, difficulty: c.difficulty, stem: c.stem, parts: c.parts };
  } else {
    list.push({ id: crypto.randomUUID(), levelValue: c.levelValue, subjectId: c.subjectId, difficulty: c.difficulty, stem: c.stem, parts: c.parts, createdAt: new Date().toISOString() });
  }
  writeCreatives(list);
  return { ok: true };
}
export async function adminRemoveCreative({ data }: { data: { id: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  writeCreatives(readCreatives().filter((c) => c.id !== data.id));
  return { ok: true };
}

export async function adminResources(): Promise<AdminResources> {
  if (!signedIn()) return deny;
  return { ok: true, items: readResources().sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
export async function adminResourceTicket({ data }: { data: unknown }): Promise<ResourceUploadTicket> {
  if (!signedIn()) return deny;
  const parsed = resourceUploadSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  return { ok: true, path: `oneshot/${crypto.randomUUID()}.${RESOURCE_TYPES[parsed.data.type]}`, token: "demo" };
}
export async function adminSaveResource({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = resourceInputSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const r = parsed.data;
  if (r.subjectId && !readLevels().subjects.some((s) => s.id === r.subjectId && s.level_value === r.levelValue)) return { ok: false, reason: "invalid" };
  const list = readResources();
  const fields = { kind: r.kind, title: r.title, levelValue: r.levelValue, subjectId: r.subjectId, description: r.description, body: r.kind === "bullet" ? r.body : "", linkUrl: r.kind === "oneshot" ? r.linkUrl : "", active: r.active };
  if (r.kind === "oneshot" && !r.filePath && !r.linkUrl && !(r.id && readResources().find((x) => x.id === r.id)?.filePath)) return { ok: false, reason: "invalid" };
  if (r.id) {
    const i = list.findIndex((x) => x.id === r.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    const old = list[i]!;
    list[i] = { ...old, ...fields, ...(r.filePath ? { filePath: r.filePath, fileName: r.fileName ?? "", fileSize: r.fileSize ?? 0 } : {}) };
    if (r.filePath && old.filePath && old.filePath !== r.filePath) { const f = readFiles(); delete f[old.filePath]; writeFiles(f); }
  } else {
    list.push({ id: crypto.randomUUID(), ...fields, filePath: r.filePath ?? "", fileName: r.fileName ?? "", fileSize: r.fileSize ?? 0, createdAt: new Date().toISOString() });
  }
  writeResources(list);
  return { ok: true };
}
export async function adminRemoveResource({ data }: { data: { id: string } }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const list = readResources();
  const gone = list.find((x) => x.id === data.id);
  writeResources(list.filter((x) => x.id !== data.id));
  if (gone?.filePath) { const f = readFiles(); delete f[gone.filePath]; writeFiles(f); }
  return { ok: true };
}

export async function adminWithdrawals(): Promise<AdminWithdrawals> {
  if (!signedIn()) return deny;
  return adminWithdrawList();
}
export async function adminDecideWithdrawal({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = withdrawDecisionSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  return adminWithdrawDecide(parsed.data.id, parsed.data.status);
}

export async function adminSite(): Promise<AdminSite> {
  if (!signedIn()) return deny;
  return siteGet();
}
export async function adminSaveSite({ data }: { data: unknown }): Promise<AdminEdit> {
  if (!signedIn()) return deny;
  const parsed = siteSettingsSchema.partial().safeParse(data);
  if (!parsed.success || Object.keys(parsed.data).length === 0) return { ok: false, reason: "invalid" };
  writeSite({ ...readSite(), ...parsed.data } as never);
  return { ok: true };
}
