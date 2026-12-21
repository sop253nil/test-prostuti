import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, KeyRound, LoaderCircle, Lock, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BrandMark } from "@/components/BrandMark";
import { adminLogin, adminSession } from "@/lib/admin.functions";

const title = "অ্যাডমিন লগ ইন — প্রস্তুতি";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title }, { name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async () => {
    const session = await adminSession();
    if (session.signedIn) throw redirect({ to: "/admin" });
    return { configured: session.configured };
  },
  component: AdminLogin,
});

function AdminLogin() {
  const { configured } = Route.useRouteContext();
  const navigate = useNavigate();
  const login = useServerFn(adminLogin);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const userRef = useRef<HTMLInputElement>(null);

  useEffect(() => userRef.current?.focus(), []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError("ইউজারনেম ও পাসওয়ার্ড দুটোই দাও।");
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await login({ data: { username, password } });
      if (result.ok) {
        setPassword("");
        await navigate({ to: "/admin", replace: true });
        return;
      }
      setPassword("");
      setShake((n) => n + 1);
      setError(
        result.reason === "locked"
          ? `অনেকবার ভুল হয়েছে। প্রায় ${result.retryMinutes ?? 15} মিনিট পর আবার চেষ্টা করো।`
          : result.reason === "unconfigured"
            ? "অ্যাডমিন লগ ইন এখনো চালু করা হয়নি।"
            : "ইউজারনেম বা পাসওয়ার্ড মেলেনি।",
      );
    } catch {
      setError("এখন লগ ইন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="adm">
      <section className="adm-card" aria-labelledby="adm-title">
        <aside className="adm-side" aria-hidden="true">
          <span className="adm-orb adm-orb-a" />
          <span className="adm-orb adm-orb-b" />
          <div className="adm-brand"><BrandMark /><b>প্রস্তুতি</b></div>
          <span className="adm-shield"><ShieldCheck size={40} strokeWidth={1.8} /></span>
          <h2>অ্যাডমিন প্যানেল</h2>
          <p>শুধু অনুমোদিত অ্যাডমিনদের জন্য। প্রতিটি লগ ইন সুরক্ষিত সেশনে চলে।</p>
        </aside>

        <div className="adm-main">
          <div className="adm-head">
            <span className="adm-lock"><Lock size={22} aria-hidden="true" /></span>
            <h1 id="adm-title">অ্যাডমিন লগ ইন</h1>
            <p>তোমার অ্যাডমিন ইউজারনেম ও পাসওয়ার্ড দিয়ে ঢোকো।</p>
          </div>

          {!configured ? (
            <div className="adm-alert adm-alert-warn" role="status">
              <TriangleAlert size={20} aria-hidden="true" />
              <p><b>অ্যাডমিন লগ ইন এখনো সেট করা নেই।</b> সার্ভারে <code>ADMIN_USERNAME</code>, <code>ADMIN_PASSWORD_HASH</code> ও <code>ADMIN_SESSION_SECRET</code> বসালে এই ফর্ম চালু হবে।</p>
            </div>
          ) : null}

          <form key={shake} className={`adm-form ${shake ? "is-shake" : ""}`} onSubmit={submit} noValidate>
            <label className="adm-field">
              <span>ইউজারনেম</span>
              <span className="adm-input">
                <UserRound size={19} aria-hidden="true" />
                <input ref={userRef} name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={64} value={username} onChange={(e) => { setUsername(e.target.value); setError(""); }} disabled={busy || !configured} placeholder="admin" aria-invalid={Boolean(error)} />
              </span>
            </label>
            <label className="adm-field">
              <span>পাসওয়ার্ড</span>
              <span className="adm-input">
                <KeyRound size={19} aria-hidden="true" />
                <input name="password" type={show ? "text" : "password"} autoComplete="current-password" maxLength={200} value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} disabled={busy || !configured} placeholder="••••••••••" aria-invalid={Boolean(error)} />
                <button type="button" className="adm-eye" onClick={() => setShow((v) => !v)} aria-label={show ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"} aria-pressed={show}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
              </span>
            </label>

            <div className="adm-error" role="alert" aria-live="assertive">{error ? <><TriangleAlert size={17} aria-hidden="true" />{error}</> : null}</div>

            <button type="submit" className="adm-submit" disabled={busy || !configured}>
              {busy ? <><LoaderCircle size={20} className="adm-spin" aria-hidden="true" />যাচাই হচ্ছে…</> : <><ShieldCheck size={20} aria-hidden="true" />লগ ইন</>}
            </button>
          </form>

          <p className="adm-foot"><Link to="/">← ওয়েবসাইটে ফিরে যাও</Link></p>
        </div>
      </section>
    </main>
  );
}
