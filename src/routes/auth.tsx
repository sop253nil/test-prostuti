import { BrandMark } from "@/components/BrandMark";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SignupDialog } from "@/components/auth/SignupDialog";
import { profileQuery } from "@/components/dashboard/data";
import { applyStoredTheme, isDarkTheme, THEME_EVENT, toggleTheme } from "@/components/prostuti/theme";
import { supabase } from "@/integrations/supabase/client";
import { isProfileComplete, normalizePhone, phoneToEmail } from "@/lib/account";
import { checkPhone, resolveLinkedAccount } from "@/lib/account.functions";

const title = "লগ ইন — প্রস্তুতি";
const description = "মোবাইল নাম্বার দিয়ে প্রস্তুতি-তে লগ ইন করো অথবা নতুন অ্যাকাউন্ট খোলো।";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const check = useServerFn(checkPhone);
  const resolveLinked = useServerFn(resolveLinkedAccount);
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState("");
  const [askPassword, setAskPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signup, setSignup] = useState(false);
  const [dark, setDark] = useState(false);
  // A signed-in Google or Apple account that has not told us its level and school yet.
  const [newcomer, setNewcomer] = useState<{ name: string } | null>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const normalized = normalizePhone(phone);

  /** Signed in: existing students go to the dashboard, new Google or Apple accounts get the popup. */
  const enter = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return false;
    const profile = await queryClient.fetchQuery(profileQuery(user.id));
    if (isProfileComplete(profile)) {
      await navigate({ to: "/dashboard", replace: true });
      return true;
    }
    // A Google or Apple login bound from a profile page signs in as that student.
    const { tokenHash } = await resolveLinked();
    if (tokenHash) {
      const { error: swapError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
      if (swapError) throw swapError;
      await navigate({ to: "/dashboard", replace: true });
      return true;
    }
    const meta = user.user_metadata;
    const given = profile?.full_name || meta["full_name"] || meta["name"];
    setNewcomer({ name: typeof given === "string" ? given.slice(0, 80) : "" });
    return true;
  }, [navigate, queryClient, resolveLinked]);

  useEffect(() => {
    applyStoredTheme();
    setDark(isDarkTheme());
    const onTheme = () => setDark(isDarkTheme());
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  useEffect(() => {
    setReady(true);
    // Also catches the return from a full-page Google or Apple sign-in.
    void enter().catch(() => setError("কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।"));
  }, [enter]);

  /** Closing the popup without finishing must not leave a half-made account signed in. */
  const cancelNewcomer = async () => {
    setNewcomer(null);
    await supabase.auth.signOut();
  };

  useEffect(() => {
    if (askPassword) passwordField.current?.focus();
  }, [askPassword]);

  const changePhone = (value: string) => {
    setPhone(value);
    setError("");
    if (askPassword) {
      setAskPassword(false);
      setPassword("");
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!normalized || busy) return;
    setBusy(true);
    setError("");
    try {
      if (!askPassword) {
        const { exists } = await check({ data: { phone: normalized } });
        if (exists) setAskPassword(true);
        else setSignup(true);
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: phoneToEmail(normalized),
        password,
      });
      if (signInError) {
        setError("পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করো।");
        return;
      }
      await navigate({ to: "/dashboard" });
    } catch {
      setError("কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = Boolean(normalized) && (!askPassword || password.length > 0) && !busy;

  return (
    <div className="au" role="main" data-ready={ready}>
      <header className="au-top">
        <Link to="/" className="au-home" aria-label="প্রস্তুতি — হোমপেজে ফিরে যাও" title="হোমপেজ">
          <BrandMark />
        </Link>
        <button type="button" className="tg" aria-label="থিম বদলাও" aria-pressed={dark} onClick={() => setDark(toggleTheme() === "dark")}>
          <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
          <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        </button>
      </header>
      <div className="au-card">
        <div className="au-head">
          <h1>প্রস্তুতি-তে স্বাগতম</h1>
          <p>মোবাইল নাম্বার দিয়ে লগ ইন করো, নতুন হলে এক মিনিটেই অ্যাকাউন্ট খুলে ফেলো।</p>
        </div>
        <form onSubmit={submit} noValidate>
          <label className="au-label" htmlFor="au-phone">মোবাইল নাম্বার</label>
          <input id="au-phone" className="au-input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="01XXXXXXXXX" maxLength={20} value={phone} onChange={(event) => changePhone(event.target.value)} />
          <div className="au-reveal" data-open={askPassword} inert={!askPassword}>
            <div>
              <label className="au-label" htmlFor="au-password">পাসওয়ার্ড</label>
              <input ref={passwordField} id="au-password" className="au-input" type="password" autoComplete="current-password" placeholder="তোমার পাসওয়ার্ড" maxLength={72} value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} />
            </div>
          </div>
          <p className="au-error" role="alert">{error}</p>
          <button type="submit" className="au-btn" disabled={!canSubmit}>
            {busy && <span className="au-spin" aria-hidden="true" />}
            {askPassword ? "লগ ইন" : "এগিয়ে যাও"}
          </button>
        </form>
      </div>
      {normalized && <SignupDialog key={normalized} open={signup} onOpenChange={setSignup} phone={normalized} />}
      {newcomer && (
        <SignupDialog open initialName={newcomer.name} onOpenChange={(next) => { if (!next) void cancelNewcomer(); }} />
      )}
    </div>
  );
}
