import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { profileQuery } from "@/components/dashboard/data";
import { DashboardShell } from "@/components/dashboard/Shell";
import { supabase } from "@/integrations/supabase/client";
import { isProfileComplete } from "@/lib/account";

// The session lives in the browser, so this subtree is checked and rendered client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    // A new Google or Apple account finishes its profile on the sign-in page first.
    const profile = await context.queryClient.ensureQueryData(profileQuery(data.user.id));
    if (!isProfileComplete(profile)) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: () => (
    <DashboardShell>
      <Outlet />
    </DashboardShell>
  ),
});
