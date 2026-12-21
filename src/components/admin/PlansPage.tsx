import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Check, Crown, EyeOff, Pencil, Plus, Rocket, Sparkles, Trash2, TriangleAlert, Users, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminPlans, adminRemovePlan, adminSavePlan, adminShiftPlan } from "@/lib/admin.functions";
import type { AdminEdit, AdminPlan } from "@/lib/admin";
import { tierOf, type Tier } from "@/lib/plans";
import { bn } from "@/lib/study";

const ICONS: Record<Tier, LucideIcon> = { free: Rocket, pro: Sparkles, premium: Crown };
const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। নাম, দাম আর কমপক্ষে একটি সুবিধা দাও।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।",
  duplicate: "এই নামে আগে থেকেই আছে।",
};
const why = (r: AdminEdit) => (r.ok ? "" : r.reason === "in_use" ? `${bn(r.count ?? 0)} জন শিক্ষার্থী এই প্ল্যানে আছে, তাই মোছা যাবে না। চাইলে প্ল্যানটি লুকিয়ে রাখো।` : (FAIL[r.reason] ?? FAIL["unavailable"]!));
const money = (n: number) => `৳${bn(n)}`;

type Dialog = { k: "form"; plan?: AdminPlan } | { k: "del"; plan: AdminPlan };

/** Plans management: the subscription plans students see on their Subscription page. */
export function PlansPage() {
  const client = useQueryClient();
  const load = useServerFn(adminPlans);
  const save = useServerFn(adminSavePlan);
  const remove = useServerFn(adminRemovePlan);
  const shift = useServerFn(adminShiftPlan);
  const query = useQuery({ queryKey: ["admin-plans"], queryFn: () => load() });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean; id: number } | null>(null);
  const plans: AdminPlan[] = query.data?.ok ? query.data.plans : [];
  const failed = query.isError || (query.data && !query.data.ok);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const say = (text: string, bad = false) => setToast({ text, bad, id: Date.now() });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-plans"] }).then(() => client.invalidateQueries({ queryKey: ["plans"] }));
  const move = async (plan: AdminPlan, direction: "up" | "down") => {
    const result = await shift({ data: { id: plan.id, direction } });
    if (result.ok) void refresh(); else say(why(result), true);
  };
  const flip = async (plan: AdminPlan) => {
    const result = await save({ data: { id: plan.id, name: plan.name, tagline: plan.tagline, monthly: plan.monthly, yearMonths: plan.yearMonths, popular: plan.popular, active: !plan.active, features: plan.features } });
    if (result.ok) { say(plan.active ? "প্ল্যান লুকানো হলো" : "প্ল্যান আবার দেখাচ্ছে"); void refresh(); } else say(why(result), true);
  };

  return (
    <div className="pm">
      {failed ? (
        <p className="adm-note" role="status">{why({ ok: false, reason: query.data && !query.data.ok ? query.data.reason : "unavailable" })}</p>
      ) : (
        <>
          <div className="pm-top">
            <p>{query.isPending ? "প্ল্যান আনা হচ্ছে…" : `${bn(plans.length)}টি প্ল্যান · ${bn(plans.filter((p) => p.active).length)}টি শিক্ষার্থীদের দেখাচ্ছে`}</p>
            <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />নতুন প্ল্যান</button>
          </div>
          {query.isPending ? (
            <div className="pm-grid"><i className="adm-skel" /><i className="adm-skel" /><i className="adm-skel" /></div>
          ) : plans.length === 0 ? (
            <div className="qb-empty">
              <span><Crown size={30} aria-hidden="true" /></span>
              <b>এখনও কোনো প্ল্যান নেই</b>
              <small>প্রথম সাবস্ক্রিপশন প্ল্যানটি তৈরি করো।</small>
              <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />নতুন প্ল্যান</button>
            </div>
          ) : (
            <div className="pm-grid">
              {plans.map((plan, index) => {
                const tier = tierOf(plan, index);
                const Icon = ICONS[tier];
                const year = plan.monthly * plan.yearMonths;
                return (
                  <article key={plan.id} className={`pm-card ${plan.active ? "" : "is-off"}`} data-plan={tier} style={{ ["--i" as string]: index }}>
                    {plan.popular ? <span className="pm-ribbon"><Sparkles size={13} aria-hidden="true" />সবচেয়ে জনপ্রিয়</span> : null}
                    <header>
                      <span className="pm-ic"><Icon size={24} aria-hidden="true" /></span>
                      <div><h3>{plan.name}</h3><p>{plan.tagline || "—"}</p></div>
                    </header>
                    <div className="pm-price">
                      {plan.monthly === 0 ? <b>বিনামূল্যে</b> : <><span>৳</span><b>{bn(plan.monthly)}</b><small>/ মাস</small></>}
                    </div>
                    <p className="pm-year">{plan.monthly === 0 ? "সবসময় ফ্রি" : `বছরে ${money(year)} · ${bn(12 - plan.yearMonths)} মাস ফ্রি`}</p>
                    <div className="pm-meta">
                      <span><Users size={15} aria-hidden="true" />{bn(plan.subscribers)} জন</span>
                      {plan.active ? null : <span className="is-hide"><EyeOff size={15} aria-hidden="true" />লুকানো</span>}
                    </div>
                    <ul className="pm-feat">
                      {plan.features.slice(0, 5).map((f) => <li key={f}><Check size={14} strokeWidth={3} aria-hidden="true" /><span>{f}</span></li>)}
                      {plan.features.length > 5 ? <li className="pm-more">আরও {bn(plan.features.length - 5)}টি সুবিধা</li> : null}
                    </ul>
                    <footer>
                      <div>
                        <button type="button" className="alv-ic" aria-label="বামে সরাও" onClick={() => move(plan, "up")} disabled={index === 0}><ArrowUp size={16} aria-hidden="true" /></button>
                        <button type="button" className="alv-ic" aria-label="ডানে সরাও" onClick={() => move(plan, "down")} disabled={index === plans.length - 1}><ArrowDown size={16} aria-hidden="true" /></button>
                      </div>
                      <button type="button" role="switch" aria-checked={plan.active} disabled={plan.id === "free"} title={plan.id === "free" ? "ফ্রি প্ল্যান সবসময় দেখায়" : undefined} className={`alv-switch pm-sw ${plan.active ? "is-on" : ""}`} onClick={() => flip(plan)}><i aria-hidden="true" /><span>{plan.active ? "দেখাচ্ছে" : "লুকানো"}</span></button>
                      <div>
                        <button type="button" className="alv-ic" aria-label={`${plan.name} এডিট`} onClick={() => setDialog({ k: "form", plan })}><Pencil size={16} aria-hidden="true" /></button>
                        <button type="button" className="alv-ic pm-del" aria-label={`${plan.name} মুছো`} disabled={plan.id === "free"} title={plan.id === "free" ? "ফ্রি প্ল্যান মোছা যায় না" : undefined} onClick={() => setDialog({ k: "del", plan })}><Trash2 size={16} aria-hidden="true" /></button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {dialog?.k === "form" ? <PlanDialog plan={dialog.plan} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); say(text); void refresh(); }} /> : null}
      {dialog?.k === "del" ? <DeleteDialog plan={dialog.plan} onClose={() => setDialog(null)} onConfirm={async () => {
        const result = await remove({ data: { id: dialog.plan.id } });
        if (result.ok) { setDialog(null); say("প্ল্যান মোছা হয়েছে"); void refresh(); return ""; }
        return why(result);
      }} /> : null}
      {toast ? <div key={toast.id} className={`alv-toast ${toast.bad ? "is-bad" : ""}`} role="status">{toast.bad ? <TriangleAlert size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}{toast.text}</div> : null}
    </div>
  );
}

function PlanDialog({ plan, onClose, onDone }: { plan?: AdminPlan | undefined; onClose: () => void; onDone: (text: string) => void }) {
  const save = useServerFn(adminSavePlan);
  const isFree = plan?.id === "free";
  const [name, setName] = useState(plan?.name ?? "");
  const [tagline, setTagline] = useState(plan?.tagline ?? "");
  const [monthly, setMonthly] = useState(String(plan?.monthly ?? ""));
  const [yearMonths, setYearMonths] = useState(String(plan && plan.monthly > 0 ? plan.yearMonths : 10));
  const [features, setFeatures] = useState<string[]>(plan?.features.length ? plan.features : [""]);
  const [popular, setPopular] = useState(plan?.popular ?? false);
  const [active, setActive] = useState(plan?.active ?? true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const price = Math.max(0, Math.floor(Number(monthly) || 0));
  const months = Math.min(12, Math.max(0, Math.floor(Number(yearMonths) || 0)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = features.map((f) => f.trim()).filter(Boolean);
    if (!name.trim()) return setError("প্ল্যানের নাম লেখো।");
    if (monthly.trim() === "" || !Number.isFinite(Number(monthly)) || Number(monthly) < 0) return setError("মাসিক দাম লেখো। ফ্রি হলে ০ দাও।");
    if (price > 0 && (months < 1 || months > 12)) return setError("বার্ষিক বিলে কত মাসের দাম নেওয়া হবে সেটা ১ থেকে ১২-এর মধ্যে দাও।");
    if (clean.length === 0) return setError("কমপক্ষে একটি সুবিধা লেখো।");
    setBusy(true); setError("");
    const result = await save({ data: { ...(plan ? { id: plan.id } : {}), name, tagline, monthly: price, yearMonths: price === 0 ? 0 : months, popular, active, features: clean } });
    setBusy(false);
    if (result.ok) onDone(plan ? "প্ল্যান আপডেট হয়েছে" : "নতুন প্ল্যান যোগ হয়েছে"); else setError(why(result));
  };

  return (
    <Modal title={plan ? "প্ল্যান এডিট" : "নতুন প্ল্যান"} onClose={onClose} wide>
      <form className="alv-form qb-form" onSubmit={submit} noValidate>
        <div className="qb-two">
          <label className="alv-field"><span>প্ল্যানের নাম</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="যেমন: প্রো" /></label>
          <label className="alv-field"><span>ছোট বিবরণ</span><input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={120} placeholder="যেমন: নিয়মিত প্রস্তুতির জন্য সেরা" /></label>
        </div>
        <div className="qb-two">
          <label className="alv-field"><span>মাসিক দাম (৳)</span>
            <input inputMode="numeric" value={monthly} disabled={isFree} onChange={(e) => setMonthly(e.target.value.replace(/[^0-9]/g, ""))} placeholder="০ দিলে ফ্রি" />
            {isFree ? <small>ফ্রি প্ল্যানের দাম সবসময় ০।</small> : null}
          </label>
          <label className="alv-field"><span>বার্ষিক বিলে কত মাসের দাম</span>
            <input inputMode="numeric" value={price === 0 ? "" : yearMonths} disabled={price === 0} onChange={(e) => setYearMonths(e.target.value.replace(/[^0-9]/g, ""))} placeholder="যেমন: ১০" />
            <small>{price === 0 ? "ফ্রি প্ল্যানে লাগে না।" : `বছরে ${money(price * months)} · ${bn(12 - months)} মাস ফ্রি`}</small>
          </label>
        </div>

        <fieldset className="qb-opts">
          <legend>সুবিধাসমূহ <small>(কমপক্ষে ১টি, সর্বোচ্চ ১২টি)</small></legend>
          {features.map((f, i) => (
            <div key={i} className="qb-opt pm-featrow">
              <span className="pm-tick"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
              <input value={f} onChange={(e) => setFeatures((list) => list.map((x, k) => (k === i ? e.target.value : x)))} maxLength={120} placeholder="যেমন: সীমাহীন MCQ অনুশীলন" aria-label={`সুবিধা ${bn(i + 1)}`} />
              {features.length > 1 ? <button type="button" className="qb-x" aria-label={`সুবিধা ${bn(i + 1)} সরাও`} onClick={() => setFeatures((list) => list.filter((_, k) => k !== i))}><X size={16} aria-hidden="true" /></button> : <span />}
            </div>
          ))}
          {features.length < 12 ? <button type="button" className="qb-addopt" onClick={() => setFeatures((list) => [...list, ""])}><Plus size={16} aria-hidden="true" />আরেকটি সুবিধা</button> : null}
        </fieldset>

        <div className="pm-switches">
          <button type="button" role="switch" aria-checked={popular} className={`alv-switch ${popular ? "is-on" : ""}`} onClick={() => setPopular((v) => !v)}><i aria-hidden="true" /><span>{popular ? "সবচেয়ে জনপ্রিয় ট্যাগ আছে" : "জনপ্রিয় ট্যাগ নেই"}</span></button>
          <button type="button" role="switch" aria-checked={active} disabled={isFree} className={`alv-switch ${active ? "is-on" : ""}`} onClick={() => setActive((v) => !v)}><i aria-hidden="true" /><span>{active ? "শিক্ষার্থীরা দেখবে" : "শিক্ষার্থীদের কাছে লুকানো"}</span></button>
        </div>
        {popular ? <p className="alv-count">জনপ্রিয় ট্যাগ একবারে একটি প্ল্যানেই থাকে। সেভ করলে অন্যটি থেকে সরে যাবে।</p> : null}

        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{busy ? "সেভ হচ্ছে…" : plan ? "সেভ করো" : "প্ল্যান যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ plan, onClose, onConfirm }: { plan: AdminPlan; onClose: () => void; onConfirm: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const used = plan.subscribers > 0;
  return (
    <Modal title="প্ল্যান মুছবে?" onClose={onClose}>
      <div className="alv-form">
        <p className="alv-body">“{plan.name}” প্ল্যানটি শিক্ষার্থীদের সাবস্ক্রিপশন পেজ থেকে স্থায়ীভাবে সরে যাবে।{used ? ` ${bn(plan.subscribers)} জন শিক্ষার্থী এই প্ল্যানে আছে, তাই মোছা যাবে না। চাইলে লুকিয়ে রাখো।` : ""}</p>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot">
          <button type="button" className="alv-btn" onClick={onClose}>বাতিল</button>
          <button type="button" className="alv-btn is-danger-solid" disabled={busy || used} onClick={async () => { setBusy(true); const m = await onConfirm(); setBusy(false); if (m) setError(m); }}>{busy ? "অপেক্ষা করো…" : "হ্যাঁ, মুছো"}</button>
        </div>
      </div>
    </Modal>
  );
}
