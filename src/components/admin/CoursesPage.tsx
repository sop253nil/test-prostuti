import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, GraduationCap, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminCourses, adminMoveCourse, adminRemoveCourse, adminSaveCourse } from "@/lib/admin.functions";
import { COURSE_THEME_BG, COURSE_THEMES, courseCardHtml, type AdminCourse } from "@/lib/courses";
import { bn } from "@/lib/study";

const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। কোর্সের নাম ও মূল শব্দ দেখে আবার চেষ্টা করো।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ঠিক আছে কিনা দেখো।",
};
const why = (r: string) => FAIL[r] ?? FAIL["unavailable"]!;
const BADGES = ["", "Popular", "New", "Hot", "Free"];
const ICONS = ["📘", "🎓", "🩺", "🏛️", "💬", "💼", "🌱", "📚", "🧮", "🔬", "🖥️", "🏆"];
type Dialog = { k: "form"; item?: AdminCourse } | { k: "del"; item: AdminCourse };

/** Admin → Courses: the cards shown in the homepage's "তোমার লক্ষ্য অনুযায়ী কোর্স বেছে নাও" section. */
export function CoursesPage() {
  const client = useQueryClient();
  const load = useServerFn(adminCourses);
  const save = useServerFn(adminSaveCourse);
  const move = useServerFn(adminMoveCourse);
  const remove = useServerFn(adminRemoveCourse);
  const q = useQuery({ queryKey: ["admin-courses"], queryFn: () => load() });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3000); return () => window.clearTimeout(t); }, [toast]);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-courses"] });
  const say = (text: string) => setToast({ text, id: Date.now() });
  const items = q.data?.ok ? q.data.items : [];
  const failed = q.isError || (q.data && !q.data.ok);

  return (
    <div className="qb ct crs">
      <p className="bnr-note">হোমপেজের কোর্স সেকশনের কার্ডগুলো এখান থেকে যোগ, এডিট, সাজানো বা লুকানো যায়। কার্ডে চাপলে ভিজিটর কোর্সের বিবরণ দেখতে পায়।</p>
      <div className="bnr-bar">
        <span className="bnr-count">{bn(items.length)}টি কোর্স · {bn(items.filter((c) => c.active).length)}টি দেখা যাচ্ছে</span>
        <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />কোর্স যোগ</button>
      </div>
      {failed ? (
        <p className="adm-note" role="status">{why(q.data && !q.data.ok ? q.data.reason : "unavailable")}</p>
      ) : q.isPending ? (
        <div className="qb-skel" aria-hidden="true"><i /><i /></div>
      ) : items.length === 0 ? (
        <div className="qb-empty"><span><GraduationCap size={30} aria-hidden="true" /></span><b>এখনও কোনো কোর্স নেই</b><small>কোর্স যোগ না করলে হোমপেজে ডিফল্ট কোর্সগুলো দেখাবে।</small><button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />কোর্স যোগ</button></div>
      ) : (
        <ol className="crs-list">
          {items.map((c, i) => (
            <li key={c.id} className={c.active ? "" : "is-off"}>
              <span className="crs-swatch" style={{ background: COURSE_THEME_BG[c.theme] }} aria-hidden="true"><i>{c.icon}</i></span>
              <div className="crs-info">
                <b>{c.title}</b>
                <small>{c.code}{c.label ? ` · ${c.label}` : ""}</small>
                <p>{c.description ? c.description.replace(/\s+/g, " ") : "বিবরণ নেই"}</p>
                <div className="bnr-meta"><span className={c.active ? "is-on" : ""}>{c.active ? "দেখা যাচ্ছে" : "লুকানো"}</span>{c.badge ? <span>{c.badge}</span> : null}</div>
              </div>
              <div className="bnr-act">
                <button type="button" aria-label="উপরে নাও" title="উপরে নাও" disabled={i === 0} onClick={async () => { const r = await move({ data: { id: c.id, dir: "up" } }); if (r.ok) void refresh(); else say(why(r.reason)); }}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" aria-label="নিচে নাও" title="নিচে নাও" disabled={i === items.length - 1} onClick={async () => { const r = await move({ data: { id: c.id, dir: "down" } }); if (r.ok) void refresh(); else say(why(r.reason)); }}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={c.active ? "লুকাও" : "দেখাও"} title={c.active ? "লুকাও" : "দেখাও"} onClick={async () => { const { id, createdAt: _c, sort: _s, ...rest } = c; const r = await save({ data: { ...rest, id, active: !c.active } }); if (r.ok) { say(c.active ? "হোমপেজ থেকে লুকানো হয়েছে" : "হোমপেজে দেখানো হচ্ছে"); void refresh(); } else say(why(r.reason)); }}>{c.active ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}</button>
                <button type="button" aria-label="এডিট" title="এডিট" onClick={() => setDialog({ k: "form", item: c })}><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" aria-label="মুছো" title="মুছো" className="is-del" onClick={() => setDialog({ k: "del", item: c })}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {dialog?.k === "form" ? <CourseDialog item={dialog.item} onClose={() => setDialog(null)} onDone={(t) => { setDialog(null); say(t); void refresh(); }} /> : null}
      {dialog?.k === "del" ? (
        <Modal title="কোর্স মুছবে?" onClose={() => setDialog(null)}>
          <div className="alv-confirm">
            <span className="alv-warn"><TriangleAlert size={26} aria-hidden="true" /></span>
            <p className="alv-body">“{dialog.item.title}” হোমপেজ থেকে স্থায়ীভাবে মুছে যাবে। শুধু লুকাতে চাইলে চোখের আইকন ব্যবহার করো।</p>
            <div className="alv-foot">
              <button type="button" className="alv-btn" onClick={() => setDialog(null)}>না</button>
              <button type="button" className="alv-btn is-danger" onClick={async () => { const r = await remove({ data: { id: dialog.item.id } }); setDialog(null); if (r.ok) { say("মুছে ফেলা হয়েছে"); void refresh(); } else say(why(r.reason)); }}>মুছে দাও</button>
            </div>
          </div>
        </Modal>
      ) : null}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function CourseDialog({ item, onClose, onDone }: { item?: AdminCourse | undefined; onClose: () => void; onDone: (t: string) => void }) {
  const save = useServerFn(adminSaveCourse);
  const [title, setTitle] = useState(item?.title ?? "");
  const [code, setCode] = useState(item?.code ?? "");
  const [mark, setMark] = useState(item?.mark ?? "");
  const [subtitle, setSubtitle] = useState(item?.subtitle ?? "");
  const [label, setLabel] = useState(item?.label ?? "");
  const [badge, setBadge] = useState(item?.badge ?? "");
  const [icon, setIcon] = useState(item?.icon ?? "📘");
  const [theme, setTheme] = useState(item?.theme ?? 1);
  const [description, setDescription] = useState(item?.description ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = courseCardHtml({ id: "preview", title: title || "কোর্সের নাম", code: code || "CODE", mark, subtitle, label, badge, icon: icon || "📘", theme, description: "" }, 0).replace(" rv", " rv in");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError("কোর্সের নাম লেখো।");
    if (!code.trim()) return setError("কার্ডের বড় লেখা (যেমন SSC) দাও।");
    setError(""); setBusy(true);
    try {
      const r = await save({ data: { ...(item ? { id: item.id } : {}), title, code, mark, subtitle, label, badge, icon, theme, description, active: item?.active ?? true } });
      if (r.ok) onDone(item ? "আপডেট হয়েছে" : "কোর্স যোগ হয়েছে"); else setError(why(r.reason));
    } finally { setBusy(false); }
  };

  return (
    <Modal title={item ? "কোর্স এডিট" : "নতুন কোর্স"} onClose={onClose} wide>
      <form className="alv-form" onSubmit={submit} noValidate>
        <div className="crs-prev" dangerouslySetInnerHTML={{ __html: preview }} aria-hidden="true" />
        <label className="alv-field"><span>কোর্সের নাম</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="যেমন: SSC Complete Preparation" /></label>
        <div className="bnr-two">
          <label className="alv-field"><span>কার্ডের বড় লেখা</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={24} placeholder="যেমন: SSC" /></label>
          <label className="alv-field"><span>নিচের ছোট লেখা</span><input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={60} placeholder="যেমন: Complete Preparation" /></label>
          <label className="alv-field"><span>ক্লাস / লেভেল</span><input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={50} placeholder="যেমন: Class 9–10" /></label>
          <label className="alv-field"><span>ব্যাকগ্রাউন্ড অক্ষর (ঐচ্ছিক)</span><input value={mark} onChange={(e) => setMark(e.target.value)} maxLength={3} placeholder="যেমন: S" /></label>
        </div>
        <div className="alv-field">
          <span>ব্যাজ</span>
          <div className="crs-chips">{BADGES.map((b) => <button key={b || "none"} type="button" className={badge === b ? "is-on" : ""} aria-pressed={badge === b} onClick={() => setBadge(b)}>{b || "কিছু না"}</button>)}</div>
        </div>
        <div className="alv-field">
          <span>আইকন</span>
          <div className="crs-chips is-icons">{ICONS.map((i) => <button key={i} type="button" className={icon === i ? "is-on" : ""} aria-pressed={icon === i} onClick={() => setIcon(i)}>{i}</button>)}<input value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={8} aria-label="নিজের ইমোজি" /></div>
        </div>
        <div className="alv-field">
          <span>রং</span>
          <div className="crs-themes">{COURSE_THEMES.map((t) => <button key={t} type="button" aria-label={`রং ${t}`} aria-pressed={theme === t} className={theme === t ? "is-on" : ""} style={{ background: COURSE_THEME_BG[t] }} onClick={() => setTheme(t)} />)}</div>
        </div>
        <label className="alv-field"><span>কোর্সের বিবরণ (কার্ডে চাপলে দেখাবে)</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} rows={7} placeholder={"কোর্সে কী কী থাকবে লেখো। নতুন লাইনে লিখলে আলাদা লাইনে দেখাবে।\n• বিষয়ভিত্তিক অনুশীলন\n• মডেল টেস্ট"} /></label>
        <p className="au-error alv-error" role="alert">{error}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose} disabled={busy}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{item ? "সেভ করো" : "যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}
