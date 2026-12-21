import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Banknote, Check, CheckCircle2, Clock, Copy, Search, TriangleAlert, XCircle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminDecideWithdrawal, adminWithdrawals } from "@/lib/admin.functions";
import type { AdminWithdrawal } from "@/lib/admin";
import { ago } from "@/lib/feed";
import { methodOf, STATUS_BN } from "@/lib/wallet";
import { bn } from "@/lib/study";

const FAIL: Record<string, string> = {
  invalid: "এই রিকোয়েস্টটি আর অপেক্ষমাণ নেই। তালিকা নতুন করে দেখো।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ঠিক আছে কিনা দেখো।",
};
const taka = (n: number) => `৳${bn(n.toLocaleString("en-US"))}`;
const TABS = [["pending", "অপেক্ষমাণ"], ["approved", "অনুমোদিত"], ["rejected", "বাতিল"], ["all", "সব"]] as const;
type Tab = (typeof TABS)[number][0];
type Ask = { item: AdminWithdrawal; to: "approved" | "rejected" };

/** Withdraw Management: every student withdraw request; pending ones can be approved or rejected. */
export function WithdrawalsPage() {
  const client = useQueryClient();
  const load = useServerFn(adminWithdrawals);
  const decide = useServerFn(adminDecideWithdrawal);
  const q = useQuery({ queryKey: ["admin-withdrawals"], queryFn: () => load(), refetchInterval: 30000 });
  const [tab, setTab] = useState<Tab>("pending");
  const [term, setTerm] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3000); return () => window.clearTimeout(t); }, [toast]);

  const all: AdminWithdrawal[] = q.data?.ok ? q.data.items : [];
  const sum = (s: AdminWithdrawal["status"]) => all.filter((r) => r.status === s).reduce((n, r) => n + r.amount, 0);
  const count = (s: AdminWithdrawal["status"]) => all.filter((r) => r.status === s).length;
  const shown = useMemo(() => {
    const t = term.trim().toLowerCase();
    return all.filter((r) => (tab === "all" || r.status === tab) && (!t || `${r.name} ${r.accountNumber} ${methodOf(r.method).en}`.toLowerCase().includes(t)));
  }, [all, tab, term]);
  const failed = q.isError || (q.data && !q.data.ok);

  const confirm = async () => {
    if (!ask || busy) return;
    setBusy(true); setError("");
    try {
      const r = await decide({ data: { id: ask.item.id, status: ask.to } });
      if (r.ok) { setToast({ text: ask.to === "approved" ? "রিকোয়েস্ট অনুমোদন করা হয়েছে" : "রিকোয়েস্ট বাতিল ও টাকা ফেরত দেওয়া হয়েছে", id: Date.now() }); setAsk(null); }
      else setError(FAIL[r.reason] ?? FAIL["unavailable"]!);
    } catch { setError(FAIL["unavailable"]!); }
    setBusy(false);
    void client.invalidateQueries({ queryKey: ["admin-withdrawals"] });
  };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); setToast({ text: "নম্বর কপি হয়েছে", id: Date.now() }); } catch { /* clipboard blocked */ } };

  return (
    <div className="qb wd">
      <div className="wd-stats">
        <div className="is-pending"><span><Clock size={20} aria-hidden="true" /></span><b>{bn(count("pending"))}</b><small>অপেক্ষমাণ রিকোয়েস্ট</small><em>{taka(sum("pending"))}</em></div>
        <div className="is-approved"><span><CheckCircle2 size={20} aria-hidden="true" /></span><b>{bn(count("approved"))}</b><small>অনুমোদিত</small><em>{taka(sum("approved"))}</em></div>
        <div className="is-rejected"><span><XCircle size={20} aria-hidden="true" /></span><b>{bn(count("rejected"))}</b><small>বাতিল</small><em>{taka(sum("rejected"))}</em></div>
      </div>

      <div className="wd-bar">
        <div className="qb-chips" role="tablist" aria-label="স্ট্যাটাস">
          {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`qb-chip ${tab === id ? "is-on" : ""}`} onClick={() => setTab(id)}>{label}{id !== "all" ? ` (${bn(count(id))})` : ""}</button>)}
        </div>
        <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="নাম বা নম্বর খোঁজো" aria-label="খোঁজো" maxLength={60} /></label>
      </div>

      {failed ? (
        <p className="adm-note" role="status">{FAIL[q.data && !q.data.ok ? q.data.reason : "unavailable"]}</p>
      ) : q.isPending ? (
        <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div>
      ) : shown.length === 0 ? (
        <div className="qb-empty"><span><Banknote size={30} aria-hidden="true" /></span><b>{tab === "pending" ? "কোনো অপেক্ষমাণ রিকোয়েস্ট নেই" : "কিছু পাওয়া যায়নি"}</b><small>শিক্ষার্থীরা উইথড্র রিকোয়েস্ট পাঠালে এখানে দেখা যাবে।</small></div>
      ) : (
        <ol className="wd-list" key={`${tab}|${term}`}>
          {shown.map((r, i) => {
            const m = methodOf(r.method);
            return (
              <li key={r.id} className={`wd-row is-${r.status}`} style={{ ["--i" as string]: Math.min(i, 10), ["--m" as string]: m.color }}>
                <div className="wd-who"><span className="wd-av" aria-hidden="true">{[...r.name.trim()][0] ?? "শ"}</span><div><b>{r.name || "শিক্ষার্থী"}</b><small>{ago(r.createdAt)}</small></div></div>
                <div className="wd-cell"><small>মেথড</small><span className="wd-method">{m.en}</span></div>
                <div className="wd-cell"><small>অ্যাকাউন্ট নম্বর</small><button type="button" className="wd-num" onClick={() => void copy(r.accountNumber)} aria-label={`${r.accountNumber} কপি করো`}>{bn(r.accountNumber)}<Copy size={14} aria-hidden="true" /></button></div>
                <div className="wd-cell"><small>পরিমাণ</small><strong className="wd-amt">{taka(r.amount)}</strong></div>
                <div className="wd-cell"><small>স্ট্যাটাস</small><span className={`wd-status is-${r.status}`}>{STATUS_BN[r.status]}</span></div>
                <div className="wd-acts">
                  {r.status === "pending" ? (
                    <>
                      <button type="button" className="wd-ok" onClick={() => { setError(""); setAsk({ item: r, to: "approved" }); }}><Check size={16} aria-hidden="true" />Approve</button>
                      <button type="button" className="wd-no" onClick={() => { setError(""); setAsk({ item: r, to: "rejected" }); }}><X size={16} aria-hidden="true" />Reject</button>
                    </>
                  ) : <small className="wd-done">{r.decidedAt ? ago(r.decidedAt) : ""}</small>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {ask ? (
        <Modal title={ask.to === "approved" ? "অনুমোদন করবে?" : "রিকোয়েস্ট বাতিল করবে?"} onClose={() => !busy && setAsk(null)}>
          <p className="alv-body"><b>{ask.item.name || "শিক্ষার্থী"}</b>-এর {taka(ask.item.amount)} ({methodOf(ask.item.method).en} · {bn(ask.item.accountNumber)})।</p>
          <p className="alv-body">{ask.to === "approved" ? "আগে এই নম্বরে টাকা পাঠিয়ে তারপর অনুমোদন দাও। অনুমোদনের পর আর বদলানো যাবে না।" : "টাকাটি শিক্ষার্থীর অ্যাকাউন্ট ব্যালেন্সে ফেরত যাবে।"}</p>
          <p className="alv-err" role="alert">{error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
          <div className="alv-foot">
            <button type="button" className="alv-btn" disabled={busy} onClick={() => setAsk(null)}>না</button>
            <button type="button" className={`alv-btn ${ask.to === "approved" ? "is-primary" : "is-danger-solid"}`} disabled={busy} onClick={() => void confirm()}>{busy ? "অপেক্ষা করো…" : ask.to === "approved" ? "হ্যাঁ, অনুমোদন দাও" : "হ্যাঁ, বাতিল করো"}</button>
          </div>
        </Modal>
      ) : null}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}
