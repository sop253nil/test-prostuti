import type { User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import appleLogoBlack from "@/assets/apple/siwa-logo-black.svg";
import appleLogoWhite from "@/assets/apple/siwa-logo-white.svg";
import { linksQuery } from "@/components/dashboard/data";
import { LINK_PROVIDERS, PROVIDER_NAME, type LinkProvider } from "@/lib/account";
import { pickLogin, takeLinkResult, type LinkOutcome } from "@/lib/account-link";
import { linkAccount, unlinkAccount } from "@/lib/account.functions";

type Notice = { ok: boolean; text: string };

const describe = (provider: LinkProvider, outcome: LinkOutcome): Notice => {
  const name = PROVIDER_NAME[provider];
  switch (outcome) {
    case "ok":
      return { ok: true, text: `${name} অ্যাকাউন্ট যুক্ত হয়েছে। এখন থেকে ${name} দিয়েও লগ ইন করতে পারবে।` };
    case "account":
      return { ok: false, text: `এই ${name} অ্যাকাউন্ট দিয়ে আগে থেকেই আলাদা একটি প্রস্তুতি অ্যাকাউন্ট খোলা আছে।` };
    case "taken":
      return { ok: false, text: `এই ${name} অ্যাকাউন্টটি অন্য একটি প্রস্তুতি অ্যাকাউন্টের সাথে যুক্ত আছে।` };
    case "own":
      return { ok: false, text: `তোমার অ্যাকাউন্টে আগে থেকেই ${name} যুক্ত আছে।` };
    default:
      return { ok: false, text: `${name} যুক্ত করা যায়নি। আবার চেষ্টা করো।` };
  }
};

const GoogleLogo = () => (
  <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

/** The "link account" row: bind Google or Apple to the account the student already has. */
export function LinkAccounts({ user }: { user: User }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const link = useServerFn(linkAccount);
  const unlink = useServerFn(unlinkAccount);
  const { data: links } = useQuery(linksQuery(user.id));
  const [busy, setBusy] = useState<LinkProvider | null>(null);
  const [asking, setAsking] = useState<LinkProvider | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // A full-page Google or Apple sign-in reports back here after /link.
  useEffect(() => {
    const result = takeLinkResult();
    if (result) setNotice(describe(result.provider, result.outcome));
  }, []);

  const own: unknown = user.app_metadata["providers"];
  const stateOf = (provider: LinkProvider) =>
    Array.isArray(own) && own.includes(provider) ? "own" : links?.some((row) => row.provider === provider) ? "linked" : "none";

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: linksQuery(user.id).queryKey });
    await router.invalidate();
  };

  const add = async (provider: LinkProvider) => {
    setBusy(provider);
    setNotice(null);
    try {
      const picked = await pickLogin(provider);
      if ("redirected" in picked) return;
      if ("failed" in picked) {
        if (!picked.cancelled) setNotice(describe(provider, "failed"));
        return;
      }
      const result = await link({ data: { provider, token: picked.token } });
      setNotice(describe(provider, result.ok ? "ok" : result.reason));
      if (result.ok) await refresh();
    } catch {
      setNotice(describe(provider, "failed"));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (provider: LinkProvider) => {
    setAsking(null);
    setBusy(provider);
    try {
      const result = await unlink({ data: { provider } });
      setNotice(
        result.ok
          ? { ok: true, text: `${PROVIDER_NAME[provider]} অ্যাকাউন্ট সরিয়ে দেওয়া হয়েছে।` }
          : { ok: false, text: "সরানো যায়নি। আবার চেষ্টা করো।" },
      );
      if (result.ok) await refresh();
    } catch {
      setNotice({ ok: false, text: "সরানো যায়নি। আবার চেষ্টা করো।" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="db-link">
      <div className="db-link-row">
        <span id="db-link-title">লিংক অ্যাকাউন্ট</span>
        <div className="db-link-btns" role="group" aria-labelledby="db-link-title">
          {LINK_PROVIDERS.map((provider) => {
            const state = stateOf(provider);
            const name = PROVIDER_NAME[provider];
            return (
              <button
                key={provider}
                type="button"
                className={`db-link-btn db-link-${provider}`}
                data-state={state}
                disabled={busy !== null || state === "own"}
                aria-label={state === "none" ? `${name} অ্যাকাউন্ট যুক্ত করো` : `${name} অ্যাকাউন্ট যুক্ত আছে`}
                title={state === "own" ? `তুমি ${name} দিয়েই লগ ইন করো` : state === "linked" ? `${name} যুক্ত আছে` : `${name} যুক্ত করো`}
                onClick={() => {
                  setNotice(null);
                  if (state === "linked") setAsking(asking === provider ? null : provider);
                  else void add(provider);
                }}
              >
                {provider === "google" ? (
                  <GoogleLogo />
                ) : (
                  <>
                    {/* Apple's own artwork: white mark on the black button, black mark on the white one. */}
                    <img className="au-apple-light" src={appleLogoWhite} alt="" width={31} height={44} />
                    <img className="au-apple-dark" src={appleLogoBlack} alt="" width={31} height={44} />
                  </>
                )}
                {busy === provider ? (
                  <span className="au-spin" aria-hidden="true" />
                ) : state === "none" ? (
                  <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
                ) : (
                  <Check className="db-link-check" size={20} strokeWidth={3} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
      {asking && (
        <div className="db-link-ask">
          <span>{PROVIDER_NAME[asking]} অ্যাকাউন্টটি সরিয়ে দেবে?</span>
          <button type="button" onClick={() => void remove(asking)}>সরাও</button>
          <button type="button" onClick={() => setAsking(null)}>থাক</button>
        </div>
      )}
      <p className="db-link-note" role="status" data-ok={notice?.ok ?? true}>{notice?.text}</p>
    </div>
  );
}
