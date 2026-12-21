import type { Attempt } from "@/lib/exam/engine";
import { shiftDay, type StudySummary } from "@/lib/study";

/** An exam counts as passed from this share of the marks. */
export const PASS_PERCENT = 50;

const parse = (key: string) => {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const dayOfWeek = (key: string) => parse(key).getDay();
const daysBetween = (from: string, to: string) => Math.round((Date.UTC(...ymd(to)) - Date.UTC(...ymd(from))) / 86_400_000);
const ymd = (key: string): [number, number, number] => {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return [year, month - 1, day];
};

export type DayMinutes = { day: string; minutes: number };

/** Minutes for `count` days ending on `end`, oldest first (missing days are 0). */
export function windowOf(byDay: ReadonlyMap<string, number>, end: string, count: number): DayMinutes[] {
  return Array.from({ length: count }, (_, i) => {
    const day = shiftDay(end, i - (count - 1));
    return { day, minutes: byDay.get(day) ?? 0 };
  });
}

/** Longest run of consecutive study days ever, and the run that is still alive today (or yesterday). */
export function streaks(days: readonly string[], today: string) {
  const set = new Set(days);
  let best = 0;
  for (const day of set) {
    if (set.has(shiftDay(day, -1))) continue;
    let length = 0;
    for (let d = day; set.has(d); d = shiftDay(d, 1)) length += 1;
    best = Math.max(best, length);
  }
  let cursor = set.has(today) ? today : shiftDay(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = shiftDay(cursor, -1);
  }
  return { current, best };
}

/** 0 for no study, then 1 to 4 relative to the busiest day. */
export const heatLevel = (minutes: number, max: number) => (minutes <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((minutes / max) * 4)));

/** Calendar of the last `weeks` weeks: one column per week (Sunday first); days after today are null. */
export function heatGrid(byDay: ReadonlyMap<string, number>, today: string, weeks = 12) {
  const start = shiftDay(today, -(dayOfWeek(today) + (weeks - 1) * 7));
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const day = shiftDay(start, i);
    return daysBetween(day, today) < 0 ? null : { day, minutes: byDay.get(day) ?? 0 };
  });
  const max = Math.max(0, ...cells.map((cell) => cell?.minutes ?? 0));
  return { cells, max, weeks };
}

export function examStats(attempts: readonly Attempt[]) {
  const count = attempts.length;
  const passed = attempts.filter((a) => a.percent >= PASS_PERCENT).length;
  const oldestFirst = [...attempts].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const recent = oldestFirst.slice(-10);
  const avg = (list: readonly Attempt[]) => (list.length ? list.reduce((sum, a) => sum + a.percent, 0) / list.length : 0);
  const last5 = oldestFirst.slice(-5);
  const before5 = oldestFirst.slice(-10, -5);
  return {
    count,
    passed,
    failed: count - passed,
    passRate: count ? Math.round((passed / count) * 100) : 0,
    average: Math.round(avg(attempts)),
    best: count ? Math.max(...attempts.map((a) => a.percent)) : 0,
    seconds: attempts.reduce((sum, a) => sum + (a.seconds || 0), 0),
    recent,
    /** Average of the latest five minus the five before them; null until there are two groups. */
    trend: before5.length ? Math.round(avg(last5) - avg(before5)) : null,
  };
}

export function buildPerformance(summary: StudySummary | undefined, attempts: readonly Attempt[], today: string) {
  const days = summary?.days ?? [];
  const byDay = new Map(days.map((d) => [d.day, d.minutes]));
  const week = windowOf(byDay, today, 7);
  const prevWeek = windowOf(byDay, shiftDay(today, -7), 7);
  const month = windowOf(byDay, today, 30);
  const sum = (list: readonly DayMinutes[]) => list.reduce((s, d) => s + d.minutes, 0);
  const weekMinutes = sum(week);
  const prevWeekMinutes = sum(prevWeek);
  const studyDays = days.filter((d) => d.minutes > 0).map((d) => d.day);
  const totalMinutes = summary?.total_minutes ?? 0;

  const perWeekday = Array.from({ length: 7 }, () => 0);
  for (const d of days) perWeekday[dayOfWeek(d.day)] = (perWeekday[dayOfWeek(d.day)] ?? 0) + d.minutes;
  const bestWeekdayMinutes = Math.max(...perWeekday);

  const subjectTotal = (summary?.subjects ?? []).reduce((s, x) => s + x.minutes, 0);
  const bestDay = days.reduce<DayMinutes | null>((best, d) => (!best || d.minutes > best.minutes ? d : best), null);

  return {
    totalMinutes,
    sessions: summary?.session_count ?? 0,
    studyDays: studyDays.length,
    avgPerStudyDay: studyDays.length ? Math.round(totalMinutes / studyDays.length) : 0,
    ...streaks(studyDays, today),
    week,
    weekMinutes,
    prevWeekMinutes,
    /** Percent change against the week before; null when there is nothing to compare with. */
    weekDelta: prevWeekMinutes > 0 ? Math.round(((weekMinutes - prevWeekMinutes) / prevWeekMinutes) * 100) : null,
    weekActiveDays: week.filter((d) => d.minutes > 0).length,
    month,
    monthMinutes: sum(month),
    heat: heatGrid(byDay, today),
    bestWeekday: bestWeekdayMinutes > 0 ? perWeekday.indexOf(bestWeekdayMinutes) : null,
    bestDay,
    subjects: (summary?.subjects ?? []).map((s) => ({ ...s, share: subjectTotal ? Math.round((s.minutes / subjectTotal) * 100) : 0 })),
    exams: examStats(attempts),
  };
}
export type Performance = ReturnType<typeof buildPerformance>;
