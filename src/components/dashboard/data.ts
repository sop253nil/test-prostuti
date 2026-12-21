import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { summarySchema } from "@/lib/study";

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone, level, institution, photo_updated_at")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const linksQuery = (userId: string) =>
  queryOptions({
    queryKey: ["account-links", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("account_links").select("provider, email").eq("owner_id", userId);
      if (error) throw error;
      return data;
    },
  });

/** Every study query starts with this key, so one invalidation refreshes them all. */
export const studyKey = (userId: string) => ["study", userId] as const;

export const summaryQuery = (userId: string) =>
  queryOptions({
    queryKey: [...studyKey(userId), "summary"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("study_summary");
      if (error) throw error;
      return summarySchema.parse(data);
    },
  });

export const recentQuery = (userId: string) =>
  queryOptions({
    queryKey: [...studyKey(userId), "recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_sessions")
        .select("id, subject, minutes, studied_on")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

/** A one-hour link to the student's own private profile photo; `stamp` changes whenever the photo does. */
export const photoQuery = (userId: string, stamp: string | null | undefined) =>
  queryOptions({
    queryKey: ["profile-photo", userId, stamp ?? null],
    enabled: Boolean(stamp),
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("avatars").createSignedUrl(`${userId}/avatar.jpg`, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

export type AppSettings = {
  remind: boolean;
  remind_time: string;
  streak_alert: boolean;
  social: boolean;
  quiet: boolean;
  quiet_from: string;
  quiet_to: string;
  show_name: boolean;
};

/** What a student has until they change a setting; the table's own defaults match. */
export const DEFAULT_SETTINGS: AppSettings = {
  remind: true,
  remind_time: "20:00",
  streak_alert: true,
  social: true,
  quiet: false,
  quiet_from: "23:00",
  quiet_to: "06:00",
  show_name: true,
};

export const settingsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["settings", userId],
    queryFn: async (): Promise<AppSettings> => {
      const { data, error } = await supabase
        .from("user_settings")
        .select("remind, remind_time, streak_alert, social, quiet, quiet_from, quiet_to, show_name")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return DEFAULT_SETTINGS;
      const clock = (value: string) => value.slice(0, 5);
      return { ...data, remind_time: clock(data.remind_time), quiet_from: clock(data.quiet_from), quiet_to: clock(data.quiet_to) };
    },
  });
