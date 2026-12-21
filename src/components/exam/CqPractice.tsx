import { ArrowLeft, Database, Eye, EyeOff, FileText, PenLine, Play, RotateCcw, Shuffle, Timer, Trophy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { Dropdown } from "@/components/exam/Dropdown";
import { ConfirmDialog, SubjectTile } from "@/components/exam/parts";
import type { CqSession } from "@/components/exam/types";
import { SUBJECTS, chapterById, type Cq, type Difficulty } from "@/lib/exam/bank";
import type { ExamCq } from "@/lib/exam/cqdb";
import { CQ_TOTAL, clock, type Mode } from "@/lib/exam/engine";
import { toBn } from "@/lib/exam-date";

const CQ_MINUTES = 15;
const DIFFICULTIES: { value: Difficulty | "all"; label: string; hint: string }[] = [
  { value: "all", label: "সব ধরনের", hint: "সহজ, মাঝারি ও কঠিন মিলিয়ে" },
  { value: "easy", label: "সহজ", hint: "প্রথম অনুশীলনের জন্য" },
  { value: "medium", label: "মাঝারি", hint: "পরীক্ষার মানের" },
  { value: "hard", label: "কঠিন", hint: "নিজেকে যাচাই করতে" },
];
const DIFF_BN: Record<Difficulty, string> = { easy: "সহজ", medium: "মাঝারি", hard: "কঠিন" };
/** Subject name of a question: from the Question Bank when it has one, else the built-in subject list. */
const subjectName = (cq: Cq) => cq.topic ?? SUBJECTS.find((s) => s.id === cq.subjectId)?.name ?? "";
/** The line under the title: the question's difficulty for bank questions, the chapter for built-in ones. */
const subtitle = (cq: Cq) => (cq.difficulty && cq.topic ? `${DIFF_BN[cq.difficulty]} প্রশ্ন` : (chapterById(cq.chapterId)?.name ?? ""));

export function CqBuilder({ bank, levelLabel, onStart }: { bank: ExamCq; levelLabel: string; onStart: (session: CqSession) => void }) {
  const [subjectId, setSubjectId] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [mode, setMode] = useState<Mode>("practice");
  const [offset, setOffset] = useState(0);

  // Keep a valid subject chosen: the first one with questions, or the same one after the list reloads.
  useEffect(() => {
    if (!bank.subjects.some((s) => s.id === subjectId)) setSubjectId(bank.subjects[0]?.id ?? "");
  }, [bank.subjects, subjectId]);
  // A new subject or difficulty starts on a random question of that kind.
  useEffect(() => setOffset(Math.floor(Math.random() * 1000)), [subjectId, difficulty]);

  const subject = bank.subjects.find((s) => s.id === subjectId);
  const list = useMemo(() => bank.items.filter((cq) => cq.subjectId === subjectId && (difficulty === "all" || cq.difficulty === difficulty)), [bank.items, subjectId, difficulty]);
  const cq = list.length ? list[offset % list.length] : undefined;
  const countOf = (d: Difficulty | "all") => bank.items.filter((item) => item.subjectId === subjectId && (d === "all" || item.difficulty === d)).length;

  return (
    <section className="ex-card ex-builder" aria-labelledby="ex-cq-h">
      <header className="ex-card-head">
        <span className="ex-head-ico" aria-hidden="true"><PenLine size={22} /></span>
        <div>
          <h2 id="ex-cq-h">সৃজনশীল প্রশ্নে হাত পাকাও</h2>
          <p>উদ্দীপক পড়ে ক, খ, গ, ঘ—চার ধাপেই নিজের মতো করে লেখো, তারপর আদর্শ উত্তরের সাথে মিলিয়ে নাও।</p>
        </div>
      </header>

      <div className="ex-grid">
        <Dropdown
          label="বিষয়"
          value={subjectId}
          disabled={bank.subjects.length === 0}
          placeholder="কোনো বিষয়ে প্রশ্ন নেই"
          leading={subjectId ? <SubjectTile subjectId={subjectId} size={30} /> : undefined}
          options={bank.subjects.map((item) => ({ value: item.id, label: item.name, hint: `${toBn(item.total)}টি সৃজনশীল`, icon: <SubjectTile subjectId={item.id} size={34} /> }))}
          onChange={setSubjectId}
        />
        <Dropdown
          label="কঠিনতা"
          value={difficulty}
          options={DIFFICULTIES.map((d) => ({ value: d.value, label: d.label, hint: `${d.hint} · ${toBn(countOf(d.value))}টি` }))}
          onChange={(value) => setDifficulty(value as Difficulty | "all")}
        />
      </div>
      <p className="ex-source"><Database size={17} aria-hidden="true" /><span><b>{levelLabel}</b><small>প্রশ্নভান্ডার থেকে</small></span></p>

      {cq ? (
        <blockquote className="ex-stem-preview" key={cq.id}>
          <small>{subject?.name} · {cq.difficulty ? DIFF_BN[cq.difficulty] : ""}</small>
          {cq.stem}
          {list.length > 1 && <button type="button" className="ex-btn ex-btn-soft ex-shuffle" onClick={() => setOffset((v) => v + 1)}><Shuffle size={16} aria-hidden="true" /> অন্য একটি দেখাও</button>}
        </blockquote>
      ) : (
        <p className="ex-stem-preview ex-stem-none">এই বাছাইয়ে কোনো সৃজনশীল প্রশ্ন নেই — কঠিনতা বদলে দেখো।</p>
      )}

      <p className="ex-label" id="ex-cq-mode">কীভাবে অনুশীলন করবে?</p>
      <div className="ex-modes" role="radiogroup" aria-labelledby="ex-cq-mode">
        <button type="button" role="radio" aria-checked={mode === "practice"} className="ex-mode" onClick={() => setMode("practice")}>
          <span className="ex-mode-ico"><Eye size={24} /></span>
          <span><b>অনুশীলন মোড</b><small>যেকোনো ধাপের আদর্শ উত্তর সাথে সাথে দেখো।</small></span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "exam"} className="ex-mode" onClick={() => setMode("exam")}>
          <span className="ex-mode-ico"><Timer size={24} /></span>
          <span><b>এক্সাম মোড</b><small>{toBn(CQ_MINUTES)} মিনিটে লিখে জমা দাও, তারপর আদর্শ উত্তর।</small></span>
        </button>
      </div>

      <footer className="ex-summary">
        <p>{cq ? <><b>চারটি ধাপ</b> · মোট {toBn(CQ_TOTAL(cq))} নম্বর{mode === "exam" && <> · <b>{toBn(CQ_MINUTES)} মিনিট</b></>}</> : "এই বিষয়ে এখনো প্রশ্ন নেই"}</p>
        <button type="button" className="ex-btn ex-btn-primary ex-start" disabled={!cq} onClick={() => cq && onStart({ cq, mode })}>
          <Play size={19} aria-hidden="true" /> শুরু করো
        </button>
      </footer>
    </section>
  );
}

type RunnerProps = { session: CqSession; onFinish: (score: number, total: number, seconds: number) => void; onExit: () => void };

/** Write each part, reveal the model answer, then mark yourself honestly. */
export function CqRunner({ session, onFinish, onExit }: RunnerProps) {
  const { cq, mode } = session;
  const exam = mode === "exam";
  const total = CQ_TOTAL(cq);
  const [drafts, setDrafts] = useState<string[]>(() => cq.parts.map(() => ""));
  const [shown, setShown] = useState<boolean[]>(() => cq.parts.map(() => false));
  const [marks, setMarks] = useState<(number | null)[]>(() => cq.parts.map(() => null));
  const [submitted, setSubmitted] = useState(!exam);
  const [elapsed, setElapsed] = useState(0);
  const [confirm, setConfirm] = useState<"exit" | "submit" | null>(null);
  const [finished, setFinished] = useState<{ score: number; seconds: number } | null>(null);
  const usedRef = useRef(0);

  useEffect(() => {
    if (finished || (exam && submitted)) return;
    const id = window.setInterval(() => !document.hidden && setElapsed((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [exam, submitted, finished]);
  useEffect(() => {
    if (exam && !submitted && elapsed >= CQ_MINUTES * 60) submit();
  });
  const submit = () => {
    usedRef.current = elapsed;
    setSubmitted(true);
    setShown(cq.parts.map(() => true));
    setConfirm(null);
  };

  const remaining = exam && !submitted ? Math.max(0, CQ_MINUTES * 60 - elapsed) : null;
  const score = marks.reduce<number>((sum, m) => sum + (m ?? 0), 0);
  const allRevealed = submitted && shown.every(Boolean);
  const allMarked = marks.every((m) => m !== null);

  if (finished) {
    const percent = Math.round((finished.score / total) * 100);
    return (
      <div className="ex-result">
        <section className="ex-card ex-hero" data-tone={percent >= 70 ? "good" : percent >= 50 ? "mid" : "low"}>
          <div className="ex-score">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="ex-score-bg" cx="60" cy="60" r="54" /><circle className="ex-score-fg" cx="60" cy="60" r="54" pathLength={100} style={{ strokeDasharray: `${percent} 100` }} /></svg>
            <span><b><CountUp value={finished.score} /></b><small>{toBn(total)} এর মধ্যে</small></span>
          </div>
          <div className="ex-hero-copy">
            <p className="ex-eyebrow"><Trophy size={15} aria-hidden="true" /> {subjectName(cq)} — সৃজনশীল</p>
            <h2>{percent >= 70 ? "চমৎকার লেখা!" : percent >= 50 ? "ভালো চেষ্টা" : "আরেকবার চেষ্টা করো"}</h2>
            <p>নিজের মূল্যায়নে তুমি {toBn(total)} নম্বরের মধ্যে {toBn(finished.score)} পেয়েছ। যে ধাপে নম্বর কম, সেটির আদর্শ উত্তর আবার পড়ে নাও।</p>
          </div>
        </section>
        <div className="ex-actions">
          <button type="button" className="ex-btn ex-btn-primary" onClick={onExit}><RotateCcw size={18} aria-hidden="true" /> আরেকটি সৃজনশীল দাও</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ex-run ex-cq" data-mode={mode}>
      <header className="ex-run-top">
        <button type="button" className="ex-icon-btn" onClick={() => setConfirm("exit")} aria-label="বের হও"><ArrowLeft size={20} /></button>
        <div className="ex-run-title">
          <b>{subjectName(cq)} — সৃজনশীল</b>
          <span>{subtitle(cq)} · মোট {toBn(total)} নম্বর</span>
        </div>
        {remaining !== null && (
          <span className={`ex-timer${remaining <= 60 ? " ex-timer-urgent" : ""}`} role="timer"><Timer size={17} aria-hidden="true" />{clock(remaining)}</span>
        )}
      </header>

      <div className="ex-cq-body">
        <aside className="ex-stem"><small><FileText size={15} aria-hidden="true" /> উদ্দীপক</small><p>{cq.stem}</p></aside>

        {cq.parts.map((part, i) => (
          <section key={part.label} className="ex-part" data-open={shown[i]}>
            <header>
              <span className="ex-part-key">{part.label}</span>
              <div><small>{part.kind}</small><h3>{part.q}</h3></div>
              <em>{toBn(part.marks)} নম্বর</em>
            </header>
            <textarea
              className="ex-write"
              rows={part.marks > 2 ? 5 : 3}
              placeholder="এখানে তোমার উত্তর লেখো…"
              aria-label={`${part.label} অংশের উত্তর`}
              value={drafts[i]}
              disabled={exam && submitted}
              onChange={(event) => setDrafts((prev) => prev.map((v, k) => (k === i ? event.target.value : v)))}
            />
            {!exam && (
              <button type="button" className="ex-btn ex-btn-soft ex-reveal-btn" aria-expanded={shown[i]} onClick={() => setShown((prev) => prev.map((v, k) => (k === i ? !v : v)))}>
                {shown[i] ? <><EyeOff size={17} aria-hidden="true" /> আদর্শ উত্তর লুকাও</> : <><Eye size={17} aria-hidden="true" /> আদর্শ উত্তর দেখো</>}
              </button>
            )}
            {shown[i] && (
              <div className="ex-model">
                <b>আদর্শ উত্তর</b>
                <p>{part.model || "এই ধাপের আদর্শ উত্তর এখনও যোগ করা হয়নি। নিজের লেখা শিক্ষকের সাথে মিলিয়ে নাও।"}</p>
                <div className="ex-self" role="radiogroup" aria-label={`${part.label} অংশে নিজের নম্বর`}>
                  <span>তুমি কত পেতে?</span>
                  {Array.from({ length: part.marks + 1 }, (_, m) => (
                    <button key={m} type="button" role="radio" aria-checked={marks[i] === m} onClick={() => setMarks((prev) => prev.map((v, k) => (k === i ? m : v)))}>{toBn(m)}</button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ))}
      </div>

      <footer className="ex-run-foot">
        <span className="ex-hint">{!submitted ? "সব ধাপ লিখে জমা দাও" : allRevealed ? (allMarked ? `নিজের মূল্যায়ন: ${toBn(score)}/${toBn(total)}` : "প্রতি ধাপে নিজের নম্বর বেছে নাও") : "প্রতি ধাপের আদর্শ উত্তর দেখে নম্বর দাও"}</span>
        {!submitted ? (
          <button type="button" className="ex-btn ex-btn-primary" onClick={() => setConfirm("submit")}>জমা দাও</button>
        ) : (
          <button type="button" className="ex-btn ex-btn-primary" disabled={!allRevealed || !allMarked} onClick={() => { setFinished({ score, seconds: usedRef.current || elapsed }); onFinish(score, total, usedRef.current || elapsed); }}>ফলাফল দেখো</button>
        )}
      </footer>

      <ConfirmDialog open={confirm === "submit"} title="উত্তর জমা দেবে?" text="জমা দিলে আদর্শ উত্তর দেখা যাবে, কিন্তু লেখা আর বদলানো যাবে না।" confirm="জমা দাও" cancel="আরেকটু লিখি" onConfirm={submit} onCancel={() => setConfirm(null)} />
      <ConfirmDialog open={confirm === "exit"} title="বের হবে?" text="এখন বের হলে তোমার লেখা সেভ হবে না।" confirm="বের হও" danger onConfirm={onExit} onCancel={() => setConfirm(null)} />
    </div>
  );
}
