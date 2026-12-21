import { Link } from "@tanstack/react-router";
import { Award, ArrowRight, BarChart3, ClipboardCheck, PenLine, Radio, Trophy, type LucideIcon } from "lucide-react";
import { toBn } from "@/lib/exam-date";
import type { Attempt } from "@/lib/exam/engine";

const KIND: Record<Attempt["kind"], { icon: LucideIcon; label: string }> = {
  mcq: { icon: ClipboardCheck, label: "MCQ" },
  cq: { icon: PenLine, label: "সৃজনশীল" },
  model: { icon: Trophy, label: "মডেল টেস্ট" },
  live: { icon: Radio, label: "লাইভ টেস্ট" },
};

function when(iso: string): string {
  const date = new Date(iso);
  const days = Math.round((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "আজ";
  if (days === 1) return "গতকাল";
  return `${toBn(days)} দিন আগে`;
}

export function RecentResults({ attempts }: { attempts: Attempt[] }) {
  if (attempts.length === 0) return null;
  const average = Math.round(attempts.reduce((sum, a) => sum + a.percent, 0) / attempts.length);
  const best = Math.max(...attempts.map((a) => a.percent));

  return (
    <section className="ex-card ex-recent" aria-labelledby="ex-recent-h">
      <div className="ex-recent-head">
        <h2 className="ex-h3" id="ex-recent-h">তোমার সাম্প্রতিক ফলাফল</h2>
        <Link to="/dashboard/$section" params={{ section: "exam-history" }} className="ex-all">সব দেখো<ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <ul className="ex-kpis">
        <li><ClipboardCheck size={20} aria-hidden="true" /><b>{toBn(attempts.length)}</b><span>পরীক্ষা দেওয়া হয়েছে</span></li>
        <li><BarChart3 size={20} aria-hidden="true" /><b>{toBn(average)}%</b><span>গড় ফল</span></li>
        <li><Award size={20} aria-hidden="true" /><b>{toBn(best)}%</b><span>সেরা ফল</span></li>
      </ul>
      <ol className="ex-attempts">
        {attempts.slice(0, 4).map((attempt) => {
          const { icon: Icon, label } = KIND[attempt.kind];
          return (
            <li key={attempt.id}>
              <span className="ex-attempt-ico"><Icon size={18} aria-hidden="true" /></span>
              <div><b>{attempt.title}</b><small>{label} · {when(attempt.at)}</small></div>
              <span className="ex-attempt-score" data-p={attempt.percent >= 70 ? "good" : attempt.percent >= 50 ? "mid" : "low"}>{toBn(attempt.percent)}%</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
