import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookMarked, Check, Eye, EyeOff, FileText, ListChecks, Pencil, Plus, Search, Trash2, TriangleAlert, UploadCloud } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminLevels, adminRemoveResource, adminResourceTicket, adminResources, adminSaveResource } from "@/lib/admin.functions";
import { bulletLines, formatBytes, RESOURCE_ACCEPT, RESOURCE_KIND_BN, RESOURCE_MAX_BYTES, RESOURCE_TYPES, type AdminLevel, type AdminResource, type ResourceKind } from "@/lib/admin";
import { supabase } from "@/integrations/supabase/client";
import { bn } from "@/lib/study";

const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। নাম, ফাইল বা লেখা দেখে আবার চেষ্টা করো।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ও স্টোরেজ ঠিক আছে কিনা দেখো।",
};
const why = (reason: string) => FAIL[reason] ?? FAIL["unavailable"]!;
const KINDS: { id: ResourceKind; icon: typeof BookMarked; hint: string }[] = [
  { id: "oneshot", icon: BookMarked, hint: "বইয়ের ফাইল আপলোড করো ও Book view link দাও" },
  { id: "bullet", icon: ListChecks, hint: "হেডিং ও বিবরণ লিখে Add করো" },
];
type Dialog = { k: "form"; item?: AdminResource } | { k: "del"; item: AdminResource };

/** Content management: One Shot books (uploaded files) and bullet points (text) shown on the student "শিক্ষা উপকরণ" page. */
export function ContentPage() {
  const client = useQueryClient();
  const loadLevels = useServerFn(adminLevels);
  const loadItems = useServerFn(adminResources);
  const save = useServerFn(adminSaveResource);
  const remove = useServerFn(adminRemoveResource);
  const levelsQ = useQuery({ queryKey: ["admin-levels"], queryFn: () => loadLevels() });
  const itemsQ = useQuery({ queryKey: ["admin-resources"], queryFn: () => loadItems() });
  const [kind, setKind] = useState<ResourceKind>("oneshot");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [level, setLevel] = useState("");
  const [term, setTerm] = useState("");

  const levels: AdminLevel[] = levelsQ.data?.ok ? levelsQ.data.levels : [];
  const all: AdminResource[] = itemsQ.data?.ok ? itemsQ.data.items : [];
  const levelName = useMemo(() => new Map(levels.map((l) => [l.value, l.label])), [levels]);
  const subjectName = useMemo(() => new Map(levels.flatMap((l) => l.subjects.map((s) => [s.id, s.name] as const))), [levels]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-resources"] });
  const say = (text: string) => setToast({ text, id: Date.now() });

  const ofKind = all.filter((r) => r.kind === kind);
  const shown = ofKind.filter((r) => (!level || (level === "_all" ? r.levelValue === "" : r.levelValue === level)) && (!term.trim() || `${r.title} ${r.description} ${r.body}`.toLowerCase().includes(term.trim().toLowerCase())));
  const failed = itemsQ.isError || (itemsQ.data && !itemsQ.data.ok);

  return (
    <div className="qb ct">
      <div className="ct-kinds" role="tablist" aria-label="ক্যাটাগরি">
        {KINDS.map(({ id, icon: Icon, hint }) => (
          <button key={id} type="button" role="tab" aria-selected={kind === id} className={kind === id ? "is-on" : ""} onClick={() => setKind(id)}>
            <span><Icon size={22} aria-hidden="true" /></span>
            <b>{RESOURCE_KIND_BN[id]}<em>{bn(all.filter((r) => r.kind === id).length)}</em></b>
            <small>{hint}</small>
          </button>
        ))}
      </div>

      {failed ? (
        <p className="adm-note" role="status">{why(itemsQ.data && !itemsQ.data.ok ? itemsQ.data.reason : "unavailable")}</p>
      ) : (
        <>
          <div className="qb-filters">
            <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="খোঁজো" aria-label="খোঁজো" maxLength={60} /></label>
            <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="লেভেল">
              <option value="">সব লেভেল</option>
              <option value="_all">সবার জন্য</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />{kind === "oneshot" ? "বই যোগ" : "Add"}</button>
          </div>

          {itemsQ.isPending ? (
            <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div>
          ) : ofKind.length === 0 ? (
            <div className="qb-empty">
              <span>{kind === "oneshot" ? <BookMarked size={30} aria-hidden="true" /> : <ListChecks size={30} aria-hidden="true" />}</span>
              <b>{kind === "oneshot" ? "এখনও কোনো বই আপলোড হয়নি" : "এখনও কোনো বুলেট পয়েন্ট নেই"}</b>
              <small>{kind === "oneshot" ? "প্রথম ওয়ান শট বইটি আপলোড করলে শিক্ষার্থীরা শিক্ষা উপকরণ পেজে দেখতে পাবে।" : "প্রথম নোটটি যোগ করলে শিক্ষার্থীরা শিক্ষা উপকরণ পেজে দেখতে পাবে।"}</small>
              <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />{kind === "oneshot" ? "বই আপলোড" : "পয়েন্ট যোগ"}</button>
            </div>
          ) : shown.length === 0 ? (
            <p className="stu-empty">এই ফিল্টারে কিছু নেই।</p>
          ) : (
            <ol className="qb-list" key={`${kind}|${level}|${term}`}>
              {shown.map((r, i) => (
                <li key={r.id} className={`qb-card ct-card ${r.active ? "" : "is-hidden"}`} style={{ ["--i" as string]: Math.min(i, 10) }}>
                  <header>
                    <span className="ct-ico">{r.kind === "oneshot" ? <FileText size={20} aria-hidden="true" /> : <ListChecks size={20} aria-hidden="true" />}</span>
                    <div className="ct-head">
                      <b>{r.title}</b>
                      <div className="qb-tags">
                        <em>{r.levelValue ? levelName.get(r.levelValue) ?? r.levelValue : "সব লেভেল"}</em>
                        {r.subjectId ? <em>{subjectName.get(r.subjectId) ?? "বিষয়"}</em> : null}
                        {r.kind === "oneshot" ? <em>{r.fileName ? `${r.fileName.split(".").pop()?.toUpperCase()} · ${formatBytes(r.fileSize)}` : "লিংক"}{r.fileName && r.linkUrl ? " · লিংক" : ""}</em> : <em>{bn(bulletLines(r.body).length)}টি পয়েন্ট</em>}
                        {!r.active ? <em className="ct-off">লুকানো</em> : null}
                      </div>
                    </div>
                    <div className="qb-row-acts">
                      <button type="button" aria-label={r.active ? "লুকাও" : "দেখাও"} onClick={async () => { const res = await save({ data: { id: r.id, kind: r.kind, title: r.title, levelValue: r.levelValue, subjectId: r.subjectId, description: r.description, body: r.body, linkUrl: r.linkUrl, active: !r.active } }); if (res.ok) { say(r.active ? "শিক্ষার্থীদের কাছ থেকে লুকানো হয়েছে" : "শিক্ষার্থীরা এখন দেখতে পাবে"); void refresh(); } else say(why(res.reason)); }}>{r.active ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}</button>
                      <button type="button" aria-label="এডিট" onClick={() => setDialog({ k: "form", item: r })}><Pencil size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label="মুছো" className="is-del" onClick={() => setDialog({ k: "del", item: r })}><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </header>
                  {r.description ? <p className="ct-desc">{r.description}</p> : null}
                  {r.kind === "bullet" ? <ul className="ct-points">{bulletLines(r.body).slice(0, 4).map((l, k) => <li key={k}>{l}</li>)}{bulletLines(r.body).length > 4 ? <li className="is-more">আরও {bn(bulletLines(r.body).length - 4)}টি…</li> : null}</ul> : null}
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {dialog?.k === "form" ? <ResourceDialog kind={dialog.item?.kind ?? kind} levels={levels} item={dialog.item} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); say(text); void refresh(); }} /> : null}
      {dialog?.k === "del" ? (
        <Modal title="মুছে ফেলবে?" onClose={() => setDialog(null)}>
          <div className="alv-form">
            <p className="alv-body">“{dialog.item.title}” {dialog.item.kind === "oneshot" ? "ও এর ফাইলটি" : ""} স্থায়ীভাবে মুছে যাবে।</p>
            <DeleteFoot onClose={() => setDialog(null)} onConfirm={async () => { const res = await remove({ data: { id: dialog.item.id } }); if (res.ok) { setDialog(null); say("মোছা হয়েছে"); void refresh(); return ""; } return why(res.reason); }} />
          </div>
        </Modal>
      ) : null}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function DeleteFoot({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <p className="alv-err" role="alert">{error}</p>
      <div className="alv-foot">
        <button type="button" className="alv-btn" onClick={onClose}>বাতিল</button>
        <button type="button" className="alv-btn is-danger-solid" disabled={busy} onClick={async () => { setBusy(true); const m = await onConfirm(); setBusy(false); if (m) setError(m); }}>{busy ? "অপেক্ষা করো…" : "হ্যাঁ, মুছো"}</button>
      </div>
    </>
  );
}

function ResourceDialog({ kind, levels, item, onClose, onDone }: { kind: ResourceKind; levels: AdminLevel[]; item?: AdminResource | undefined; onClose: () => void; onDone: (text: string) => void }) {
  const ticket = useServerFn(adminResourceTicket);
  const save = useServerFn(adminSaveResource);
  const [level, setLevel] = useState(item?.levelValue ?? "");
  const [subject, setSubject] = useState(item?.subjectId ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [link, setLink] = useState(item?.linkUrl ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const subjects = levels.find((l) => l.value === level)?.subjects ?? [];

  const choose = (f: File | undefined) => {
    if (!f) return;
    if (!(f.type in RESOURCE_TYPES)) return setError("শুধু PDF, Word (.docx), PowerPoint (.pptx) বা ছবি (PNG/JPG) আপলোড করা যাবে।");
    if (f.size > RESOURCE_MAX_BYTES) return setError(`ফাইল সর্বোচ্চ ${bn(50)} MB হতে পারবে।`);
    setError(""); setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120));
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError("শিরোনাম লেখো।");
    if (kind === "oneshot" && link.trim() && !/^https?:\/\/[^\s]+$/i.test(link.trim())) return setError("লিংকটি https:// দিয়ে শুরু হওয়া পুরো লিংক হতে হবে।");
    if (kind === "oneshot" && !file && !link.trim() && !(item && item.fileName)) return setError("বইয়ের ফাইল আপলোড করো অথবা Book view link দাও।");
    if (kind === "bullet" && bulletLines(body).length === 0) return setError("বিবরণ লেখো (প্রতি লাইনে একটি করে পয়েন্ট)।");
    setError("");
    const base = { ...(item ? { id: item.id } : {}), kind, title, levelValue: level, subjectId: subject, description: kind === "bullet" ? "" : description, active: item?.active ?? true, ...(kind === "oneshot" ? { linkUrl: link.trim() } : {}) };
    try {
      if (kind === "oneshot" && file) {
        setBusy("ফাইল আপলোড হচ্ছে…");
        const t = await ticket({ data: { type: file.type, size: file.size } });
        if (!t.ok) return setError(why(t.reason));
        const up = await supabase.storage.from("resources").uploadToSignedUrl(t.path, t.token, file, { contentType: file.type });
        if (up.error) return setError("ফাইল আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।");
        setBusy("সেভ হচ্ছে…");
        const r = await save({ data: { ...base, body: "", filePath: t.path, fileName: file.name, fileSize: file.size } });
        if (r.ok) onDone(item ? "আপডেট হয়েছে" : "বই আপলোড হয়েছে"); else setError(why(r.reason));
      } else {
        setBusy("সেভ হচ্ছে…");
        const r = await save({ data: { ...base, body: kind === "bullet" ? body : "" } });
        if (r.ok) onDone(item ? "আপডেট হয়েছে" : "যোগ হয়েছে"); else setError(why(r.reason));
      }
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title={`${item ? "এডিট" : "নতুন"} · ${RESOURCE_KIND_BN[kind]}`} onClose={onClose} wide>
      <form className="alv-form qb-form" onSubmit={submit} noValidate>
        <div className="qb-two">
          <label className="alv-field"><span>লেভেল</span>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setSubject(""); }}>
              <option value="">সব লেভেলের জন্য</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
          <label className="alv-field"><span>বিষয় (ঐচ্ছিক)</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!level}>
              <option value="">{level ? "কোনো নির্দিষ্ট বিষয় নয়" : "আগে লেভেল বেছে নাও"}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
        <label className="alv-field"><span>{kind === "oneshot" ? "বইয়ের নাম" : "হেডিং / নাম"}</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={kind === "oneshot" ? "যেমন: পদার্থবিজ্ঞান ওয়ান শট" : "যেমন: নিউটনের গতিসূত্র"} /></label>
        {kind === "oneshot" ? <label className="alv-field"><span>ছোট বিবরণ (ঐচ্ছিক)</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="এক লাইনে কী আছে" /></label> : null}

        {kind === "oneshot" ? (
          <div className="alv-field">
            <span>বইয়ের ফাইল আপলোড{item ? " (নতুন ফাইল দিলে আগেরটি বদলে যাবে)" : ""}</span>
            <div className={`ct-drop ${over ? "is-over" : ""} ${file ? "has-file" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
              <input ref={pick} type="file" accept={RESOURCE_ACCEPT} hidden onChange={(e) => choose(e.target.files?.[0])} />
              <span className="ct-drop-ic"><UploadCloud size={26} aria-hidden="true" /></span>
              {file ? <><b>{file.name}</b><small>{formatBytes(file.size)}</small></> : item?.fileName ? <><b>{item.fileName}</b><small>{formatBytes(item.fileSize)} · বর্তমান ফাইল</small></> : <><b>ফাইল এখানে ছাড়ো</b><small>PDF, DOCX, PPTX, PNG, JPG · সর্বোচ্চ ৫০ MB</small></>}
              <button type="button" className="alv-btn" onClick={() => pick.current?.click()}>{file || item?.fileName ? "ফাইল বদলাও" : "ফাইল বেছে নাও"}</button>
            </div>
            <label className="alv-field ct-link"><span>Book view link (ঐচ্ছিক, ফাইল না দিলে বাধ্যতামূলক)</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false} maxLength={500} placeholder="https://drive.google.com/…" />
              <small>লিংক দিলে শিক্ষার্থীদের “দেখো” বাটন এই লিংক খুলবে; না দিলে আপলোড করা ফাইল খুলবে।</small>
            </label>
          </div>
        ) : (
          <label className="alv-field"><span>বিবরণ (Text Editor) — প্রতি লাইনে একটি পয়েন্ট</span>
            <textarea className="ct-editor" rows={10} value={body} onChange={(e) => setBody(e.target.value)} maxLength={6000} placeholder={"বল = ভর × ত্বরণ\nজড়তা হলো বস্তুর অবস্থা বদলের বাধা\nপ্রতিটি ক্রিয়ার সমান ও বিপরীত প্রতিক্রিয়া আছে"} />
            <small>{bn(bulletLines(body).length)}টি পয়েন্ট</small>
          </label>
        )}

        <p className="alv-err" role="alert">{error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
        {busy ? <div className="ct-progress" role="status"><i /><span>{busy}</span></div> : null}
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose} disabled={Boolean(busy)}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={Boolean(busy)}>{item ? "সেভ করো" : kind === "oneshot" ? "আপলোড করো" : "যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}
