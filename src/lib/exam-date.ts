/** Exam-date helpers: plain local calendar days, stored as "YYYY-MM-DD", shown in Bengali. */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const BN_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"] as const;
export const BN_WEEKDAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"] as const;

export const toBn = (value: number | string) => String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);

/** Parses a real calendar day; impossible dates such as 2026-02-31 give null. */
export function parseExamDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function toIsoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole calendar days from `now` to the exam day: 0 on the day itself, negative once it has passed. */
export function daysUntil(value: string, now: Date = new Date()): number | null {
  const exam = parseExamDate(value);
  if (!exam) return null;
  const a = Date.UTC(exam.getFullYear(), exam.getMonth(), exam.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86_400_000);
}

export function formatExamDate(value: string): string {
  const date = parseExamDate(value);
  if (!date) return "";
  return `${toBn(date.getDate())} ${BN_MONTHS[date.getMonth()]} ${toBn(date.getFullYear())}`;
}

export type Countdown = { tone: "future" | "tomorrow" | "today" | "past"; number: string | null; text: string };

/** The wording for the red badge and the countdown card. */
export function countdown(days: number): Countdown {
  if (days > 1) return { tone: "future", number: toBn(days), text: "দিন বাকি" };
  if (days === 1) return { tone: "tomorrow", number: null, text: "আগামীকাল পরীক্ষা" };
  if (days === 0) return { tone: "today", number: null, text: "আজ তোমার পরীক্ষা" };
  return { tone: "past", number: null, text: "পরীক্ষা শেষ হয়েছে" };
}
