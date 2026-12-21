import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { departmentKey, type SavedDepartment } from "@/lib/daily-task";

function parse(value: unknown): SavedDepartment | null {
  if (!value || typeof value !== "object") return null;
  const { level, department } = value as Record<string, unknown>;
  return typeof level === "string" && typeof department === "string" && level && department ? { level, department } : null;
}
function readCache(userId: string): SavedDepartment | null {
  try { return parse(JSON.parse(localStorage.getItem(departmentKey(userId)) ?? "null")); } catch { return null; }
}
function writeCache(userId: string, value: SavedDepartment) {
  try { localStorage.setItem(departmentKey(userId), JSON.stringify(value)); } catch { /* the account copy still applies */ }
}

const query = (userId: string) =>
  queryOptions({
    queryKey: ["daily-department", userId],
    staleTime: 60_000,
    queryFn: async (): Promise<SavedDepartment | null> => {
      const { data } = await supabase.auth.getSession();
      const stored = parse((data.session?.user.user_metadata as Record<string, unknown> | undefined)?.["daily_department"]);
      if (stored) { writeCache(userId, stored); return stored; }
      return readCache(userId);
    },
  });

/** The department (Science, Arts, Commerce …) a student picked for their Daily Task. Kept in the account, with a local copy. */
export function useDepartment(userId: string) {
  const client = useQueryClient();
  const q = useQuery({ ...query(userId), placeholderData: () => readCache(userId) });
  const ready = !q.isPending && !q.isPlaceholderData;
  const save = async (value: SavedDepartment): Promise<boolean> => {
    writeCache(userId, value);
    client.setQueryData(query(userId).queryKey, value);
    const { error } = await supabase.auth.updateUser({ data: { daily_department: value } });
    return !error;
  };
  return { saved: q.data ?? null, ready, save };
}
