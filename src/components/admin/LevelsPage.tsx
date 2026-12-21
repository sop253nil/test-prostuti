import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, EyeOff, GraduationCap, ListPlus, Pencil, Plus, Search, Sparkles, Trash2, TriangleAlert, Users, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminAddSubjects, adminLevels, adminRemoveLevel, adminRemoveSubject, adminSaveLevel, adminSaveSubject, adminSeedLevels, adminShiftLevel } from "@/lib/admin.functions";
import { parseSubjectLines, type AdminEdit, type AdminLevel } from "@/lib/admin";
import { groupLevels, groupSubjects } from "@/lib/levels";
import { bn } from "@/lib/study";

const REASONS: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই, আবার দেখো।",
  duplicate: "এই নামে আগে থেকেই আছে।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।",
};
const reasonOf = (result: AdminEdit) => (result.ok ? "" : result.reason === "in_use" ? `${bn(result.count ?? 0)} জন শিক্ষার্থী এই লেভেল ব্যবহার করছে, তাই মোছা যাবে না। লুকিয়ে রাখতে পারো।` : (REASONS[result.reason] ?? REASONS["unavailable"]!));

type Dialog =
  | { k: "level"; level?: AdminLevel }
  | { k: "subject"; level: AdminLevel; subject?: AdminLevel["subjects"][number] }
  | { k: "bulk"; level: AdminLevel }
  | { k: "del-level"; level: AdminLevel }
  | { k: "del-subject"; level: AdminLevel; subject: AdminLevel["subjects"][number] };

/** "Level & Sub": add, edit, hide, reorder and delete levels, and manage the subjects inside each one. */
export function LevelsPage() {
  const client = useQueryClient();
  const load = useServerFn(adminLevels);
  const query = useQuery({ queryKey: ["admin-levels"], queryFn: () => load() });
  const [sel, setSel] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [term, setTerm] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean; id: number } | null>(null);

  const data = query.data?.ok ? query.data : undefined;
  const levels = data?.levels ?? [];
  const current = levels.find((level) => level.value === sel) ?? levels[0] ?? null;
  const groups = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return groupLevels(levels.filter((level) => !needle || level.label.toLowerCase().includes(needle) || level.group.toLowerCase().includes(needle)));
  }, [levels, term]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const say = (text: string, bad = false) => setToast({ text, bad, id: Date.now() });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-levels"] }).then(() => client.invalidateQueries({ queryKey: ["levels"] }));

  const saveLevel = useServerFn(adminSaveLevel);
  const removeLevel = useServerFn(adminRemoveLevel);
  const shiftLevel = useServerFn(adminShiftLevel);
  const seed = useServerFn(adminSeedLevels);
  const removeSubject = useServerFn(adminRemoveSubject);

  const flip = async (level: AdminLevel) => {
    const result = await saveLevel({ data: { value: level.value, label: level.label, group: level.group, description: level.description, active: !level.active } });
    if (result.ok) { say(level.active ? "লেভেল লুকানো হলো" : "লেভেল আবার চালু হলো"); void refresh(); } else say(reasonOf(result), true);
  };
  const shift = async (level: AdminLevel, direction: "up" | "down") => {
    const result = await shiftLevel({ data: { value: level.value, direction } });
    if (result.ok) void refresh(); else say(reasonOf(result), true);
  };
  const loadDefaults = async () => {
    const result = await seed();
    if (result.ok) { say("বাংলাদেশের ডিফল্ট লেভেল ও বিষয় যোগ হয়েছে"); void refresh(); } else say(reasonOf(result), true);
  };

  const failed = query.isError || (query.data && !query.data.ok);

  return (
    <div className="alv">
      {failed ? (
        <p className="adm-note" role="status">{reasonOf({ ok: false, reason: query.data && !query.data.ok ? query.data.reason : "unavailable" })}</p>
      ) : query.isPending ? (
        <div className="alv-skel"><i className="adm-skel" /><i className="adm-skel" /></div>
      ) : levels.length === 0 ? (
        <div className="alv-empty">
          <span><GraduationCap size={30} aria-hidden="true" /></span>
          <b>এখনও কোনো লেভেল নেই</b>
          <small>ষষ্ঠ শ্রেণি থেকে মাস্টার্স, BCS ও মেডিকেলসহ বাংলাদেশের সব লেভেল ও বিষয় এক ক্লিকে যোগ করতে পারো।</small>
          <div>
            <button type="button" className="alv-btn is-primary" onClick={loadDefaults}><Sparkles size={17} aria-hidden="true" />ডিফল্ট লেভেল ও বিষয় যোগ করো</button>
            <button type="button" className="alv-btn" onClick={() => setDialog({ k: "level" })}><Plus size={17} aria-hidden="true" />নতুন লেভেল</button>
          </div>
        </div>
      ) : (
        <div className="alv-grid" data-detail={mobileDetail}>
          <aside className="alv-side" aria-label="লেভেলের তালিকা">
            <div className="alv-tools">
              <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="খোঁজো" aria-label="লেভেল খোঁজো" maxLength={40} /></label>
              <button type="button" className="alv-btn is-primary" onClick={() => setDialog({ k: "level" })}><Plus size={17} aria-hidden="true" /><span>নতুন লেভেল</span></button>
            </div>
            <div className="alv-scroll">
              {groups.map((bucket, g) => (
                <section key={bucket.group} className="alv-group">
                  <h3>{bucket.group}<em>{bn(bucket.items.length)}</em></h3>
                  <ul>
                    {bucket.items.map((level, i) => (
                      <li key={level.value} style={{ ["--i" as string]: Math.min(g * 3 + i, 14) }}>
                        <button type="button" className={`alv-item ${current?.value === level.value ? "is-on" : ""} ${level.active ? "" : "is-off"}`} aria-current={current?.value === level.value} onClick={() => { setSel(level.value); setMobileDetail(true); }}>
                          <span className="alv-dot" aria-hidden="true">{level.label.slice(0, 1)}</span>
                          <span className="alv-name"><b>{level.label}</b><small>{bn(level.subjects.length)} বিষয় · {bn(level.students)} জন</small></span>
                          {level.active ? null : <EyeOff size={15} aria-label="লুকানো" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {groups.length === 0 ? <p className="stu-empty">কিছু পাওয়া যায়নি।</p> : null}
            </div>
          </aside>

          {current ? (
            <section className="alv-detail" key={current.value} aria-label={current.label}>
              <button type="button" className="alv-back" onClick={() => setMobileDetail(false)}><ArrowLeft size={18} aria-hidden="true" />সব লেভেল</button>
              <header className="alv-dhead">
                <div>
                  <span className="alv-gchip">{current.group}</span>
                  <h2>{current.label}</h2>
                  {current.description ? <p>{current.description}</p> : null}
                </div>
                <div className="alv-acts">
                  <button type="button" className="alv-ic" aria-label="উপরে সরাও" onClick={() => shift(current, "up")} disabled={levels[0]?.value === current.value}><ArrowUp size={17} aria-hidden="true" /></button>
                  <button type="button" className="alv-ic" aria-label="নিচে সরাও" onClick={() => shift(current, "down")} disabled={levels[levels.length - 1]?.value === current.value}><ArrowDown size={17} aria-hidden="true" /></button>
                  <button type="button" className="alv-btn" onClick={() => setDialog({ k: "level", level: current })}><Pencil size={16} aria-hidden="true" />এডিট</button>
                  <button type="button" className="alv-btn is-danger" onClick={() => setDialog({ k: "del-level", level: current })}><Trash2 size={16} aria-hidden="true" />মুছো</button>
                </div>
              </header>
              <div className="alv-stats">
                <span><BookOpen size={18} aria-hidden="true" /><b>{bn(current.subjects.length)}</b><small>বিষয়</small></span>
                <span><Users size={18} aria-hidden="true" /><b>{bn(current.students)}</b><small>শিক্ষার্থী</small></span>
                <button type="button" role="switch" aria-checked={current.active} className={`alv-switch ${current.active ? "is-on" : ""}`} onClick={() => flip(current)}>
                  <i aria-hidden="true" /><span>{current.active ? "সাইন-আপ পপআপে দেখাচ্ছে" : "সাইন-আপ পপআপে লুকানো"}</span>
                </button>
              </div>

              <div className="alv-shead">
                <h3>বিষয়সমূহ</h3>
                <div>
                  <button type="button" className="alv-btn" onClick={() => setDialog({ k: "bulk", level: current })}><ListPlus size={16} aria-hidden="true" />একসাথে অনেক</button>
                  <button type="button" className="alv-btn is-primary" onClick={() => setDialog({ k: "subject", level: current })}><Plus size={16} aria-hidden="true" />বিষয় যোগ</button>
                </div>
              </div>
              {current.subjects.length === 0 ? (
                <p className="alv-none">এই লেভেলে এখনও কোনো বিষয় নেই।</p>
              ) : (
                groupSubjects(current.subjects).map((bucket) => (
                  <div key={bucket.group || "_"} className="alv-sgroup">
                    {bucket.group ? <h4>{bucket.group}</h4> : null}
                    <ul>
                      {bucket.items.map((subject, i) => (
                        <li key={subject.id} style={{ ["--i" as string]: Math.min(i, 20) }}>
                          <span>{subject.name}</span>
                          <button type="button" aria-label={`${subject.name} এডিট`} onClick={() => setDialog({ k: "subject", level: current, subject })}><Pencil size={14} aria-hidden="true" /></button>
                          <button type="button" aria-label={`${subject.name} মুছো`} className="is-del" onClick={() => setDialog({ k: "del-subject", level: current, subject })}><X size={15} aria-hidden="true" /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </section>
          ) : null}
        </div>
      )}

      {dialog?.k === "level" ? <LevelDialog level={dialog.level} groups={[...new Set(levels.map((l) => l.group))]} onClose={() => setDialog(null)} onDone={(text, value) => { setDialog(null); say(text); if (value) { setSel(value); setMobileDetail(true); } void refresh(); }} /> : null}
      {dialog?.k === "subject" ? <SubjectDialog level={dialog.level} subject={dialog.subject} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); say(text); void refresh(); }} /> : null}
      {dialog?.k === "bulk" ? <BulkDialog level={dialog.level} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); say(text); void refresh(); }} /> : null}
      {dialog?.k === "del-level" ? (
        <Confirm title="লেভেল মুছবে?" body={`"${dialog.level.label}" এবং এর ${bn(dialog.level.subjects.length)}টি বিষয় ও সেগুলোর সব প্রশ্ন মুছে যাবে।${dialog.level.students > 0 ? ` ${bn(dialog.level.students)} জন শিক্ষার্থী এটি ব্যবহার করছে, তাই মোছা যাবে না। চাইলে লুকিয়ে রাখো।` : ""}`} danger disabled={dialog.level.students > 0}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const result = await removeLevel({ data: { value: dialog.level.value } });
            if (result.ok) { setDialog(null); setSel(null); setMobileDetail(false); say("লেভেল মোছা হয়েছে"); void refresh(); return ""; }
            return reasonOf(result);
          }} />
      ) : null}
      {dialog?.k === "del-subject" ? (
        <Confirm title="বিষয় মুছবে?" body={`"${dialog.subject.name}" ${dialog.level.label} থেকে মুছে যাবে। এই বিষয়ের প্রশ্নগুলোও মুছে যাবে।`} danger onClose={() => setDialog(null)}
          onConfirm={async () => {
            const result = await removeSubject({ data: { id: dialog.subject.id } });
            if (result.ok) { setDialog(null); say("বিষয় মোছা হয়েছে"); void refresh(); return ""; }
            return reasonOf(result);
          }} />
      ) : null}

      {toast ? <div key={toast.id} className={`alv-toast ${toast.bad ? "is-bad" : ""}`} role="status">{toast.bad ? <TriangleAlert size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}{toast.text}</div> : null}
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="alv-field"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}

function LevelDialog({ level, groups, onClose, onDone }: { level?: AdminLevel | undefined; groups: string[]; onClose: () => void; onDone: (text: string, value?: string | undefined) => void }) {
  const save = useServerFn(adminSaveLevel);
  const [label, setLabel] = useState(level?.label ?? "");
  const [group, setGroup] = useState(level?.group ?? "");
  const [description, setDescription] = useState(level?.description ?? "");
  const [active, setActive] = useState(level?.active ?? true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim() || !group.trim()) { setError("নাম আর গ্রুপ দুটোই লাগবে।"); return; }
    setBusy(true); setError("");
    const result = await save({ data: { ...(level ? { value: level.value } : {}), label, group, description, active } });
    setBusy(false);
    if (result.ok) onDone(level ? "লেভেল আপডেট হয়েছে" : "নতুন লেভেল যোগ হয়েছে"); else setError(reasonOf(result));
  };
  return (
    <Modal title={level ? "লেভেল এডিট" : "নতুন লেভেল"} onClose={onClose}>
      <form className="alv-form" onSubmit={submit} noValidate>
        <Field label="লেভেলের নাম"><input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="যেমন: অনার্স ১ম বর্ষ" /></Field>
        <Field label="গ্রুপ" hint="পপআপে এই গ্রুপের নিচে দেখাবে। আগের গ্রুপ বেছে নিতে পারো বা নতুন লেখো।">
          <input value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} list="alv-groups" placeholder="যেমন: উচ্চশিক্ষা" />
          <datalist id="alv-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
        </Field>
        <Field label="ছোট বিবরণ (ঐচ্ছিক)"><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} /></Field>
        <button type="button" role="switch" aria-checked={active} className={`alv-switch ${active ? "is-on" : ""}`} onClick={() => setActive((v) => !v)}><i aria-hidden="true" /><span>{active ? "সাইন-আপ পপআপে দেখাবে" : "পপআপে লুকানো থাকবে"}</span></button>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{busy ? "সেভ হচ্ছে…" : "সেভ করো"}</button></div>
      </form>
    </Modal>
  );
}

function SubjectDialog({ level, subject, onClose, onDone }: { level: AdminLevel; subject?: AdminLevel["subjects"][number] | undefined; onClose: () => void; onDone: (text: string) => void }) {
  const save = useServerFn(adminSaveSubject);
  const [name, setName] = useState(subject?.name ?? "");
  const [group, setGroup] = useState(subject?.group ?? "");
  const [bookUrl, setBookUrl] = useState(subject?.bookUrl ?? "");
  const [topics, setTopics] = useState(subject?.topicCount ? String(subject.topicCount) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const groups = [...new Set(level.subjects.map((s) => s.group).filter(Boolean))];
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) { setError("বিষয়ের নাম লাগবে।"); return; }
    if (bookUrl.trim() && !/^https?:\/\/[^\s]+$/i.test(bookUrl.trim())) { setError("বইয়ের লিংক http:// বা https:// দিয়ে শুরু হতে হবে।"); return; }
    if (topics.trim() && !(/^\d+$/.test(topics.trim()) && Number(topics) >= 1 && Number(topics) <= 300)) { setError("টপিক সংখ্যা ১ থেকে ৩০০-এর মধ্যে একটি সংখ্যা হতে হবে।"); return; }
    setBusy(true); setError("");
    const result = await save({ data: { ...(subject ? { id: subject.id } : {}), levelValue: level.value, name, group, bookUrl, topicCount: Number(topics) || 0 } });
    setBusy(false);
    if (result.ok) onDone(subject ? "বিষয় আপডেট হয়েছে" : "বিষয় যোগ হয়েছে"); else setError(reasonOf(result));
  };
  return (
    <Modal title={`${subject ? "বিষয় এডিট" : "বিষয় যোগ"} · ${level.label}`} onClose={onClose}>
      <form className="alv-form" onSubmit={submit} noValidate>
        <Field label="বিষয়ের নাম"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="যেমন: পদার্থবিজ্ঞান ১ম পত্র" /></Field>
        <Field label="গ্রুপ (ঐচ্ছিক)" hint="যেমন: বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা। ফাঁকা রাখলে সবার ওপরে সাধারণ হিসেবে দেখাবে।">
          <input value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} list="alv-sgroups" />
          <datalist id="alv-sgroups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
        </Field>
        <Field label="বইয়ের লিংক (ঐচ্ছিক)" hint="শিক্ষার্থীর বিষয়সমূহ পেজে বইয়ের নিচের “দেখো” বাটনে চাপ দিলে এই লিংক খুলবে। যেমন: https://…"><input value={bookUrl} onChange={(e) => setBookUrl(e.target.value)} maxLength={500} inputMode="url" placeholder="https://" /></Field>
        <Field label="মোট টপিক সংখ্যা (ঐচ্ছিক)" hint="এই বিষয়ে মোট কতগুলো টপিক/অধ্যায় আছে। ডেইলি টাস্ক এটি দিয়ে হিসাব করে প্রতিদিন কয়টি টপিক পড়তে হবে। ফাঁকা রাখলে ১০ ধরা হয়।"><input value={topics} onChange={(e) => setTopics(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="যেমন: ১২" /></Field>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{busy ? "সেভ হচ্ছে…" : "সেভ করো"}</button></div>
      </form>
    </Modal>
  );
}

function BulkDialog({ level, onClose, onDone }: { level: AdminLevel; onClose: () => void; onDone: (text: string) => void }) {
  const add = useServerFn(adminAddSubjects);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const count = parseSubjectLines(text).length;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (count === 0) { setError("অন্তত একটা বিষয় লেখো।"); return; }
    setBusy(true); setError("");
    const result = await add({ data: { levelValue: level.value, text } });
    setBusy(false);
    if (result.ok) onDone(`${bn(result.added ?? count)}টি বিষয় যোগ হয়েছে`); else setError(reasonOf(result));
  };
  return (
    <Modal title={`একসাথে অনেক বিষয় · ${level.label}`} onClose={onClose} wide>
      <form className="alv-form" onSubmit={submit} noValidate>
        <Field label="প্রতি লাইনে একটা বিষয়" hint="গ্রুপসহ লিখতে চাইলে  গ্রুপ:বিষয়  লেখো। যেমন  বিজ্ঞান:পদার্থবিজ্ঞান। যে বিষয় আগে থেকেই আছে সেটা বাদ যাবে।">
          <textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={"বিজ্ঞান:পদার্থবিজ্ঞান\nবিজ্ঞান:রসায়ন\nসাধারণ জ্ঞান"} maxLength={8000} />
        </Field>
        <p className="alv-count">{bn(count)}টি বিষয় পাওয়া গেছে</p>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy || count === 0}>{busy ? "যোগ হচ্ছে…" : "যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}

function Confirm({ title, body, danger, disabled, onClose, onConfirm }: { title: string; body: string; danger?: boolean; disabled?: boolean; onClose: () => void; onConfirm: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title={title} onClose={onClose}>
      <div className="alv-form">
        <p className="alv-body">{body}</p>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot">
          <button type="button" className="alv-btn" onClick={onClose}>বাতিল</button>
          <button type="button" className={`alv-btn ${danger ? "is-danger-solid" : "is-primary"}`} disabled={busy || disabled} onClick={async () => { setBusy(true); const message = await onConfirm(); setBusy(false); if (message) setError(message); }}>{busy ? "অপেক্ষা করো…" : "হ্যাঁ, মুছো"}</button>
        </div>
      </div>
    </Modal>
  );
}
