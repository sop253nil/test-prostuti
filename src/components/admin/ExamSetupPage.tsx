import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, FileText, PenLine, Pencil, Plus, Search, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminCreatives, adminLevels, adminRemoveCreative, adminSaveCreative } from "@/lib/admin.functions";
import { CQ_PARTS, DIFFICULTIES, DIFFICULTY_BN, type AdminCreative, type AdminLevel, type Difficulty } from "@/lib/admin";
import { bn } from "@/lib/study";

const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। উদ্দীপক আর চারটি ধাপের প্রশ্নই লিখতে হবে।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।",
};
const why = (reason: string) => FAIL[reason] ?? FAIL["unavailable"]!;
const TOTAL = CQ_PARTS.reduce((sum, p) => sum + p.marks, 0);

type Dialog = { k: "form"; item?: AdminCreative } | { k: "del"; item: AdminCreative };

/** Exam setup: creative (সৃজনশীল) questions, each an উদ্দীপক with the four parts ক, খ, গ, ঘ. */
export function ExamSetupPage() {
  const client = useQueryClient();
  const loadLevels = useServerFn(adminLevels);
  const loadItems = useServerFn(adminCreatives);
  const remove = useServerFn(adminRemoveCreative);
  const levelsQ = useQuery({ queryKey: ["admin-levels"], queryFn: () => loadLevels() });
  const itemsQ = useQuery({ queryKey: ["admin-creatives"], queryFn: () => loadItems() });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [level, setLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [diff, setDiff] = useState<"" | Difficulty>("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const levels: AdminLevel[] = levelsQ.data?.ok ? levelsQ.data.levels : [];
  const all: AdminCreative[] = itemsQ.data?.ok ? itemsQ.data.items : [];
  const levelOf = useMemo(() => new Map(levels.map((l) => [l.value, l])), [levels]);
  const subjectName = useMemo(() => new Map(levels.flatMap((l) => l.subjects.map((s) => [s.id, s.name] as const))), [levels]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-creatives"] });

  const shown = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return all.filter((c) => (!level || c.levelValue === level) && (!subject || c.subjectId === subject) && (!diff || c.difficulty === diff) && (!needle || c.stem.toLowerCase().includes(needle) || c.parts.some((p) => p.q.toLowerCase().includes(needle))));
  }, [all, level, subject, diff, term]);
  const count = (d: Difficulty) => all.filter((c) => c.difficulty === d).length;
  const failed = itemsQ.isError || (itemsQ.data && !itemsQ.data.ok);
  const subjects = levelOf.get(level)?.subjects ?? [];

  return (
    <div className="qb es">
      {failed ? (
        <p className="adm-note" role="status">{why(itemsQ.data && !itemsQ.data.ok ? itemsQ.data.reason : "unavailable")}</p>
      ) : (
        <>
          <div className="qb-stats">
            {[["মোট সৃজনশীল", all.length, "all"], ["সহজ", count("easy"), "easy"], ["মাঝারি", count("medium"), "medium"], ["কঠিন", count("hard"), "hard"]].map(([label, n, tone], i) => (
              <div key={String(tone)} className={`qb-stat is-${tone}`} style={{ ["--i" as string]: i }}><b>{itemsQ.isPending ? "–" : bn(n as number)}</b><span>{label}</span></div>
            ))}
            <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />নতুন সৃজনশীল</button>
          </div>

          <div className="qb-filters">
            <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="প্রশ্ন খোঁজো" aria-label="প্রশ্ন খোঁজো" maxLength={60} /></label>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setSubject(""); }} aria-label="লেভেল">
              <option value="">সব লেভেল</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!level} aria-label="বিষয়">
              <option value="">সব বিষয়</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="qb-chips" role="group" aria-label="কঠিনতা">
              {DIFFICULTIES.map((d) => <button key={d} type="button" className={`qb-chip is-${d} ${diff === d ? "is-on" : ""}`} aria-pressed={diff === d} onClick={() => setDiff(diff === d ? "" : d)}>{DIFFICULTY_BN[d]}</button>)}
            </div>
          </div>

          {itemsQ.isPending ? (
            <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div>
          ) : all.length === 0 ? (
            <div className="qb-empty">
              <span><PenLine size={30} aria-hidden="true" /></span>
              <b>এখনও কোনো সৃজনশীল প্রশ্ন নেই</b>
              <small>লেভেল ও বিষয় বেছে উদ্দীপকসহ প্রথম সৃজনশীল প্রশ্নটি যোগ করো।</small>
              <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />নতুন সৃজনশীল</button>
            </div>
          ) : shown.length === 0 ? (
            <p className="stu-empty">এই ফিল্টারে কোনো প্রশ্ন নেই।</p>
          ) : (
            <ol className="qb-list" key={`${level}|${subject}|${diff}|${term}`}>
              {shown.slice(0, 60).map((c, i) => (
                <li key={c.id} className="qb-card es-card" style={{ ["--i" as string]: Math.min(i, 10) }}>
                  <header>
                    <span className="qb-no">{bn(i + 1)}</span>
                    <div className="qb-tags">
                      <em>{levelOf.get(c.levelValue)?.label ?? c.levelValue}</em>
                      <em>{subjectName.get(c.subjectId) ?? "বিষয়"}</em>
                      <em className={`qb-diff is-${c.difficulty}`}>{DIFFICULTY_BN[c.difficulty]}</em>
                      <em>মোট {bn(TOTAL)} নম্বর</em>
                    </div>
                    <div className="qb-row-acts">
                      <button type="button" aria-label="প্রশ্ন এডিট" onClick={() => setDialog({ k: "form", item: c })}><Pencil size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label="প্রশ্ন মুছো" className="is-del" onClick={() => setDialog({ k: "del", item: c })}><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </header>
                  <blockquote className="es-stem"><small><FileText size={14} aria-hidden="true" /> উদ্দীপক</small>{c.stem}</blockquote>
                  <button type="button" className="es-toggle" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                    {open === c.id ? "ধাপগুলো লুকাও" : "চারটি ধাপ দেখো"}<ChevronDown size={16} aria-hidden="true" />
                  </button>
                  {open === c.id ? (
                    <ol className="es-parts">
                      {c.parts.map((p, k) => (
                        <li key={k} style={{ ["--j" as string]: k }}>
                          <span className="es-key">{CQ_PARTS[k]!.label}</span>
                          <div>
                            <small>{CQ_PARTS[k]!.kind} · {bn(CQ_PARTS[k]!.marks)} নম্বর</small>
                            <p>{p.q}</p>
                            {p.model ? <p className="es-model"><b>আদর্শ উত্তর:</b> {p.model}</p> : <p className="es-model is-none">আদর্শ উত্তর যোগ করা হয়নি</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              ))}
              {shown.length > 60 ? <li className="qb-more">আরও {bn(shown.length - 60)}টি আছে। ফিল্টার দিয়ে খুঁজে নাও।</li> : null}
            </ol>
          )}
        </>
      )}

      {dialog?.k === "form" ? <CreativeDialog levels={levels} item={dialog.item} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); setToast({ text, id: Date.now() }); void refresh(); }} /> : null}
      {dialog?.k === "del" ? <DeleteDialog item={dialog.item} onClose={() => setDialog(null)} onConfirm={async () => {
        const result = await remove({ data: { id: dialog.item.id } });
        if (result.ok) { setDialog(null); setToast({ text: "প্রশ্ন মোছা হয়েছে", id: Date.now() }); void refresh(); return ""; }
        return why(result.reason);
      }} /> : null}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function CreativeDialog({ levels, item, onClose, onDone }: { levels: AdminLevel[]; item?: AdminCreative | undefined; onClose: () => void; onDone: (text: string) => void }) {
  const save = useServerFn(adminSaveCreative);
  const [level, setLevel] = useState(item?.levelValue ?? "");
  const [subject, setSubject] = useState(item?.subjectId ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(item?.difficulty ?? "medium");
  const [stem, setStem] = useState(item?.stem ?? "");
  const [parts, setParts] = useState(item?.parts ?? CQ_PARTS.map(() => ({ q: "", model: "" })));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const subjects = levels.find((l) => l.value === level)?.subjects ?? [];
  const set = (i: number, field: "q" | "model", value: string) => setParts((list) => list.map((p, k) => (k === i ? { ...p, [field]: value } : p)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!level) return setError("প্রথমে লেভেল বেছে নাও।");
    if (!subject) return setError("এবার বিষয় বেছে নাও।");
    if (stem.trim().length < 3) return setError("উদ্দীপক লেখো।");
    const missing = parts.findIndex((p) => p.q.trim().length < 3);
    if (missing >= 0) return setError(`${CQ_PARTS[missing]!.label} ধাপের প্রশ্ন লেখো।`);
    setBusy(true); setError("");
    const result = await save({ data: { ...(item ? { id: item.id } : {}), levelValue: level, subjectId: subject, difficulty, stem, parts } });
    setBusy(false);
    if (result.ok) onDone(item ? "প্রশ্ন আপডেট হয়েছে" : "সৃজনশীল প্রশ্ন যোগ হয়েছে"); else setError(why(result.reason));
  };

  return (
    <Modal title={item ? "সৃজনশীল প্রশ্ন এডিট" : "নতুন সৃজনশীল প্রশ্ন"} onClose={onClose} wide>
      <form className="alv-form qb-form" onSubmit={submit} noValidate>
        <div className="qb-two">
          <label className="alv-field"><span>১. লেভেল</span>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setSubject(""); }}>
              <option value="">লেভেল বেছে নাও</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
          <label className="alv-field"><span>২. বিষয়</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!level}>
              <option value="">{level ? "বিষয় বেছে নাও" : "আগে লেভেল বেছে নাও"}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        <fieldset className="qb-seg">
          <legend>৩. কঠিনতা</legend>
          <div role="radiogroup" aria-label="কঠিনতা">
            {DIFFICULTIES.map((d) => <button key={d} type="button" role="radio" aria-checked={difficulty === d} className={`is-${d} ${difficulty === d ? "is-on" : ""}`} onClick={() => setDifficulty(d)}>{DIFFICULTY_BN[d]}</button>)}
          </div>
        </fieldset>

        <label className="alv-field"><span>৪. উদ্দীপক (প্রশ্ন)</span>
          <textarea rows={4} value={stem} onChange={(e) => setStem(e.target.value)} maxLength={1500} placeholder="উদ্দীপকটি এখানে লেখো" />
        </label>

        <fieldset className="es-partset">
          <legend>৫. চারটি ধাপের প্রশ্ন <small>(মোট {bn(TOTAL)} নম্বর)</small></legend>
          {CQ_PARTS.map((spec, i) => (
            <div key={spec.label} className="es-part">
              <div className="es-part-head"><span className="es-key">{spec.label}</span><b>{spec.kind}</b><em>{bn(spec.marks)} নম্বর</em></div>
              <input value={parts[i]!.q} onChange={(e) => set(i, "q", e.target.value)} maxLength={500} placeholder={`${spec.label}) প্রশ্নটি লেখো`} aria-label={`${spec.label} ধাপের প্রশ্ন`} />
              <textarea rows={2} value={parts[i]!.model} onChange={(e) => set(i, "model", e.target.value)} maxLength={1500} placeholder="আদর্শ উত্তর (ঐচ্ছিক, শিক্ষার্থী নিজের লেখা মেলাবে)" aria-label={`${spec.label} ধাপের আদর্শ উত্তর`} />
            </div>
          ))}
        </fieldset>

        <p className="alv-err" role="alert">{error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{busy ? "সেভ হচ্ছে…" : item ? "সেভ করো" : "প্রশ্ন যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ item, onClose, onConfirm }: { item: AdminCreative; onClose: () => void; onConfirm: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title="প্রশ্ন মুছবে?" onClose={onClose}>
      <div className="alv-form">
        <p className="alv-body">“{item.stem.length > 120 ? `${item.stem.slice(0, 120)}…` : item.stem}” সৃজনশীল প্রশ্নটি স্থায়ীভাবে মুছে যাবে।</p>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot">
          <button type="button" className="alv-btn" onClick={onClose}>বাতিল</button>
          <button type="button" className="alv-btn is-danger-solid" disabled={busy} onClick={async () => { setBusy(true); const m = await onConfirm(); setBusy(false); if (m) setError(m); }}>{busy ? "অপেক্ষা করো…" : "হ্যাঁ, মুছো"}</button>
        </div>
      </div>
    </Modal>
  );
}
