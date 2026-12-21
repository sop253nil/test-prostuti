import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CQ_PARTS } from "@/lib/admin";
import { levelSubjectsQuery } from "@/lib/levels.query";
import type { Cq, Difficulty } from "./bank";

/** The student side of the creative-question bank that admins fill in "Exam Setup". */
type Rows = { data: Record<string, unknown>[] | null; error: unknown };
type Chain = { eq: (c: string, v: string) => Chain; order: (c: string, o?: { ascending: boolean }) => PromiseLike<Rows> };
const from = (columns: string) => (supabase as unknown as { from: (t: string) => { select: (c: string) => Chain } }).from("creative_questions").select(columns);

const DIFFS: Difficulty[] = ["easy", "medium", "hard"];

/** How many creative questions each level holds, so the level picker can show where there is something to write. */
export const cqCountsQuery = queryOptions({
  queryKey: ["cq-counts"],
  staleTime: 2 * 60_000,
  queryFn: async (): Promise<Record<string, number>> => {
    const { data, error } = await from("level_value").order("level_value", { ascending: true });
    if (error || !data) throw new Error("creative questions unavailable");
    const counts: Record<string, number> = {};
    for (const row of data) counts[String(row["level_value"])] = (counts[String(row["level_value"])] ?? 0) + 1;
    return counts;
  },
});

export const levelCqQuery = (level: string | null | undefined) =>
  queryOptions({
    queryKey: ["cq-pool", level],
    enabled: Boolean(level),
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<Cq[]> => {
      const { data, error } = await from("id, subject_id, difficulty, stem, parts").eq("level_value", level as string).order("id", { ascending: true });
      if (error || !data) throw new Error("creative questions unavailable");
      return data.flatMap((row) => {
        const raw = Array.isArray(row["parts"]) ? (row["parts"] as { q?: unknown; model?: unknown }[]) : [];
        if (raw.length !== 4) return [];
        const subject = String(row["subject_id"]);
        const difficulty = DIFFS.includes(row["difficulty"] as Difficulty) ? (row["difficulty"] as Difficulty) : "medium";
        return [{ id: String(row["id"]), subjectId: subject, chapterId: subject, stem: String(row["stem"]), difficulty, parts: CQ_PARTS.map((spec, i) => ({ label: spec.label, kind: spec.kind, marks: spec.marks, q: String(raw[i]?.q ?? ""), model: String(raw[i]?.model ?? "") })) }];
      });
    },
  });

export type CqSubject = { id: string; name: string; total: number };
export type ExamCq = { items: Cq[]; subjects: CqSubject[]; isPending: boolean; failed: boolean };

/** Every creative question of a level with subject names, plus the subjects that have at least one. */
export function useExamCq(level: string | null | undefined): ExamCq {
  const pool = useQuery(levelCqQuery(level));
  const subjects = useQuery(levelSubjectsQuery(level));
  return useMemo(() => {
    const names = new Map((subjects.data ?? []).map((s) => [s.id, s.name]));
    const items = (pool.data ?? []).flatMap((cq) => (names.has(cq.subjectId) ? [{ ...cq, topic: names.get(cq.subjectId) as string }] : []));
    const list = (subjects.data ?? []).flatMap((s) => {
      const total = items.filter((cq) => cq.subjectId === s.id).length;
      return total > 0 ? [{ id: s.id, name: s.name, total }] : [];
    });
    return { items, subjects: list, isPending: Boolean(level) && (pool.isPending || subjects.isPending), failed: pool.isError };
  }, [pool.data, pool.isPending, pool.isError, subjects.data, subjects.isPending, level]);
}
