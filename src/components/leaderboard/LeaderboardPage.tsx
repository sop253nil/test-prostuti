import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Flame, FlaskConical, Info, Trophy, UserRound } from "lucide-react";
import { useState } from "react";
import { ArtImage } from "@/components/ArtImage";
import { profileQuery, settingsQuery, summaryQuery } from "@/components/dashboard/data";
import { SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { useProfilePhoto } from "@/components/dashboard/useProfilePhoto";
import { boardQuery } from "@/components/leaderboard/board";
import { goalPercent, podium, rank, withMe, type Entry } from "@/lib/leaderboard";
import { bn, buildStats, dayKey, formatMinutes } from "@/lib/study";

const TABS = [["board", "লিডারবোর্ড"], ["mine", "আমার অগ্রগতি"]] as const;

/** Set to true to show the "sample list" notice above the podium again. */
const SHOW_SAMPLE_NOTICE = false;

const hue = (id: string) => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;

function Face({ entry, size }: { entry: Entry | null; size: number }) {
  if (!entry) return <span className="lb-face is-empty" style={{ width: size, height: size }} aria-hidden="true"><UserRound size={size * 0.42} /></span>;
  return (
    <span className={`lb-face ${entry.photo ? "" : `h${hue(entry.id)}`}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {entry.photo ? <img src={entry.photo} alt="" /> : (entry.name.trim()[0] ?? "প")}
    </span>
  );
}

function Ring({ percent, size = 64 }: { percent: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="lb-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="trk" />
        <circle cx={size / 2} cy={size / 2} r={r} className="val" style={{ strokeDasharray: c, ["--to" as string]: c * (1 - percent / 100), ["--from" as string]: c }} />
      </svg>
      <b>{bn(percent)}%</b>
    </span>
  );
}

export function LeaderboardPage({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("board");
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: settings } = useQuery(settingsQuery(userId));
  const { data: summary, isPending } = useQuery(summaryQuery(userId));
  const photo = useProfilePhoto(userId);
  const today = dayKey(new Date());
  const { data: board } = useQuery(boardQuery(userId, today));

  const stats = buildStats(summary?.days ?? [], dayKey(new Date()));
  const shownName = profile?.full_name || fallbackName || "Student";
  const hidden = settings?.show_name === false;
  const me: Entry = { id: userId, name: hidden ? "You" : shownName, streak: stats.streak, me: true, photo };
  const ranked = rank(withMe(board?.others ?? [], me));
  const top = Math.max(1, ranked[0]?.streak ?? 1);
  const isSample = board?.sample ?? false;
  const slots = podium(ranked);
  const goal = goalPercent(stats.streak);

  return (
    <section className="lb" aria-busy={isPending}>
      <header className="lb-head">
        <Link to="/dashboard" className="lb-back" aria-label="ড্যাশবোর্ডে ফিরে যাও"><ArrowLeft size={22} /></Link>
        <ArtImage src={SECTION_ICONS.leaderboard} size={34} fallback={Trophy} />
        <h1>লিডারবোর্ড</h1>
      </header>

      <div className="lb-tabs" role="tablist" aria-label="লিডারবোর্ড">
        <i className="lb-thumb" style={{ transform: `translateX(${tab === "board" ? 0 : 100}%)` }} aria-hidden="true" />
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`lb-tab-${id}`} aria-selected={tab === id} aria-controls={`lb-panel-${id}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "board" ? (
        <div role="tabpanel" id="lb-panel-board" aria-labelledby="lb-tab-board" key="board" className="lb-card">
          {SHOW_SAMPLE_NOTICE && isSample && <p className="lb-sample"><FlaskConical size={17} aria-hidden="true" /> নমুনা তালিকা: অন্য ১৪ জন আসল শিক্ষার্থী নয়, শুধু দেখানোর জন্য। শুধু তোমার স্ট্রিকটি আসল।</p>}
          <div className="lb-podium">
            {slots.map(({ place, entry }) => (
              <div key={place} className={`lb-slot p${place} ${entry ? "" : "is-empty"}`} style={{ ["--d" as string]: place === 1 ? "0.25s" : place === 2 ? "0.05s" : "0.15s" }}>
                {place === 1 && <Trophy className="lb-cup" size={30} aria-hidden="true" />}
                <Face entry={entry} size={place === 1 ? 70 : 62} />
                <span className="lb-name">{entry ? (entry.me ? `${entry.name} (You)` : entry.name) : "খালি জায়গা"}</span>
                <span className="lb-chip">{entry ? <>{bn(entry.streak)} দিন <Flame size={15} aria-hidden="true" /></> : "—"}</span>
                <span className="lb-block"><b>{bn(place)}</b></span>
              </div>
            ))}
          </div>
          <div className="lb-list">
            {ranked.filter((entry) => entry.place > 3).map((entry, i) => (
              <div key={entry.id} className={`lb-row ${entry.me ? "is-me" : ""}`} style={{ ["--i" as string]: i }}>
                <b>{bn(entry.place)}.</b>
                <Face entry={entry} size={44} />
                <span className="lb-row-tx">
                  <strong>{entry.me ? `${entry.name} (You)` : entry.name}</strong>
                  <small><Flame className="lb-flame" size={14} aria-hidden="true" /> {bn(entry.streak)} দিনের স্ট্রিক</small>
                  <span className="lb-bar" aria-hidden="true"><i style={{ width: `${Math.max(4, (entry.streak / top) * 100)}%` }} /></span>
                </span>
                {entry.me && <Ring percent={goal} />}
              </div>
            ))}
          </div>
          <p className="lb-note"><Info size={16} aria-hidden="true" /> মোট ১৫ জনের তালিকা। ৭ দিনের স্ট্রিক হলে তোমার রিং পূর্ণ হবে।</p>
        </div>
      ) : (
        <div role="tabpanel" id="lb-panel-mine" aria-labelledby="lb-tab-mine" key="mine" className="lb-card lb-mine">
          <Ring percent={goal} size={120} />
          <h2>{bn(stats.streak)} দিনের স্ট্রিক</h2>
          <p>লক্ষ্য: টানা {bn(7)} দিন পড়া</p>
          <ul>
            <li><b>{formatMinutes(stats.todayMinutes)}</b><span>আজ</span></li>
            <li><b>{formatMinutes(stats.weekMinutes)}</b><span>এই সপ্তাহে</span></li>
          </ul>
        </div>
      )}
    </section>
  );
}
