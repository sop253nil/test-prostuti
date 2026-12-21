import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const PING_MS = 60_000;

/** Tells the database this student is here: once on open, then about every minute while the page is visible. */
export function usePresence(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    const ping = () => {
      if (document.visibilityState !== "visible") return;
      void Promise.resolve((supabase as unknown as { rpc: (name: string) => PromiseLike<unknown> }).rpc("touch_last_seen")).catch(() => {});
    };
    ping();
    const timer = window.setInterval(ping, PING_MS);
    document.addEventListener("visibilitychange", ping);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", ping); };
  }, [userId]);
}
