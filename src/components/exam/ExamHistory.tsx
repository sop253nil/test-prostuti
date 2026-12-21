import { Link } from "@tanstack/react-router";
import { Award, BarChart3, CalendarDays, CheckCircle2, ChevronDown, ClipboardCheck, Clock3, FilterX, History, PenLine, PlayCircle, Radio, Target, Trash2, Trophy, type LucideIcon } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { Dropdown } from "@/components/exam/Dropdown";
import { ConfirmDialog } from "@/components/exam/parts";
import { toBn } from "@/lib/exam-date";
import { clearAttempts, type Attempt } from "@/lib/exam/engine";
import { deleteRemoteAttempts } from "@/lib/exam/sync";
import { formatDay, formatDuration, formatTime, gradeOf, monthOf, toneOf, useAttempts } from "@/lib/exam/history";

const KIND: Record<Attempt["kind"], { icon: LucideIcon; label: string }> = {
  mcq: { icon: ClipboardCheck, label: "MCQ" },
  cq: { icon: PenLine, label: "সৃজনশীল" },
  model: { icon: Trophy, label: "মডেল টেস্ট" },
  live: { icon: Radio, label: "লাইভ টেস্ট" },
};
type KindFilter = "all" | Attempt["kind"];
type ModeFilter = "all" | Attempt["mode"];
type Sort = "new" | "old" | "high" | "low";

const KIND_CHIPS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "সব" },
  { id: "mcq", label: "MCQ" },
  { id: "cq", label: "সৃজনশীল" },
  { id: "model", label: "মডেল" },
  { id: "live", label: "লাইভ" },
];
const MODE_CHIPS: { id: ModeFilter; label: string }[] = [
  { id: "all", label: "সব ধরন" },
  { id: "exam", label: "এক্সাম" },
  { id: "practice", label: "প্র্যাকটিস" },
];
const SORTS: { value: Sort; label: string; hint: string }[] = [
  { value: "new", label: "সবচেয়ে নতুন আগে", hint: "সর্বশেষ দেওয়া পরীক্ষা উপরে" },
  { value: "old", label: "সবচেয়ে পুরোনো আগে", hint: "প্রথম পরীক্ষা থেকে শুরু" },
  { value: "high", label: "বেশি নম্বর আগে", hint: "সেরা ফল উপরে" },
  { value: "low", label: "কম নম্বর আগে", hint: "যেখানে উন্নতি দরকার" },
];

function Ring({ percent }: { percent: number }) {
  return (
    <span className="eh-ring" data-tone={toneOf(percent)} role="img" aria-label={`${toBn(percent)} শতাংশ`}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className="eh-ring-bg" cx="22" cy="22" r="18" pathLength="100" />
        <circle className="eh-ring-fg" cx="22" cy="22" r="18" pathLength="100" style={{ strokeDasharray: `${Math.max(percent, 2)} 100` }} />
      </svg>
      <b>{toBn(percent)}<small>%</small></b>
    </span>
  );
}

function Trend({ items }: { items: Attempt[] }) {
  const bars = [...items].slice(0, 14).reverse();
  if (bars.length < 2) return null;
  return (
    <section className="eh-card eh-trend" aria-labelledby="eh-trend-h">
      <div className="eh-card-head">
        <h2 id="eh-trend-h">ফলাফলের ধারা</h2>
        <p>সর্বশেষ {toBn(bars.length)}টি পরীক্ষার শতকরা নম্বর</p>
      </div>
      <div className="eh-bars" role="img" aria-label={`সর্বশেষ ${toBn(bars.length)}টি পরীক্ষার ফল: ${bars.map((b) => `${toBn(b.percent)}%`).join(", ")}`}>
        <span className="eh-guide" style={{ bottom: "70%" }}><i>৭০%</i></span>
        <span className="eh-guide" style={{ bottom: "50%" }}><i>৫০%</i></span>
        {bars.map((bar, i) => (
          <span key={bar.id} className="eh-bar" data-tone={toneOf(bar.percent)} style={{ "--h": `${Math.max(bar.percent, 3)}%`, "--i": i } as CSSProperties}>
            <em>{toBn(bar.percent)}%</em>
            <i />
            <small>{formatDay(bar.at).split(" ").slice(0, 2).join(" ")}</small>
          </span>
        ))}
      </div>
    </section>
  );
}

function Row({ attempt, index }: { attempt: Attempt; index: number }) {
  const [open, setOpen] = useState(false);
  const { icon: Icon, label } = KIND[attempt.kind];
  const tone = toneOf(attempt.percent);
  const missed = Math.max(0, attempt.total - attempt.correct);
  return (
    <li className="eh-item" data-tone={tone} data-open={open} style={{ "--i": Math.min(index, 12) } as CSSProperties}>
      <button type="button" className="eh-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="eh-tile"><Icon size={22} aria-hidden="true" /></span>
        <span className="eh-main">
          <b>{attempt.title}</b>
          <span className="eh-meta">
            <em>{label}</em>
            <em data-mode={attempt.mode}>{attempt.mode === "exam" ? "এক্সাম মোড" : "প্র্যাকটিস মোড"}</em>
            <span><CalendarDays size={14} aria-hidden="true" />{formatDay(attempt.at)}</span>
          </span>
        </span>
        <span className="eh-marks">
          <span><b>{toBn(attempt.correct)}</b><i>/ {toBn(attempt.total)}</i></span>
          <small>প্রাপ্ত নম্বর</small>
        </span>
        <Ring percent={attempt.percent} />
        <ChevronDown size={18} aria-hidden="true" className="eh-chev" />
      </button>
      <div className="eh-more" aria-hidden={!open}>
        <div>
          <dl className="eh-facts" inert={!open}>
            <div><dt><Target size={15} aria-hidden="true" />প্রাপ্ত নম্বর</dt><dd>{toBn(attempt.correct)}</dd></div>
            <div><dt><Award size={15} aria-hidden="true" />মোট নম্বর</dt><dd>{toBn(attempt.total)}</dd></div>
            <div><dt><CheckCircle2 size={15} aria-hidden="true" />ভুল বা বাদ</dt><dd>{toBn(missed)}</dd></div>
            <div><dt><CalendarDays size={15} aria-hidden="true" />পরীক্ষার তারিখ</dt><dd>{formatDay(attempt.at)}</dd></div>
            <div><dt><Clock3 size={15} aria-hidden="true" />সময়</dt><dd>{formatTime(attempt.at)}</dd></div>
            <div><dt><Clock3 size={15} aria-hidden="true" />সময় লেগেছে</dt><dd>{formatDuration(attempt.seconds)}</dd></div>
          </dl>
          <p className="eh-grade" inert={!open}><span data-tone={tone}>{gradeOf(attempt.percent)}</span> — তুমি {toBn(attempt.total)} নম্বরের মধ্যে {toBn(attempt.correct)} পেয়েছ।
            <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="eh-again" tabIndex={open ? 0 : -1}><PlayCircle size={16} aria-hidden="true" />আবার পরীক্ষা দাও</Link>
          </p>
        </div>
      </div>
    </li>
  );
}

export function ExamHistory({ userId }: { userId: string }) {
  const all = useAttempts(userId);
  const [kind, setKind] = useState<KindFilter>("all");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    if (all.length === 0) return null;
    const percents = all.map((a) => a.percent);
    return {
      count: all.length,
      average: Math.round(percents.reduce((x, y) => x + y, 0) / percents.length),
      best: Math.max(...percents),
      marks: all.reduce((sum, a) => sum + a.correct, 0),
    };
  }, [all]);

  const filtered = useMemo(() => {
    const list = all.filter((a) => (kind === "all" || a.kind === kind) && (mode === "all" || a.mode === mode));
    const by: Record<Sort, (x: Attempt, y: Attempt) => number> = {
      new: (x, y) => +new Date(y.at) - +new Date(x.at),
      old: (x, y) => +new Date(x.at) - +new Date(y.at),
      high: (x, y) => y.percent - x.percent || +new Date(y.at) - +new Date(x.at),
      low: (x, y) => x.percent - y.percent || +new Date(y.at) - +new Date(x.at),
    };
    return [...list].sort(by[sort]);
  }, [all, kind, mode, sort]);

  const groups = useMemo(() => {
    if (sort === "high" || sort === "low") return [{ key: "all", label: "সব পরীক্ষা", items: filtered }];
    const map = new Map<string, { key: string; label: string; items: Attempt[] }>();
    for (const item of filtered) {
      const m = monthOf(item.at);
      const group = map.get(m.key) ?? { key: m.key, label: m.label, items: [] };
      group.items.push(item);
      map.set(m.key, group);
    }
    return [...map.values()];
  }, [filtered, sort]);

  const filtering = kind !== "all" || mode !== "all";

  return (
    <div className="eh-root ex-root">
      <header className="eh-head">
        <span className="eh-head-ico" aria-hidden="true"><History size={26} /></span>
        <div>
          <h1>পরীক্ষার ইতিহাস</h1>
          <p>পরীক্ষা শুরু পেজে যত পরীক্ষা দিয়েছ, প্রাপ্ত নম্বর ও তারিখসহ সব এখানে জমা থাকে।</p>
        </div>
        {all.length > 0 && (
          <button type="button" className="eh-clear" onClick={() => setConfirmClear(true)} aria-label="ইতিহাস মুছো"><Trash2 size={16} aria-hidden="true" /><span>ইতিহাস মুছো</span></button>
        )}
      </header>

      {!stats ? (
        <section className="eh-card eh-empty">
          <span className="eh-empty-art" aria-hidden="true"><i /><i /><i /><History size={34} /></span>
          <h2>এখনো কোনো পরীক্ষা দেওয়া হয়নি</h2>
          <p>প্রথম পরীক্ষাটা দিলেই এখানে প্রাপ্ত নম্বর, মোট নম্বর আর তারিখসহ ফলাফল জমতে শুরু করবে।</p>
          <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="ex-btn ex-btn-primary"><PlayCircle size={18} aria-hidden="true" />পরীক্ষা শুরু করো</Link>
        </section>
      ) : (
        <>
          <ul className="eh-kpis">
            <li style={{ "--i": 0 } as CSSProperties}><ClipboardCheck size={22} aria-hidden="true" /><b><CountUp value={stats.count} /></b><span>মোট পরীক্ষা</span></li>
            <li style={{ "--i": 1 } as CSSProperties}><BarChart3 size={22} aria-hidden="true" /><b><CountUp value={stats.average} />%</b><span>গড় ফল</span></li>
            <li style={{ "--i": 2 } as CSSProperties}><Award size={22} aria-hidden="true" /><b><CountUp value={stats.best} />%</b><span>সেরা ফল</span></li>
            <li style={{ "--i": 3 } as CSSProperties}><Target size={22} aria-hidden="true" /><b><CountUp value={stats.marks} /></b><span>মোট প্রাপ্ত নম্বর</span></li>
          </ul>

          <Trend items={[...all].sort((x, y) => +new Date(y.at) - +new Date(x.at))} />

          <section className="eh-card eh-list-card" aria-labelledby="eh-list-h">
            <div className="eh-toolbar">
              <h2 id="eh-list-h">সব পরীক্ষা <small>({toBn(filtered.length)}টি)</small></h2>
              <div className="eh-sort"><Dropdown label="সাজাও" value={sort} options={SORTS} onChange={setSort} /></div>
            </div>
            <div className="eh-filters">
              <div className="eh-chips" role="group" aria-label="পরীক্ষার ধরন">
                {KIND_CHIPS.map((chip) => <button key={chip.id} type="button" className="ex-chip" aria-pressed={kind === chip.id} onClick={() => setKind(chip.id)}>{chip.label}</button>)}
              </div>
              <div className="eh-chips eh-modes" role="group" aria-label="মোড">
                {MODE_CHIPS.map((chip) => <button key={chip.id} type="button" className="ex-chip" aria-pressed={mode === chip.id} onClick={() => setMode(chip.id)}>{chip.label}</button>)}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="eh-none">
                <FilterX size={28} aria-hidden="true" />
                <p>এই ফিল্টারে কোনো পরীক্ষা পাওয়া যায়নি।</p>
                {filtering && <button type="button" className="ex-btn ex-btn-ghost" onClick={() => { setKind("all"); setMode("all"); }}>ফিল্টার সরাও</button>}
              </div>
            ) : (
              groups.map((group) => (
                <div className="eh-group" key={group.key + sort + kind + mode}>
                  <h3><span>{group.label}</span><small>{toBn(group.items.length)}টি পরীক্ষা · গড় {toBn(Math.round(group.items.reduce((s, a) => s + a.percent, 0) / group.items.length))}%</small></h3>
                  <ol className="eh-list">
                    {group.items.map((attempt, i) => <Row key={attempt.id} attempt={attempt} index={i} />)}
                  </ol>
                </div>
              ))
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="সব ইতিহাস মুছে ফেলবে?"
        text={<>এই ডিভাইসে জমানো {toBn(all.length)}টি পরীক্ষার ফলাফল মুছে যাবে। এটা আর ফেরানো যাবে না।</>}
        confirm="হ্যাঁ, মুছে ফেলো"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => { clearAttempts(userId); void deleteRemoteAttempts(userId); setConfirmClear(false); setKind("all"); setMode("all"); }}
      />
    </div>
  );
}
