import { Link } from "@tanstack/react-router";
import { Award, CheckCircle2, ClipboardCheck, FileText, MinusCircle, PenLine, Radio, Target, Trophy, XCircle, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { toBn } from "@/lib/exam-date";
import type { Attempt } from "@/lib/exam/engine";
import { formatDay, formatDuration, formatTime, gradeOf, toneOf, useAttempts } from "@/lib/exam/history";
import { PASS_PERCENT } from "@/lib/performance";

const KIND: Record<Attempt["kind"], { icon: LucideIcon; label: string }> = {
  mcq: { icon: ClipboardCheck, label: "MCQ" },
  cq: { icon: PenLine, label: "সৃজনশীল" },
  model: { icon: Trophy, label: "মডেল টেস্ট" },
  live: { icon: Radio, label: "লাইভ টেস্ট" },
};
type Filter = "all" | "pass" | "fail";

/** Right, wrong and skipped counts of an MCQ-style paper; unknown split (older results) comes back as `null`. */
function split(a: Attempt) {
  if (a.kind === "cq") return null;
  if (a.review?.length) {
    const wrong = a.review.filter((x) => x.given !== null && x.given !== x.answer).length;
    return { right: a.correct, wrong, skipped: a.total - a.correct - wrong };
  }
  return { right: a.correct, wrong: null as number | null, skipped: null as number | null };
}

/** "ফলাফল": marks, right and wrong answers of every exam the student has sat. */
export function ResultsPage({ userId }: { userId: string }) {
  const attempts = useAttempts(userId);
  const [filter, setFilter] = useState<Filter>("all");
  const rows = useMemo(() => [...attempts].sort((a, b) => +new Date(b.at) - +new Date(a.at)), [attempts]);

  const totals = useMemo(() => {
    let marks = 0, outOf = 0, passed = 0, right = 0, wrong = 0, skipped = 0, unknown = 0;
    for (const a of rows) {
      marks += a.correct; outOf += a.total;
      if (a.percent >= PASS_PERCENT) passed += 1;
      const s = split(a);
      if (!s) continue;
      right += s.right;
      if (s.wrong === null) unknown += a.total - a.correct; else { wrong += s.wrong; skipped += s.skipped ?? 0; }
    }
    return { marks, outOf, passed, failed: rows.length - passed, right, wrong, skipped, unknown, average: rows.length ? Math.round(rows.reduce((s, a) => s + a.percent, 0) / rows.length) : 0 };
  }, [rows]);

  const shown = rows.filter((a) => filter === "all" || (filter === "pass") === a.percent >= PASS_PERCENT);
  const R = 52;
  const chips: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "সব", n: rows.length },
    { id: "pass", label: "পাস", n: totals.passed },
    { id: "fail", label: "ফেল", n: totals.failed },
  ];
  const mix = totals.right + totals.wrong + totals.skipped + totals.unknown;

  return (
    <div className="res">
      <header className="res-head">
        <h1>ফলাফল</h1>
        <p>আগে দেওয়া প্রতিটি পরীক্ষায় তোমার নম্বর, সঠিক ও ভুল উত্তর এক জায়গায়।</p>
      </header>

      {rows.length === 0 ? (
        <div className="res-empty">
          <span><Award size={30} aria-hidden="true" /></span>
          <b>এখনও কোনো ফলাফল নেই</b>
          <small>একটা পরীক্ষা দিলেই তার ফলাফল এখানে জমা হবে।</small>
          <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="res-cta">পরীক্ষা শুরু করো</Link>
        </div>
      ) : (
        <>
          <section className="res-hero" aria-label="সারসংক্ষেপ">
            <div className="res-ring" role="img" aria-label={`গড় ${toBn(totals.average)} শতাংশ`}>
              <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="bg" cx="60" cy="60" r={R} /><circle className="fg" cx="60" cy="60" r={R} pathLength={100} style={{ strokeDasharray: `${Math.max(2, totals.average)} 100` }} data-tone={toneOf(totals.average)} /></svg>
              <span><b><CountUp value={totals.average} />%</b><small>গড়</small></span>
            </div>
            <ul className="res-tiles">
              <li><FileText size={18} aria-hidden="true" /><b><CountUp value={rows.length} /></b><small>মোট পরীক্ষা</small></li>
              <li><Target size={18} aria-hidden="true" /><b>{toBn(totals.marks)}<i>/{toBn(totals.outOf)}</i></b><small>মোট নম্বর</small></li>
              <li data-k="ok"><CheckCircle2 size={18} aria-hidden="true" /><b><CountUp value={totals.passed} /></b><small>পাস</small></li>
              <li data-k="bad"><XCircle size={18} aria-hidden="true" /><b><CountUp value={totals.failed} /></b><small>ফেল</small></li>
            </ul>
            {mix > 0 ? (
              <div className="res-mix">
                <div className="res-mixbar" role="img" aria-label={`সঠিক ${toBn(totals.right)}, ভুল ${toBn(totals.wrong)}, বাদ ${toBn(totals.skipped)}`}>
                  {totals.right > 0 ? <i data-k="ok" style={{ ["--w" as string]: totals.right / mix }} /> : null}
                  {totals.wrong + totals.unknown > 0 ? <i data-k="bad" style={{ ["--w" as string]: (totals.wrong + totals.unknown) / mix }} /> : null}
                  {totals.skipped > 0 ? <i data-k="skip" style={{ ["--w" as string]: totals.skipped / mix }} /> : null}
                </div>
                <p>
                  <span data-k="ok"><CheckCircle2 size={14} aria-hidden="true" />{toBn(totals.right)} সঠিক</span>
                  <span data-k="bad"><XCircle size={14} aria-hidden="true" />{toBn(totals.wrong + totals.unknown)} {totals.unknown ? "ভুল/বাদ" : "ভুল"}</span>
                  {totals.skipped > 0 ? <span data-k="skip"><MinusCircle size={14} aria-hidden="true" />{toBn(totals.skipped)} বাদ</span> : null}
                </p>
              </div>
            ) : null}
          </section>

          <div className="res-tabs" role="tablist" aria-label="ফিল্টার">
            {chips.map((c) => <button key={c.id} type="button" role="tab" aria-selected={filter === c.id} onClick={() => setFilter(c.id)}>{c.label}<em>{toBn(c.n)}</em></button>)}
          </div>

          <ul className="res-list" key={filter}>
            {shown.map((a, i) => {
              const Kind = KIND[a.kind];
              const s = split(a);
              const pass = a.percent >= PASS_PERCENT;
              const unit = "নম্বর";
              return (
                <li key={a.id} className="res-card" data-tone={toneOf(a.percent)} style={{ ["--i" as string]: Math.min(i, 10) }}>
                  <div className="res-top">
                    <span className="res-pct"><b>{toBn(Math.round(a.percent))}</b><small>%</small></span>
                    <div className="res-meta">
                      <em><Kind.icon size={14} aria-hidden="true" />{Kind.label}{a.mode === "exam" ? " · এক্সাম" : " · প্র্যাকটিস"}</em>
                      <strong>{a.title}</strong>
                      <small>{formatDay(a.at)} · {formatTime(a.at)} · {formatDuration(a.seconds)}</small>
                    </div>
                    <span className="res-badge" data-pass={pass}>{pass ? "পাস" : "ফেল"}</span>
                  </div>
                  <div className="res-marks">
                    <span><b>{toBn(a.correct)}</b><i>/{toBn(a.total)}</i> {unit}</span>
                    <small>{gradeOf(a.percent)}</small>
                  </div>
                  <div className="res-bar" aria-hidden="true">
                    {a.correct > 0 ? <i data-k="ok" style={{ ["--w" as string]: a.total ? a.correct / a.total : 0 }} /> : null}
                    {s && s.wrong ? <i data-k="bad" style={{ ["--w" as string]: a.total ? s.wrong / a.total : 0 }} /> : null}
                    {s && s.wrong === null && a.total - a.correct > 0 ? <i data-k="bad" style={{ ["--w" as string]: a.total ? (a.total - a.correct) / a.total : 0 }} /> : null}
                    {s && s.skipped ? <i data-k="skip" style={{ ["--w" as string]: a.total ? s.skipped / a.total : 0 }} /> : null}
                  </div>
                  <div className="res-foot">
                    {a.kind === "cq" ? (
                      <span className="res-chip" data-k="ok"><CheckCircle2 size={14} aria-hidden="true" />{toBn(a.correct)} নম্বর পেয়েছ</span>
                    ) : (
                      <>
                        <span className="res-chip" data-k="ok"><CheckCircle2 size={14} aria-hidden="true" />{toBn(a.correct)} সঠিক</span>
                        {s && s.wrong !== null ? (
                          <>
                            <span className="res-chip" data-k="bad"><XCircle size={14} aria-hidden="true" />{toBn(s.wrong)} ভুল</span>
                            {s.skipped ? <span className="res-chip" data-k="skip"><MinusCircle size={14} aria-hidden="true" />{toBn(s.skipped)} বাদ</span> : null}
                          </>
                        ) : (
                          <span className="res-chip" data-k="bad"><XCircle size={14} aria-hidden="true" />{toBn(a.total - a.correct)} ভুল/বাদ</span>
                        )}
                      </>
                    )}
                    {a.review?.length ? <Link to="/dashboard/$section" params={{ section: "answer-sheets" }} className="res-sheet">উত্তরপত্র দেখো →</Link> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {shown.length === 0 ? <p className="res-none">এই ফিল্টারে কোনো ফলাফল নেই।</p> : null}
        </>
      )}
    </div>
  );
}
