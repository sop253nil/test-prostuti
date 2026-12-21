import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, CalendarDays, Clock, Flame, Hourglass, PieChart, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { summaryQuery } from "@/components/dashboard/data";
import { BannerCarousel, PopupBanner } from "@/components/dashboard/DashboardBanners";
import { StudyTracker } from "@/components/dashboard/StudyTracker";
import { TutorFab } from "@/components/dashboard/TutorFab";
import { bn, buildStats, dayKey, formatMinutes, weekdayLabel } from "@/lib/study";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "ড্যাশবোর্ড — প্রস্তুতি" },
      { name: "description", content: "তোমার প্রস্তুতি অ্যাকাউন্টের ড্যাশবোর্ড।" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

/** Subjects drawn with their own colour; the rest share the last one. */
const SUBJECT_COLOURS = 5;

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data: summary, isPending, isError } = useQuery(summaryQuery(user.id));

  const stats = buildStats(summary?.days ?? [], dayKey(new Date()));
  const cards: { label: string; value: string; hint: string; icon: LucideIcon }[] = [
    { label: "আজকের পড়া", value: formatMinutes(stats.todayMinutes), hint: "আজ মোট যতক্ষণ পড়েছো", icon: Clock },
    { label: "এই সপ্তাহে", value: formatMinutes(stats.weekMinutes), hint: "গত ৭ দিনে", icon: CalendarDays },
    { label: "টানা পড়া", value: `${bn(stats.streak)} দিন`, hint: "একটানা যত দিন পড়েছো", icon: Flame },
    { label: "মোট সময়", value: formatMinutes(summary?.total_minutes ?? 0), hint: `${bn(summary?.session_count ?? 0)}টি সেশন`, icon: Hourglass },
  ];

  const peak = Math.max(1, ...stats.week.map((entry) => entry.minutes));
  const best = stats.week.reduce((top, entry) => (entry.minutes > top.minutes ? entry : top));
  const activeDays = stats.week.filter((entry) => entry.minutes > 0).length;
  const facts = [
    { label: "দৈনিক গড়", value: formatMinutes(Math.round(stats.weekMinutes / 7)) },
    { label: "সেরা দিন", value: best.minutes > 0 ? weekdayLabel(best.day) : "—" },
    { label: "পড়ার দিন", value: `${bn(activeDays)}/${bn(7)}` },
  ];

  const allSubjects = summary?.subjects ?? [];
  const subjects = allSubjects.slice(0, SUBJECT_COLOURS);
  const subjectTotal = allSubjects.reduce((sum, entry) => sum + entry.minutes, 0);
  const topSubject = Math.max(1, ...subjects.map((entry) => entry.minutes));
  // Donut slices: one per listed subject, then whatever is left in a neutral colour.
  let turned = 0;
  const slices = subjects.map((entry, index) => {
    const from = turned;
    turned += (entry.minutes / Math.max(1, subjectTotal)) * 360;
    return `var(--db-s${index + 1}) ${from}deg ${turned}deg`;
  });
  if (turned < 359.5) slices.push(`var(--db-s0) ${turned}deg 360deg`);

  return (
    <>
      <h1 className="sr-only">ড্যাশবোর্ড</h1>
      {isError && <p className="db-alert" role="alert">পরিসংখ্যান আনা যায়নি। পেজটি আবার লোড করো।</p>}

      <BannerCarousel />
      <PopupBanner userId={user.id} />

      <section className="db-stats" aria-label="পরিসংখ্যান" aria-busy={isPending}>
        {cards.map((card, index) => (
          <div key={card.label} className="db-stat" style={{ animationDelay: `${index * 70}ms` }}>
            <span className="db-stat-icon" aria-hidden="true"><card.icon size={22} /></span>
            <span className="db-stat-label">{card.label}</span>
            <b data-testid={`stat-${index}`}>{isPending ? "—" : card.value}</b>
            <small>{card.hint}</small>
          </div>
        ))}
      </section>

      <div className="db-grid">
        <section className="db-panel">
          <div className="db-panel-head">
            <span aria-hidden="true"><BarChart3 size={20} /></span>
            <div>
              <h2>গত ৭ দিনের পড়া</h2>
              <p className="db-muted">প্রতিদিন কত মিনিট পড়েছো</p>
            </div>
          </div>
          <dl className="db-facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{isPending ? "—" : fact.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="db-bars">
            {stats.week.map((entry) => (
              <li key={entry.day} aria-label={`${weekdayLabel(entry.day)}: ${formatMinutes(entry.minutes)}`}>
                <span>{entry.minutes > 0 ? bn(entry.minutes) : ""}</span>
                <div><i data-empty={entry.minutes === 0} style={{ height: `${Math.max(3, (entry.minutes / peak) * 100)}%` }} /></div>
                <small>{weekdayLabel(entry.day)}</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="db-panel">
          <div className="db-panel-head">
            <span aria-hidden="true"><PieChart size={20} /></span>
            <div>
              <h2>বিষয়ভিত্তিক সময়</h2>
              <p className="db-muted">কোন বিষয়ে কতটা সময় দিয়েছো</p>
            </div>
          </div>
          {subjects.length === 0 ? (
            <div className="db-blank">
              <i aria-hidden="true" />
              <p className="db-empty">এখনো কোনো পড়ার সময় যোগ করা হয়নি। নিচের স্টাডি ট্র্যাকার থেকে শুরু করো।</p>
            </div>
          ) : (
            <div className="db-split">
              <div className="db-donut" aria-hidden="true" style={{ "--slices": slices.join(",") } as CSSProperties}>
                <div>
                  <b>{formatMinutes(subjectTotal)}</b>
                  <small>মোট</small>
                </div>
              </div>
              <ul className="db-subjects">
                {subjects.map((entry) => (
                  <li key={entry.subject}>
                    <span>{entry.subject}</span>
                    <b>{formatMinutes(entry.minutes)} · {bn(Math.round((entry.minutes / Math.max(1, subjectTotal)) * 100))}%</b>
                    <div><i style={{ "--w": entry.minutes / topSubject } as CSSProperties} /></div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <StudyTracker userId={user.id} />
      </div>
      <TutorFab />
    </>
  );
}
