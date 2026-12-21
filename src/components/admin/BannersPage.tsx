import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Eye, Home, EyeOff, Image as ImageIcon, ImagePlus, Megaphone, Pencil, Plus, Timer, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminBanners, adminBannerTicket, adminRemoveBanner, adminSaveBanner } from "@/lib/admin.functions";
import { BANNER_IMAGE_TYPES, BANNER_MAX_BYTES, BANNER_SIZE, bannerUrl, fitImage, POPUP_DEFAULTS, POPUP_MAX_WIDTH, popupsPerDay, type AdminBanner, type BannerKind } from "@/lib/banners";
import { supabase } from "@/integrations/supabase/client";
import { bn } from "@/lib/study";

const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। শিরোনাম ও ছবি দেখে আবার চেষ্টা করো।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY ও banners স্টোরেজ ঠিক আছে কিনা দেখো।",
};
const why = (r: string) => FAIL[r] ?? FAIL["unavailable"]!;
type Dialog = { k: "form"; item?: AdminBanner } | { k: "del"; item: AdminBanner };

/** Content management → Student Dashboard Banner and Popup. */
export function BannersPage({ kind }: { kind: BannerKind }) {
  const client = useQueryClient();
  const load = useServerFn(adminBanners);
  const save = useServerFn(adminSaveBanner);
  const remove = useServerFn(adminRemoveBanner);
  const q = useQuery({ queryKey: ["admin-banners"], queryFn: () => load() });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3000); return () => window.clearTimeout(t); }, [toast]);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-banners"] });
  const say = (text: string) => setToast({ text, id: Date.now() });
  const items = (q.data?.ok ? q.data.items : []).filter((b) => b.kind === kind);
  const failed = q.isError || (q.data && !q.data.ok);
  const popup = kind === "popup";
  const home = kind === "home";
  const noun = popup ? "পপআপ" : home ? "হোমপেজ ব্যানার" : "ব্যানার";

  return (
    <div className="qb ct bnr">
      <p className="bnr-note">
        {home
          ? `হোমপেজে কোর্স সেকশনের উপরে ব্যানারগুলো অটো স্লাইড হবে (পিসি ${bn(BANNER_SIZE.desktop.w)}×${bn(BANNER_SIZE.desktop.h)}, ফোন ${bn(BANNER_SIZE.mobile.w)}×${bn(BANNER_SIZE.mobile.h)})। ব্যানারে চাপলে ভিজিটর বিবরণ ও অতিরিক্ত বড় ছবি দেখবে।`
          : popup
          ? "ড্যাশবোর্ড খুললে স্টুডেন্টের সামনে অটো পপআপ আসবে। কত সেকেন্ড থাকবে ও কত ঘণ্টা পর পর আসবে এখান থেকেই ঠিক করো। স্টুডেন্ট চাইলে ক্রস চেপে আগেই বন্ধ করতে পারবে।"
          : `ড্যাশবোর্ডের উপরের ব্যানার এরিয়ায় ব্যানারগুলো অটো স্লাইড হবে। পিসির ছবি ${bn(BANNER_SIZE.desktop.w)}×${bn(BANNER_SIZE.desktop.h)} ও ফোনের ছবি ${bn(BANNER_SIZE.mobile.w)}×${bn(BANNER_SIZE.mobile.h)} মাপে নিজে থেকেই কেটে বসবে। ব্যানারে চাপলে স্টুডেন্ট বিবরণ দেখবে।`}
      </p>
      <div className="bnr-bar">
        <span className="bnr-count">{bn(items.length)}টি {noun} · {bn(items.filter((b) => b.active).length)}টি চালু</span>
        <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />{popup ? "পপআপ যোগ" : "ব্যানার যোগ"}</button>
      </div>
      {failed ? (
        <p className="adm-note" role="status">{why(q.data && !q.data.ok ? q.data.reason : "unavailable")}</p>
      ) : q.isPending ? (
        <div className="qb-skel" aria-hidden="true"><i /><i /></div>
      ) : items.length === 0 ? (
        <div className="qb-empty">
          <span><ImagePlus size={30} aria-hidden="true" /></span>
          <b>{popup ? "এখনও কোনো পপআপ নেই" : home ? "হোমপেজে এখনও কোনো ব্যানার নেই" : "এখনও কোনো ব্যানার নেই"}</b>
          <small>{popup ? "পপআপ যোগ করলে স্টুডেন্টের ড্যাশবোর্ডে নির্দিষ্ট সময় পর পর আসবে।" : home ? "প্রথম ব্যানারটি যোগ করলে হোমপেজে কোর্সের উপরে দেখাবে।" : "প্রথম ব্যানারটি যোগ করলে স্টুডেন্ট ড্যাশবোর্ডের উপরে দেখাবে।"}</small>
          <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />{popup ? "পপআপ যোগ" : "ব্যানার যোগ"}</button>
        </div>
      ) : (
        <ol className="bnr-list">
          {items.map((b) => (
            <li key={b.id} className={b.active ? "" : "is-off"}>
              <div className="bnr-pic"><img src={bannerUrl(b.desktopPath)} alt="" loading="lazy" />{b.mobilePath ? <img className="bnr-mob" src={bannerUrl(b.mobilePath)} alt="" loading="lazy" /> : null}</div>
              <div className="bnr-info">
                <b>{b.title || (popup ? "পপআপ" : "ব্যানার")}</b>
                {b.description ? <p>{b.description}</p> : <small>বিবরণ নেই</small>}
                <div className="bnr-meta">
                  <span className={b.active ? "is-on" : ""}>{b.active ? "চালু" : "বন্ধ"}</span>
                  {popup ? <span><Timer size={13} aria-hidden="true" />{bn(b.seconds)} সেকেন্ড · প্রতি {bn(b.gapHours)} ঘণ্টা পর পর (দিনে {bn(popupsPerDay(b.gapHours))} বার)</span> : <span>{b.mobilePath ? "ফোনের আলাদা ছবি আছে" : "ফোনেও একই ছবি"}{home && b.detailPath ? " · বিস্তারিত ছবি আছে" : ""}</span>}
                </div>
              </div>
              <div className="bnr-act">
                <button type="button" aria-label={b.active ? "বন্ধ করো" : "চালু করো"} title={b.active ? "বন্ধ করো" : "চালু করো"} onClick={async () => { const r = await save({ data: { id: b.id, kind: b.kind, title: b.title, description: b.description, active: !b.active, seconds: b.seconds, gapHours: b.gapHours } }); if (r.ok) { say(b.active ? "বন্ধ করা হয়েছে" : "চালু করা হয়েছে"); void refresh(); } else say(why(r.reason)); }}>{b.active ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}</button>
                <button type="button" aria-label="এডিট" title="এডিট" onClick={() => setDialog({ k: "form", item: b })}><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" aria-label="মুছো" title="মুছো" className="is-del" onClick={() => setDialog({ k: "del", item: b })}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {dialog?.k === "form" ? <BannerDialog kind={kind} item={dialog.item} onClose={() => setDialog(null)} onDone={(t) => { setDialog(null); say(t); void refresh(); }} /> : null}
      {dialog?.k === "del" ? (
        <Modal title={popup ? "পপআপ মুছবে?" : "ব্যানার মুছবে?"} onClose={() => setDialog(null)}>
          <div className="alv-confirm">
            <span className="alv-warn"><TriangleAlert size={26} aria-hidden="true" /></span>
            <p className="alv-body">“{dialog.item.title || (popup ? "পপআপ" : "ব্যানার")}” ও এর ছবি স্থায়ীভাবে মুছে যাবে।</p>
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

type Pic = { blob: Blob; preview: string } | null;

function Picker({ label, hint, current, picked, onPick, onClear, ratio }: { label: string; hint: string; current: string; picked: Pic; onPick: (f: File) => void; onClear?: (() => void) | undefined; ratio: string }) {
  const input = useRef<HTMLInputElement>(null);
  const src = picked?.preview ?? (current ? bannerUrl(current) : "");
  return (
    <div className="bnr-pick">
      <span className="alv-label">{label}</span>
      <button type="button" className="bnr-drop" style={{ aspectRatio: ratio }} onClick={() => input.current?.click()}>
        {src ? <img src={src} alt="" /> : <span><ImagePlus size={26} aria-hidden="true" /><b>ছবি বাছাই করো</b></span>}
      </button>
      <div className="bnr-pick-foot"><small>{hint}</small>{onClear && (src) ? <button type="button" onClick={onClear}>সরাও</button> : null}</div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
    </div>
  );
}

function BannerDialog({ kind, item, onClose, onDone }: { kind: BannerKind; item?: AdminBanner | undefined; onClose: () => void; onDone: (t: string) => void }) {
  const popup = kind === "popup";
  const ticket = useServerFn(adminBannerTicket);
  const save = useServerFn(adminSaveBanner);
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [seconds, setSeconds] = useState(String(item?.seconds ?? POPUP_DEFAULTS.seconds));
  const [gap, setGap] = useState(String(item?.gapHours ?? POPUP_DEFAULTS.gapHours));
  const [desk, setDesk] = useState<Pic>(null);
  const [mob, setMob] = useState<Pic>(null);
  const [det, setDet] = useState<Pic>(null);
  const [dropDet, setDropDet] = useState(false);
  const home = kind === "home";
  const [dropMob, setDropMob] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => () => { if (desk) URL.revokeObjectURL(desk.preview); }, [desk]);
  useEffect(() => () => { if (mob) URL.revokeObjectURL(mob.preview); }, [mob]);
  useEffect(() => () => { if (det) URL.revokeObjectURL(det.preview); }, [det]);

  const choose = async (f: File, which: "desk" | "mob" | "det") => {
    if (!(f.type in BANNER_IMAGE_TYPES)) return setError("শুধু PNG, JPG বা WebP ছবি দেওয়া যাবে।");
    if (f.size > 15 * 1024 * 1024) return setError("ছবি অনেক বড়। ১৫ MB এর কম ছবি দাও।");
    try {
      const size = which === "det" ? { w: 1200, h: 0 } : which === "desk" ? (popup ? { w: POPUP_MAX_WIDTH, h: 0 } : BANNER_SIZE.desktop) : BANNER_SIZE.mobile;
      const blob = await fitImage(f, size.w, size.h);
      if (blob.size > BANNER_MAX_BYTES) return setError("ছবির সাইজ বেশি। ছোট ছবি দাও।");
      setError("");
      const pic = { blob, preview: URL.createObjectURL(blob) };
      if (which === "desk") setDesk(pic); else if (which === "det") { setDet(pic); setDropDet(false); } else { setMob(pic); setDropMob(false); }
    } catch {
      setError("ছবিটি পড়া যায়নি। অন্য ছবি দিয়ে চেষ্টা করো।");
    }
  };
  const upload = async (pic: Blob) => {
    const t = await ticket({ data: { kind, type: "image/jpeg", size: pic.size } });
    if (!t.ok) throw new Error(why(t.reason));
    const up = await supabase.storage.from("banners").uploadToSignedUrl(t.path, t.token, pic, { contentType: "image/jpeg" });
    if (up.error) throw new Error("ছবি আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।");
    return t.path;
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!popup && title.trim().length < 2) return setError("ব্যানারের শিরোনাম লেখো।");
    if (!desk && !item) return setError("ছবি বাছাই করো।");
    const s = Number(seconds), g = Number(gap);
    if (popup && (!Number.isInteger(s) || s < 3 || s > 30)) return setError("সময় ৩ থেকে ৩০ সেকেন্ডের মধ্যে দাও।");
    if (popup && (!Number.isInteger(g) || g < 1 || g > 24)) return setError("ঘণ্টা ১ থেকে ২৪ এর মধ্যে দাও।");
    setError("");
    try {
      setBusy("ছবি আপলোড হচ্ছে…");
      const desktopPath = desk ? await upload(desk.blob) : undefined;
      const mobilePath = mob && !popup ? await upload(mob.blob) : undefined;
      const detailPath = det && home ? await upload(det.blob) : undefined;
      setBusy("সেভ হচ্ছে…");
      const r = await save({ data: { ...(item ? { id: item.id } : {}), kind, title, description, active: item?.active ?? true, seconds: popup ? s : POPUP_DEFAULTS.seconds, gapHours: popup ? g : POPUP_DEFAULTS.gapHours, ...(desktopPath ? { desktopPath } : {}), ...(mobilePath ? { mobilePath } : {}), ...(detailPath ? { detailPath } : {}), clearMobile: dropMob, clearDetail: dropDet } });
      if (r.ok) onDone(item ? "আপডেট হয়েছে" : "যোগ হয়েছে"); else setError(why(r.reason));
    } catch (err) {
      setError(err instanceof Error ? err.message : why("unavailable"));
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title={`${item ? "এডিট" : "নতুন"} · ${popup ? "পপআপ" : home ? "হোমপেজ ব্যানার" : "ব্যানার"}`} onClose={onClose} wide>
      <form className="alv-form" onSubmit={submit} noValidate>
        <Picker label={popup ? "পপআপের ছবি" : `পিসির ছবি (${bn(BANNER_SIZE.desktop.w)}×${bn(BANNER_SIZE.desktop.h)})`} hint={popup ? `সর্বোচ্চ ${bn(POPUP_MAX_WIDTH)}px চওড়া, অনুপাত ঠিক থাকবে` : "যেকোনো মাপের ছবি দাও, মাঝখান থেকে কেটে বসবে"} current={item?.desktopPath ?? ""} picked={desk} onPick={(f) => void choose(f, "desk")} ratio={popup ? "16/9" : `${BANNER_SIZE.desktop.w}/${BANNER_SIZE.desktop.h}`} />
        {!popup ? <Picker label={`ফোনের ছবি (${bn(BANNER_SIZE.mobile.w)}×${bn(BANNER_SIZE.mobile.h)}) — ঐচ্ছিক`} hint="না দিলে পিসির ছবিই ফোনে দেখাবে" current={dropMob ? "" : item?.mobilePath ?? ""} picked={mob} onPick={(f) => void choose(f, "mob")} onClear={() => { setMob(null); setDropMob(true); }} ratio={`${BANNER_SIZE.mobile.w}/${BANNER_SIZE.mobile.h}`} /> : null}
        {home ? <Picker label="বিস্তারিত ছবি (ঐচ্ছিক) — ব্যানারে চাপলে বড় করে দেখাবে" hint="যেকোনো মাপের ছবি, সর্বোচ্চ ১২০০px চওড়া" current={dropDet ? "" : item?.detailPath ?? ""} picked={det} onPick={(f) => void choose(f, "det")} onClear={() => { setDet(null); setDropDet(true); }} ratio="16/9" /> : null}
        <label className="alv-field"><span>শিরোনাম{popup ? " (ঐচ্ছিক)" : ""}</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={popup ? "যেমন: নতুন অফার" : "যেমন: SSC মডেল টেস্ট শুরু"} /></label>
        <label className="alv-field"><span>বিবরণ (ঐচ্ছিক)</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1500} rows={4} placeholder={popup ? "পপআপে ছবির নিচে দেখাবে" : home ? "ব্যানারে চাপলে ভিজিটর এই বিবরণ দেখবে (অফার, তারিখ, শর্ত ইত্যাদি)" : "ব্যানারে চাপলে স্টুডেন্ট এই বিবরণ দেখবে"} /></label>
        {popup ? (
          <div className="bnr-two">
            <label className="alv-field"><span>কত সেকেন্ড থাকবে</span><input type="number" inputMode="numeric" min={3} max={30} value={seconds} onChange={(e) => setSeconds(e.target.value)} /></label>
            <label className="alv-field"><span>কত ঘণ্টা পর পর আসবে</span><input type="number" inputMode="numeric" min={1} max={24} value={gap} onChange={(e) => setGap(e.target.value)} /></label>
            <p className="bnr-hint">{Number.isInteger(Number(gap)) && Number(gap) >= 1 && Number(gap) <= 24 ? `প্রতি ${bn(Number(gap))} ঘণ্টা পর পর — ২৪ ঘণ্টায় সর্বোচ্চ ${bn(popupsPerDay(Number(gap)))} বার।` : ""} স্টুডেন্ট ক্রস চাপলে সাথে সাথে বন্ধ হবে।</p>
          </div>
        ) : null}
        <p className="au-error alv-error" role="alert">{error}</p>
        {busy ? <p className="bnr-busy" role="status">{busy}</p> : null}
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose} disabled={Boolean(busy)}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={Boolean(busy)}>{item ? "সেভ করো" : "যোগ করো"}</button></div>
      </form>
    </Modal>
  );
}

type Tab = "banner" | "popup" | "home";
const TABS: { id: Tab; label: string; icon: typeof ImageIcon }[] = [
  { id: "banner", label: "Dashboard Banner", icon: ImageIcon },
  { id: "popup", label: "Dashboard Popup", icon: Megaphone },
  { id: "home", label: "Homepage Banner", icon: Home },
];

/** Admin → Content Management: the Student Dashboard banner and popup. */
export function ContentManagementPage() {
  const [tab, setTab] = useState<Tab>("banner");
  return (
    <div className="ctm">
      <div className="ctm-tabs" role="tablist" aria-label="কনটেন্ট ম্যানেজমেন্ট">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}><Icon size={17} aria-hidden="true" />{label}</button>
        ))}
      </div>
      <BannersPage key={tab} kind={tab} />
    </div>
  );
}
