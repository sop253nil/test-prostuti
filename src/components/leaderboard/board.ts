import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { sampleStudents, type Entry } from "@/lib/leaderboard";

const rowsSchema = z.array(z.object({ user_id: z.string(), display_name: z.string().nullable(), streak: z.number() })).max(200);
type Rpc = { rpc: (name: string) => Promise<{ data: unknown; error: unknown }> };

/**
 * The 14 other students for the board. When the database offers a `leaderboard()` function their real
 * streaks are used; until then a clearly labelled sample list stands in, so nothing invented looks real.
 */
export const boardQuery = (userId: string, day: string) =>
  queryOptions({
    queryKey: ["leaderboard", userId, day],
    staleTime: 60_000,
    queryFn: async (): Promise<{ others: Entry[]; sample: boolean }> => {
      try {
        const { data, error } = await (supabase as unknown as Rpc).rpc("leaderboard");
        const parsed = rowsSchema.safeParse(data);
        if (!error && parsed.success && parsed.data.length) {
          return { others: parsed.data.map((row) => ({ id: row.user_id, name: row.display_name || "Student", streak: row.streak })), sample: false };
        }
      } catch {
        /* function not created yet */
      }
      return { others: sampleStudents(day), sample: true };
    },
  });
