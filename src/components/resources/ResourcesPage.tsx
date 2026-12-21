import { queryOptions, useQuery } from "@tanstack/react-query";
import { ChevronDown, Download, Eye, FileText, GraduationCap, Hourglass, ListChecks, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { profileQuery } from "@/components/dashboard/data";
import { levelLabel } from "@/lib/account";
import { bulletLines, formatBytes } from "@/lib/admin";
import { levelSubjectsQuery, useLevels } from "@/lib/levels.query";
import { supabase } from "@/integrations/supabase/client";
import { bn } from "@/lib/study";

type Row = { id: string; kind: "oneshot" | "bullet"; title: string; level_value: string | null; subject_id: string | null; description: string; body: string; link_url?: string | null; file_path: string | null; file_name: string | null; file_size: number | null; created_at: string };
type Loose = { from: (t: string) => { select: (c: string) => { order: (c: string, o: { ascending: boolean }) => { limit: (n: number) => PromiseLike<{ data: Row[] | null; error: unknown }> } } } };
type Storage = { storage: { from: (b: string) => { getPublicUrl: (p: string, o?: { download?: string | boolean }) => { data: { publicUrl: string } } } } };

const resourcesQuery = queryOptions({
  queryKey: ["resources"],
  staleTime: 60_000,
  queryFn: async (): Promise<Row[]> => {
    const { data, error } = await (supabase as unknown as Loose).from("resources").select("id, kind, title, level_value, subject_id, description, body, link_url, file_path, file_name, file_size, created_at").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return data ?? [];
  },
});

const url = (path: string, download?: string) => (supabase as unknown as Storage).storage.from("resources").getPublicUrl(path, download ? { download } : undefined).data.publicUrl;
const ext = (name: string | null) => (name?.split(".").pop() ?? "file").toLowerCase();
const TYPE: Record<string, string> = { pdf: "pdf", docx: "doc", pptx: "ppt", png: "img", jpg: "img", jpeg: "img" };

/** Two separate student pages fed by the admin's Study Materials: ওয়ান শট বই (kind="oneshot") and শিক্ষা উপকরণ / বুলেট পয়েন্টস (kind="bullet"), for the student's own level. */
export function ResourcesPage({ userId, kind: cat }: { userId: string; kind: "oneshot" | "bullet" }) {
  const { data: profile, isPending: profileLoading } = useQuery(profileQuery(userId));
  const level = profile?.level ?? null;
  useLevels();
  const list = useQuery(resourcesQuery);
  const { data: subjects = [] } = useQuery(levelSubjectsQuery(level));
  const [subject, setSubject] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const tag = levelLabel(level) ?? "";
  const names = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);

  const mine = useMemo(() => (list.data ?? []).filter((r) => !r.level_value || r.level_value === level), [list.data, level]);
  const ofCat = mine.filter((r) => r.kind === cat);
  const subjectsHere = [...new Set(ofCat.map((r) => r.subject_id).filter((v): v is string => Boolean(v)))].filter((id) => names.has(id));
  const shown = ofCat.filter((r) => (!subject || r.subject_id === subject) && (!term.trim() || `${r.title} ${r.description} ${r.body}`.toLowerCase().includes(term.trim().toLowerCase())));
  const waiting = list.isPending || profileLoading;

  return (
    <section className="rs" aria-busy={waiting}>
      <header className="rs-head">
        <div>
          <h1>{cat === "oneshot" ? "ওয়ান শট বই" : "শিক্ষা উপকরণ"}</h1>
          <p>{cat === "oneshot" ? "পুরো বিষয় এক বইয়ে — পরীক্ষার আগে দ্রুত রিভিশনের জন্য।" : "বুলেট পয়েন্টস — পরীক্ষার আগে দ্রুত রিভিশনের সংক্ষিপ্ত নোট।"}</p>
        </div>
        {tag ? <span className="sb-chip"><GraduationCap size={18} aria-hidden="true" />{tag}</span> : null}
      </header>

      {ofCat.length > 3 || subjectsHere.length > 0 ? (
        <div className="rs-tools">
          <label className="sb-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="খোঁজো" aria-label="খোঁজো" maxLength={60} /></label>
          {subjectsHere.length > 0 ? (
            <div className="rs-chips" role="group" aria-label="বিষয়">
              <button type="button" className={subject === "" ? "is-on" : ""} aria-pressed={subject === ""} onClick={() => setSubject("")}>সব</button>
              {subjectsHere.map((id) => <button key={id} type="button" className={subject === id ? "is-on" : ""} aria-pressed={subject === id} onClick={() => setSubject(subject === id ? "" : id)}>{names.get(id)}</button>)}
            </div>
          ) : null}
        </div>
      ) : null}

      {waiting ? (
        <div className="rs-grid" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className="sb-skel" />)}</div>
      ) : list.isError ? (
        <div className="sb-empty"><b>উপকরণ আনা যায়নি</b><span>ইন্টারনেট দেখে আবার চেষ্টা করো।</span><button type="button" className="sb-view" onClick={() => void list.refetch()}>আবার চেষ্টা করো</button></div>
      ) : ofCat.length === 0 ? (
        <div className="sb-empty"><Hourglass size={30} aria-hidden="true" /><b>{cat === "oneshot" ? "এখনও কোনো ওয়ান শট বই নেই" : "এখনও কোনো বুলেট পয়েন্ট নেই"}</b><span>{tag ? `${tag} লেভেলের` : "তোমার লেভেলের"} উপকরণ শীঘ্রই যোগ করা হবে।</span></div>
      ) : shown.length === 0 ? (
        <p className="sb-empty"><span>এই ফিল্টারে কিছু পাওয়া যায়নি।</span></p>
      ) : cat === "oneshot" ? (
        <ul className="rs-grid" key={`o${subject}${term}`}>
          {shown.map((r, i) => {
            const kind = r.file_path ? TYPE[ext(r.file_name)] ?? "pdf" : "pdf";
            const viewUrl = r.link_url || (r.file_path ? url(r.file_path) : "");
            return (
              <li key={r.id} className={`rs-file is-${kind}`} style={{ ["--i" as string]: Math.min(i, 14) }}>
                <div className="rs-doc" aria-hidden="true"><FileText size={26} /><b>{r.file_path ? ext(r.file_name).toUpperCase() : "LINK"}</b></div>
                <div className="rs-info">
                  <h3>{r.title}</h3>
                  {r.description ? <p>{r.description}</p> : null}
                  <div className="rs-meta">{r.subject_id && names.get(r.subject_id) ? <span>{names.get(r.subject_id)}</span> : null}{r.file_size ? <span>{formatBytes(r.file_size)}</span> : null}</div>
                </div>
                {viewUrl ? (
                  <div className="rs-act">
                    <a className="sb-view" href={viewUrl} target="_blank" rel="noopener noreferrer" aria-label={`${r.title} দেখো`}><Eye size={17} aria-hidden="true" />দেখো</a>
                    {r.file_path ? <a className="rs-dl" href={url(r.file_path, r.file_name ?? r.title)} aria-label={`${r.title} ডাউনলোড`} title="ডাউনলোড"><Download size={18} aria-hidden="true" /></a> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="rs-notes" key={`b${subject}${term}`}>
          {shown.map((r, i) => {
            const lines = bulletLines(r.body);
            const isOpen = (open ?? shown[0]?.id) === r.id;
            return (
              <li key={r.id} className={`rs-note ${isOpen ? "is-open" : ""}`} style={{ ["--i" as string]: Math.min(i, 14) }}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : r.id)}>
                  <span className="rs-note-ic"><ListChecks size={20} aria-hidden="true" /></span>
                  <span className="rs-note-tx"><b>{r.title}</b><small>{r.subject_id && names.get(r.subject_id) ? `${names.get(r.subject_id)} · ` : ""}{bn(lines.length)}টি পয়েন্ট</small></span>
                  <ChevronDown size={20} aria-hidden="true" />
                </button>
                {isOpen ? (
                  <div className="rs-note-body">
                    {r.description ? <p className="rs-note-desc">{r.description}</p> : null}
                    <ol>{lines.map((l, k) => <li key={k} style={{ ["--k" as string]: k }}><span>{bn(k + 1)}</span>{l}</li>)}</ol>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
