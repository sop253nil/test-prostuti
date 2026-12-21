import type { Attempt } from "@/lib/exam/engine";

/**
 * Daily Task planner. It looks at how many topics each subject of the student's level has, how many are already done,
 * how well the student did in past exams per subject, and how many days are left before the exam.
 * It decides how many topics of each subject to read today. Pure functions only, so the plan can be tested.
 */
export const DEFAULT_TOPICS = 10;
export const MINUTES_PER_TOPIC = 25;
/** Longest subject name the study tracker stores. */
export const TRACKER_SUBJECT_MAX = 60;
/** The study-tracker subject label for a finished topic: the subject name, cut to what the tracker accepts. */
export const trackerSubject = (name: string) => name.trim().slice(0, TRACKER_SUBJECT_MAX) || "অন্যান্য";
export const MAX_DAILY_TOPICS = 12;
/** A student cannot read a dozen subjects in a day: at most this many subjects go into one day's plan. */
export const MAX_DAILY_SUBJECTS = 4;
/** From this many days before the exam the plan switches from new topics to revision. */
export const REVISION_DAYS = 4;
/** With no exam date the plan spreads the syllabus over this many days. */
export const DEFAULT_HORIZON = 30;

export type TaskSubject = { id: string; name: string; topics: number };
export type SubjectPerf = { accuracy: number | null; questions: number };
export type Standing = "new" | "weak" | "mid" | "strong";
export type PlanMode = "normal" | "revision" | "examday" | "nodate" | "past";
/** Topics done per subject: everything before today, and today alone. */
export type DoneCount = { before: number; today: number };

export type Task = {
  id: string;
  name: string;
  /** Topics this subject has in total (or must be revised). */
  total: number;
  /** Topics still open when today started. */
  open: number;
  target: number;
  doneToday: number;
  doneBefore: number;
  standing: Standing;
  accuracy: number | null;
  questions: number;
  minutes: number;
};

export type Plan = {
  mode: PlanMode;
  daysLeft: number | null;
  /** Days the remaining topics are spread over (today included). */
  spreadDays: number;
  tasks: Task[];
  targetTotal: number;
  doneTotal: number;
  minutes: number;
  /** Topics still open across every subject when today started. */
  openAll: number;
  /** Topics needed per day to finish in time, before the daily cap. */
  neededPerDay: number;
  behind: boolean;
  overallAccuracy: number | null;
};

export const topicsOf = (subject: Pick<TaskSubject, "topics">) => (subject.topics > 0 ? subject.topics : DEFAULT_TOPICS);

export function standingOf(perf: SubjectPerf | undefined): Standing {
  if (!perf || perf.accuracy === null) return "new";
  return perf.accuracy < 50 ? "weak" : perf.accuracy < 75 ? "mid" : "strong";
}
const WEIGHT: Record<Standing, number> = { weak: 1.5, mid: 1.15, new: 1.1, strong: 0.85 };

/** Per-subject accuracy from saved exams: MCQ answer sheets matched by subject name, and creative-question marks. */
export function subjectPerformance(subjects: readonly Pick<TaskSubject, "id" | "name">[], attempts: readonly Attempt[]): Record<string, SubjectPerf> {
  const out: Record<string, SubjectPerf> = {};
  for (const subject of subjects) {
    let right = 0;
    let asked = 0;
    let cqGot = 0;
    let cqOf = 0;
    for (const attempt of attempts) {
      if (attempt.kind === "cq") {
        if (attempt.title.startsWith(subject.name) && attempt.total > 0) { cqGot += attempt.correct; cqOf += attempt.total; }
        continue;
      }
      for (const item of attempt.review ?? []) {
        if (item.chapter !== subject.name) continue;
        asked += 1;
        if (item.given !== null && item.given === item.answer) right += 1;
      }
    }
    const weight = asked + cqOf / 2.5; // a CQ of 10 marks counts like four questions
    const got = right + cqGot / 2.5;
    out[subject.id] = { questions: asked + (cqOf > 0 ? Math.round(cqOf / 10) : 0), accuracy: weight >= 3 ? Math.round((got / weight) * 100) : null };
  }
  return out;
}

/** Shares `budget` whole topics among subjects by score (largest remainder), never giving a subject more than it has open. */
export function allocate(budget: number, items: readonly { id: string; score: number; cap: number }[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(items.map((item) => [item.id, 0]));
  let left = budget;
  let live = items.filter((item) => item.cap > 0 && item.score > 0);
  while (left > 0 && live.length > 0) {
    const sum = live.reduce((a, item) => a + item.score, 0);
    const parts = live.map((item) => ({ item, exact: (left * item.score) / sum }));
    let given = 0;
    for (const { item, exact } of parts) {
      const add = Math.min(Math.floor(exact), item.cap - (out[item.id] ?? 0));
      out[item.id] = (out[item.id] ?? 0) + add;
      given += add;
    }
    let rest = left - given;
    for (const { item } of [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1) || b.item.score - a.item.score)) {
      if (rest <= 0) break;
      if ((out[item.id] ?? 0) < item.cap) { out[item.id] = (out[item.id] ?? 0) + 1; rest -= 1; given += 1; }
    }
    if (given === 0) break;
    left -= given;
    live = live.filter((item) => (out[item.id] ?? 0) < item.cap);
  }
  return out;
}

export function planFor(input: { subjects: readonly TaskSubject[]; done: Readonly<Record<string, DoneCount>>; perf: Readonly<Record<string, SubjectPerf>>; daysLeft: number | null }): Plan {
  const { subjects, done, perf, daysLeft } = input;
  const mode: PlanMode = daysLeft === null ? "nodate" : daysLeft < 0 ? "past" : daysLeft === 0 ? "examday" : daysLeft <= REVISION_DAYS ? "revision" : "normal";
  const revision = mode === "revision";

  const base = subjects.map((subject) => {
    const topics = topicsOf(subject);
    const standing = standingOf(perf[subject.id]);
    // Revision covers every topic of weak subjects and about two thirds of the rest.
    const total = revision ? Math.max(1, Math.ceil(topics * (standing === "weak" ? 1 : standing === "strong" ? 0.5 : 0.7))) : topics;
    const counts = done[subject.id] ?? { before: 0, today: 0 };
    const open = Math.max(0, total - counts.before);
    return { subject, total, open, counts, standing };
  });

  const horizon = mode === "nodate" || mode === "past" ? DEFAULT_HORIZON : Math.max(1, daysLeft ?? 1);
  // Keep a few days free for revision when the exam is far away.
  const reserve = mode === "normal" && horizon >= 14 ? Math.min(7, Math.round(horizon * 0.15)) : 0;
  const spreadDays = Math.max(1, revision ? horizon : horizon - reserve);
  const openAll = base.reduce((a, b) => a + b.open, 0);
  const pace = base.map((b) => b.open / spreadDays);
  const neededPerDay = pace.reduce((a, b) => a + b, 0);

  let targets: Record<string, number> = {};
  if (mode !== "examday" && openAll > 0) {
    const budget = Math.min(MAX_DAILY_TOPICS, openAll, Math.max(Math.min(2, openAll), Math.ceil(neededPerDay - 1e-9)));
    const scored = base
      .map((b, i) => ({ id: b.subject.id, cap: b.open, score: (pace[i] ?? 0) * WEIGHT[b.standing] * (0.6 + b.open / b.total) }))
      .filter((item) => item.cap > 0 && item.score > 0)
      // Weak and untouched subjects first; the subjects left out today get their turn on the next days.
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const count = Math.min(MAX_DAILY_SUBJECTS, Math.max(Math.min(2, scored.length), Math.ceil(budget / 3)));
    targets = allocate(budget, scored.slice(0, count));
  }

  const tasks: Task[] = base
    .map((b): Task => {
      const target = Math.max(targets[b.subject.id] ?? 0, 0);
      const p = perf[b.subject.id];
      return {
        id: b.subject.id, name: b.subject.name, total: b.total, open: b.open, target,
        doneToday: b.counts.today, doneBefore: b.counts.before, standing: b.standing,
        accuracy: p?.accuracy ?? null, questions: p?.questions ?? 0, minutes: target * MINUTES_PER_TOPIC,
      };
    })
    // Subjects with something to read today come first, weakest first; whatever was already ticked off today stays visible.
    .filter((task) => task.target > 0 || task.doneToday > 0)
    .sort((a, b) => ORDER[a.standing] - ORDER[b.standing] || b.target - a.target || a.name.localeCompare(b.name));

  const targetTotal = tasks.reduce((a, t) => a + Math.max(t.target, 0), 0);
  const doneTotal = tasks.reduce((a, t) => a + Math.min(t.doneToday, Math.max(t.target, 0)), 0);
  const graded = Object.values(perf).filter((p) => p.accuracy !== null && p.questions > 0);
  const weightSum = graded.reduce((a, p) => a + p.questions, 0);
  return {
    mode, daysLeft, spreadDays, tasks, targetTotal, doneTotal,
    minutes: tasks.reduce((a, t) => a + t.minutes, 0),
    openAll, neededPerDay,
    behind: mode !== "revision" && neededPerDay > MAX_DAILY_TOPICS,
    overallAccuracy: weightSum > 0 ? Math.round(graded.reduce((a, p) => a + (p.accuracy ?? 0) * p.questions, 0) / weightSum) : null,
  };
}
const ORDER: Record<Standing, number> = { weak: 0, new: 1, mid: 2, strong: 3 };

/* ───── progress, saved per student on this device ───── */

export type Progress = { study: Record<string, Record<string, number>>; revise: Record<string, Record<string, number>> };
const EVENT = "prostuti-daily-task";
export const progressKey = (userId: string) => `prostuti-daily-task:${userId}`;
export const PROGRESS_EVENT = EVENT;

export function loadProgress(userId: string): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(progressKey(userId)) ?? "{}") as Partial<Progress>;
    return { study: raw.study && typeof raw.study === "object" ? raw.study : {}, revise: raw.revise && typeof raw.revise === "object" ? raw.revise : {} };
  } catch {
    return { study: {}, revise: {} };
  }
}

/** Adds (or removes, with a negative number) topics done for one subject on one day; never below zero. */
export function bump(progress: Progress, bucket: "study" | "revise", subjectId: string, day: string, delta: number): Progress {
  const days = { ...(progress[bucket][subjectId] ?? {}) };
  const next = Math.max(0, (days[day] ?? 0) + delta);
  if (next === 0) delete days[day]; else days[day] = next;
  return { ...progress, [bucket]: { ...progress[bucket], [subjectId]: days } };
}
export function saveProgress(userId: string, progress: Progress) {
  try { localStorage.setItem(progressKey(userId), JSON.stringify(progress)); } catch { /* storage blocked: progress lasts for this visit only */ }
  window.dispatchEvent(new Event(EVENT));
}

export function doneCounts(progress: Progress, bucket: "study" | "revise", subjects: readonly { id: string }[], today: string): Record<string, DoneCount> {
  const out: Record<string, DoneCount> = {};
  for (const { id } of subjects) {
    const days = progress[bucket][id] ?? {};
    let before = 0;
    for (const [day, n] of Object.entries(days)) if (day < today) before += n;
    out[id] = { before, today: days[today] ?? 0 };
  }
  return out;
}

/* ───── department (group) ───── */

/** Marks "all subjects of the level" as the chosen department. */
export const ALL_DEPARTMENTS = "__all__";

/** Groups every department shares (admins write "সাধারণ" for general subjects, "ধর্মীয়" for religious ones in madrasa levels). */
const COMMON_GROUPS = new Set(["সাধারণ", "ধর্মীয়", "common", "general"]);
const isCommon = (group: string) => !group.trim() || COMMON_GROUPS.has(group.trim().toLowerCase());

/** The departments a level offers: its subject groups such as Science, Arts or Commerce. Common subjects belong to every department. */
export function departmentsOf(subjects: readonly { group: string }[]): { name: string; count: number }[] {
  const common = subjects.filter((s) => isCommon(s.group)).length;
  const names = [...new Set(subjects.map((s) => s.group.trim()).filter((g) => g && !isCommon(g)))];
  return names.map((name) => ({ name, count: common + subjects.filter((s) => s.group.trim() === name).length }));
}

/** Subjects a student of this department reads: the common ones plus their own group's. */
export function subjectsFor<T extends { group: string }>(subjects: readonly T[], department: string | null): T[] {
  if (!department || department === ALL_DEPARTMENTS) return [...subjects];
  return subjects.filter((s) => isCommon(s.group) || s.group.trim() === department);
}

export type SavedDepartment = { level: string; department: string };
export const departmentKey = (userId: string) => `prostuti-daily-dept:${userId}`;
/** The saved choice counts only for the level it was made for and while that department still exists. */
export function validDepartment(saved: SavedDepartment | null, level: string | null, departments: readonly { name: string }[]): string | null {
  if (!saved || !level || saved.level !== level) return null;
  return saved.department === ALL_DEPARTMENTS || departments.some((d) => d.name === saved.department) ? saved.department : null;
}
