import type { LinkBlock, LinkProvider } from "@/lib/account";

export type LinkOutcome = "ok" | "failed" | LinkBlock;

/** Demo: picking a Google or Apple login always returns that provider's demo login. */
export async function pickLogin(
  provider: LinkProvider,
): Promise<{ token: string } | { redirected: true } | { failed: true; cancelled: boolean }> {
  await new Promise((done) => setTimeout(done, 300));
  return { token: `demo-${provider}-login-token-0000000000` };
}
export const takeStash = () => null;
export const leaveLinkResult = (_provider: LinkProvider, _outcome: LinkOutcome) => {};
export const takeLinkResult = (): { provider: LinkProvider; outcome: LinkOutcome } | null => null;
