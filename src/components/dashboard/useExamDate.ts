import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseExamDate } from "@/lib/exam-date";

const cacheKey = (userId: string) => `prostuti-exam-date:${userId}`;

function readCache(userId: string): string | null {
  try {
    const value = localStorage.getItem(cacheKey(userId));
    return parseExamDate(value) ? value : null;
  } catch {
    return null;
  }
}
function writeCache(userId: string, value: string) {
  try {
    localStorage.setItem(cacheKey(userId), value);
  } catch {
    /* The saved account value still applies when storage is blocked. */
  }
}

/**
 * The student's exam day. It lives in their account (user metadata, so it follows them to every
 * device) with a local copy so the badge shows instantly and still works offline.
 */
export const examDateQuery = (userId: string) =>
  queryOptions({
    queryKey: ["exam-date", userId],
    staleTime: 60_000,
    queryFn: async (): Promise<string | null> => {
      const { data } = await supabase.auth.getSession();
      const stored = (data.session?.user.user_metadata as Record<string, unknown> | undefined)?.["exam_date"];
      if (typeof stored === "string" && parseExamDate(stored)) {
        writeCache(userId, stored);
        return stored;
      }
      return readCache(userId);
    },
  });

export function useExamDate(userId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ ...examDateQuery(userId), placeholderData: () => readCache(userId) });
  const date = query.data ?? null;
  /** True once the account has answered, so "no date yet" is never guessed while loading. */
  const ready = !query.isPending && !query.isPlaceholderData;

  /** Saves the day; resolves false when only this device could keep it (for example offline). */
  const save = async (value: string): Promise<boolean> => {
    if (!parseExamDate(value)) throw new Error("invalid exam date");
    writeCache(userId, value);
    queryClient.setQueryData(examDateQuery(userId).queryKey, value);
    const { error } = await supabase.auth.updateUser({ data: { exam_date: value } });
    return !error;
  };

  return { date, ready, save };
}
