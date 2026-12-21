import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/** Ends the session, returns to the homepage and drops every cached answer. */
export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return async () => {
    await supabase.auth.signOut();
    await navigate({ to: "/", replace: true });
    // Cleared only once the signed-in pages are gone: while they are still on screen they would
    // refetch without a session and leave an empty profile behind for the next sign-in.
    await queryClient.cancelQueries();
    queryClient.clear();
  };
}
