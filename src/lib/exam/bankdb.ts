import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { levelSubjectsQuery } from "@/lib/levels.query";
import type { Difficulty } from "./bank";
import type { PoolMcq } from "./engine";

/**
 * The student side of the Question Bank. Admins write questions per level and subject; students read them here.
 * Rows come in pages because the database returns at most 1000 rows per request.
 */
type Rows = { data: Record<string, unknown>[] | null; error: unknown };
type Chain = { eq: (c: string, v: string) => Chain; order: (c: string, o?: { ascending: boolean }) => Chain; range: (a: number, b: number) => PromiseLike<Rows> };
const from = (table: string, columns: string) => (supabase as unknown as { from: (t: string) => { select: (c: string) => Chain } }).from(table).select(columns);

const PAGE = 1000;
const MAX_ROWS = 10_000;
async function pages(build: () => Chain): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = [];
  for (let start = 0; start < MAX_ROWS; start += PAGE) {
    const { data, error } = await build().range(start, start + PAGE - 1);
    if (error || !data) throw new Error("questions unavailable");
    all.push(...data);
    if (data.length < PAGE) break;
  }
  return all;
}

const DIFFS: Difficulty[] = ["easy", "medium", "hard"];
const diffOf = (value: unknown): Difficulty => (DIFFS.includes(value as Difficulty) ? (value as Difficulty) : "medium");

/** How many questions each level holds: lets the pickers show only levels that have something to practise. */
export const questionCountsQuery = queryOptions({
  queryKey: ["bank-counts"],
  staleTime: 2 * 60_000,
  queryFn: async (): Promise<Record<string, number>> => {
    const rows = await pages(() => from("questions", "level_value").order("level_value", { ascending: true }));
    const counts: Record<string, number> = {};
    for (const row of rows) counts[String(row["level_value"])] = (counts[String(row["level_value"])] ?? 0) + 1;
    return counts;
  },
});

/** Every question of one level, ready for the exam engine. */
export const levelBankQuery = (level: string | null | undefined) =>
  queryOptions({
    queryKey: ["bank-pool", level],
    enabled: Boolean(level),
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<PoolMcq[]> => {
      const rows = await pages(() => from("questions", "id, subject_id, body, difficulty, options, correct_index, explanation").eq("level_value", level as string).order("id", { ascending: true }));
      return rows.flatMap((row) => {
        const options = Array.isArray(row["options"]) ? (row["options"] as unknown[]).map(String) : [];
        const answer = Number(row["correct_index"]);
        if (options.length < 2 || !(answer >= 0 && answer < options.length)) return [];
        const subject = String(row["subject_id"]);
        return [{ id: String(row["id"]), subjectId: subject, chapterId: subject, q: String(row["body"]), options, answer, explain: String(row["explanation"] ?? ""), difficulty: diffOf(row["difficulty"]) }];
      });
    },
  });

export type BankSubject = { id: string; name: string; group: string; total: number; easy: number; medium: number; hard: number };
export type ExamBank = { pool: PoolMcq[]; subjects: BankSubject[]; isPending: boolean; failed: boolean };

/** The question pool and per-subject counts for one level. Subjects without questions are left out of `subjects`. */
export function useExamBank(level: string | null | undefined): ExamBank {
  const pool = useQuery(levelBankQuery(level));
  const subjects = useQuery(levelSubjectsQuery(level));
  return useMemo(() => {
    const names = new Map((subjects.data ?? []).map((s) => [s.id, s]));
    const stats = new Map<string, BankSubject>();
    const tagged: PoolMcq[] = [];
    for (const q of pool.data ?? []) {
      const subject = names.get(q.subjectId);
      if (!subject) continue; // a subject that was removed
      const entry = stats.get(q.subjectId) ?? { id: subject.id, name: subject.name, group: subject.group, total: 0, easy: 0, medium: 0, hard: 0 };
      entry.total += 1;
      entry[q.difficulty] += 1;
      stats.set(q.subjectId, entry);
      tagged.push({ ...q, topic: subject.name });
    }
    const ordered = (subjects.data ?? []).flatMap((s) => (stats.get(s.id) ? [stats.get(s.id) as BankSubject] : []));
    return { pool: tagged, subjects: ordered, isPending: Boolean(level) && (pool.isPending || subjects.isPending), failed: pool.isError };
  }, [pool.data, pool.isPending, pool.isError, subjects.data, subjects.isPending, level]);
}
