import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { photoQuery, profileQuery } from "@/components/dashboard/data";
import { normalizePhone, profileCompleteness, type LevelValue } from "@/lib/account";
import { groupLevels } from "@/lib/levels";
import { useLevels } from "@/lib/levels.query";
import { savePersonalInfo } from "@/lib/account.functions";
import { useT } from "./i18n";
import { MoreView, showToast } from "./ui";

type Field = "name" | "level" | "institution" | "phone";
type Photo = { kind: "saved" } | { kind: "none" } | { kind: "new"; dataUrl: string };

const FieldIcon = ({ children }: { children: ReactNode }) => (
  <span className="mp-fi"><svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg></span>
);

/** Square 320px JPEG of the picked image, cropped from its centre. */
function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      canvas.getContext("2d")?.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 320, 320);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable image"));
    };
    image.src = url;
  });
}

/** Counts the shown percentage up or down to its new value. */
function useCountUp(target: number) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setShown(target);
      return;
    }
    const start = from.current;
    let frame = 0;
    let began: number | null = null;
    const step = (now: number) => {
      began ??= now;
      const progress = Math.min((now - began) / 700, 1);
      const value = Math.round(start + (target - start) * progress);
      from.current = value;
      setShown(value);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export function PersonalPage({ user }: { user: User }) {
  const { t, num, lang } = useT();
  const queryClient = useQueryClient();
  const save = useServerFn(savePersonalInfo);
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const { data: savedPhotoUrl } = useQuery(photoQuery(user.id, profile?.photo_updated_at));
  const hasPhone = Boolean(profile?.phone);
  const { all: allLevels } = useLevels();
  const saved: Record<Field, string> = {
    name: profile?.full_name ?? "",
    level: profile?.level ?? "",
    institution: profile?.institution ?? "",
    phone: profile?.phone ?? "",
  };

  const [values, setValues] = useState(saved);
  const [photo, setPhoto] = useState<Photo>({ kind: profile?.photo_updated_at ? "saved" : "none" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [shake, setShake] = useState(0);
  const [pop, setPop] = useState(0);
  const [status, setStatus] = useState<"idle" | "load" | "done">("idle");
  const file = useRef<HTMLInputElement>(null);
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | HTMLSelectElement | null>>>({});

  const photoUrl = photo.kind === "new" ? photo.dataUrl : photo.kind === "saved" ? (savedPhotoUrl ?? null) : null;
  const hasPhoto = photo.kind !== "none";
  const { missing, percent } = profileCompleteness({ ...values, photo: hasPhoto }, hasPhone);
  const shownPercent = useCountUp(percent);
  const name = values.name.trim();

  const change = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };
  const tag = (field: Field) => {
    const value = values[field].trim();
    const [tone, text] = !value ? ["need", "দিতে হবে"] : value === saved[field] ? ["ok", "✓ অ্যাকাউন্ট থেকে"] : ["new", "আপডেট"];
    return <em className={`mp-tag mp-${tone}`}>{t(text)}</em>;
  };
  const problem = (field: Field) => errors[field] ?? "";
  const box = (field: Field) => `mp-inp${problem(field) ? " mp-bad" : ""}`;

  const pick = () => file.current?.click();
  const onFile = async (picked: File | undefined) => {
    if (file.current) file.current.value = "";
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      showToast(t("শুধু ছবি বেছে নাও"));
      return;
    }
    try {
      setPhoto({ kind: "new", dataUrl: await resizePhoto(picked) });
      setPop((current) => current + 1);
    } catch {
      showToast(t("ছবিটি পড়া যায়নি"));
    }
  };

  const submit = async () => {
    if (status !== "idle") return;
    const phone = hasPhone ? normalizePhone(values.phone) : null;
    const found: Partial<Record<Field, string>> = {};
    const required = "এই তথ্যটি দিতে হবে";
    if (!name) found.name = required;
    else if (name.length < 2) found.name = "নাম অন্তত ২ অক্ষরের হতে হবে";
    if (!allLevels.some((level) => level.value === values.level)) found.level = required;
    if (values.institution.trim().length < 2) found.institution = required;
    if (hasPhone && !values.phone.trim()) found.phone = required;
    else if (hasPhone && !phone) found.phone = "সঠিক মোবাইল নম্বর দাও (যেমন ০১৭XXXXXXXX)";
    setErrors(found);
    const first = (["name", "level", "institution", "phone"] as const).find((field) => found[field]);
    if (first) {
      setShake((current) => current + 1);
      // The shaking box is re-created, so the field is focused after it is back on the page.
      window.setTimeout(() => inputs.current[first]?.focus(), 0);
      showToast(t("লাল চিহ্নিত তথ্যগুলো ঠিক করো"));
      return;
    }

    setStatus("load");
    try {
      const result = await save({
        data: {
          name,
          level: values.level as LevelValue,
          institution: values.institution.trim(),
          phone,
          photo: photo.kind === "new" ? photo.dataUrl : photo.kind === "none" && profile?.photo_updated_at ? "remove" : "keep",
        },
      });
      if (!result.ok) {
        setStatus("idle");
        if (result.reason === "exists") {
          setErrors({ phone: "এই নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে" });
          setShake((current) => current + 1);
        }
        showToast(t(result.reason === "exists" ? "এই নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে" : "সংরক্ষণ করা যায়নি, আবার চেষ্টা করো"));
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      setValues((current) => ({ ...current, name, institution: current.institution.trim(), phone: phone ?? "" }));
      if (photo.kind === "new") setPhoto({ kind: "saved" });
      setStatus("done");
      showToast(t(result.phoneChanged ? "সংরক্ষিত হয়েছে — এখন থেকে নতুন নম্বর দিয়ে লগ ইন করবে" : "তথ্য সফলভাবে সংরক্ষিত হয়েছে"));
      window.setTimeout(() => setStatus("idle"), 2200);
    } catch {
      setStatus("idle");
      showToast(t("সংরক্ষণ করা যায়নি, আবার চেষ্টা করো"));
    }
  };

  const hint =
    lang === "en"
      ? missing
        ? `${missing} more detail(s) left — complete them to finish your profile.`
        : "Great! Your profile is complete."
      : missing
        ? `আর ${num(missing)}টি তথ্য বাকি — সম্পূর্ণ করলে প্রোফাইল পূর্ণ হবে।`
        : "চমৎকার! তোমার প্রোফাইল সম্পূর্ণ।";

  return (
    <MoreView title="ব্যক্তিগত তথ্য">
      <div className="mp-card mp-pc">
        <div className="mp-avw">
          <div
            key={pop}
            className={`mp-avatar${pop ? " mp-pop" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={t("প্রোফাইল ছবি বদলাও")}
            onClick={pick}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                pick();
              }
            }}
          >
            {photoUrl ? (
              <img src={photoUrl} alt="" width={124} height={124} decoding="async" />
            ) : name ? (
              <span>{name.charAt(0)}</span>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>
            )}
          </div>
          <span className="mp-cam" onClick={pick} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.6" /></svg>
          </span>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(event) => void onFile(event.target.files?.[0])} />
        <h3>{name || t("প্রোফাইল ছবি")}</h3>
        <p>{t("ছবি বদলাতে ওপরের গোল ছবিতে চাপ দাও")}</p>
        <button
          type="button"
          className={`mp-rm${hasPhoto ? " mp-on" : ""}`}
          onClick={() => {
            setPhoto({ kind: "none" });
            setPop((current) => current + 1);
          }}
        >
          {t("ছবি মুছে ফেলো")}
        </button>
        <div className="mp-pg" style={{ width: "100%" }}>
          <div className="mp-pgh"><span>{t("প্রোফাইল সম্পূর্ণতা")}</span><span>{num(shownPercent)}%</span></div>
          <div className="mp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t("প্রোফাইল সম্পূর্ণতা")}>
            <i style={{ width: `${percent}%` }} />
          </div>
          <p className="mp-hint">{hint}</p>
        </div>
      </div>

      <form
        className="mp-card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="mp-fld">
          <label htmlFor="mp-name">
            <FieldIcon><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></FieldIcon>
            {t("নাম")}{tag("name")}
          </label>
          <div key={`name-${shake}`} className={box("name")}>
            <input id="mp-name" ref={(node) => void (inputs.current.name = node)} autoComplete="name" maxLength={80} placeholder={t("তোমার পুরো নাম")} value={values.name} onChange={(event) => change("name", event.target.value)} />
          </div>
          <small className="mp-err">{t(problem("name"))}</small>
        </div>
        <div className="mp-fld">
          <label htmlFor="mp-level">
            <FieldIcon><path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5" /></FieldIcon>
            {t("লেভেল (শ্রেণি)")}{tag("level")}
          </label>
          <div key={`level-${shake}`} className={box("level")}>
            <select id="mp-level" ref={(node) => void (inputs.current.level = node)} value={values.level} onChange={(event) => change("level", event.target.value)}>
              <option value="">{t("বেছে নাও")}</option>
              {groupLevels(allLevels.filter((level) => level.active || level.value === saved.level)).map((bucket) => (
                <optgroup key={bucket.group} label={bucket.group || "অন্যান্য"}>
                  {bucket.items.map((level) => (
                    <option key={level.value} value={level.value}>{level.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <svg className="mp-dd" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </div>
          <small className="mp-err">{t(problem("level"))}</small>
        </div>
        <div className="mp-fld">
          <label htmlFor="mp-institution">
            <FieldIcon><path d="M3 10 12 4l9 6" /><path d="M5 10v9M19 10v9M9.5 10v9M14.5 10v9M3 20h18" /></FieldIcon>
            {t("শিক্ষাপ্রতিষ্ঠান")}{tag("institution")}
          </label>
          <div key={`institution-${shake}`} className={box("institution")}>
            <input id="mp-institution" ref={(node) => void (inputs.current.institution = node)} autoComplete="organization" maxLength={120} placeholder={t("স্কুল, কলেজ বা বিশ্ববিদ্যালয়ের নাম")} value={values.institution} onChange={(event) => change("institution", event.target.value)} />
          </div>
          <small className="mp-err">{t(problem("institution"))}</small>
        </div>
        <div className="mp-fld">
          <label htmlFor="mp-phone">
            <FieldIcon><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></FieldIcon>
            {t("ফোন নম্বর")}{hasPhone && tag("phone")}
          </label>
          <div key={`phone-${shake}`} className={box("phone")}>
            <span className="mp-pre">{num("+88")}</span>
            <input
              id="mp-phone"
              ref={(node) => void (inputs.current.phone = node)}
              type="tel"
              inputMode="numeric"
              maxLength={11}
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              disabled={!hasPhone}
              value={values.phone}
              onChange={(event) => change("phone", event.target.value.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit))).replace(/\D/g, ""))}
            />
          </div>
          <small className="mp-err">{t(problem("phone"))}</small>
          {!hasPhone && <p className="mp-note">{t("Google বা Apple দিয়ে খোলা অ্যাকাউন্টে মোবাইল নম্বর লাগে না")}</p>}
        </div>
        <button type="submit" className={`mp-save${status === "idle" ? "" : ` mp-${status}`}`} aria-busy={status === "load"}>
          <span className="mp-lbl">{t("সংরক্ষণ করো")}</span>
          <span className="mp-sp"><i /></span>
          <span className="mp-ck"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" /></svg></span>
        </button>
      </form>
    </MoreView>
  );
}
