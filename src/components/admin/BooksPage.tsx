import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Check, ExternalLink, Link2, Loader2, Search, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { adminLevels, adminSaveSubject } from "@/lib/admin.functions";
import type { AdminLevel } from "@/lib/admin";
import { bn } from "@/lib/study";

const LINK = /^https?:\/\/[^\s]+$/i;
const FAIL: Record<string, string> = {
  invalid: "লিংকটি ঠিক নেই। https:// বা http:// দিয়ে শুরু হওয়া পুরো লিংক দাও।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ঠিক আছে কিনা দেখো।",
};
type Subject = AdminLevel["subjects"][number];

/** Manage Books: pick a level, then set (or clear) the "view" link of each subject's book. Students see it on the বিষয়সমূহ page. */
export function BooksPage() {
  const client = useQueryClient();
  const load = useServerFn(adminLevels);
  const levelsQ = useQuery({ queryKey: ["admin-levels"], queryFn: () => load() });
  const levels: AdminLevel[] = levelsQ.data?.ok ? levelsQ.data.levels : [];
  const [level, setLevel] = useState("");
  const [term, setTerm] = useState("");
  const [only, setOnly] = useState<"all" | "missing" | "set">("all");
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => { if (!level && levels.length > 0) setLevel(levels[0]!.value); }, [levels, level]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 2800); return () => window.clearTimeout(t); }, [toast]);

  const current = levels.find((l) => l.value === level);
  const subjects = current?.subjects ?? [];
  const withLink = subjects.filter((s) => s.bookUrl).length;
  const shown = useMemo(() => subjects.filter((s) => (only === "all" || (only === "set") === Boolean(s.bookUrl)) && (!term.trim() || s.name.toLowerCase().includes(term.trim().toLowerCase()))), [subjects, only, term]);
  const failed = levelsQ.isError || (levelsQ.data && !levelsQ.data.ok);
  const done = (text: string) => { setToast({ text, id: Date.now() }); void client.invalidateQueries({ queryKey: ["admin-levels"] }); };

  return (
    <div className="qb bk">
      {failed ? (
        <p className="adm-note" role="status">{FAIL[levelsQ.data && !levelsQ.data.ok ? levelsQ.data.reason : "unavailable"] ?? FAIL["unavailable"]}</p>
      ) : levelsQ.isPending ? (
        <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div>
      ) : levels.length === 0 ? (
        <div className="qb-empty"><span><BookOpen size={30} aria-hidden="true" /></span><b>এখনও কোনো লেভেল নেই</b><small>আগে “Level & Sub” থেকে লেভেল ও বিষয় যোগ করো।</small></div>
      ) : (
        <>
          <div className="bk-hero">
            <label className="alv-field bk-level"><span>লেভেল বেছে নাও</span>
              <select value={level} onChange={(e) => { setLevel(e.target.value); setTerm(""); setOnly("all"); }} aria-label="লেভেল">
                {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </label>
            <div className="bk-count" aria-live="polite"><b>{bn(withLink)}<small> / {bn(subjects.length)}</small></b><span>বিষয়ের বইয়ে লিংক আছে</span><i><u style={{ width: `${subjects.length ? Math.round((withLink / subjects.length) * 100) : 0}%` }} /></i></div>
          </div>
          <div className="bk-bar">
            <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="বিষয় খোঁজো" aria-label="বিষয় খোঁজো" maxLength={60} /></label>
            <div className="qb-chips" role="group" aria-label="ফিল্টার">
              {([["all", "সব"], ["set", "লিংক আছে"], ["missing", "লিংক নেই"]] as const).map(([id, text]) => <button key={id} type="button" className={`qb-chip ${only === id ? "is-on" : ""}`} aria-pressed={only === id} onClick={() => setOnly(id)}>{text}</button>)}
            </div>
          </div>
          {subjects.length === 0 ? (
            <div className="qb-empty"><span><BookOpen size={30} aria-hidden="true" /></span><b>এই লেভেলে কোনো বিষয় নেই</b><small>“Level & Sub” পেজ থেকে বিষয় যোগ করলে এখানে বইয়ের লিংক দেওয়া যাবে।</small></div>
          ) : shown.length === 0 ? (
            <p className="stu-empty">এই ফিল্টারে কোনো বিষয় নেই।</p>
          ) : (
            <ol className="bk-list" key={`${level}|${only}|${term}`}>
              {shown.map((s, i) => <BookRow key={`${s.id}:${s.bookUrl}`} subject={s} levelValue={level} index={i} onDone={done} />)}
            </ol>
          )}
          <p className="bk-note">এখানে দেওয়া লিংক শিক্ষার্থীদের “বিষয়সমূহ” পেজে ওই বিষয়ের বইয়ের নিচে <b>দেখো</b> বাটন হিসেবে আসে। লিংক খালি রাখলে বাটনটি দেখা যায় না।</p>
        </>
      )}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function BookRow({ subject, levelValue, index, onDone }: { subject: Subject; levelValue: string; index: number; onDone: (text: string) => void }) {
  const save = useServerFn(adminSaveSubject);
  const [value, setValue] = useState(subject.bookUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const link = value.trim();
  const dirty = link !== subject.bookUrl;
  const valid = link === "" || LINK.test(link);

  const submit = async (next: string, message: string) => {
    setBusy(true); setError("");
    try {
      const r = await save({ data: { id: subject.id, levelValue, name: subject.name, group: subject.group, bookUrl: next, topicCount: subject.topicCount } });
      if (r.ok) onDone(message); else setError(FAIL[r.reason] ?? FAIL["unavailable"]!);
    } catch { setError(FAIL["unavailable"]!); }
    setBusy(false);
  };
  const onSubmit = (e: FormEvent) => { e.preventDefault(); if (!dirty || !valid || busy) return; void submit(link, link ? `“${subject.name}” বইয়ের লিংক সেভ হয়েছে` : "লিংক মুছে ফেলা হয়েছে"); };

  return (
    <li className="bk-row" data-set={Boolean(subject.bookUrl)} style={{ ["--i" as string]: Math.min(index, 12) }}>
      <form onSubmit={onSubmit} noValidate>
        <div className="bk-name">
          <span className="bk-ic"><BookOpen size={20} aria-hidden="true" /></span>
          <div><b>{subject.name}</b>{subject.group ? <small>{subject.group}</small> : null}</div>
          <em className="bk-state">{subject.bookUrl ? <><Check size={13} aria-hidden="true" />লিংক আছে</> : "লিংক নেই"}</em>
        </div>
        <div className="bk-edit">
          <label className="bk-input" data-bad={!valid}>
            <Link2 size={17} aria-hidden="true" />
            <input value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} inputMode="url" autoComplete="off" spellCheck={false} placeholder="বই দেখার লিংক, যেমন https://drive.google.com/…" aria-label={`${subject.name} বইয়ের লিংক`} maxLength={500} />
          </label>
          <div className="bk-acts">
            {link && valid ? <a className="alv-btn" href={link} target="_blank" rel="noopener noreferrer" aria-label={`${subject.name} লিংক খুলে দেখো`}><ExternalLink size={15} aria-hidden="true" />খুলে দেখো</a> : null}
            {subject.bookUrl ? <button type="button" className="alv-btn is-danger" disabled={busy} onClick={() => void submit("", "লিংক মুছে ফেলা হয়েছে")} aria-label={`${subject.name} লিংক মুছো`}><Trash2 size={15} aria-hidden="true" /></button> : null}
            <button type="submit" className="alv-btn is-primary" disabled={!dirty || !valid || busy}>{busy ? <Loader2 size={15} className="bk-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}{subject.bookUrl ? "আপডেট" : "যোগ করো"}</button>
          </div>
        </div>
        {!valid ? <p className="alv-err" role="alert"><TriangleAlert size={15} aria-hidden="true" /> {FAIL["invalid"]}</p> : error ? <p className="alv-err" role="alert"><TriangleAlert size={15} aria-hidden="true" /> {error}</p> : null}
      </form>
    </li>
  );
}
