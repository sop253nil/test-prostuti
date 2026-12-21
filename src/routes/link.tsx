import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { applyStoredTheme } from "@/components/prostuti/theme";
import { supabase } from "@/integrations/supabase/client";
import { leaveLinkResult, takeStash } from "@/lib/account-link";
import { linkAccount } from "@/lib/account.functions";

// Where a full-page Google or Apple sign-in returns when a student is binding it to their account.
export const Route = createFileRoute("/link")({
  head: () => ({
    meta: [{ title: "অ্যাকাউন্ট যুক্ত হচ্ছে — প্রস্তুতি" }, { name: "robots", content: "noindex" }],
  }),
  component: LinkReturn,
});

function LinkReturn() {
  const navigate = useNavigate();
  const link = useServerFn(linkAccount);
  const started = useRef(false);

  useEffect(() => {
    applyStoredTheme();
    if (started.current) return;
    started.current = true;
    const run = async () => {
      const stash = takeStash();
      if (!stash) return navigate({ to: "/dashboard", replace: true });
      // The browser came back signed in as the picked login: keep its token, restore the student.
      const { data } = await supabase.auth.getSession();
      const picked = data.session && data.session.user.id !== stash.userId ? data.session.access_token : null;
      if (data.session?.user.id !== stash.userId) {
        const { error } = await supabase.auth.setSession({
          access_token: stash.access_token,
          refresh_token: stash.refresh_token,
        });
        if (error) {
          await supabase.auth.signOut();
          return navigate({ to: "/auth", replace: true });
        }
      }
      let outcome: Parameters<typeof leaveLinkResult>[1] = "failed";
      if (picked) {
        try {
          const result = await link({ data: { provider: stash.provider, token: picked } });
          outcome = result.ok ? "ok" : result.reason;
        } catch {
          outcome = "failed";
        }
      }
      leaveLinkResult(stash.provider, outcome);
      return navigate({ to: "/dashboard/$section", params: { section: "profile" }, replace: true });
    };
    void run();
  }, [navigate, link]);

  return (
    <div className="au" role="main" data-ready="true">
      <p className="au-wait" role="status">
        <span className="au-spin" aria-hidden="true" />
        অ্যাকাউন্ট যুক্ত হচ্ছে…
      </p>
    </div>
  );
}
