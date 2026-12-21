import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ExternalLink, Headset, Loader2, Mail, MapPin, Phone, TriangleAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { adminSaveSite, adminSite } from "@/lib/admin.functions";
import { isWhatsappUrl, siteSettingsSchema, type SiteSettings } from "@/lib/admin";
import { bn } from "@/lib/study";
import { WA_PATH } from "@/components/dashboard/more/wa";

const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। নিচের লাল লেখাগুলো দেখো।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ঠিক আছে কিনা দেখো।",
};

/** Customer Support: the WhatsApp link behind the student "সাপোর্ট" button, and the contact details in the homepage footer. */
export function SupportAdminPage() {
  const client = useQueryClient();
  const load = useServerFn(adminSite);
  const q = useQuery({ queryKey: ["admin-site"], queryFn: () => load() });
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3000); return () => window.clearTimeout(t); }, [toast]);
  const saved: SiteSettings | null = q.data?.ok ? q.data.settings : null;
  const done = (text: string) => { setToast({ text, id: Date.now() }); void client.invalidateQueries({ queryKey: ["admin-site"] }); void client.invalidateQueries({ queryKey: ["site-contact"] }); };
  const failed = q.isError || (q.data && !q.data.ok);

  return (
    <div className="qb sp">
      {failed ? <p className="adm-note" role="status">{FAIL[q.data && !q.data.ok ? q.data.reason : "unavailable"]}</p> : !saved ? <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div> : (
        <div className="sp-grid">
          <WhatsappCard saved={saved} onDone={done} />
          <FooterCard saved={saved} onDone={done} />
        </div>
      )}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function useSave(onDone: (t: string) => void) {
  const save = useServerFn(adminSaveSite);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (data: Partial<SiteSettings>, message: string) => {
    setBusy(true); setError("");
    try {
      const r = await save({ data });
      if (r.ok) onDone(message); else setError(FAIL[r.reason] ?? FAIL["unavailable"]!);
    } catch { setError(FAIL["unavailable"]!); }
    setBusy(false);
  };
  return { busy, error, setError, run };
}

function WhatsappCard({ saved, onDone }: { saved: SiteSettings; onDone: (t: string) => void }) {
  const [url, setUrl] = useState(saved.whatsappUrl);
  const { busy, error, setError, run } = useSave(onDone);
  const v = url.trim();
  const valid = v === "" || isWhatsappUrl(v);
  const dirty = v !== saved.whatsappUrl;
  const submit = (e: FormEvent) => { e.preventDefault(); if (!dirty || !valid || busy) return; void run({ whatsappUrl: v }, v ? "WhatsApp লিংক সেট হয়েছে" : "WhatsApp লিংক মুছে ফেলা হয়েছে"); };
  return (
    <form className="sp-card" onSubmit={submit} noValidate>
      <header><span className="sp-ic is-wa"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={WA_PATH} /></svg></span><div><h2>Customer Support</h2><p>শিক্ষার্থীদের “সাপোর্ট” পেজের WhatsApp বাটনের লিংক</p></div>
        <em className={`sp-state ${saved.whatsappUrl ? "is-on" : ""}`}>{saved.whatsappUrl ? <><Check size={13} aria-hidden="true" />সেট করা আছে</> : "সেট করা নেই"}</em></header>
      <label className="alv-field"><span>WhatsApp URL</span>
        <input value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} inputMode="url" autoComplete="off" spellCheck={false} maxLength={300} placeholder="https://wa.me/8801XXXXXXXXX" aria-invalid={!valid} />
        <small>যেমন <b>https://wa.me/8801712345678</b> (দেশের কোড সহ, + ছাড়া) অথবা WhatsApp গ্রুপ/চ্যানেলের লিংক।</small>
      </label>
      <p className="alv-err" role="alert">{!valid ? <><TriangleAlert size={15} aria-hidden="true" /> শুধু https://wa.me/… বা whatsapp.com-এর লিংক দেওয়া যাবে।</> : error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
      <div className="sp-foot">
        {saved.whatsappUrl ? <a className="alv-btn" href={saved.whatsappUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" />লিংক পরীক্ষা করো</a> : <span />}
        <button type="submit" className="alv-btn is-primary" disabled={!dirty || !valid || busy}>{busy ? <Loader2 size={15} className="bk-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}Set</button>
      </div>
    </form>
  );
}

function FooterCard({ saved, onDone }: { saved: SiteSettings; onDone: (t: string) => void }) {
  const [f, setF] = useState({ address: saved.address, email: saved.email, phone: saved.phone });
  const { busy, error, setError, run } = useSave(onDone);
  const check = siteSettingsSchema.pick({ address: true, email: true, phone: true }).safeParse(f);
  const bad = (k: "address" | "email" | "phone") => !check.success && check.error.issues.some((i) => i.path[0] === k);
  const dirty = f.address.trim() !== saved.address || f.email.trim() !== saved.email || f.phone.trim() !== saved.phone;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(""); };
  const submit = (e: FormEvent) => { e.preventDefault(); if (!dirty || !check.success || busy) return; void run(check.data, "ফুটারের যোগাযোগ তথ্য সেট হয়েছে"); };
  return (
    <form className="sp-card" onSubmit={submit} noValidate>
      <header><span className="sp-ic"><Headset size={22} aria-hidden="true" /></span><div><h2>Homepage Footer · যোগাযোগ</h2><p>হোমপেজের ফুটারের “যোগাযোগ” অংশে যা দেখাবে</p></div></header>
      <label className="alv-field"><span><MapPin size={15} aria-hidden="true" /> ঠিকানা</span><input value={f.address} onChange={set("address")} maxLength={200} placeholder="যেমন: ধানমন্ডি, ঢাকা-১২০৫, বাংলাদেশ" /></label>
      <label className="alv-field"><span><Mail size={15} aria-hidden="true" /> ইমেইল</span><input type="email" value={f.email} onChange={set("email")} maxLength={120} placeholder="support@yourdomain.com" aria-invalid={bad("email")} />{bad("email") ? <em className="sp-bad">সঠিক ইমেইল দাও।</em> : null}</label>
      <label className="alv-field"><span><Phone size={15} aria-hidden="true" /> ফোন</span><input value={f.phone} onChange={set("phone")} inputMode="tel" maxLength={30} placeholder="+8801712345678" aria-invalid={bad("phone")} />{bad("phone") ? <em className="sp-bad">সঠিক ফোন নম্বর দাও (যেমন +8801712345678)।</em> : null}</label>
      <div className="sp-prev" aria-label="ফুটারে যেভাবে দেখাবে">
        <small>ফুটারে এভাবে দেখাবে</small>
        <ul>
          <li><MapPin size={16} aria-hidden="true" /><span><i>ঠিকানা</i>{f.address.trim() || "ঢাকা, বাংলাদেশ"}</span></li>
          <li><Mail size={16} aria-hidden="true" /><span><i>ইমেইল</i>{f.email.trim() || "support@prostuti.example"}</span></li>
          <li><Phone size={16} aria-hidden="true" /><span><i>ফোন</i>{bn(f.phone.trim()) || "+৮৮০ ১XXX-XXXXXX"}</span></li>
        </ul>
      </div>
      <p className="alv-err" role="alert">{error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
      <div className="sp-foot"><small>ফাঁকা রাখলে আগের ডিফল্ট লেখা দেখাবে।</small><button type="submit" className="alv-btn is-primary" disabled={!dirty || !check.success || busy}>{busy ? <Loader2 size={15} className="bk-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}Set</button></div>
    </form>
  );
}
