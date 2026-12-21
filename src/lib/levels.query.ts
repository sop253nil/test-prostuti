import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { rememberLevels } from "@/lib/account";
import { FALLBACK_LEVELS, type LevelItem, type SubjectItem } from "@/lib/levels";
import { supabase } from "@/integrations/supabase/client";

type Table = { select: (columns: string) => { order: (column: string, options?: { ascending: boolean }) => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }> } };
const table = (name: string) => (supabase as unknown as { from: (name: string) => Table }).from(name);

/** Every level (the signup popup shows the active ones). Falls back to the built-in list if the table cannot be read. */
export const levelsQuery = queryOptions({
  queryKey: ["levels"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<LevelItem[]> => {
    try {
      const { data, error } = await table("levels").select("value, label, group_name, description, sort_order, active").order("sort_order", { ascending: true });
      if (error || !data || data.length === 0) return FALLBACK_LEVELS;
      return data.map((row) => ({
        value: String(row["value"]),
        label: String(row["label"]),
        group: String(row["group_name"] ?? ""),
        description: String(row["description"] ?? ""),
        sort: Number(row["sort_order"] ?? 0),
        active: row["active"] !== false,
      }));
    } catch {
      return FALLBACK_LEVELS;
    }
  },
});

/** Levels for pickers: `all` keeps hidden ones (so a student's own level still has a name), `active` is what a new student may choose. */
export function useLevels() {
  const query = useQuery({ ...levelsQuery, placeholderData: FALLBACK_LEVELS });
  const all = query.data ?? FALLBACK_LEVELS;
  useEffect(() => { rememberLevels(all); }, [all]);
  return { all, active: all.filter((level) => level.active), isPending: query.isPlaceholderData };
}

/** The subjects of one level, in the order the admin set. */
export const levelSubjectsQuery = (level: string | null | undefined) =>
  queryOptions({
    queryKey: ["level-subjects", level],
    enabled: Boolean(level),
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<SubjectItem[]> => {
      try {
        const { data, error } = await (supabase as unknown as { from: (name: string) => { select: (c: string) => { eq: (c: string, v: string) => { order: (c: string, o?: { ascending: boolean }) => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }> } } } })
          .from("level_subjects").select("id, level_value, name, group_name, sort_order, book_url, topic_count").eq("level_value", level as string).order("sort_order", { ascending: true });
        if (error || !data) return [];
        return data.map((row) => ({ id: String(row["id"]), levelValue: String(row["level_value"]), name: String(row["name"]), group: String(row["group_name"] ?? ""), sort: Number(row["sort_order"] ?? 0), bookUrl: typeof row["book_url"] === "string" ? row["book_url"] : "", topicCount: Number(row["topic_count"]) > 0 ? Number(row["topic_count"]) : 0 }));
      } catch {
        return [];
      }
    },
  });
