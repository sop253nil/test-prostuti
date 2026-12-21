import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, GraduationCap, PenLine, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CqBuilder, CqRunner } from "@/components/exam/CqPractice";
import { Dropdown } from "@/components/exam/Dropdown";
import { McqBuilder } from "@/components/exam/McqBuilder";
import { ModelTests } from "@/components/exam/ModelTests";
import { QuizResult } from "@/components/exam/QuizResult";
import { QuizRunner } from "@/components/exam/QuizRunner";
import { RecentResults } from "@/components/exam/RecentResults";
import type { CqSession, QuizSession } from "@/components/exam/types";
import { pushAttempt } from "@/lib/exam/sync";
import { buildReview, loadAttempts, saveAttempt, summarize, type Answers, type Attempt } from "@/lib/exam/engine";
import { SUBJECTS } from "@/lib/exam/bank";
import { questionCountsQuery, useExamBank } from "@/lib/exam/bankdb";
import { cqCountsQuery, useExamCq } from "@/lib/exam/cqdb";
import { groupLevels } from "@/lib/levels";
import { useLevels } from "@/lib/levels.query";
import { toBn } from "@/lib/exam-date";

type Tab = "mcq" | "cq" | "model";
const TABS: { id: Tab; label: string; icon: typeof PenLine }[] = [
  { id: "mcq", label: "MCQ অনুশীলন", icon: ClipboardCheck },
  { id: "cq", label: "সৃজনশীল (CQ)", icon: PenLine },
  { id: "model", label: "মডেল ও লাইভ টেস্ট", icon: Trophy },
];

type View =
  | { k: "hub" }
  | { k: "quiz"; session: QuizSession; run: number }
  | { k: "result"; session: QuizSession; answers: Answers; seconds: number }
  | { k: "cq"; session: CqSession; run: number };

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

/** "পরীক্ষা ও অনুশীলন": build a practice set, sit an exam, or join a model/live test. */
export function ExamHub({ userId, level: ownLevel, aside }: { userId: string; level?: string | null; aside?: ReactNode }) {
  const [tab, setTab] = useState<Tab>("mcq");
  // Questions come from the Question Bank, per level. It starts on the student's own level and can be switched.
  const { all: levels } = useLevels();
  const counts = useQuery(questionCountsQuery);
  const [picked, setPicked] = useState<string | null>(null);
  const level = picked ?? ownLevel ?? "";
  const levelItem = levels.find((l) => l.value === level);
  const bank = useExamBank(level || null);
  const cqCounts = useQuery(cqCountsQuery);
  const cqBank = useExamCq(level || null);
  const offered = levels.filter((l) => (counts.data?.[l.value] ?? 0) + (cqCounts.data?.[l.value] ?? 0) > 0 || l.value === level);
  const [view, setView] = useState<View>({ k: "hub" });
  const [attempts, setAttempts] = useState<Attempt[]>(() => loadAttempts(userId));
  const root = useRef<HTMLDivElement>(null);

  // Each new screen starts at the top.
  useEffect(() => {
    root.current?.scrollIntoView({ block: "start" });
    window.scrollTo({ top: 0 });
  }, [view.k]);

  const record = useCallback(
    (attempt: Omit<Attempt, "id" | "at">) => {
      const full: Attempt = { ...attempt, id: newId(), at: new Date().toISOString() };
      setAttempts(saveAttempt(userId, full));
      void pushAttempt(full);
    },
    [userId],
  );

  const startQuiz = (session: QuizSession) => setView({ k: "quiz", session, run: Date.now() });
  const finishQuiz = (session: QuizSession, answers: Answers, seconds: number) => {
    const result = summarize(session.questions, answers);
    record({ kind: session.kind, title: session.title, mode: session.mode, correct: result.correct, total: result.total, percent: result.percent, seconds, review: buildReview(session.questions, answers) });
    setView({ k: "result", session, answers, seconds });
  };

  if (view.k === "quiz") {
    return (
      <div ref={root} className="ex-root ex-focus">
        <QuizRunner key={view.run} session={view.session} onFinish={(answers, seconds) => finishQuiz(view.session, answers, seconds)} onExit={() => setView({ k: "hub" })} />
      </div>
    );
  }
  if (view.k === "result") {
    const { session, answers } = view;
    return (
      <div ref={root} className="ex-root ex-focus">
        <QuizResult
          session={session}
          answers={answers}
          seconds={view.seconds}
          onHome={() => setView({ k: "hub" })}
          onAgain={() => session.rebuild && startQuiz({ ...session, questions: session.rebuild() })}
          onRetryWrong={() => {
            const missed = session.questions.filter((question, i) => answers[i] !== question.answer);
            startQuiz({ title: "ভুলগুলো আবার", kind: "mcq", mode: "practice", questions: missed, seconds: null });
          }}
        />
      </div>
    );
  }
  if (view.k === "cq") {
    return (
      <div ref={root} className="ex-root ex-focus">
        <CqRunner
          key={view.run}
          session={view.session}
          onFinish={(score, total, seconds) =>
            record({ kind: "cq", title: `${view.session.cq.topic ?? SUBJECTS.find((s) => s.id === view.session.cq.subjectId)?.name ?? ""} — সৃজনশীল`, mode: view.session.mode, correct: score, total, percent: Math.round((score / total) * 100), seconds })
          }
          onExit={() => setView({ k: "hub" })}
        />
      </div>
    );
  }

  return (
    <div ref={root} className="ex-root">
      <header className="ex-header">
        <div>
          <h1>পরীক্ষা ও অনুশীলন</h1>
          <p>কী শিখলেন, কতটা মনে আছে—নিজেই দেখে নিন।</p>
        </div>
        {aside}
      </header>

      <div className="ex-tabs" role="tablist" aria-label="পরীক্ষার ধরন">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" id={`ex-tab-${id}`} aria-selected={tab === id} aria-controls="ex-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
            onKeyDown={(event) => {
              const i = TABS.findIndex((t) => t.id === tab);
              if (event.key === "ArrowRight") setTab(TABS[(i + 1) % TABS.length]!.id);
              if (event.key === "ArrowLeft") setTab(TABS[(i + TABS.length - 1) % TABS.length]!.id);
            }}>
            <Icon size={19} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <div className="ex-panel" id="ex-panel" role="tabpanel" aria-labelledby={`ex-tab-${tab}`} key={tab}>
        {(
          <div className="ex-levelbar">
            <Dropdown
              label="লেভেল"
              value={level}
              placeholder="লেভেল বেছে নাও"
              leading={<GraduationCap size={20} aria-hidden="true" className="ex-select-ico" />}
              options={offered.map((l) => ({ value: l.value, label: l.label, hint: `${toBn(counts.data?.[l.value] ?? 0)}টি MCQ · ${toBn(cqCounts.data?.[l.value] ?? 0)}টি CQ${l.value === ownLevel ? " · তোমার লেভেল" : ""}`, icon: <GraduationCap size={18} /> }))}
              onChange={setPicked}
            />
            <p>{bank.isPending || cqBank.isPending ? "প্রশ্ন আনা হচ্ছে…" : bank.failed ? "প্রশ্ন আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।" : `${levelItem?.label ?? "এই লেভেলে"} ${toBn(bank.pool.length)}টি MCQ ও ${toBn(cqBank.items.length)}টি সৃজনশীল প্রশ্ন আছে`}</p>
          </div>
        )}
        {tab === "mcq" && (bank.subjects.length > 0 ? <McqBuilder bank={bank} levelLabel={levelItem?.label ?? ""} onStart={startQuiz} /> : <NoQuestions pending={bank.isPending} failed={bank.failed} label={levelItem?.label ?? ""} />)}
        {tab === "cq" && (cqBank.subjects.length > 0 ? <CqBuilder bank={cqBank} levelLabel={levelItem?.label ?? ""} onStart={(session) => setView({ k: "cq", session, run: Date.now() })} /> : <NoQuestions pending={cqBank.isPending} failed={cqBank.failed} label={levelItem?.label ?? ""} kind="সৃজনশীল প্রশ্ন" />)}
        {tab === "model" && <ModelTests level={level} bank={bank} onStart={startQuiz} />}
      </div>

      <RecentResults attempts={attempts} />
    </div>
  );
}

function NoQuestions({ pending, failed, label, kind = "প্রশ্ন" }: { pending: boolean; failed: boolean; label: string; kind?: string }) {
  return (
    <section className="ex-card ex-none" aria-live="polite">
      <span className="ex-head-ico" aria-hidden="true"><ClipboardCheck size={22} /></span>
      <h2>{pending ? "প্রশ্ন আনা হচ্ছে…" : failed ? "প্রশ্ন আনা যায়নি" : `${label || "এই লেভেল"}-এ এখনও ${kind} যোগ হয়নি`}</h2>
      <p>{pending ? "একটু অপেক্ষা করো।" : failed ? "ইন্টারনেট দেখে পেজটা আবার খোলো।" : "উপরের তালিকা থেকে প্রশ্ন আছে এমন অন্য লেভেল বেছে অনুশীলন করতে পারো। তোমার লেভেলের প্রশ্ন শিগগির যোগ হবে।"}</p>
    </section>
  );
}
