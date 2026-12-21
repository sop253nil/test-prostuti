import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_SETTINGS, profileQuery, settingsQuery, type AppSettings } from "@/components/dashboard/data";
import { useSignOut } from "@/components/dashboard/useSignOut";
import { setTheme, THEME_EVENT, themeChoice, type ThemeChoice } from "@/components/prostuti/theme";
import { supabase } from "@/integrations/supabase/client";
import { isAcceptablePassword, passwordScore, phoneToEmail } from "@/lib/account";
import { changePassword, deleteAccount } from "@/lib/account.functions";
import { setLang, setTextSize, useLang, useTextSize, type Lang, type TextSize } from "@/lib/prefs";
import { useT } from "./i18n";
import { Chevron, MoreView, Sheet, SheetIcon, showToast, tile } from "./ui";

const Tile = ({ c1, c2, children }: { c1: string; c2: string; children: ReactNode }) => (
  <span className="mp-si" style={tile(c1, c2)}><svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg></span>
);

const Text = ({ title, note }: { title: string; note: string }) => (
  <div className="mp-st"><b>{title}</b><small>{note}</small></div>
);

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  return (
    <div className="mp-seg" role="group" aria-label={label} style={{ "--k": index, "--n": options.length } as CSSProperties}>
      <i />
      {options.map((option) => (
        <button key={option.value} type="button" className={option.value === value ? "mp-on" : undefined} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

type Toggle = "remind" | "streak_alert" | "social" | "quiet" | "show_name";
type Clock = "remind_time" | "quiet_from" | "quiet_to";

export function SettingsPage({ user }: { user: User }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const lang = useLang();
  const textSize = useTextSize();
  const { data: profile } = useQuery(profileQuery(user.id));
  const { data: settings = DEFAULT_SETTINGS } = useQuery(settingsQuery(user.id));
  const [theme, setThemeState] = useState<ThemeChoice>(() => themeChoice());
  const [sheet, setSheet] = useState<"password" | "logout" | "delete" | null>(null);
  const [opened, setOpened] = useState(0);

  useEffect(() => {
    const sync = () => setThemeState(themeChoice());
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  /** Saves one setting for the student; the switch moves at once and moves back if the save fails. */
  const update = async (patch: Partial<AppSettings>) => {
    const key = settingsQuery(user.id).queryKey;
    const before = queryClient.getQueryData(key) ?? DEFAULT_SETTINGS;
    const next = { ...before, ...patch };
    queryClient.setQueryData(key, next);
    const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, ...next, updated_at: new Date().toISOString() });
    if (error) {
      queryClient.setQueryData(key, before);
      showToast(t("সেটিংস সংরক্ষণ করা যায়নি"));
      return false;
    }
    return true;
  };
  const flip = async (key: Toggle, title: string) => {
    const on = !settings[key];
    if (await update({ [key]: on })) showToast(`${t(title)} — ${t(on ? "চালু" : "বন্ধ")}`);
  };
  const toggle = (name: Toggle, title: string) => (
    <button type="button" className={`mp-sw${settings[name] ? " mp-on" : ""}`} role="switch" aria-checked={settings[name]} aria-label={t(title)} onClick={() => void flip(name, title)} />
  );
  const time = (name: Clock, id: string, label: string) => (
    <div key={id} style={{ flex: 1 }}>
      <label htmlFor={id}>{t(label)}</label>
      <div className="mp-inp">
        <input type="time" id={id} value={settings[name]} onChange={(event) => event.target.value && void update({ [name]: event.target.value })} />
      </div>
    </div>
  );
  const open = (name: "password" | "logout" | "delete") => {
    setOpened((current) => current + 1);
    setSheet(name);
  };
  const close = () => setSheet(null);

  return (
    <MoreView title="অ্যাপ সেটিংস">
      <div className="mp-gh">{t("চেহারা ও ভাষা")}</div>
      <div className="mp-card mp-sg">
        <div className="mp-srow">
          <Tile c1="#6c7bff" c2="#3d4be0"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 0 0 18z" fill="#fff" /></Tile>
          <Text title={t("থিম")} note={t("অ্যাপের রঙের ধরন")} />
          <div className="mp-sctl">
            <Seg<ThemeChoice>
              label={t("থিম")}
              value={theme}
              onChange={setTheme}
              options={[{ value: "light", label: t("লাইট") }, { value: "dark", label: t("ডার্ক") }, { value: "auto", label: t("অটো") }]}
            />
          </div>
        </div>
        <div className="mp-srow">
          <Tile c1="#ff9f43" c2="#ee7a10"><path d="M3.5 19 8.5 6l5 13M5.2 15h6.6M15 19l3-8 3 8M16 17h4" /></Tile>
          <Text title={t("লেখার সাইজ")} note={t("বাংলা পড়তে আরাম লাগে এমন সাইজ বেছে নাও")} />
          <div className="mp-sctl">
            <Seg<TextSize>
              label={t("লেখার সাইজ")}
              value={textSize}
              onChange={setTextSize}
              options={[{ value: "s", label: t("ছোট") }, { value: "m", label: t("মাঝারি") }, { value: "l", label: t("বড়") }]}
            />
          </div>
          <div className="mp-sctl"><div className="mp-pv">{t("এই লেখাটি দেখে সাইজ ঠিক করো")}</div></div>
        </div>
        <div className="mp-srow">
          <Tile c1="#13b5dc" c2="#0788ae"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></Tile>
          <Text title={t("ভাষা")} note={t("অ্যাপের ভাষা")} />
          <div className="mp-sctl">
            <Seg<Lang> label={t("ভাষা")} value={lang} onChange={setLang} options={[{ value: "bn", label: "বাংলা" }, { value: "en", label: "English" }]} />
          </div>
        </div>
      </div>

      <div className="mp-gh">{t("নোটিফিকেশন")}</div>
      <div className="mp-card mp-sg">
        <div className="mp-srow">
          <Tile c1="#ff5c8a" c2="#e8265c"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" /><path d="M10 20a2.2 2.2 0 0 0 4 0" /></Tile>
          <Text title={t("রোজকার পড়ার রিমাইন্ডার")} note={t("প্রতিদিন নির্দিষ্ট সময়ে মনে করিয়ে দেবে")} />
          {toggle("remind", "রোজকার পড়ার রিমাইন্ডার")}
          <div className={`mp-sub${settings.remind ? " mp-on" : ""}`} inert={!settings.remind}>
            <div><div className="mp-subi">{time("remind_time", "mp-remind", "রিমাইন্ডারের সময়")}</div></div>
          </div>
        </div>
        <div className="mp-srow">
          <Tile c1="#ff8a3d" c2="#e5541a"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" /></Tile>
          <Text title={t("স্ট্রিক ভাঙার সতর্কতা")} note={t("স্ট্রিক হারানোর আগে জানিয়ে দেবে")} />
          {toggle("streak_alert", "স্ট্রিক ভাঙার সতর্কতা")}
        </div>
        <div className="mp-srow">
          <Tile c1="#f5b81c" c2="#d08a00"><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M5 5h3v3a3 3 0 0 1-3-3zM19 5h-3v3a3 3 0 0 0 3-3zM12 13v4M8 20h8" /></Tile>
          <Text title={t("লিডারবোর্ড ও চ্যালেঞ্জ")} note={t("নতুন মডেল টেস্ট, চ্যালেঞ্জ ও র‍্যাংকের খবর")} />
          {toggle("social", "লিডারবোর্ড ও চ্যালেঞ্জ")}
        </div>
        <div className="mp-srow">
          <Tile c1="#7a5cf0" c2="#5233d0"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Tile>
          <Text title={t("নীরব সময়")} note={t("এই সময়ে কোনো নোটিফিকেশন আসবে না")} />
          {toggle("quiet", "নীরব সময়")}
          <div className={`mp-sub${settings.quiet ? " mp-on" : ""}`} inert={!settings.quiet}>
            <div><div className="mp-subi">{time("quiet_from", "mp-quiet-from", "শুরু")}{time("quiet_to", "mp-quiet-to", "শেষ")}</div></div>
          </div>
        </div>
      </div>

      <div className="mp-gh">{t("অ্যাকাউন্ট")}</div>
      <div className="mp-card mp-sg">
        <button type="button" className="mp-arow" style={{ borderTop: 0 }} onClick={() => open("password")}>
          <Tile c1="#18c0a0" c2="#0a9a82"><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M16 7l3 3" /></Tile>
          <Text title={t("পাসওয়ার্ড পরিবর্তন")} note={t("নিরাপত্তার জন্য নিয়মিত বদলাও")} />
          <Chevron />
        </button>
        <div className="mp-srow">
          <Tile c1="#3b8bff" c2="#1f5fe0"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Tile>
          <Text title={t("লিডারবোর্ডে নাম দেখাও")} note={t("বন্ধ করলে অন্যরা তোমার নাম দেখবে না")} />
          {toggle("show_name", "লিডারবোর্ডে নাম দেখাও")}
        </div>
        <button type="button" className="mp-arow" onClick={() => open("logout")}>
          <Tile c1="#6b7d90" c2="#47586b"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Tile>
          <Text title={t("লগআউট")} note={t("এই ডিভাইস থেকে বের হও")} />
          <Chevron />
        </button>
      </div>
      <button type="button" className="mp-dng" onClick={() => open("delete")}>
        <Tile c1="#ff6b70" c2="#e5484d"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Tile>
        <Text title={t("অ্যাকাউন্ট মুছে ফেলো")} note={t("সব তথ্য স্থায়ীভাবে মুছে যাবে")} />
        <Chevron />
      </button>

      <Sheet open={sheet === "password"} onClose={close} label={t("পাসওয়ার্ড পরিবর্তন")}>
        <PasswordSheet key={opened} phone={profile?.phone ?? null} onClose={close} />
      </Sheet>
      <Sheet open={sheet === "logout"} onClose={close} label={t("লগআউট করবে?")}>
        <SheetIcon c1="#6b7d90" c2="#47586b"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></SheetIcon>
        <h3 className="mp-sh">{t("লগআউট করবে?")}</h3>
        <p className="mp-shp">{t("আবার লগইন করলেই তোমার অগ্রগতি ফিরে পাবে।")}</p>
        <div className="mp-sb">
          <button type="button" className="mp-b1" onClick={close}>{t("বাতিল")}</button>
          <button type="button" className="mp-b2" onClick={() => void signOut()}>{t("লগআউট")}</button>
        </div>
      </Sheet>
      <Sheet open={sheet === "delete"} onClose={close} label={t("অ্যাকাউন্ট মুছে ফেলবে?")}>
        <DeleteSheet key={opened} onClose={close} />
      </Sheet>
    </MoreView>
  );
}

function PasswordField({ id, label, autoComplete, value, error, shake, onChange }: { id: string; label: string; autoComplete: string; value: string; error: string; shake: number; onChange: (value: string) => void }) {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  return (
    <div className="mp-fld">
      <label htmlFor={id} style={{ marginBottom: 8 }}>{label}</label>
      <div key={shake} className={`mp-inp${error ? " mp-bad" : ""}`}>
        <input id={id} type={shown ? "text" : "password"} autoComplete={autoComplete} maxLength={72} value={value} onChange={(event) => onChange(event.target.value)} />
        <button type="button" className="mp-eye" aria-label={`${label} — ${t("দেখাও")}`} aria-pressed={shown} onClick={() => setShown((current) => !current)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
        </button>
      </div>
      <small className="mp-err">{error}</small>
    </div>
  );
}

const STRENGTH = ["কমপক্ষে ৮ অক্ষর, সংখ্যা ও অক্ষর মিলিয়ে", "দুর্বল", "মোটামুটি", "ভালো", "শক্তিশালী"];

function PasswordSheet({ phone, onClose }: { phone: string | null; onClose: () => void }) {
  const { t } = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState({ current: "", next: "", repeat: "" });
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const change = useServerFn(changePassword);
  const score = passwordScore(next);
  const icon = (
    <SheetIcon c1="#18c0a0" c2="#0a9a82"><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M16 7l3 3" /></SheetIcon>
  );

  if (!phone) {
    return (
      <>
        {icon}
        <h3 className="mp-sh">{t("পাসওয়ার্ড পরিবর্তন")}</h3>
        <p className="mp-shp">{t("তুমি Google বা Apple দিয়ে লগ ইন করো, তাই এই অ্যাকাউন্টে আলাদা পাসওয়ার্ড নেই।")}</p>
        <div className="mp-sb"><button type="button" className="mp-b1" onClick={onClose}>{t("বন্ধ করো")}</button></div>
      </>
    );
  }

  const fail = (found: Partial<typeof errors>) => {
    setErrors({ current: "", next: "", repeat: "", ...found });
    setShake((value) => value + 1);
  };
  const submit = async () => {
    const found = {
      current: current ? "" : "বর্তমান পাসওয়ার্ড দাও",
      next: !isAcceptablePassword(next)
        ? "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে ও সংখ্যা-অক্ষর দুটোই থাকতে হবে"
        : next === current
          ? "নতুন পাসওয়ার্ড আগেরটির মতো হতে পারবে না"
          : "",
      repeat: repeat === next ? "" : "পাসওয়ার্ড দুটি মিলছে না",
    };
    if (found.current || found.next || found.repeat) return fail(found);
    setBusy(true);
    try {
      const result = await change({ data: { current, next } });
      if (!result.ok) {
        if (result.reason === "wrong") return fail({ current: "বর্তমান পাসওয়ার্ড ঠিক নয়" });
        return fail({ next: result.reason === "weak" ? "এই পাসওয়ার্ডটি সহজে অনুমান করা যায়, অন্য একটি দাও" : "পাসওয়ার্ড বদলানো যায়নি, আবার চেষ্টা করো" });
      }
      // A new password can end older sessions, so this device signs in again with it and stays in.
      await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password: next });
      onClose();
      showToast(t("পাসওয়ার্ড বদলানো হয়েছে"));
    } catch {
      fail({ next: "পাসওয়ার্ড বদলানো যায়নি, আবার চেষ্টা করো" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {icon}
      <h3 className="mp-sh">{t("পাসওয়ার্ড পরিবর্তন")}</h3>
      <PasswordField id="mp-p0" label={t("বর্তমান পাসওয়ার্ড")} autoComplete="current-password" value={current} error={t(errors.current)} shake={shake} onChange={setCurrent} />
      <PasswordField id="mp-p1" label={t("নতুন পাসওয়ার্ড")} autoComplete="new-password" value={next} error={t(errors.next)} shake={shake} onChange={setNext} />
      <div className={`mp-str${score ? ` mp-s${score}` : ""}`}><i /><i /><i /><i /></div>
      <small className="mp-hint2">{t(STRENGTH[score] ?? "")}</small>
      <PasswordField id="mp-p2" label={t("নতুন পাসওয়ার্ড আবার লেখো")} autoComplete="new-password" value={repeat} error={t(errors.repeat)} shake={shake} onChange={setRepeat} />
      <div className="mp-sb">
        <button type="button" className="mp-b1" onClick={onClose}>{t("বাতিল")}</button>
        <button type="submit" className="mp-b2" disabled={busy}>{t("পরিবর্তন করো")}</button>
      </div>
    </form>
  );
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteAccount);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const word = t("মুছে ফেলো");

  const confirm = async () => {
    setBusy(true);
    try {
      const result = await remove();
      if (!result.ok) throw new Error("not deleted");
      // The account no longer exists, so only this device's session is cleared.
      await supabase.auth.signOut({ scope: "local" });
      await navigate({ to: "/", replace: true });
      await queryClient.cancelQueries();
      queryClient.clear();
    } catch {
      setBusy(false);
      showToast(t("অ্যাকাউন্ট মুছে ফেলা যায়নি, আবার চেষ্টা করো"));
    }
  };

  return (
    <>
      <SheetIcon c1="#ff6b70" c2="#e5484d"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></SheetIcon>
      <h3 className="mp-sh">{t("অ্যাকাউন্ট মুছে ফেলবে?")}</h3>
      <p className="mp-shp">{t("এটি স্থায়ী। তোমার প্রোফাইল, অগ্রগতি, ব্যাজ ও র‍্যাংক চিরতরে মুছে যাবে।")}</p>
      <p className="mp-shp" style={{ marginBottom: 8 }}>
        {t("নিশ্চিত করতে নিচের বক্সে লেখো:")} <b style={{ color: "var(--bad)" }}>{word}</b>
      </p>
      <div className="mp-inp">
        <input aria-label={word} autoComplete="off" placeholder={word} value={typed} onChange={(event) => setTyped(event.target.value)} />
      </div>
      <div className="mp-sb">
        <button type="button" className="mp-b1" onClick={onClose}>{t("বাতিল")}</button>
        <button type="button" className="mp-b2 mp-red" disabled={busy || typed.trim() !== word} onClick={() => void confirm()}>{t("চিরতরে মুছে ফেলো")}</button>
      </div>
    </>
  );
}
