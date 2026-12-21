import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpenCheck, CalendarClock, Layers, CalendarPlus, Check, Clock, GraduationCap, Minus, PartyPopper, PencilLine, Plus, RotateCcw, Sparkles, Target } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArtImage } from "@/components/ArtImage";
import { Dialog } from "@/components/common/Liquid";
import { useDepartment } from "@/components/daily/useDepartment";
import { CountUp, ExamDateDialog } from "@/components/dashboard/ExamDateDialog";
import { profileQuery } from "@/components/dashboard/data";
import { SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { useExamDate } from "@/components/dashboard/useExamDate";
import { ALL_DEPARTMENTS, bump, departmentsOf, doneCounts, loadProgress, MAX_DAILY_TOPICS, MINUTES_PER_TOPIC, planFor, PROGRESS_EVENT, progressKey, saveProgress, subjectPerformance, subjectsFor, topicsOf, trackerSubject, validDepartment, type Standing, type Task } from "@/lib/daily-task";
import { BN_MONTHS, BN_WEEKDAYS, countdown, daysUntil, formatExamDate, toBn } from "@/lib/exam-date";
import { useAttempts } from "@/lib/exam/history";
import { levelSubjectsQuery, useLevels } from "@/lib/levels.query";
import { dayKey } from "@/lib/study";
import { studyKey } from "@/components/dashboard/data";
import { supabase } from "@/integrations/supabase/client";

const STANDING: Record<Standing, { label: string; why: (t: Task) => string }> = {
  weak: { label: "দুর্বল", why: (t) => `সাম্প্রতিক পরীক্ষায় ${toBn(t.accuracy ?? 0)}% — আগে এটা শক্ত করো` },
  new: { label: "নতুন", why: () => "এই বিষয়ে এখনও পরীক্ষা দাওনি — পড়ে এসে একটা পরীক্ষা দিয়ে দেখো" },
  mid: { label: "মাঝারি", why: (t) => `সাম্প্রতিক পরীক্ষায় ${toBn(t.accuracy ?? 0)}% — আরেকটু অনুশীলনেই এগিয়ে যাবে` },
  strong: { label: "ভালো", why: (t) => `সাম্প্রতিক পরীক্ষায় ${toBn(t.accuracy ?? 0)}% — ধরে রাখো` },
};

const subscribe = (cb: () => void) => { window.addEventListener(PROGRESS_EVENT, cb); window.addEventListener("storage", cb); return () => { window.removeEventListener(PROGRESS_EVENT, cb); window.removeEventListener("storage", cb); }; };

/** Daily Task: today's reading plan, worked out from the student's level, past exam results and days left before the exam. */
export function DailyTaskPage({ userId }: { userId: string }) {
  const { data: profile, isPending: profilePending } = useQuery(profileQuery(userId));
  const level = profile?.level ?? null;
  const subjects = useQuery(levelSubjectsQuery(level));
  const { all: levels } = useLevels();
  const attempts = useAttempts(userId);
  const { date, ready, save } = useExamDate(userId);
  const [dateOpen, setDateOpen] = useState(false);
  const dept = useDepartment(userId);
  const [deptOpen, setDeptOpen] = useState(false);
  const [deptSkipped, setDeptSkipped] = useState(false);

  // Today changes at midnight even if the page stays open.
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => { const id = window.setInterval(() => setToday(dayKey(new Date())), 60_000); return () => window.clearInterval(id); }, []);

  const raw = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(progressKey(userId)) ?? ""; } catch { return ""; } }, () => "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const progress = useMemo(() => loadProgress(userId), [userId, raw]);

  const departments = useMemo(() => departmentsOf(subjects.data ?? []), [subjects.data]);
  const chosen = validDepartment(dept.saved, level, departments);
  // A level whose subjects have no groups has no departments to ask about.
  const needsDepartment = Boolean(level) && departments.length > 0 && chosen === null;
  const activeDept = departments.length === 0 ? null : chosen;
  const list = useMemo(() => subjectsFor(subjects.data ?? [], activeDept).map((s) => ({ id: s.id, name: s.name, topics: s.topicCount })), [subjects.data, activeDept]);

  // First visit (or a new level): ask once, after a beat so the page settles first.
  useEffect(() => {
    if (!dept.ready || subjects.isPending || !needsDepartment || deptSkipped) return;
    const t = window.setTimeout(() => setDeptOpen(true), 450);
    return () => window.clearTimeout(t);
  }, [dept.ready, subjects.isPending, needsDepartment, deptSkipped]);
  const days = date ? daysUntil(date) : null;
  const revision = days !== null && days >= 1 && days <= 4;
  const bucket = revision ? "revise" : "study";
  const perf = useMemo(() => subjectPerformance(list, attempts), [list, attempts]);
  const plan = useMemo(() => planFor({ subjects: list, done: doneCounts(progress, bucket, list, today), perf, daysLeft: days }), [list, progress, bucket, today, perf, days]);
  // The overview always counts study progress, whatever the plan mode is.
  const studyDone = useMemo(() => doneCounts(progress, "study", list, today), [progress, list, today]);

  const client = useQueryClient();
  const [trackerNote, setTrackerNote] = useState("");
  // Study-tracker writes run one after another so quick taps on + and − never cross.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const toTracker = (name: string, delta: number) => {
    const subject = trackerSubject(name);
    queue.current = queue.current.then(async () => {
      try {
        if (delta > 0) {
          const { error } = await supabase.from("study_sessions").insert({ subject, minutes: MINUTES_PER_TOPIC, studied_on: today });
          if (error) throw error;
        } else {
          // Undo removes the newest 25-minute entry this task added for the subject today.
          const { data, error } = await supabase.from("study_sessions").select("id").eq("subject", subject).eq("studied_on", today).eq("minutes", MINUTES_PER_TOPIC).order("created_at", { ascending: false }).limit(1);
          if (error) throw error;
          const id = (data as { id: string }[] | null)?.[0]?.id;
          if (id) {
            const { error: delError } = await supabase.from("study_sessions").delete().eq("id", id);
            if (delError) throw delError;
          }
        }
        setTrackerNote("");
      } catch {
        setTrackerNote("টপিক টিক হয়েছে, কিন্তু স্টাডি ট্র্যাকারে যোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।");
      }
      await client.invalidateQueries({ queryKey: studyKey(userId) });
    });
  };
  const change = (task: Task, delta: number) => {
    saveProgress(userId, bump(progress, bucket, task.id, today, delta));
    toTracker(task.name, delta);
  };
  const levelLabel = levels.find((l) => l.value === level)?.label ?? "";
  const now = new Date();
  const cd = days !== null ? countdown(days) : null;
  const pct = plan.targetTotal ? Math.round((plan.doneTotal / plan.targetTotal) * 100) : 0;
  const allDone = plan.targetTotal > 0 && plan.doneTotal >= plan.targetTotal;
  const R = 52;
  const loading = profilePending || (Boolean(level) && subjects.isPending);
  const deptLabel = activeDept === ALL_DEPARTMENTS ? "সব বিষয়" : activeDept;

  return (
    <section className="dt" aria-label="ডেইলি টাস্ক">
      <header className="rf-head">
        <Link to="/dashboard/$section" params={{ section: "profile" }} className="cm-back rf-back" aria-label="প্রোফাইলে ফিরে যাও"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <div>
          <h1>ডেইলি টাস্ক</h1>
          <p>আজ, {BN_WEEKDAYS[now.getDay()]}বার · {toBn(now.getDate())} {BN_MONTHS[now.getMonth()]} — তোমার জন্য সাজানো আজকের পড়া</p>
        </div>
      </header>

      {!loading && !level ? (
        <div className="dt-empty"><GraduationCap size={28} aria-hidden="true" /><h2>আগে লেভেল ঠিক করো</h2><p>প্রোফাইলে তোমার লেভেল দিলে সেই লেভেলের বিষয় অনুযায়ী টাস্ক তৈরি হবে।</p></div>
      ) : !loading && list.length === 0 ? (
        <div className="dt-empty"><BookOpenCheck size={28} aria-hidden="true" /><h2>{levelLabel || "এই লেভেলে"} এখনও বিষয় যোগ হয়নি</h2><p>অ্যাডমিন বিষয় যোগ করলেই তোমার ডেইলি টাস্ক এখানে তৈরি হয়ে যাবে।</p></div>
      ) : (
        <>
          <div className="dt-hero" data-mode={plan.mode}>
            <div className="dt-ring" role="img" aria-label={`আজকের অগ্রগতি ${toBn(pct)} শতাংশ`}>
              <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="dt-ring-bg" cx="60" cy="60" r={R} /><circle className="dt-ring-fg" cx="60" cy="60" r={R} pathLength={100} style={{ strokeDasharray: `${pct} 100` }} /></svg>
              <span><b><CountUp value={plan.doneTotal} /></b><small>/ {toBn(plan.targetTotal)} টপিক</small></span>
            </div>
            <div className="dt-hero-copy">
              <span className="dt-art"><ArtImage src={SECTION_ICONS["daily-task"]} size={44} fallback={SECTION_FALLBACKS["daily-task"]} decoding="async" /></span>
              <h2>{heading(plan.mode, allDone, plan.targetTotal)}</h2>
              <p>{sub(plan.mode, plan.spreadDays, plan.neededPerDay)}</p>
              <ul className="dt-chips">
                {levelLabel && <li><GraduationCap size={15} aria-hidden="true" />{levelLabel}</li>}
                {departments.length > 0 && (
                  <li className="dt-dept"><button type="button" onClick={() => setDeptOpen(true)} aria-label={deptLabel ? `বিভাগ: ${deptLabel}। বদলাতে চাপো` : "বিভাগ বেছে নাও"}><Layers size={15} aria-hidden="true" />{deptLabel ? `বিভাগ: ${deptLabel}` : "বিভাগ বেছে নাও"}<PencilLine size={12} aria-hidden="true" /></button></li>
                )}
                <li><Target size={15} aria-hidden="true" />{toBn(plan.tasks.filter((t) => t.target > 0).length)}টি বিষয় · {toBn(plan.targetTotal)}টি টপিক</li>
                <li><Clock size={15} aria-hidden="true" />আনুমানিক {minutesText(plan.minutes)}</li>
                {plan.overallAccuracy !== null && <li><Sparkles size={15} aria-hidden="true" />পরীক্ষায় গড় {toBn(plan.overallAccuracy)}%</li>}
              </ul>
            </div>
            {ready && (
              <button type="button" className="dt-exam" data-tone={cd?.tone ?? "none"} onClick={() => setDateOpen(true)} aria-label={date ? `পরীক্ষার তারিখ ${formatExamDate(date)}। বদলাতে চাপো` : "পরীক্ষার তারিখ দাও"}>
                {date && cd ? <><CalendarClock size={18} aria-hidden="true" /><span><span>{cd.number ? <>পরীক্ষার আর <b>{cd.number}</b> দিন বাকি</> : <b>{cd.text}</b>}</span><small>{formatExamDate(date)}</small></span><PencilLine size={14} aria-hidden="true" /></> : <><CalendarPlus size={18} aria-hidden="true" /><span><span><b>পরীক্ষার তারিখ দাও</b></span><small>তারিখ জানলে আরও ঠিকঠাক প্ল্যান হবে</small></span></>}
              </button>
            )}
          </div>

          {plan.behind && (
            <p className="dt-warn" role="status"><AlertTriangle size={18} aria-hidden="true" />পরীক্ষার আগে সব টপিক শেষ করতে প্রতিদিন প্রায় {toBn(Math.ceil(plan.neededPerDay))}টি টপিক লাগবে। আজকের টাস্ক সর্বোচ্চ {toBn(MAX_DAILY_TOPICS)}টিতে রাখা হয়েছে — দুর্বল বিষয়গুলো আগে সেরে ফেলো।</p>
          )}
          {trackerNote && <p className="dt-warn" role="status"><AlertTriangle size={18} aria-hidden="true" />{trackerNote}</p>}
          {plan.mode === "past" && <p className="dt-warn" role="status"><AlertTriangle size={18} aria-hidden="true" />দেওয়া পরীক্ষার তারিখ পার হয়ে গেছে। নতুন তারিখ দিলে প্ল্যান ঠিক হয়ে যাবে; এখন ৩০ দিনের হিসাবে টাস্ক দেওয়া হচ্ছে।</p>}

          {loading ? (
            <p className="dt-empty dt-plain">টাস্ক তৈরি হচ্ছে…</p>
          ) : plan.mode === "examday" ? (
            <div className="dt-empty"><PartyPopper size={28} aria-hidden="true" /><h2>আজ তোমার পরীক্ষা — শুভকামনা!</h2><p>নতুন কিছু না পড়ে শুধু সূত্র ও গুরুত্বপূর্ণ পয়েন্টগুলো একবার দেখে নাও। ভালো করে ঘুমিয়ে নাও, শান্ত থাকো।</p></div>
          ) : plan.tasks.length === 0 ? (
            <div className="dt-empty"><PartyPopper size={28} aria-hidden="true" /><h2>সব টপিক শেষ!</h2><p>{levelLabel} লেভেলের সব বিষয়ের টপিক তুমি শেষ করেছ। এবার মডেল টেস্ট ও অনুশীলনে নিজেকে যাচাই করো।</p><Link to="/dashboard/$section" params={{ section: "start-exam" }} className="dt-btn dt-btn-primary">অনুশীলন শুরু করো<ArrowRight size={17} aria-hidden="true" /></Link></div>
          ) : (
            <>
              {allDone && <p className="dt-done" role="status"><PartyPopper size={20} aria-hidden="true" />আজকের সব টাস্ক শেষ! দারুণ কাজ — এবার একটা অনুশীলন পরীক্ষা দিয়ে দেখো।</p>}
              <ol className="dt-tasks" aria-label="আজকের টাস্ক">
                {plan.tasks.map((task, i) => <TaskCard key={task.id} task={task} index={i} revision={revision} onChange={(d) => change(task, d)} />)}
              </ol>
              <div className="dt-cta">
                <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="dt-btn dt-btn-primary"><RotateCcw size={17} aria-hidden="true" />পড়া শেষে অনুশীলন করো</Link>
              </div>
            </>
          )}

          {!loading && list.length > 0 && (
            <section className="dt-over" aria-labelledby="dt-over-h">
              <h2 id="dt-over-h">সব বিষয়ের অগ্রগতি</h2>
              <ul>
                {list.map((s) => {
                  const total = topicsOf(s);
                  const d = studyDone[s.id] ?? { before: 0, today: 0 };
                  const done = Math.min(total, d.before + d.today);
                  const p = Math.round((done / total) * 100);
                  const st = plan.tasks.find((t) => t.id === s.id)?.standing ?? (perf[s.id]?.accuracy == null ? "new" : perf[s.id]!.accuracy! < 50 ? "weak" : perf[s.id]!.accuracy! < 75 ? "mid" : "strong");
                  return (
                    <li key={s.id}>
                      <div><span>{s.name}</span><small data-s={st}>{STANDING[st].label}</small><b>{toBn(done)}/{toBn(total)}</b></div>
                      <span className="dt-bar"><i style={{ width: `${p}%` }} /></span>
                    </li>
                  );
                })}
              </ul>
              <p className="dt-note">টপিক সংখ্যা অ্যাডমিন বিষয় অনুযায়ী ঠিক করেন; না থাকলে ১০টি ধরা হয়। তোমার টিক দেওয়া অগ্রগতি এই ডিভাইসে সেভ থাকে। প্রতিটি শেষ করা টপিক ২৫ মিনিট হিসেবে স্টাডি ট্র্যাকারে যোগ হয়, তাই ড্যাশবোর্ড ও পারফরম্যান্সেও দেখা যায়।</p>
            </section>
          )}
        </>
      )}

      {deptOpen && (
        <DepartmentDialog
          departments={departments}
          total={(subjects.data ?? []).length}
          current={chosen}
          onClose={() => { setDeptOpen(false); setDeptSkipped(true); }}
          onPick={async (name) => { await dept.save({ level: level ?? "", department: name }); setDeptOpen(false); }}
        />
      )}
      <ExamDateDialog open={dateOpen} onOpenChange={setDateOpen} current={date} onSave={save} />
    </section>
  );
}

/** Asks which department the student reads (Science, Arts, Commerce …); common subjects are included for everyone. */
function DepartmentDialog({ departments, total, current, onClose, onPick }: { departments: { name: string; count: number }[]; total: number; current: string | null; onClose: () => void; onPick: (name: string) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const options = [...departments.map((d) => ({ name: d.name, hint: `${toBn(d.count)}টি বিষয়` })), { name: ALL_DEPARTMENTS, hint: `${toBn(total)}টি বিষয়` }];
  return (
    <Dialog title="তুমি কোন বিভাগের?" icon={Layers} onClose={onClose}>
      <div className="dt-dlg">
        <p>বিভাগ বেছে নিলে শুধু সেই বিভাগের (আর সবার জন্য সাধারণ) বিষয়ের ডেইলি টাস্ক পাবে। পরে যেকোনো সময় বদলাতে পারবে।</p>
        <div className="dt-opts" role="radiogroup" aria-label="বিভাগ">
          {options.map((o, i) => (
            <button key={o.name} type="button" role="radio" aria-checked={current === o.name} data-autofocus={i === 0 ? "" : undefined} disabled={busy !== null} style={{ ["--i" as string]: i }} onClick={async () => { setBusy(o.name); await onPick(o.name); }}>
              <span className="dt-opt-ic"><Layers size={20} aria-hidden="true" /></span>
              <span className="dt-opt-t"><b>{o.name === ALL_DEPARTMENTS ? "সব বিষয়" : o.name}</b><small>{o.hint}</small></span>
              {busy === o.name ? <span className="dt-spin" aria-hidden="true" /> : current === o.name ? <Check size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function TaskCard({ task, index, revision, onChange }: { task: Task; index: number; revision: boolean; onChange: (delta: number) => void }) {
  const finished = task.doneToday >= task.target;
  const s = STANDING[task.standing];
  const pips = Math.max(task.target, task.doneToday);
  return (
    <li className="dt-task" data-done={finished} data-s={task.standing} style={{ ["--i" as string]: index }}>
      <div className="dt-task-top">
        <span className="dt-task-ic" aria-hidden="true">{finished ? <Check size={20} /> : <BookOpenCheck size={20} />}</span>
        <div className="dt-task-main">
          <h3>{task.name}</h3>
          <p><b>{revision ? "রিভিশন: " : ""}{toBn(task.target)}টি টপিক</b> পড়ো · প্রায় {minutesText(task.minutes)}</p>
        </div>
        <span className="dt-tag" data-s={task.standing}>{s.label}</span>
      </div>
      <p className="dt-why">{s.why(task)}</p>
      <ul className="dt-pips" aria-label={`${toBn(Math.min(task.doneToday, task.target))}/${toBn(task.target)} টপিক শেষ`}>
        {Array.from({ length: pips }, (_, k) => <li key={k} data-on={k < task.doneToday}>{k < task.doneToday ? <Check size={13} aria-hidden="true" /> : toBn(k + 1)}</li>)}
      </ul>
      <div className="dt-task-foot">
        <small>{revision ? "রিভিশন" : "মোট"} {toBn(Math.min(task.total, task.doneBefore + task.doneToday))}/{toBn(task.total)} শেষ</small>
        <div className="dt-step">
          <button type="button" className="dt-icon" aria-label={`${task.name}: একটি টপিক কমাও`} disabled={task.doneToday <= 0} onClick={() => onChange(-1)}><Minus size={16} aria-hidden="true" /></button>
          <button type="button" className="dt-btn dt-btn-primary" aria-label={`${task.name}: একটি টপিক শেষ হয়েছে`} disabled={task.doneBefore + task.doneToday >= task.total} onClick={() => onChange(1)}><Plus size={16} aria-hidden="true" />টপিক শেষ</button>
        </div>
      </div>
    </li>
  );
}

const minutesText = (m: number) => (m >= 60 ? `${toBn(Math.floor(m / 60))} ঘণ্টা${m % 60 ? ` ${toBn(m % 60)} মিনিট` : ""}` : `${toBn(m)} মিনিট`);
const heading = (mode: string, done: boolean, target: number) =>
  done ? "আজকের লক্ষ্য পূরণ হয়েছে!" : mode === "revision" ? "রিভিশনের সময়" : mode === "examday" ? "আজ পরীক্ষার দিন" : target === 0 ? "আজকের কোনো টাস্ক নেই" : "আজ এই টপিকগুলো পড়ো";
const sub = (mode: string, spread: number, per: number) =>
  mode === "revision" ? "পরীক্ষা খুব কাছে। নতুন টপিক নয়, দুর্বল বিষয়গুলো আগে আবার দেখে নাও।"
  : mode === "nodate" ? "পরীক্ষার তারিখ দিইনি বলে ৩০ দিনের হিসাবে সাজানো হয়েছে। তারিখ দিলে প্ল্যান আরও নিখুঁত হবে।"
  : mode === "examday" ? "শান্ত থাকো, ভালো করে পরীক্ষা দাও।"
  : `বাকি দিন ও তোমার পরীক্ষার ফল দেখে সাজানো: ${toBn(spread)} দিনে প্রতিদিন গড়ে ${toBn(Math.max(1, Math.round(per)))}টি টপিক।`;
