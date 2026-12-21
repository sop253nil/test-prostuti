import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Copy, Link2, Share2, UserPlus, UserRoundCheck, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ArtImage } from "@/components/ArtImage";
import { SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { bn } from "@/lib/study";

/** A short code that is the same every time for one account. */
export const referralCode = (userId: string) => `PRO${userId.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase()}`;

const STEPS = [
  { icon: Share2, title: "কোড শেয়ার করো", text: "তোমার রেফারেল কোড বা লিংক বন্ধুকে পাঠাও।" },
  { icon: UserPlus, title: "বন্ধু যোগ দেবে", text: "বন্ধু প্রস্তুতিতে সাইন আপ করে পড়া শুরু করবে।" },
  { icon: Wallet, title: "দুজনেই সুবিধা পাবে", text: "রেফারেল রিওয়ার্ড চালু হলে সেটি তোমার অ্যাকাউন্টে যোগ হবে।" },
] as const;

export function ReferralPage({ userId }: { userId: string }) {
  const code = referralCode(userId);
  const [copied, setCopied] = useState<"" | "code" | "link">("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/auth?ref=${code}`;

  const copy = async (what: "code" | "link") => {
    const text = what === "code" ? code : link;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try { document.execCommand("copy"); } catch { /* the code stays visible to copy by hand */ }
      area.remove();
    }
    setCopied(what);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), 1800);
  };
  const share = async () => {
    const data = { title: "প্রস্তুতি", text: `প্রস্তুতিতে আমার সাথে পড়ো! রেফারেল কোড: ${code}`, url: link };
    if (typeof navigator.share === "function") {
      try { await navigator.share(data); return; } catch { /* cancelled: fall back to copying */ }
    }
    void copy("link");
  };

  return (
    <section className="rf" aria-label="রেফারেল">
      <header className="rf-head">
        <Link to="/dashboard/$section" params={{ section: "profile" }} className="cm-back rf-back" aria-label="প্রোফাইলে ফিরে যাও"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <div>
          <h1>রেফারেল</h1>
          <p>বন্ধুদের আমন্ত্রণ জানাও, একসাথে পড়ো।</p>
        </div>
      </header>

      <div className="rf-hero">
        <span className="rf-art"><ArtImage src={SECTION_ICONS.referral} size={132} fallback={SECTION_FALLBACKS.referral} decoding="async" /></span>
        <div className="rf-hero-tx">
          <h2>বন্ধুকে আমন্ত্রণ জানাও</h2>
          <p>তোমার নিজের কোডটি বন্ধুকে দাও। সে সাইন আপ করার সময় এটি ব্যবহার করতে পারবে।</p>
          <div className="rf-code">
            <span><small>তোমার রেফারেল কোড</small><b>{code}</b></span>
            <button type="button" className={copied === "code" ? "is-done" : ""} onClick={() => void copy("code")} aria-label="কোড কপি করো">
              {copied === "code" ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
              <span>{copied === "code" ? "কপি হয়েছে" : "কপি"}</span>
            </button>
          </div>
          <div className="rf-actions">
            <button type="button" className="rf-share" onClick={() => void share()}><Share2 size={18} aria-hidden="true" />শেয়ার করো</button>
            <button type="button" className={`rf-link ${copied === "link" ? "is-done" : ""}`} onClick={() => void copy("link")}>
              {copied === "link" ? <Check size={18} aria-hidden="true" /> : <Link2 size={18} aria-hidden="true" />}
              {copied === "link" ? "লিংক কপি হয়েছে" : "লিংক কপি"}
            </button>
          </div>
        </div>
      </div>

      <dl className="rf-stats" aria-label="তোমার রেফারেল">
        <div><dt><UserPlus size={18} aria-hidden="true" />আমন্ত্রিত বন্ধু</dt><dd>{bn(0)}</dd></div>
        <div><dt><UserRoundCheck size={18} aria-hidden="true" />যোগ দিয়েছে</dt><dd>{bn(0)}</dd></div>
        <div><dt><Wallet size={18} aria-hidden="true" />রিওয়ার্ড</dt><dd><small>৳</small>{bn(0)}</dd></div>
      </dl>

      <section className="rf-how">
        <h2>কীভাবে কাজ করে</h2>
        <ol>
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} style={{ ["--i" as string]: i }}>
              <span className="rf-step"><Icon size={22} aria-hidden="true" /><em>{bn(i + 1)}</em></span>
              <div><b>{title}</b><p>{text}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <p className="rf-note">রেফারেল রিওয়ার্ড শীঘ্রই চালু হবে। এখন কোডটি শেয়ার করে রাখতে পারো।</p>
    </section>
  );
}
