import { supabase } from "@/integrations/supabase/client";
import { ATTEMPTS_EVENT, attemptsKey, loadAttempts, type Attempt } from "@/lib/exam/engine";

/**
 * Exam results are kept in the browser for speed and mirrored to the `exam_attempts` table so they follow the student
 * to any device. Every call is best-effort: the exam page keeps working when the network or the table is unavailable.
 * The table is newer than the generated client types, hence the loose cast.
 */
type Row = { id: string; kind: Attempt["kind"]; title: string; mode: Attempt["mode"]; correct: number; total: number; percent: number; seconds: number; taken_at: string; review?: Attempt["review"] | null };
type Table = {
  insert: (row: unknown) => PromiseLike<{ error: { code?: string } | null }>;
  select: (columns: string) => { order: (column: string, opts: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: Row[] | null; error: unknown }> } };
  delete: () => { eq: (column: string, value: string) => PromiseLike<{ error: unknown }> };
};
const table = () => (supabase as unknown as { from: (name: string) => Table }).from("exam_attempts");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const toRow = (a: Attempt): Row => ({ id: a.id, kind: a.kind, title: a.title.slice(0, 200), mode: a.mode, correct: a.correct, total: a.total, percent: a.percent, seconds: Math.max(0, Math.round(a.seconds)), taken_at: a.at, review: a.review ?? null });
const fromRow = (r: Row): Attempt => ({ id: r.id, at: r.taken_at, kind: r.kind, title: r.title, mode: r.mode, correct: r.correct, total: r.total, percent: r.percent, seconds: r.seconds, ...(Array.isArray(r.review) ? { review: r.review } : {}) });

export async function pushAttempt(attempt: Attempt): Promise<void> {
  if (!UUID.test(attempt.id)) return;
  try {
    await table().insert(toRow(attempt));
  } catch {
    /* Saved in this browser; it will be mirrored from a later visit. */
  }
}

/** Brings the student's saved results from the database into this browser and sends up any that only exist here. */
export async function syncAttempts(userId: string): Promise<void> {
  try {
    const { data, error } = await table().select("id, kind, title, mode, correct, total, percent, seconds, taken_at").order("taken_at", { ascending: false }).limit(300);
    if (error || !data) return;
    // Answer sheets are bulky: fetch them for the latest papers only, then attach them by id.
    const sheets = await table().select("id, review").order("taken_at", { ascending: false }).limit(40);
    const reviews = new Map((sheets.data ?? []).map((row) => [row.id, (row as unknown as Row).review]));
    for (const row of data) row.review = reviews.get(row.id) ?? null;
    const local = loadAttempts(userId);
    const remoteIds = new Set(data.map((row) => row.id));
    const missingUp = local.filter((a) => UUID.test(a.id) && !remoteIds.has(a.id));
    if (missingUp.length) await table().insert(missingUp.map(toRow));
    const localIds = new Set(local.map((a) => a.id));
    const missingDown = data.filter((row) => !localIds.has(row.id)).map(fromRow);
    // A paper already here without its sheet (saved before sheets existed, or trimmed) can take the synced one.
    const withSheet = new Map(data.filter((row) => Array.isArray(row.review)).map((row) => [row.id, row.review as Attempt["review"]]));
    const patched = local.map((a) => (!a.review && withSheet.has(a.id) ? { ...a, review: withSheet.get(a.id) } : a));
    const patchedAny = patched.some((a, i) => a !== local[i]);
    if (missingDown.length || patchedAny) {
      const merged = [...patched, ...missingDown].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 300);
      localStorage.setItem(attemptsKey(userId), JSON.stringify(merged));
      window.dispatchEvent(new Event(ATTEMPTS_EVENT));
    }
  } catch {
    /* Offline or the table is not there yet: local results still work. */
  }
}

export async function deleteRemoteAttempts(userId: string): Promise<void> {
  try {
    await table().delete().eq("user_id", userId);
  } catch {
    /* Nothing more to clear. */
  }
}
