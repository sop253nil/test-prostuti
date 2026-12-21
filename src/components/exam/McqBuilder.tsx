import { BrainCircuit, Database, Play, Sparkles, Timer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dropdown } from "@/components/exam/Dropdown";
import { SubjectTile } from "@/components/exam/parts";
import type { Difficulty } from "@/lib/exam/bank";
import type { ExamBank } from "@/lib/exam/bankdb";
import { buildQuiz, examSeconds, matchingQuestions, type Mode } from "@/lib/exam/engine";
import type { QuizSession } from "@/components/exam/types";
import { toBn } from "@/lib/exam-date";

const DIFFICULTIES: { value: Difficulty | "all"; label: string; hint: string }[] = [
  { value: "all", label: "সব ধরনের", hint: "সহজ, মাঝারি ও কঠিন মিলিয়ে" },
  { value: "easy", label: "সহজ", hint: "ভিত্তি মজবুত করতে" },
  { value: "medium", label: "মাঝারি", hint: "নিয়মিত অনুশীলনের জন্য" },
  { value: "hard", label: "কঠিন", hint: "নিজেকে চ্যালেঞ্জ করতে" },
];
const COUNTS = [5, 10, 15, 20];

/** "নিজের পরীক্ষা সাজিয়ে নিন": subject, chapters, size, difficulty and mode. */
export function McqBuilder({ bank, levelLabel, onStart }: { bank: ExamBank; levelLabel: string; onStart: (session: QuizSession) => void }) {
  const [subjectId, setSubjectId] = useState("");
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [mode, setMode] = useState<Mode>("practice");

  // Keep a valid subject chosen: the first one with questions, or the same one after the list reloads.
  useEffect(() => {
    if (!bank.subjects.some((s) => s.id === subjectId)) setSubjectId(bank.subjects[0]?.id ?? "");
  }, [bank.subjects, subjectId]);
  const subject = bank.subjects.find((s) => s.id === subjectId);
  const pool = useMemo(() => matchingQuestions({ subjectId, chapterIds: null, difficulty }, bank.pool), [subjectId, difficulty, bank.pool]);
  const available = pool.length;
  const counts = COUNTS.filter((n) => n < available);
  const options = available > 0 ? [...counts, available] : [];
  const effective = Math.min(count, available);
  const subjectName = subject?.name ?? "";
  const canStart = available > 0;

  const start = () => {
    if (!canStart) return;
    const title = `${subjectName} — MCQ ${mode === "exam" ? "পরীক্ষা" : "অনুশীলন"}`;
    const rebuild = () => buildQuiz(pool, effective);
    onStart({ title, kind: "mcq", mode, questions: rebuild(), seconds: mode === "exam" ? examSeconds(effective) : null, rebuild });
  };

  return (
    <section className="ex-card ex-builder" aria-labelledby="ex-builder-h">
      <header className="ex-card-head">
        <span className="ex-head-ico" aria-hidden="true"><Sparkles size={22} /></span>
        <div>
          <h2 id="ex-builder-h">নিজের পরীক্ষা সাজিয়ে নিন</h2>
          <p>ছোট থেকে শুরু করুন। নিয়মিত অনুশীলনই আসল।</p>
        </div>
      </header>

      <div className="ex-grid">
        <Dropdown
          label="বিষয়"
          value={subjectId}
          disabled={bank.subjects.length === 0}
          placeholder="কোনো বিষয়ে প্রশ্ন নেই"
          leading={subjectId ? <SubjectTile subjectId={subjectId} size={30} /> : undefined}
          options={bank.subjects.map((item) => ({ value: item.id, label: item.name, hint: `${toBn(item.total)}টি প্রশ্ন`, icon: <SubjectTile subjectId={item.id} size={34} /> }))}
          onChange={setSubjectId}
        />
        <p className="ex-source"><Database size={17} aria-hidden="true" /><span><b>{levelLabel}</b><small>প্রশ্নভান্ডার থেকে</small></span></p>
      </div>

      <div className="ex-grid">
        <Dropdown
          label="প্রশ্নসংখ্যা"
          value={effective}
          disabled={!available}
          placeholder="কোনো প্রশ্ন নেই"
          leading={<BrainCircuit size={20} aria-hidden="true" className="ex-select-ico" />}
          options={options.map((n) => ({ value: n, label: `${toBn(n)}টি প্রশ্ন${n === available && !COUNTS.includes(n) ? " (সব)" : ""}`, hint: `আনুমানিক ${toBn(n)} মিনিট`, icon: <BrainCircuit size={18} /> }))}
          onChange={setCount}
        />
        <Dropdown
          label="কঠিনতা"
          value={difficulty}
          leading={<span className={`ex-dots ex-dots-${difficulty}`} aria-hidden="true"><i /><i /><i /></span>}
          options={DIFFICULTIES.map((d) => ({ ...d, hint: `${d.hint} · ${toBn(d.value === "all" ? (subject?.total ?? 0) : (subject?.[d.value] ?? 0))}টি`, icon: <span className={`ex-dots ex-dots-${d.value}`} aria-hidden="true"><i /><i /><i /></span> }))}
          onChange={(v) => setDifficulty(v as Difficulty | "all")}
        />
      </div>

      <p className="ex-label" id="ex-mode-l">কীভাবে অনুশীলন করবেন?</p>
      <div className="ex-modes" role="radiogroup" aria-labelledby="ex-mode-l">
        <button type="button" role="radio" aria-checked={mode === "practice"} className="ex-mode" onClick={() => setMode("practice")}>
          <span className="ex-mode-ico"><BrainCircuit size={24} /></span>
          <span><b>প্র্যাকটিস মোড</b><small>প্রতি উত্তরের পরই ব্যাখ্যা দেখুন। ভুল বুঝে এগিয়ে যান।</small></span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "exam"} className="ex-mode" onClick={() => setMode("exam")}>
          <span className="ex-mode-ico"><Timer size={24} /></span>
          <span><b>এক্সাম মোড</b><small>সময় ধরে পরীক্ষা। জমা দেওয়ার পর ফলাফল।</small></span>
        </button>
      </div>

      <footer className="ex-summary">
        <p aria-live="polite">
          {canStart ? (
            <>
              <b>{toBn(effective)}টি প্রশ্ন</b> · {subjectName}
              {mode === "exam" && <> · <b>{toBn(effective)} মিনিট</b></>}
            </>
          ) : "এই বাছাইয়ে কোনো প্রশ্ন নেই — কঠিনতা বদলাও"}
          {canStart && <small>এই বাছাইয়ে মোট {toBn(available)}টি প্রশ্ন আছে</small>}
        </p>
        <button type="button" className="ex-btn ex-btn-primary ex-start" disabled={!canStart} onClick={start}>
          <Play size={19} aria-hidden="true" />
          {mode === "exam" ? "পরীক্ষা শুরু করো" : "অনুশীলন শুরু করো"}
        </button>
      </footer>
    </section>
  );
}
