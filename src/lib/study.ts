import { z } from "zod";

/** Subjects a student can log study time against. */
export const SUBJECTS = [
  "বাংলা",
  "ইংরেজি",
  "গণিত",
  "বিজ্ঞান",
  "পদার্থবিজ্ঞান",
  "রসায়ন",
  "জীববিজ্ঞান",
  "উচ্চতর গণিত",
  "আইসিটি",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "অন্যান্য",
] as const;

/** The longest single study entry the database accepts. */
export const MAX_SESSION_MINUTES = 600;

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const WEEKDAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"] as const;

export const bn = (value: number | string) =>
  String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);

export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${bn(minutes)} মিনিট`;
  return minutes === 0 ? `${bn(hours)} ঘণ্টা` : `${bn(hours)} ঘণ্টা ${bn(minutes)} মিনিট`;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The student's local calendar day as YYYY-MM-DD. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseDay = (key: string) => {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export function shiftDay(key: string, delta: number): string {
  const date = parseDay(key);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

export const weekdayLabel = (key: string) => WEEKDAYS[parseDay(key).getDay()] ?? "";

export const summarySchema = z.object({
  total_minutes: z.number(),
  session_count: z.number(),
  days: z.array(z.object({ day: z.string(), minutes: z.number() })),
  subjects: z.array(z.object({ subject: z.string(), minutes: z.number() })),
});
export type StudySummary = z.infer<typeof summarySchema>;

/**
 * Today's minutes, the last seven days and the streak of consecutive study days.
 * A streak still counts when today has no entry yet, as long as yesterday has one.
 */
export function buildStats(days: StudySummary["days"], today: string) {
  const byDay = new Map(days.map((entry) => [entry.day, entry.minutes]));
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = shiftDay(today, index - 6);
    return { day, minutes: byDay.get(day) ?? 0 };
  });
  let cursor = byDay.has(today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (byDay.has(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return {
    todayMinutes: byDay.get(today) ?? 0,
    weekMinutes: week.reduce((sum, entry) => sum + entry.minutes, 0),
    streak,
    week,
  };
}

/** Whole minutes a stopped timer records; under one minute records nothing. */
export const timerMinutes = (elapsedMs: number) =>
  Math.min(MAX_SESSION_MINUTES, Math.max(0, Math.floor(elapsedMs / 60_000)));
