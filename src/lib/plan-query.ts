import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { PLANS, type Plan, type PlanId } from "@/lib/plans";

const planSchema = z.object({ plan: z.string().min(1).max(40), status: z.string() });
type Table = { select: (c: string) => { maybeSingle: () => PromiseLike<{ data: unknown; error: unknown }> } };

/** The student's plan from `subscriptions` (one row per student, changed only by server code). Free when there is no row yet. */
export const planQuery = (userId: string) =>
  queryOptions({
    queryKey: ["plan", userId],
    staleTime: 60_000,
    queryFn: async (): Promise<{ plan: PlanId; active: boolean }> => {
      try {
        const { data, error } = await (supabase as unknown as { from: (n: string) => Table }).from("subscriptions").select("plan, status").maybeSingle();
        const parsed = planSchema.safeParse(data);
        if (!error && parsed.success) return { plan: parsed.data.plan, active: parsed.data.status === "active" };
      } catch {
        /* table missing or offline: the free plan */
      }
      return { plan: "free", active: true };
    },
  });

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  tagline: z.string().nullable().optional(),
  monthly: z.number(),
  year_months: z.number(),
  popular: z.boolean(),
  features: z.array(z.string()),
});
type Plans = { select: (c: string) => { order: (c: string, o: { ascending: boolean }) => PromiseLike<{ data: unknown; error: unknown }> } };

/** The plans admins keep in the `plans` table, in their order. The starter list is used if the table cannot be read or is empty. */
export const plansQuery = queryOptions({
  queryKey: ["plans"],
  staleTime: 60_000,
  queryFn: async (): Promise<readonly Plan[]> => {
    try {
      const { data, error } = await (supabase as unknown as { from: (n: string) => Plans }).from("plans").select("id, name, tagline, monthly, year_months, popular, features, sort_order").order("sort_order", { ascending: true });
      const parsed = z.array(rowSchema).safeParse(data);
      if (!error && parsed.success && parsed.data.length > 0) {
        return parsed.data.map((row) => ({ id: row.id, name: row.name, tagline: row.tagline ?? "", monthly: row.monthly, yearMonths: row.year_months, popular: row.popular, features: row.features }));
      }
    } catch {
      /* offline: the starter plans */
    }
    return PLANS;
  },
});
