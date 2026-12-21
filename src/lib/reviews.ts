import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  name: z.string().trim().min(2).max(60),
  role: z.string().trim().min(2).max(40),
  message: z.string().trim().min(10).max(400),
});
export type ReviewInput = z.infer<typeof reviewSchema>;
export type ReviewResult = { ok: true } | { ok: false; message: string };

type Loose = { from: (table: string) => { insert: (row: unknown) => PromiseLike<{ error: { message: string; code?: string } | null }> } };

/**
 * Sends a visitor's review to the `reviews` table (inserted unapproved; only approved rows may be shown publicly).
 * The table is created through Lovable, so the generated client types do not know it yet.
 */
export async function submitReview(input: unknown): Promise<ReviewResult> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "রেটিং, নাম ও অন্তত ১০ অক্ষরের মতামত দিন।" };
  try {
    const { error } = await (supabase as unknown as Loose).from("reviews").insert(parsed.data);
    if (error) {
      const missing = error.code === "42P01" || error.code === "PGRST205";
      return { ok: false, message: missing ? "রিভিউ নেওয়ার ব্যবস্থা এখনো চালু হয়নি। একটু পরে আবার চেষ্টা করুন।" : "রিভিউ পাঠানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।" };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "রিভিউ পাঠানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।" };
  }
}
