import { useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MIN_PASSWORD, phoneToEmail, REFERRAL_CODE, type LevelValue } from "@/lib/account";
import { groupLevels } from "@/lib/levels";
import { useLevels } from "@/lib/levels.query";
import { completeProfile, registerAccount } from "@/lib/account.functions";

const STEPS = [
  { title: "তোমার নাম কী?", hint: "তোমাকে এই নামেই ডাকব।" },
  { title: "তুমি কোন লেভেলে পড়ো?", hint: "যেকোনো একটি বেছে নাও।" },
  { title: "তোমার স্কুল বা কলেজের নাম", hint: "যেখানে তুমি এখন পড়ছো।" },
  { title: "রেফারেল কোড আছে?", hint: "বন্ধুর কাছ থেকে কোড পেলে এখানে দাও। না থাকলে স্কিপ করতে পারো।" },
  { title: "একটি পাসওয়ার্ড দাও", hint: `কমপক্ষে ${"০১২৩৪৫৬৭৮৯"[MIN_PASSWORD] ?? MIN_PASSWORD} অক্ষরের পাসওয়ার্ড দাও।` },
] as const;
const BN = "০১২৩৪৫৬৭৮৯";

/** With a phone it creates a password account; without one it finishes a Google or Apple account. */
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phone?: string;
  initialName?: string;
};

export function SignupDialog({ open, onOpenChange, phone, initialName = "" }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const register = useServerFn(registerAccount);
  const complete = useServerFn(completeProfile);
  const steps = phone === undefined ? STEPS.slice(0, 3) : STEPS;
  const LAST = steps.length - 1;
  const [step, setStep] = useState(0);
  const [back, setBack] = useState(false);
  const [name, setName] = useState(initialName);
  const [level, setLevel] = useState<LevelValue | null>(null);
  const { active: levelList } = useLevels();
  const [institution, setInstitution] = useState("");
  const [referral, setReferral] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open, step]);

  const valid = [
    name.trim().length >= 2,
    level !== null,
    institution.trim().length >= 2,
    REFERRAL_CODE.test(referral.trim().toUpperCase()),
    password.length >= MIN_PASSWORD,
  ][step];
  const refStep = phone !== undefined && step === 3;
  const current = steps[step] ?? STEPS[0];

  const go = (next: number) => {
    setError("");
    setBack(next < step);
    setStep(next);
  };

  /** Skipping drops any half-typed code and goes straight to the password. */
  const skipReferral = () => {
    setReferral("");
    go(step + 1);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy) return;
    if (step < LAST) return go(step + 1);
    if (!level) return;
    setBusy(true);
    setError("");
    try {
      if (phone === undefined) {
        const saved = await complete({ data: { name: name.trim(), level, institution: institution.trim() } });
        if (!saved.ok) {
          setError("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।");
          return;
        }
        // The dashboard must read the finished profile, not the empty one fetched before.
        queryClient.removeQueries({ queryKey: ["profile"] });
        await navigate({ to: "/dashboard" });
        return;
      }
      const result = await register({
        data: { phone, name: name.trim(), level, institution: institution.trim(), password, ...(referral.trim() ? { referralCode: referral.trim() } : {}) },
      });
      if (!result.ok) {
        setError(
          result.reason === "exists"
            ? "এই নাম্বারে আগে থেকেই একটি অ্যাকাউন্ট আছে।"
            : result.reason === "weak"
              ? "পাসওয়ার্ডটি খুব সহজ। আরেকটু কঠিন পাসওয়ার্ড দাও।"
              : "অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।",
        );
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: phoneToEmail(phone),
        password,
      });
      if (signInError) {
        setError("অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু লগ ইন করা যায়নি। পাসওয়ার্ড দিয়ে লগ ইন করো।");
        return;
      }
      await navigate({ to: "/dashboard" });
    } catch {
      setError("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Overlay className="au-overlay" />
        <Dialog.Content className="au-modal" onOpenAutoFocus={(event) => event.preventDefault()}>
          <div className="au-modal-top">
            <span className="au-count">
              ধাপ {BN[step + 1]}/{BN[steps.length]}
            </span>
            <Dialog.Close className="au-x" aria-label="বন্ধ করো" disabled={busy}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </Dialog.Close>
          </div>
          <div className="au-progress" aria-hidden="true">
            {steps.map((_, index) => (
              <i key={index} data-on={index <= step} />
            ))}
          </div>
          <form onSubmit={submit} noValidate>
            <div key={step} className="au-step" data-back={back}>
              <Dialog.Title className="au-title">{current.title}</Dialog.Title>
              <Dialog.Description className="au-hint">{current.hint}</Dialog.Description>
              {step === 0 && (
                <input ref={field} className="au-input" aria-label="তোমার নাম" placeholder="পুরো নাম লেখো" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
              )}
              {step === 1 && (
                <div className="au-levels" role="radiogroup" aria-label="লেভেল">
                  {groupLevels(levelList).map((bucket, groupIndex) => (
                    <section key={bucket.group} className="au-lv-group">
                      <h3 style={{ animationDelay: `${groupIndex * 60}ms` }}>{bucket.group || "অন্যান্য"}</h3>
                      <div className="au-lv-grid">
                        {bucket.items.map((item, index) => (
                          <button key={item.value} type="button" role="radio" aria-checked={level === item.value} className="au-level" style={{ animationDelay: `${groupIndex * 60 + index * 30}ms` }} onClick={() => setLevel(item.value)}>
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
              {step === 2 && (
                <input ref={field} className="au-input" aria-label="স্কুল বা কলেজের নাম" placeholder="প্রতিষ্ঠানের নাম লেখো" autoComplete="organization" maxLength={120} value={institution} onChange={(event) => setInstitution(event.target.value)} />
              )}
              {refStep && (
                <div className="au-ref">
                  <input ref={field} className="au-input au-code" aria-label="রেফারেল কোড" placeholder="PRO" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9} value={referral} aria-invalid={referral.trim() !== "" && !valid} onChange={(event) => setReferral(event.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} />
                  {referral.trim() !== "" && !valid ? <small role="status">কোডটি PRO দিয়ে শুরু হয়ে মোট ৯ অক্ষরের হয়, যেমন PRO1A2B3C।</small> : null}
                </div>
              )}
              {step === (phone === undefined ? -1 : 4) && (
                <div className="au-pass">
                  <input ref={field} className="au-input" aria-label="পাসওয়ার্ড" placeholder="পাসওয়ার্ড" type={show ? "text" : "password"} autoComplete="new-password" maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
                  <button type="button" className="au-eye" onClick={() => setShow((value) => !value)} aria-pressed={show}>
                    {show ? "লুকাও" : "দেখাও"}
                  </button>
                </div>
              )}
            </div>
            <p className="au-error" role="alert">{error}</p>
            <div className="au-actions">
              {step > 0 && (
                <button type="button" className="au-back" onClick={() => go(step - 1)} disabled={busy}>
                  পেছনে
                </button>
              )}
              {refStep && (
                <button type="button" className="au-back au-skip" onClick={skipReferral} disabled={busy}>
                  স্কিপ করো
                </button>
              )}
              <button type="submit" className="au-btn" disabled={!valid || busy}>
                {busy && <span className="au-spin" aria-hidden="true" />}
                {step === LAST ? "অ্যাকাউন্ট তৈরি করুন" : "পরবর্তী ধাপ"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
