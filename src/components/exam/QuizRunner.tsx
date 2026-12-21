import { ArrowLeft, ArrowRight, CheckCircle2, Flag, Lightbulb, Radio, Timer, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog, SubjectTile } from "@/components/exam/parts";
import type { QuizSession } from "@/components/exam/types";
import { chapterById } from "@/lib/exam/bank";
import { clock, type Answers } from "@/lib/exam/engine";
import { toBn } from "@/lib/exam-date";

const LETTERS = ["ক", "খ", "গ", "ঘ"];
const DIFF: Record<string, string> = { easy: "সহজ", medium: "মাঝারি", hard: "কঠিন" };

type Props = { session: QuizSession; onFinish: (answers: Answers, seconds: number) => void; onExit: () => void };

/** One question at a time. Practice shows the explanation straight away; exam mode keeps answers until submit. */
export function QuizRunner({ session, onFinish, onExit }: Props) {
  const { questions, mode, seconds: limit } = session;
  const practice = mode === "practice";
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>(() => questions.map(() => null));
  const [flags, setFlags] = useState<boolean[]>(() => questions.map(() => false));
  const [elapsed, setElapsed] = useState(0);
  const [confirm, setConfirm] = useState<"submit" | "exit" | null>(null);
  const done = useRef(false);

  const question = questions[index];
  const remaining = limit === null ? null : Math.max(0, limit - elapsed);
  const given = answers[index] ?? null;
  const locked = practice && given !== null;
  const answered = answers.filter((a) => a !== null).length;

  const finish = useCallback(
    (final: Answers, used: number) => {
      if (done.current) return;
      done.current = true;
      onFinish(final, used);
    },
    [onFinish],
  );

  const latest = useRef({ answers, elapsed });
  latest.current = { answers, elapsed };
  useEffect(() => {
    const id = window.setInterval(() => !document.hidden && setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (limit !== null && elapsed >= limit) finish(latest.current.answers, limit);
  }, [elapsed, limit, finish]);

  const choose = (option: number) => {
    if (locked) return;
    setAnswers((prev) => prev.map((value, i) => (i === index ? (!practice && value === option ? null : option) : value)));
  };
  const go = (to: number) => setIndex(Math.min(Math.max(to, 0), questions.length - 1));
  const last = index === questions.length - 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (confirm || (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
      if (event.key >= "1" && event.key <= "4") choose(Number(event.key) - 1);
      else if (event.key === "ArrowRight" && (!practice || locked)) go(index + 1);
      else if (event.key === "ArrowLeft" && !practice) go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pct = useMemo(() => Math.round(((index + (locked ? 1 : 0)) / questions.length) * 100), [index, locked, questions.length]);
  if (!question) return null;
  const urgent = remaining !== null && remaining <= 60;

  return (
    <div className="ex-run" data-mode={mode}>
      <header className="ex-run-top">
        <button type="button" className="ex-icon-btn" onClick={() => setConfirm("exit")} aria-label="বের হও">
          <ArrowLeft size={20} />
        </button>
        <div className="ex-run-title">
          <b>{session.title}</b>
          <span>
            {session.live && <i className="ex-livetag"><Radio size={13} aria-hidden="true" /> LIVE</i>}
            প্রশ্ন {toBn(index + 1)} / {toBn(questions.length)}
          </span>
        </div>
        <span className={`ex-timer${urgent ? " ex-timer-urgent" : ""}`} role="timer" aria-label="সময়">
          <Timer size={17} aria-hidden="true" />
          {clock(remaining ?? elapsed)}
        </span>
      </header>
      <div className="ex-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>

      <div className="ex-run-body">
        <article className="ex-q" key={question.id + index}>
          <div className="ex-q-meta">
            <SubjectTile subjectId={question.subjectId} size={30} />
            <span>{question.topic ?? chapterById(question.chapterId)?.name}</span>
            <em data-d={question.difficulty}>{DIFF[question.difficulty]}</em>
          </div>
          <h2>{question.q}</h2>
          <div className="ex-opts" role="radiogroup" aria-label="উত্তর বেছে নাও">
            {question.options.map((text, option) => {
              const selected = given === option;
              const state = locked ? (option === question.answer ? "right" : selected ? "wrong" : "idle") : selected ? "picked" : "idle";
              return (
                <button key={option} type="button" role="radio" aria-checked={selected} className="ex-opt" data-state={state} disabled={locked} onClick={() => choose(option)}>
                  <span className="ex-opt-key">{LETTERS[option]}</span>
                  <span className="ex-opt-text">{text}</span>
                  {state === "right" && <CheckCircle2 size={22} className="ex-opt-mark" aria-label="সঠিক" />}
                  {state === "wrong" && <XCircle size={22} className="ex-opt-mark" aria-label="ভুল" />}
                </button>
              );
            })}
          </div>
          {locked && (
            <aside className="ex-explain" data-ok={given === question.answer} role="status">
              <span className="ex-explain-ico"><Lightbulb size={20} aria-hidden="true" /></span>
              <div>
                <b>{given === question.answer ? "সঠিক উত্তর!" : `সঠিক উত্তর: ${LETTERS[question.answer]}) ${question.options[question.answer]}`}</b>
                <p>{question.explain}</p>
              </div>
            </aside>
          )}
        </article>

        {!practice && (
          <div className="ex-palette" role="group" aria-label="প্রশ্নের তালিকা">
            <p>{toBn(answered)}/{toBn(questions.length)} উত্তর দেওয়া হয়েছে</p>
            <div>
              {questions.map((_, i) => (
                <button key={i} type="button" className="ex-pal" data-answered={answers[i] !== null} data-flag={flags[i]} aria-current={i === index} aria-label={`প্রশ্ন ${toBn(i + 1)}`} onClick={() => go(i)}>
                  {toBn(i + 1)}
                </button>
              ))}
            </div>
            <small><i data-k="a" /> উত্তর দেওয়া <i data-k="f" /> চিহ্নিত</small>
          </div>
        )}
      </div>

      <footer className="ex-run-foot">
        {!practice ? (
          <>
            <button type="button" className="ex-btn ex-btn-ghost" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft size={18} aria-hidden="true" /> আগের</button>
            <button type="button" className="ex-btn ex-btn-flag" aria-pressed={flags[index]} onClick={() => setFlags((prev) => prev.map((v, i) => (i === index ? !v : v)))}><Flag size={17} aria-hidden="true" /> {flags[index] ? "চিহ্ন তোলো" : "চিহ্নিত করো"}</button>
            {last ? (
              <button type="button" className="ex-btn ex-btn-primary" onClick={() => setConfirm("submit")}>জমা দাও <CheckCircle2 size={18} aria-hidden="true" /></button>
            ) : (
              <button type="button" className="ex-btn ex-btn-primary" onClick={() => go(index + 1)}>পরের <ArrowRight size={18} aria-hidden="true" /></button>
            )}
          </>
        ) : (
          <>
            <span className="ex-hint">{locked ? "ব্যাখ্যা পড়ে নিয়ে এগোও" : "একটি উত্তর বেছে নাও (কিবোর্ডে ১–৪)"}</span>
            <button type="button" className="ex-btn ex-btn-primary" disabled={!locked} onClick={() => (last ? finish(answers, elapsed) : go(index + 1))}>
              {last ? "ফলাফল দেখো" : "পরের প্রশ্ন"} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </>
        )}
      </footer>

      <ConfirmDialog
        open={confirm === "submit"}
        title="পরীক্ষা জমা দেবে?"
        text={answered < questions.length ? <>এখনও <b>{toBn(questions.length - answered)}টি</b> প্রশ্নের উত্তর দেওয়া হয়নি। জমা দিলে আর বদলানো যাবে না।</> : "সব প্রশ্নের উত্তর দেওয়া হয়েছে। জমা দিলে আর বদলানো যাবে না।"}
        confirm="জমা দাও"
        cancel="আরেকবার দেখি"
        onConfirm={() => finish(answers, elapsed)}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "exit"}
        title="পরীক্ষা থেকে বের হবে?"
        text="এখন বের হলে এই পরীক্ষার অগ্রগতি সেভ হবে না।"
        confirm="বের হও"
        danger
        onConfirm={onExit}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
