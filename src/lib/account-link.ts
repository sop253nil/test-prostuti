import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { supabase } from "@/integrations/supabase/client";
import type { LinkBlock, LinkProvider } from "./account";

// The broker itself, not the generated wrapper: the wrapper would replace the student's session.
const broker = createLovableAuth();
const STASH = "prostuti-link";
const RESULT = "prostuti-link-result";

export type LinkOutcome = "ok" | "failed" | LinkBlock;
type Stash = { provider: LinkProvider; userId: string; access_token: string; refresh_token: string };

/**
 * Lets the student pick a Google or Apple login. Inside the editor preview a popup returns the
 * login's token; elsewhere the browser leaves for a full-page sign-in that ends on /link.
 */
export async function pickLogin(
  provider: LinkProvider,
): Promise<{ token: string } | { redirected: true } | { failed: true; cancelled: boolean }> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) return { failed: true, cancelled: false };
  const stash: Stash = {
    provider,
    userId: session.user.id,
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  };
  // The full-page flow comes back signed in as the picked login; /link restores the student from this.
  sessionStorage.setItem(STASH, JSON.stringify(stash));
  const result = await broker.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/link` });
  if (result.redirected) return { redirected: true };
  sessionStorage.removeItem(STASH);
  if (result.error) return { failed: true, cancelled: /cancel/i.test(result.error.message) };
  return { token: result.tokens.access_token };
}

export function takeStash(): Stash | null {
  const raw = sessionStorage.getItem(STASH);
  sessionStorage.removeItem(STASH);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Stash>;
    if ((value.provider !== "google" && value.provider !== "apple") || !value.userId || !value.access_token || !value.refresh_token) return null;
    return { provider: value.provider, userId: value.userId, access_token: value.access_token, refresh_token: value.refresh_token };
  } catch {
    return null;
  }
}

/** /link hands its result to the profile page through here. */
export const leaveLinkResult = (provider: LinkProvider, outcome: LinkOutcome) =>
  sessionStorage.setItem(RESULT, JSON.stringify({ provider, outcome }));

export function takeLinkResult(): { provider: LinkProvider; outcome: LinkOutcome } | null {
  const raw = sessionStorage.getItem(RESULT);
  sessionStorage.removeItem(RESULT);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { provider?: unknown; outcome?: unknown };
    if ((value.provider !== "google" && value.provider !== "apple") || typeof value.outcome !== "string") return null;
    return { provider: value.provider, outcome: value.outcome as LinkOutcome };
  } catch {
    return null;
  }
}
