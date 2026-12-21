import { useEffect, useMemo, useSyncExternalStore } from "react";
import { BN_MONTHS, toBn } from "@/lib/exam-date";
import { syncAttempts } from "@/lib/exam/sync";
import { ATTEMPTS_EVENT, attemptsKey, loadAttempts, type Attempt } from "@/lib/exam/engine";

const subscribe = (onChange: () => void) => {
  window.addEventListener(ATTEMPTS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(ATTEMPTS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

/** Saved exam results of this student, kept in step with the exam page (and other tabs). */
export function useAttempts(userId: string): Attempt[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(attemptsKey(userId)) ?? ""; } catch { return ""; } },
    () => "",
  );
  useEffect(() => { void syncAttempts(userId); }, [userId]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => loadAttempts(userId), [userId, raw]);
}

export type Tone = "good" | "mid" | "low";
export const toneOf = (percent: number): Tone => (percent >= 70 ? "good" : percent >= 50 ? "mid" : "low");
export const gradeOf = (percent: number) => (percent >= 90 ? "অসাধারণ" : percent >= 70 ? "খুব ভালো" : percent >= 50 ? "ভালো" : "আরও অনুশীলন দরকার");

function dayPart(hour: number): string {
  if (hour < 4) return "রাত";
  if (hour < 6) return "ভোর";
  if (hour < 12) return "সকাল";
  if (hour < 15) return "দুপুর";
  if (hour < 18) return "বিকেল";
  if (hour < 20) return "সন্ধ্যা";
  return "রাত";
}

export function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${toBn(d.getDate())} ${BN_MONTHS[d.getMonth()]} ${toBn(d.getFullYear())}`;
}
export function formatTime(iso: string): string {
  const d = new Date(iso);
  const h12 = d.getHours() % 12 || 12;
  return `${dayPart(d.getHours())} ${toBn(h12)}:${toBn(String(d.getMinutes()).padStart(2, "0"))}`;
}
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m === 0) return `${toBn(s)} সেকেন্ড`;
  return s === 0 ? `${toBn(m)} মিনিট` : `${toBn(m)} মিনিট ${toBn(s)} সেকেন্ড`;
}
export function monthOf(iso: string): { key: string; label: string } {
  const d = new Date(iso);
  return { key: `${d.getFullYear()}-${d.getMonth()}`, label: `${BN_MONTHS[d.getMonth()]} ${toBn(d.getFullYear())}` };
}
