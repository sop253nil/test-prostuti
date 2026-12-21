import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Clock, History, Loader2, ShieldCheck, TriangleAlert, Wallet, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Liquid } from "@/components/common/Liquid";
import { profileQuery, settingsQuery } from "@/components/dashboard/data";
import { ago } from "@/lib/feed";
import { authorName } from "@/lib/community";
import { bn } from "@/lib/study";
import { cleanNumber, METHODS, methodOf, MIN_WITHDRAW, myWithdrawsQuery, requestWithdraw, STATUS_BN, validNumber, walletKey, walletQuery, withdrawKey, type MethodId, type WithdrawStatus } from "@/lib/wallet";

const taka = (n: number) => `৳${bn(n.toLocaleString("en-US"))}`;
const ERR: Record<string, string> = {
  insufficient: "তোমার ব্যালেন্সে এত টাকা নেই।",
  min_amount: `সর্বনিম্ন উইথড্র ${taka(MIN_WITHDRAW)}।`,
};
const STATUS_ICON: Record<WithdrawStatus, typeof Clock> = { pending: Clock, approved: CheckCircle2, rejected: XCircle };

/** Account balance and withdraw request (bKash / Nagad). The amount leaves the balance at once; an admin approves or rejects it. */
export function BalancePage({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const client = useQueryClient();
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: settings } = useQuery(settingsQuery(userId));
  const wallet = useQuery(walletQuery(userId));
  const mine = useQuery(myWithdrawsQuery(userId));
  const name = authorName(profile?.full_name || fallbackName, false);
  void settings;
  const balance = wallet.data ?? 0;

  const [method, setMethod] = useState<MethodId | "">("");
  const [account, setAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const [phase, setPhase] = useState<"idle" | "wait" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const m = method ? methodOf(method) : null;
  const number = cleanNumber(account);
  const value = Number(cleanNumber(amount)) || 0;
  const problems = {
    method: !method,
    account: !validNumber(number),
    amount: value < MIN_WITHDRAW ? `সর্বনিম্ন ${taka(MIN_WITHDRAW)} উইথড্র করা যাবে।` : value > balance ? "ব্যালেন্সের চেয়ে বেশি দেওয়া যাবে না।" : "",
  };

  const send = useMutation({
    mutationFn: async () => { const [left] = await Promise.all([requestWithdraw(method as MethodId, number, value, name), new Promise((done) => setTimeout(done, 1100))]); return left; },
    onSuccess: (left) => {
      client.setQueryData(walletKey(userId), Number(left));
      void client.invalidateQueries({ queryKey: withdrawKey(userId) });
      setPhase("done"); setAccount(""); setAmount(""); setTouched(false);
    },
    onError: (e) => { const key = Object.keys(ERR).find((k) => String(e.message).includes(k)); setMessage(key ? ERR[key]! : "রিকোয়েস্ট পাঠানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।"); setPhase("error"); void client.invalidateQueries({ queryKey: walletKey(userId) }); },
  });

  const submit = () => {
    setTouched(true);
    if (problems.method || problems.account || problems.amount || phase === "wait") return;
    setPhase("wait");
    send.mutate();
  };

  return (
    <section className="bal" aria-label="অ্যাকাউন্ট ব্যালেন্স">
      <header className="bal-top">
        <Link to="/dashboard/$section" params={{ section: "profile" }} className="cm-back" aria-label="প্রোফাইলে ফিরে যাও"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <h1>অ্যাকাউন্ট ব্যালেন্স</h1>
      </header>

      <div className="bal-card">
        <span className="bal-orb" aria-hidden="true" />
        <div className="bal-card-head"><span><Wallet size={20} aria-hidden="true" /></span>মোট ব্যালেন্স<em>{name}</em></div>
        <output className="bal-amount" aria-live="polite">{wallet.isPending ? <i className="bal-skel" /> : <><small>৳</small>{bn(balance.toLocaleString("en-US"))}</>}</output>
        <p><ShieldCheck size={15} aria-hidden="true" />উইথড্র রিকোয়েস্ট অ্যাডমিন যাচাই করে অনুমোদন করবে</p>
      </div>

      <div className="bal-panel">
        <h2>পেমেন্ট মেথড বেছে নাও</h2>
        <div className="bal-methods" role="radiogroup" aria-label="পেমেন্ট মেথড">
          {METHODS.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={method === x.id} className={method === x.id ? "is-on" : ""} style={{ ["--m" as string]: x.color }} onClick={() => setMethod(x.id)}>
              <span className="bal-logo" aria-hidden="true">{x.en[0]}</span>
              <b>{x.en}</b><small>{x.label}</small>
              <i aria-hidden="true"><CheckCircle2 size={20} /></i>
            </button>
          ))}
        </div>
        {touched && problems.method ? <p className="bal-err" role="alert">একটি পেমেন্ট মেথড বেছে নাও।</p> : null}

        <div className="bal-fields" style={m ? { ["--m" as string]: m.color } : undefined}>
          <label className="bal-field"><span>{m ? `${m.en} অ্যাকাউন্ট নম্বর দাও` : "অ্যাকাউন্ট নম্বর দাও"}</span>
            <input value={account} onChange={(e) => setAccount(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="01XXXXXXXXX" maxLength={18} aria-invalid={touched && problems.account} />
            {touched && problems.account ? <em role="alert">সঠিক ১১ সংখ্যার মোবাইল নম্বর দাও (যেমন 017XXXXXXXX)।</em> : null}
          </label>
          <label className="bal-field"><span>উইথড্রের পরিমাণ (৳)</span>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" autoComplete="off" placeholder={`সর্বনিম্ন ${MIN_WITHDRAW}`} maxLength={7} aria-invalid={touched && Boolean(problems.amount)} />
            {touched && problems.amount ? <em role="alert">{problems.amount}</em> : null}
            <div className="bal-quick">
              {[100, 500, 1000].filter((n) => n <= balance).map((n) => <button key={n} type="button" onClick={() => setAmount(String(n))}>{taka(n)}</button>)}
              {balance >= MIN_WITHDRAW ? <button type="button" onClick={() => setAmount(String(balance))}>সব টাকা</button> : null}
            </div>
          </label>
        </div>

        <button type="button" className="bal-go" disabled={phase === "wait"} onClick={submit}><ArrowUpRight size={20} aria-hidden="true" />Withdraw</button>
        {balance < MIN_WITHDRAW && !wallet.isPending ? <p className="bal-hint">উইথড্র করতে ব্যালেন্সে কমপক্ষে {taka(MIN_WITHDRAW)} থাকতে হবে।</p> : null}
      </div>

      <div className="bal-panel">
        <h2><History size={19} aria-hidden="true" />সাম্প্রতিক রিকোয়েস্ট</h2>
        {mine.isPending ? <div className="bal-skel-list"><i /><i /></div> : (mine.data ?? []).length === 0 ? <p className="bal-empty">এখনও কোনো উইথড্র রিকোয়েস্ট নেই।</p> : (
          <ul className="bal-hist">
            {(mine.data ?? []).map((r) => {
              const Icon = STATUS_ICON[r.status];
              const x = methodOf(r.method);
              return (
                <li key={r.id} style={{ ["--m" as string]: x.color }}>
                  <span className="bal-logo" aria-hidden="true">{x.en[0]}</span>
                  <div><b>{taka(r.amount)}</b><small>{x.en} · {bn(r.accountNumber)} · {ago(r.at)}</small></div>
                  <span className={`bal-st is-${r.status}`}><Icon size={14} aria-hidden="true" />{STATUS_BN[r.status]}</span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="bal-hint">বাতিল হলে টাকা আবার তোমার ব্যালেন্সে ফিরে আসে।</p>
      </div>

      {phase !== "idle" ? <WaitModal phase={phase} message={message} amount={value} onClose={() => setPhase("idle")} /> : null}
    </section>
  );
}

function WaitModal({ phase, message, amount, onClose }: { phase: "wait" | "done" | "error"; message: string; amount: number; onClose: () => void }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  useEffect(() => {
    if (phase === "wait") return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [phase, onClose]);
  if (!host) return null;
  return createPortal(
    <div className="cm-scrim bal-scrim" role="presentation">
      <Liquid className="cm-dialog bal-dialog" role="alertdialog" aria-modal="true" aria-label="উইথড্র রিকোয়েস্ট" aria-live="assertive">
        <div className="bal-dlg">
          {phase === "wait" ? (
            <><span className="bal-dlg-ic"><Loader2 size={34} className="bk-spin" aria-hidden="true" /></span><h2>অনুগ্রহ করে অপেক্ষা করুন…</h2><p>তোমার {taka(amount)} উইথড্র রিকোয়েস্ট পাঠানো হচ্ছে। পেজটি বন্ধ কোরো না।</p></>
          ) : phase === "done" ? (
            <><span className="bal-dlg-ic is-ok"><CheckCircle2 size={36} aria-hidden="true" /></span><h2>রিকোয়েস্ট পাঠানো হয়েছে</h2><p>{taka(amount)} তোমার ব্যালেন্স থেকে কাটা হয়েছে। অ্যাডমিন যাচাই করে অনুমোদন করলে টাকা পেয়ে যাবে।</p><button type="button" className="cm-btn" data-autofocus autoFocus onClick={onClose}>ঠিক আছে</button></>
          ) : (
            <><span className="bal-dlg-ic is-bad"><TriangleAlert size={34} aria-hidden="true" /></span><h2>পাঠানো যায়নি</h2><p>{message}</p><button type="button" className="cm-btn" autoFocus onClick={onClose}>ঠিক আছে</button></>
          )}
        </div>
      </Liquid>
    </div>,
    host,
  );
}
