import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ArrowDownRight, ArrowUpRight, BookOpenCheck, CalendarCheck2, CheckCircle2, ClipboardCheck, Clock3, Flame, Medal, Minus, PlayCircle, Target, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { ArtImage } from "@/components/ArtImage";
import { summaryQuery } from "@/components/dashboard/data";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { toBn } from "@/lib/exam-date";
import { useAttempts } from "@/lib/exam/history";
import { heatLevel, PASS_PERCENT, buildPerformance } from "@/lib/performance";
import { bn, dayKey, formatMinutes, weekdayLabel } from "@/lib/study";

const WEEKDAYS_FULL = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"] as const;
const MONTHS_SHORT = ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে"] as const;
const dayText = (key: string) => {
  const [, m = 1, d = 1] = key.split("-").map(Number);
  return `${bn(d)} ${MONTHS_SHORT[m - 1]}`;
};
const style = (vars: Record<string, string | number>) => vars as CSSProperties;

function Ring({ percent, size = 112 }: { percent: number; size?: number }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="lb-ring pf-ring" style={{ width: size, height: size }} role="img" aria-label={`${toBn(percent)} শতাংশ`}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="trk" />
        <circle cx={size / 2} cy={size / 2} r={r} className="val" style={style({ strokeDasharray: c, "--to": c * (1 - percent / 100), "--from": c })} />
      </svg>
      <b><CountUp value={percent} /><small>%</small></b>
    </span>
  );
}

function Stat({ icon: Icon, label, children, tone }: { icon: LucideIcon; label: string; children: React.ReactNode; tone?: string }) {
  return (
    <li className="pf-stat" data-tone={tone}>
      <span className="pf-stat-ic"><Icon size={19} aria-hidden="true" /></span>
      <b>{children}</b>
      <span>{label}</span>
    </li>
  );
}

function Delta({ value, suffix }: { value: number | null; suffix: string }) {
  if (value === null) return <span className="pf-delta" data-dir="flat"><Minus size={15} aria-hidden="true" />তুলনা করার মতো তথ্য নেই</span>;
  const dir = value > 0 ? "up" : value < 0 ? "down" : "flat";
  const Icon = dir === "up" ? ArrowUpRight : dir === "down" ? ArrowDownRight : Minus;
  return <span className="pf-delta" data-dir={dir}><Icon size={15} aria-hidden="true" />{dir === "flat" ? "আগের মতোই" : `${bn(Math.abs(value))}% ${dir === "up" ? "বেশি" : "কম"}`} {suffix}</span>;
}

function Section({ id, title, note, children, delay = 0, className = "" }: { id: string; title: string; note?: string; children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <section className={`pf-card ${className}`} aria-labelledby={id} style={style({ "--d": `${delay}ms` })}>
      <div className="pf-card-head"><h2 id={id}>{title}</h2>{note && <p>{note}</p>}</div>
      {children}
    </section>
  );
}

export function PerformancePage({ userId }: { userId: string }) {
  const { data: summary, isPending, isError } = useQuery(summaryQuery(userId));
  const attempts = useAttempts(userId);
  const today = dayKey(new Date());
  const p = useMemo(() => buildPerformance(summary, attempts, today), [summary, attempts, today]);
  const [range, setRange] = useState<"week" | "month">("week");

  const bars = range === "week" ? p.week : p.month;
  const peak = Math.max(1, ...bars.map((d) => d.minutes));
  const avg = bars.reduce((s, d) => s + d.minutes, 0) / bars.length;
  const rangeTotal = range === "week" ? p.weekMinutes : p.monthMinutes;
  const empty = !isPending && p.totalMinutes === 0 && p.exams.count === 0;
  const ex = p.exams;

  return (
    <section className="perf" aria-busy={isPending}>
      <header className="lb-head">
        <Link to="/dashboard" className="lb-back" aria-label="ড্যাশবোর্ডে ফিরে যাও"><ArrowLeft size={22} /></Link>
        <ArtImage src={SECTION_ICONS.performance} size={34} fallback={TrendingUp} />
        <h1>পারফরম্যান্স</h1>
      </header>

      {isError && <p className="pf-error" role="alert">পড়ার তথ্য এখন আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।</p>}

      {empty ? (
        <div className="pf-card pf-empty">
          <span className="pf-empty-ic"><TrendingUp size={34} aria-hidden="true" /></span>
          <h2>তোমার অগ্রগতি এখানে ফুটে উঠবে</h2>
          <p>ড্যাশবোর্ড থেকে পড়ার সময় লগ করো আর পরীক্ষা দাও। তারপর সময়, স্ট্রিক, পাসের হার ও বিষয়ভিত্তিক হিসাব এখানে নিজে থেকেই সাজানো হবে।</p>
          <div className="pf-empty-cta">
            <Link to="/dashboard" className="db-btn"><Clock3 size={17} aria-hidden="true" />পড়া শুরু করো</Link>
            <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="pf-ghost"><PlayCircle size={17} aria-hidden="true" />পরীক্ষা দাও</Link>
          </div>
        </div>
      ) : (
        <>
          <section className="pf-hero" aria-label="সব সময়ের সারসংক্ষেপ" style={style({ "--d": "0ms" })}>
            <div className="pf-hero-top">
              <span className="pf-eyebrow">সব সময়ের পড়া</span>
              <div className="pf-big">
                {p.totalMinutes >= 60 ? <><b><CountUp value={Math.floor(p.totalMinutes / 60)} /></b><span>ঘণ্টা</span>{p.totalMinutes % 60 > 0 && <><b><CountUp value={p.totalMinutes % 60} /></b><span>মিনিট</span></>}</> : <><b><CountUp value={p.totalMinutes} /></b><span>মিনিট</span></>}
              </div>
              <p>{p.studyDays > 0 ? `${bn(p.studyDays)} দিনে ${bn(p.sessions)}টি পড়ার সেশন সম্পূর্ণ করেছ।` : "এখনো কোনো পড়ার সেশন লগ করা হয়নি।"}</p>
            </div>
            <ul className="pf-stats">
              <Stat icon={CalendarCheck2} label="পড়ার দিন"><CountUp value={p.studyDays} /></Stat>
              <Stat icon={BookOpenCheck} label="মোট সেশন"><CountUp value={p.sessions} /></Stat>
              <Stat icon={Flame} label="বর্তমান স্ট্রিক" tone="fire"><CountUp value={p.current} /> <small>দিন</small></Stat>
              <Stat icon={Medal} label="সেরা স্ট্রিক" tone="gold"><CountUp value={p.best} /> <small>দিন</small></Stat>
            </ul>
          </section>

          <Section id="pf-week" title="পড়ার সময়ের চার্ট" note={range === "week" ? "শেষ ৭ দিন" : "শেষ ৩০ দিন"} delay={80} className="pf-chart-card">
            <div className="pf-seg" role="tablist" aria-label="সময়সীমা">
              <i style={{ transform: `translateX(${range === "week" ? 0 : 100}%)` }} aria-hidden="true" />
              {(["week", "month"] as const).map((id) => (
                <button key={id} type="button" role="tab" aria-selected={range === id} onClick={() => setRange(id)}>{id === "week" ? "এই সপ্তাহ" : "৩০ দিন"}</button>
              ))}
            </div>
            <div className="pf-sum">
              <b>{formatMinutes(rangeTotal)}</b>
              {range === "week" ? <Delta value={p.weekDelta} suffix="গত সপ্তাহের চেয়ে" /> : <span className="pf-delta" data-dir="flat">গড় {formatMinutes(Math.round(rangeTotal / 30))} প্রতিদিন</span>}
            </div>
            <div className="pf-bars" data-range={range} key={range} role="img" aria-label={`${range === "week" ? "শেষ সাত" : "শেষ তিরিশ"} দিনের পড়ার সময়: ${bars.map((d) => `${dayText(d.day)} ${formatMinutes(d.minutes)}`).join(", ")}`}>
              {avg > 0 && <span className="pf-avg" style={style({ "--f": avg / peak })}><i>গড়</i></span>}
              {bars.map((d, i) => (
                <span key={d.day} className="pf-col" data-today={d.day === today} data-zero={d.minutes === 0} style={style({ "--s": Math.max(d.minutes / peak, 0.035), "--i": i, "--n": bars.length })} title={`${dayText(d.day)}: ${formatMinutes(d.minutes)}`}>
                  <em>{d.minutes > 0 && (range === "week" || d.minutes === peak) ? (d.minutes >= 60 ? `${bn((d.minutes / 60).toFixed(1).replace(/\.0$/, ""))}ঘ` : `${bn(d.minutes)}মি`) : ""}</em>
                  <span className="pf-track"><i /></span>
                  <small>{range === "week" ? weekdayLabel(d.day) : i % 5 === 4 || i === 0 ? dayText(d.day).split(" ")[0] : ""}</small>
                </span>
              ))}
            </div>
            <div className="pf-foot">
              <span><CalendarCheck2 size={16} aria-hidden="true" />{range === "week" ? `এই সপ্তাহে ${bn(p.weekActiveDays)}/৭ দিন পড়েছ` : `৩০ দিনে ${bn(p.month.filter((d) => d.minutes > 0).length)} দিন পড়েছ`}</span>
              {p.bestDay && <span><Trophy size={16} aria-hidden="true" />সেরা দিন: {dayText(p.bestDay.day)} · {formatMinutes(p.bestDay.minutes)}</span>}
            </div>
          </Section>

          <Section id="pf-exam" title="পরীক্ষার ফল" note={`${bn(PASS_PERCENT)}% বা তার বেশি নম্বরকে পাস ধরা হয়েছে`} delay={160}>
            {ex.count === 0 ? (
              <div className="pf-mini-empty">
                <ClipboardCheck size={26} aria-hidden="true" />
                <p>এখনো কোনো পরীক্ষা দাওনি। প্রথম পরীক্ষা দিলেই পাসের হার ও ফলের ধারা এখানে দেখা যাবে।</p>
                <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="pf-ghost">পরীক্ষা শুরু করো <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            ) : (
              <>
                <div className="pf-exam">
                  <div className="pf-passring">
                    <Ring percent={ex.passRate} />
                    <span>পাসের হার</span>
                  </div>
                  <ul className="pf-stats pf-stats-2">
                    <Stat icon={ClipboardCheck} label="মোট পরীক্ষা"><CountUp value={ex.count} /></Stat>
                    <Stat icon={CheckCircle2} label="পাস করেছ" tone="good"><CountUp value={ex.passed} /></Stat>
                    <Stat icon={Target} label="গড় নম্বর"><CountUp value={ex.average} /><small>%</small></Stat>
                    <Stat icon={Trophy} label="সর্বোচ্চ নম্বর" tone="gold"><CountUp value={ex.best} /><small>%</small></Stat>
                  </ul>
                </div>
                {ex.recent.length > 1 && (
                  <div className="pf-trend">
                    <div className="pf-trend-head">
                      <b>সর্বশেষ {bn(ex.recent.length)}টি পরীক্ষা</b>
                      {ex.trend !== null && <Delta value={ex.trend === 0 ? 0 : ex.trend} suffix="পয়েন্ট আগের পাঁচটির তুলনায়" />}
                    </div>
                    <div className="pf-tbars" role="img" aria-label={`সর্বশেষ পরীক্ষার ফল: ${ex.recent.map((a) => `${toBn(a.percent)}%`).join(", ")}`}>
                      <span className="pf-pass-line" style={style({ "--f": PASS_PERCENT / 100 })}><i>পাস</i></span>
                      {ex.recent.map((a, i) => (
                        <span key={a.id} className="pf-col pf-tcol" data-pass={a.percent >= PASS_PERCENT} style={style({ "--s": Math.max(a.percent / 100, 0.04), "--i": i, "--n": ex.recent.length })} title={`${a.title}: ${toBn(a.percent)}%`}>
                          <em>{toBn(a.percent)}</em>
                          <span className="pf-track"><i /></span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </Section>

          <Section id="pf-subj" title="বিষয়ভিত্তিক পড়া" note="কোন বিষয়ে কত সময় দিয়েছ" delay={240}>
            {p.subjects.length === 0 ? (
              <p className="pf-soft">বিষয় বেছে পড়ার সময় লগ করলে এখানে ভাগ দেখা যাবে।</p>
            ) : (
              <ol className="pf-subjects">
                {p.subjects.slice(0, 8).map((s, i) => (
                  <li key={s.subject} style={style({ "--i": i, "--w": `${Math.max(s.share, 3)}%`, "--h": (i * 47 + 200) % 360 })}>
                    <span className="pf-s-name"><b>{s.subject}</b><em>{formatMinutes(s.minutes)}</em></span>
                    <span className="pf-s-bar"><i /></span>
                    <span className="pf-s-pct">{bn(s.share)}%</span>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section id="pf-heat" title="পড়ার ক্যালেন্ডার" note="শেষ ১২ সপ্তাহ" delay={320}>
            <div className="pf-heat-wrap">
              <div className="pf-heat" role="img" aria-label={`শেষ বারো সপ্তাহে ${bn(p.heat.cells.filter((c) => c && c.minutes > 0).length)} দিন পড়েছ`}>
                {p.heat.cells.map((cell, i) => (
                  <i key={i} data-l={cell ? heatLevel(cell.minutes, p.heat.max) : "x"} data-today={cell?.day === today} style={style({ "--i": Math.floor(i / 7) })} title={cell ? `${dayText(cell.day)}: ${cell.minutes ? formatMinutes(cell.minutes) : "পড়া হয়নি"}` : undefined} />
                ))}
              </div>
              <div className="pf-legend" aria-hidden="true">কম <i data-l="0" /><i data-l="1" /><i data-l="2" /><i data-l="3" /><i data-l="4" /> বেশি</div>
            </div>
          </Section>

          <Section id="pf-ins" title="তোমার পড়ার ধরন" delay={400}>
            <ul className="pf-insights">
              <li><span className="pf-stat-ic"><Clock3 size={19} aria-hidden="true" /></span><b>{p.avgPerStudyDay ? formatMinutes(p.avgPerStudyDay) : "—"}</b><span>পড়ার দিনে গড় সময়</span></li>
              <li><span className="pf-stat-ic"><CalendarCheck2 size={19} aria-hidden="true" /></span><b>{p.bestWeekday === null ? "—" : WEEKDAYS_FULL[p.bestWeekday]}</b><span>সবচেয়ে বেশি পড় যে বারে</span></li>
              <li><span className="pf-stat-ic"><TrendingUp size={19} aria-hidden="true" /></span><b>{formatMinutes(p.prevWeekMinutes)}</b><span>গত সপ্তাহের পড়া</span></li>
            </ul>
          </Section>
        </>
      )}
    </section>
  );
}
