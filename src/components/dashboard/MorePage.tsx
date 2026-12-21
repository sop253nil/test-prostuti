import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, Flag, Headphones, LockKeyhole, Settings, ShieldCheck, UserRound } from "lucide-react";

const OPTIONS = [
  { label: "ব্যক্তিগত তথ্য", icon: UserRound, tone: "personal", page: "personal" },
  { label: "অ্যাপ সেটিংস", icon: Settings, tone: "settings", page: "settings" },
  { label: "সাপোর্ট", icon: Headphones, tone: "support", page: "support" },
  { label: "নীতিমালা", icon: ShieldCheck, tone: "policy", page: "terms" },
  { label: "গোপনীয়তা", icon: LockKeyhole, tone: "privacy", page: "privacy" },
  // The owner has not supplied a page for this row yet, so it only says so.
  { label: "সমস্যা রিপোর্ট", icon: Flag, tone: "report", page: null },
] as const;

export function MorePage() {
  const [notice, setNotice] = useState("");

  return (
    <section className="db-more-page" aria-labelledby="more-title">
      <header className="db-more-heading">
        <Link to="/dashboard/$section" params={{ section: "profile" }} aria-label="প্রোফাইলে ফিরে যাও">
          <ArrowLeft size={21} aria-hidden="true" />
        </Link>
        <h1 id="more-title">আরও দেখুন</h1>
      </header>
      <div className="db-more-options" role="group" aria-label="আরও দেখুন অপশন">
        {OPTIONS.map(({ label, icon: Icon, tone, page }) => {
          const row = (
            <>
              <span className="db-more-option-icon" data-tone={tone} aria-hidden="true">
                <Icon size={25} strokeWidth={2.4} />
              </span>
              <span>{label}</span>
              <ChevronRight className="db-more-chevron" size={21} aria-hidden="true" />
            </>
          );
          return page ? (
            <Link key={label} to="/dashboard/more/$page" params={{ page }} className="db-more-option">{row}</Link>
          ) : (
            <button key={label} type="button" className="db-more-option" onClick={() => setNotice(`${label} — এই সুবিধাটি শীঘ্রই চালু হবে।`)}>{row}</button>
          );
        })}
      </div>
      <p className="db-more-option-notice" role="status">{notice}</p>
    </section>
  );
}