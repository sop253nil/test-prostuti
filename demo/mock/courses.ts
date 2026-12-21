import { courseInputSchema, DEFAULT_COURSES, type AdminCourse, type AdminCourses } from "@/lib/courses";

const KEY = "prostuti-demo-courses";
const isSignedIn = () => Boolean(sessionStorage.getItem("prostuti-demo-admin-session"));
const deny = { ok: false, reason: "unauthorized" } as const;
export function readCourses(): AdminCourse[] {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as AdminCourse[]; } catch { /* seed */ }
  const at = new Date().toISOString();
  return DEFAULT_COURSES.map((c, i) => ({ ...c, id: crypto.randomUUID(), active: true, sort: i + 1, createdAt: at }));
}
const write = (list: AdminCourse[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* demo only */ } };
const ordered = () => readCourses().sort((a, b) => a.sort - b.sort);

export async function adminCourses(): Promise<AdminCourses> {
  if (!isSignedIn()) return deny;
  return { ok: true, items: ordered() };
}
export async function adminSaveCourse({ data }: { data: unknown }): Promise<{ ok: true } | { ok: false; reason: "unauthorized" | "invalid" }> {
  if (!isSignedIn()) return deny;
  const p = courseInputSchema.safeParse(data);
  if (!p.success) return { ok: false, reason: "invalid" };
  const c = p.data;
  const list = ordered();
  const { id: _id, ...fields } = c;
  if (c.id) {
    const i = list.findIndex((x) => x.id === c.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    list[i] = { ...list[i]!, ...fields };
  } else {
    list.push({ ...fields, id: crypto.randomUUID(), sort: (list.at(-1)?.sort ?? 0) + 1, createdAt: new Date().toISOString() });
  }
  write(list);
  return { ok: true };
}
export async function adminMoveCourse({ data }: { data: { id: string; dir: "up" | "down" } }): Promise<{ ok: true } | { ok: false; reason: "unauthorized" }> {
  if (!isSignedIn()) return deny;
  const list = ordered();
  const i = list.findIndex((x) => x.id === data.id), j = data.dir === "up" ? i - 1 : i + 1;
  if (i >= 0 && j >= 0 && j < list.length) { [list[i], list[j]] = [list[j]!, list[i]!]; list.forEach((c, k) => { c.sort = k + 1; }); write(list); }
  return { ok: true };
}
export async function adminRemoveCourse({ data }: { data: { id: string } }): Promise<{ ok: true } | { ok: false; reason: "unauthorized" }> {
  if (!isSignedIn()) return deny;
  write(ordered().filter((c) => c.id !== data.id));
  return { ok: true };
}
export function coursesPublicRpc() {
  return { data: ordered().filter((c) => c.active).map(({ id, title, mark, code, subtitle, label, badge, icon, theme, description }) => ({ id, title, mark, code, subtitle, label, badge, icon, theme, description })), error: null };
}
