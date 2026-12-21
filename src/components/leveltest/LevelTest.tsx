import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, Check, Clock3, RotateCcw, Sparkles, Target, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SubjectTile } from "@/components/exam/parts";
import { CHAPTERS, SUBJECTS, subjectById } from "@/lib/exam/bank";
import { clock, examSeconds, type QuizQuestion } from "@/lib/exam/engine";
import { BANDS, LEVELS, buildLevelPaper, levelById, poolFor, report, type LevelId } from "@/lib/exam/leveltest";

const DIGITS = "০১২৩৪৫৬৭৮৯";
const bn = (n: number | string) => String(n).replace(/\d/g, (d) => DIGITS[Number(d)] ?? d);
const LABELS = ["ক", "খ", "গ", "ঘ"];
const DIFF: Record<string, string> = { easy: "সহজ", medium: "মাঝারি", hard: "কঠিন" };
const STEPS = ["লেভেল", "বিষয়", "টপিক", "পরীক্ষা"];

type Stage = "level" | "subject" | "topic" | "exam" | "result";
type Props = { open: boolean; onOpenChange: (open: boolean) => void; onSignup: () => void };

export function LevelTest({ open, onOpenChange, onSignup }: Props) {
  const [stage, setStage] = useState<Stage>("level");
  const [level, setLevel] = useState<LevelId | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [chapters, setChapters] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [paper, setPaper] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(0);
  const [used, setUsed] = useState(0);
  const body = useRef<HTMLDivElement>(null);

  const reset = useCallback(() => {
    setStage("level"); setLevel(null); setSubjectId(null); setChapters([]); setCount(10); setPaper([]); setAnswers([]); setIndex(0);
  }, []);
  useEffect(() => { if (open) reset(); }, [open, reset]);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [stage, index]);

  const subjectChapters = useMemo(() => CHAPTERS.filter((c) => c.subjectId === subjectId), [subjectId]);
  const chosen = chapters.length ? chapters : null;
  const available = subjectId ? poolFor(subjectId, chosen).length : 0;
  const take = Math.min(count, available);

  const finish = useCallback((seconds: number) => { setUsed(seconds); setStage("result"); }, []);

  // Countdown: one minute per question, submits itself at zero.
  useEffect(() => {
    if (stage !== "exam") return;
    const end = Date.now() + left * 1000;
    const total = left;
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining <= 0) { window.clearInterval(id); finish(total); }
    }, 500);
    return () => window.clearInterval(id);
    // Start the clock once per exam, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage === "exam"]);

  const start = () => {
    if (!level || !subjectId) return;
    const questions = buildLevelPaper({ level, subjectId, chapterIds: chosen, count: take });
    setPaper(questions); setAnswers(questions.map(() => null)); setIndex(0); setLeft(examSeconds(questions.length)); setStage("exam");
  };
  const submit = () => finish(examSeconds(paper.length) - left);
  const stepNo = stage === "level" ? 0 : stage === "subject" ? 1 : stage === "topic" ? 2 : 3;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="lt-overlay" />
        <Dialog.Content className="lt-dialog" aria-describedby={undefined} onInteractOutside={(e) => stage === "exam" && e.preventDefault()}>
          <header className="lt-head">
            <div className="lt-title">
              <span className="lt-badge" aria-hidden="true"><Target size={20} /></span>
              <div>
                <Dialog.Title>ফ্রি লেভেল টেস্ট</Dialog.Title>
                <p>সাইন আপ ছাড়াই — লেভেল, বিষয় আর টপিক বেছে নাও</p>
              </div>
            </div>
            <Dialog.Close className="lt-x" aria-label="বন্ধ করো"><X size={18} /></Dialog.Close>
          </header>

          {stage !== "result" && (
            <ol className="lt-steps" aria-label="ধাপ">
              {STEPS.map((name, i) => (
                <li key={name} className={i < stepNo ? "is-done" : i === stepNo ? "is-on" : ""} aria-current={i === stepNo ? "step" : undefined}>
                  <span>{i < stepNo ? <Check size={14} strokeWidth={3} /> : bn(i + 1)}</span>
                  <em>{name}</em>
                </li>
              ))}
            </ol>
          )}

          <div className="lt-body" ref={body}>
            {stage === "level" && (
              <section key="level" className="lt-pane">
                <h3>তুমি কোন স্তরে পড়ো?</h3>
                <div className="lt-grid lt-levels" role="radiogroup" aria-label="লেভেল">
                  {LEVELS.map((item, i) => (
                    <button key={item.id} type="button" role="radio" aria-checked={level === item.id} className={`lt-card ${level === item.id ? "is-sel" : ""}`} style={{ ["--i" as string]: i }} onClick={() => setLevel(item.id)}>
                      <b>{item.name}</b><small>{item.note}</small>
                      <span className="lt-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {stage === "subject" && (
              <section key="subject" className="lt-pane">
                <h3>কোন বিষয়ে পরীক্ষা দেবে?</h3>
                <div className="lt-grid lt-subjects" role="radiogroup" aria-label="বিষয়">
                  {SUBJECTS.map((s, i) => (
                    <button key={s.id} type="button" role="radio" aria-checked={subjectId === s.id} className={`lt-card lt-sub ${subjectId === s.id ? "is-sel" : ""}`} style={{ ["--i" as string]: i }} onClick={() => { setSubjectId(s.id); setChapters([]); }}>
                      <SubjectTile subjectId={s.id} size={46} />
                      <b>{s.name}</b><small>{bn(poolFor(s.id, null).length)}টি প্রশ্ন</small>
                      <span className="lt-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {stage === "topic" && subjectId && (
              <section key="topic" className="lt-pane">
                <h3>টপিক ঠিক করো</h3>
                <p className="lt-hint">অধ্যায় বেছে নাও, না বাছলে পুরো বিষয় থেকে প্রশ্ন আসবে।</p>
                <div className="lt-chips" role="group" aria-label="অধ্যায়">
                  <button type="button" className={`lt-chip ${chapters.length === 0 ? "is-sel" : ""}`} aria-pressed={chapters.length === 0} onClick={() => setChapters([])}>সব অধ্যায়</button>
                  {subjectChapters.map((c) => {
                    const on = chapters.includes(c.id);
                    return <button key={c.id} type="button" className={`lt-chip ${on ? "is-sel" : ""}`} aria-pressed={on} onClick={() => setChapters(on ? chapters.filter((x) => x !== c.id) : [...chapters, c.id])}>{c.name}</button>;
                  })}
                </div>
                <h4>প্রশ্নের সংখ্যা</h4>
                <div className="lt-seg" role="radiogroup" aria-label="প্রশ্নের সংখ্যা">
                  {[5, 10, 15].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={count === n} className={count === n ? "is-sel" : ""} onClick={() => setCount(n)}>{bn(n)}টি</button>
                  ))}
                </div>
                <p className="lt-sum" aria-live="polite">
                  <Sparkles size={16} /> {available ? <>মোট <b>{bn(take)}টি</b> প্রশ্ন · সময় <b>{bn(Math.ceil(examSeconds(take) / 60))} মিনিট</b></> : "এই টপিকে প্রশ্ন নেই"}
                  {available > 0 && take < count && <> · এই টপিকে আছে মাত্র {bn(available)}টি</>}
                </p>
              </section>
            )}

            {stage === "exam" && paper[index] && (
              <section key={`q${index}`} className="lt-pane lt-exam">
                <div className="lt-qtop">
                  <span>প্রশ্ন <b>{bn(index + 1)}</b>/{bn(paper.length)}</span>
                  <span className={`lt-timer ${left <= 30 ? "is-low" : ""}`} role="timer"><Clock3 size={15} /> {bn(clock(left))}</span>
                </div>
                <div className="lt-bar" role="progressbar" aria-valuemin={0} aria-valuemax={paper.length} aria-valuenow={answers.filter((a) => a !== null).length} aria-label="উত্তর দেওয়া"><i style={{ width: `${(answers.filter((a) => a !== null).length / paper.length) * 100}%` }} /></div>
                <h3 className="lt-q">{paper[index]?.q}</h3>
                <div className="lt-opts" role="radiogroup" aria-label="উত্তর">
                  {paper[index]?.options.map((opt, i) => (
                    <button key={i} type="button" role="radio" aria-checked={answers[index] === i} className={`lt-opt ${answers[index] === i ? "is-sel" : ""}`} style={{ ["--i" as string]: i }} onClick={() => setAnswers(answers.map((a, k) => (k === index ? i : a)))}>
                      <span>{LABELS[i]}</span><em>{opt}</em>
                    </button>
                  ))}
                </div>
                <div className="lt-dots" aria-label="প্রশ্ন নেভিগেশন">
                  {paper.map((_, i) => <button key={i} type="button" aria-label={`প্রশ্ন ${bn(i + 1)}`} aria-current={i === index} className={`${i === index ? "is-cur" : ""} ${answers[i] !== null ? "is-ans" : ""}`} onClick={() => setIndex(i)}>{bn(i + 1)}</button>)}
                </div>
              </section>
            )}

            {stage === "result" && <Result paper={paper} answers={answers} used={used} level={level ?? "ssc"} subjectId={subjectId ?? ""} />}
          </div>

          <footer className="lt-foot">
            {stage === "level" && <><span /><button type="button" className="btn p lt-next" disabled={!level} onClick={() => setStage("subject")}>পরবর্তী <ArrowRight size={18} /></button></>}
            {stage === "subject" && <><button type="button" className="lt-back" onClick={() => setStage("level")}><ArrowLeft size={18} /> ফিরে যাও</button><button type="button" className="btn p lt-next" disabled={!subjectId} onClick={() => setStage("topic")}>পরবর্তী <ArrowRight size={18} /></button></>}
            {stage === "topic" && <><button type="button" className="lt-back" onClick={() => setStage("subject")}><ArrowLeft size={18} /> ফিরে যাও</button><button type="button" className="btn p lt-next" disabled={!available} onClick={start}>পরীক্ষা শুরু করো <ArrowRight size={18} /></button></>}
            {stage === "exam" && (
              <>
                <button type="button" className="lt-back" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft size={18} /> আগের</button>
                {index < paper.length - 1
                  ? <button type="button" className="btn p lt-next" onClick={() => setIndex(index + 1)}>পরের প্রশ্ন <ArrowRight size={18} /></button>
                  : <button type="button" className="btn p lt-next" onClick={submit}>জমা দাও <Check size={18} /></button>}
              </>
            )}
            {stage === "result" && <><button type="button" className="lt-back" onClick={reset}><RotateCcw size={17} /> আবার দাও</button><button type="button" className="btn p lt-next" onClick={onSignup}>ফ্রি সাইন আপ করো <ArrowRight size={18} /></button></>}
          </footer>
          {stage === "exam" && index === paper.length - 1 && answers.some((a) => a === null) && <p className="lt-warn" role="status">{bn(answers.filter((a) => a === null).length)}টি প্রশ্নের উত্তর বাকি আছে — তবুও জমা দিতে পারো।</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function useCountUp(target: number, ms = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(target); return; }
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return value;
}

function Result({ paper, answers, used, level, subjectId }: { paper: QuizQuestion[]; answers: (number | null)[]; used: number; level: LevelId; subjectId: string }) {
  const r = useMemo(() => report(paper, answers), [paper, answers]);
  const subject = subjectById(subjectId)?.name ?? "";
  const levelName = levelById(level).short;
  const shown = useCountUp(r.percent);
  const [armed, setArmed] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setArmed(true)); return () => cancelAnimationFrame(id); }, []);
  const C = 2 * Math.PI * 52;
  const band = BANDS[r.band];
  const wrong = paper.map((q, i) => ({ q, i })).filter(({ q, i }) => answers[i] !== q.answer);
  return (
    <section className={`lt-pane lt-res band-${r.band}`}>
      <div className="lt-score">
        <div className="lt-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" className="trk" /><circle cx="60" cy="60" r="52" className="val" strokeDasharray={C} strokeDashoffset={armed ? C * (1 - r.percent / 100) : C} /></svg>
          <b>{bn(shown)}<small>%</small></b>
        </div>
        <div>
          <span className="lt-band">{band.title}</span>
          <h3>{subject} · {levelName}</h3>
          <p>{band.text(subject, levelName)}</p>
        </div>
      </div>
      <ul className="lt-stats">
        <li><b>{bn(r.correct)}</b><span>সঠিক</span></li>
        <li><b>{bn(r.wrong)}</b><span>ভুল</span></li>
        <li><b>{bn(r.skipped)}</b><span>বাকি</span></li>
        <li><b>{bn(clock(used))}</b><span>সময়</span></li>
      </ul>
      <h4>অধ্যায় অনুযায়ী অবস্থা</h4>
      <ul className="lt-chap">
        {r.byChapter.map((c, i) => {
          const p = c.total ? Math.round((c.correct / c.total) * 100) : 0;
          return (
            <li key={c.chapterId} style={{ ["--i" as string]: i }}>
              <div><span>{c.name}</span><em>{bn(c.correct)}/{bn(c.total)}</em></div>
              <div className="lt-meter"><i className={p >= 70 ? "ok" : p >= 40 ? "mid" : "low"} style={{ width: armed ? `${Math.max(p, 4)}%` : "0%" }} /></div>
            </li>
          );
        })}
      </ul>
      {r.byDifficulty.length > 1 && <div className="lt-diff">{r.byDifficulty.map((d) => <span key={d.difficulty}>{DIFF[d.difficulty]} <b>{bn(d.correct)}/{bn(d.total)}</b></span>)}</div>}
      <div className="lt-advice">
        <h4>পরবর্তী পদক্ষেপ</h4>
        {r.weak.length ? <p>আগে এগুলো ঝালিয়ে নাও: <b>{r.weak.map((c) => c.name).join("، ")}</b>।</p> : <p>সব অধ্যায়েই তুমি ভালো করেছো — এবার কঠিন প্রশ্ন আর মডেল টেস্ট চেষ্টা করো।</p>}
        <p className="lt-note">এটি অল্প প্রশ্নের একটি দ্রুত আন্দাজ, চূড়ান্ত মূল্যায়ন নয়। সাইন আপ করলে অনুশীলন, মডেল টেস্ট আর অগ্রগতির ইতিহাস পাবে।</p>
      </div>
      {wrong.length > 0 && (
        <details className="lt-review">
          <summary>ভুল ও বাদ পড়া উত্তরের ব্যাখ্যা দেখো ({bn(wrong.length)})</summary>
          {wrong.map(({ q, i }) => (
            <div key={q.id} className="lt-rq">
              <p>{q.q}</p>
              <small>{answers[i] === null ? "উত্তর দাওনি" : <>তোমার উত্তর: <s>{q.options[answers[i] as number]}</s></>} · সঠিক: <b>{q.options[q.answer]}</b></small>
              <em>{q.explain}</em>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
