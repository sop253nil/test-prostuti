import { CheckCircle2, ChevronDown, Clock, MinusCircle, RotateCcw, Target, Trophy, XCircle } from "lucide-react";
import { useState } from "react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import type { QuizSession } from "@/components/exam/types";
import { clock, summarize, verdict, type Answers } from "@/lib/exam/engine";
import { toBn } from "@/lib/exam-date";

const LETTERS = ["ক", "খ", "গ", "ঘ"];

type Props = {
  session: QuizSession;
  answers: Answers;
  seconds: number;
  onAgain: () => void;
  onRetryWrong: () => void;
  onHome: () => void;
};

export function QuizResult({ session, answers, seconds, onAgain, onRetryWrong, onHome }: Props) {
  const { questions } = session;
  const result = summarize(questions, answers);
  const words = verdict(result.percent);
  const [open, setOpen] = useState<number | null>(null);
  const R = 54;
  const missed = result.wrong + result.skipped;

  return (
    <div className="ex-result">
      <section className="ex-card ex-hero" data-tone={result.percent >= 70 ? "good" : result.percent >= 50 ? "mid" : "low"}>
        <div className="ex-score" role="img" aria-label={`স্কোর ${toBn(result.percent)} শতাংশ`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="ex-score-bg" cx="60" cy="60" r={R} />
            <circle className="ex-score-fg" cx="60" cy="60" r={R} pathLength={100} style={{ strokeDasharray: `${result.percent} 100` }} />
          </svg>
          <span><b><CountUp value={result.percent} />%</b><small>{toBn(result.correct)}/{toBn(result.total)}</small></span>
        </div>
        <div className="ex-hero-copy">
          <p className="ex-eyebrow"><Trophy size={15} aria-hidden="true" /> {session.title}</p>
          <h2>{words.title}</h2>
          <p>{words.text}</p>
          <ul className="ex-stats">
            <li data-k="ok"><CheckCircle2 size={18} aria-hidden="true" /><b>{toBn(result.correct)}</b> সঠিক</li>
            <li data-k="bad"><XCircle size={18} aria-hidden="true" /><b>{toBn(result.wrong)}</b> ভুল</li>
            <li data-k="skip"><MinusCircle size={18} aria-hidden="true" /><b>{toBn(result.skipped)}</b> বাদ</li>
            <li data-k="time"><Clock size={18} aria-hidden="true" /><b>{clock(seconds)}</b> সময়</li>
          </ul>
        </div>
      </section>

      <div className="ex-actions">
        {session.rebuild && <button type="button" className="ex-btn ex-btn-primary" onClick={onAgain}><RotateCcw size={18} aria-hidden="true" /> নতুন প্রশ্নে আবার দাও</button>}
        {missed > 0 && <button type="button" className="ex-btn ex-btn-soft" onClick={onRetryWrong}><Target size={18} aria-hidden="true" /> ভুলগুলো আবার ({toBn(missed)})</button>}
        <button type="button" className="ex-btn ex-btn-ghost" onClick={onHome}>নতুন পরীক্ষা সাজাও</button>
      </div>

      {result.byChapter.length > 0 && (
        <section className="ex-card">
          <h3 className="ex-h3">অধ্যায়ভিত্তিক ফল</h3>
          <ul className="ex-chap">
            {result.byChapter.map((chapter) => {
              const p = Math.round((chapter.correct / chapter.total) * 100);
              return (
                <li key={chapter.chapterId}>
                  <div><span>{chapter.name}</span><b>{toBn(chapter.correct)}/{toBn(chapter.total)}</b></div>
                  <span className="ex-bar ex-bar-thin"><i style={{ width: `${p}%` }} data-p={p >= 70 ? "good" : p >= 50 ? "mid" : "low"} /></span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="ex-card">
        <h3 className="ex-h3">উত্তর পর্যালোচনা</h3>
        <ol className="ex-review">
          {questions.map((question, i) => {
            const given = answers[i] ?? null;
            const state = given === null ? "skip" : given === question.answer ? "ok" : "bad";
            const expanded = open === i;
            return (
              <li key={question.id} data-state={state}>
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : i)}>
                  <span className="ex-review-n">{toBn(i + 1)}</span>
                  <span className="ex-review-q">{question.q}</span>
                  {state === "ok" ? <CheckCircle2 size={20} aria-label="সঠিক" /> : state === "bad" ? <XCircle size={20} aria-label="ভুল" /> : <MinusCircle size={20} aria-label="বাদ" />}
                  <ChevronDown size={18} className="ex-chev" aria-hidden="true" />
                </button>
                {expanded && (
                  <div className="ex-review-body">
                    <p>তোমার উত্তর: <b>{given === null ? "দেওয়া হয়নি" : `${LETTERS[given]}) ${question.options[given]}`}</b></p>
                    {state !== "ok" && <p>সঠিক উত্তর: <b className="ex-ok">{LETTERS[question.answer]}) {question.options[question.answer]}</b></p>}
                    <p className="ex-review-why">{question.explain}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
