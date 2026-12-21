import { ArrowLeft, CheckCircle2, ChevronRight, ClipboardCheck, FileQuestion, Lightbulb, MinusCircle, Radio, Trophy, XCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { toBn } from "@/lib/exam-date";
import type { Attempt, ReviewItem } from "@/lib/exam/engine";
import { formatDay, formatTime, toneOf, useAttempts } from "@/lib/exam/history";

const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];
type Filter = "all" | "wrong" | "right" | "skip";
const stateOf = (item: ReviewItem): "ok" | "bad" | "skip" => (item.given === null ? "skip" : item.given === item.answer ? "ok" : "bad");
const KIND = { mcq: { icon: ClipboardCheck, label: "MCQ" }, model: { icon: Trophy, label: "মডেল টেস্ট" }, live: { icon: Radio, label: "লাইভ টেস্ট" }, cq: { icon: FileQuestion, label: "সৃজনশীল" } } as const;

/** "উত্তরপত্র": reopen a past paper and see, question by question, the right answer and why. */
export function AnswerSheetsPage({ userId }: { userId: string }) {
  const attempts = useAttempts(userId);
  const [openId, setOpenId] = useState<string | null>(null);
  const sheets = useMemo(() => attempts.filter((a) => a.review && a.review.length > 0), [attempts]);
  const withoutSheet = attempts.filter((a) => a.kind !== "cq").length - sheets.length;
  const open = sheets.find((a) => a.id === openId) ?? null;

  useEffect(() => { window.scrollTo({ top: 0 }); }, [openId]);

  return (
    <div className="ans">
      {open ? <Sheet attempt={open} onBack={() => setOpenId(null)} /> : (
        <>
          <header className="ans-head">
            <h1>উত্তরপত্র</h1>
            <p>আগের পরীক্ষার প্রতিটি প্রশ্ন খুলে তোমার উত্তর, সঠিক উত্তর আর ব্যাখ্যা মিলিয়ে দেখো।</p>
          </header>
          {sheets.length === 0 ? (
            <div className="ans-empty">
              <span><FileQuestion size={30} aria-hidden="true" /></span>
              <b>এখনও কোনো উত্তরপত্র নেই</b>
              <small>একটা MCQ বা মডেল টেস্ট দিলেই তার উত্তরপত্র এখানে জমা হবে।</small>
            </div>
          ) : (
            <ul className="ans-list">
              {sheets.map((a, i) => {
                const items = a.review ?? [];
                const wrong = items.filter((x) => stateOf(x) === "bad").length;
                const skipped = items.filter((x) => stateOf(x) === "skip").length;
                const Kind = KIND[a.kind];
                return (
                  <li key={a.id} style={{ ["--i" as string]: Math.min(i, 10) }}>
                    <button type="button" className="ans-card" data-tone={toneOf(a.percent)} onClick={() => setOpenId(a.id)}>
                      <span className="ans-score"><b>{toBn(Math.round(a.percent))}<small>%</small></b></span>
                      <span className="ans-info">
                        <em><Kind.icon size={14} aria-hidden="true" />{Kind.label}</em>
                        <strong>{a.title}</strong>
                        <small>{formatDay(a.at)} · {formatTime(a.at)}</small>
                        <span className="ans-chips">
                          <i data-k="ok"><CheckCircle2 size={13} aria-hidden="true" />{toBn(a.correct)}</i>
                          <i data-k="bad"><XCircle size={13} aria-hidden="true" />{toBn(wrong)}</i>
                          {skipped > 0 ? <i data-k="skip"><MinusCircle size={13} aria-hidden="true" />{toBn(skipped)}</i> : null}
                        </span>
                      </span>
                      <ChevronRight size={20} aria-hidden="true" className="ans-go" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {withoutSheet > 0 && sheets.length > 0 ? <p className="ans-note">{toBn(withoutSheet)}টি পুরোনো পরীক্ষার উত্তরপত্র সংরক্ষিত নেই। এখন থেকে প্রতিটি নতুন পরীক্ষার উত্তরপত্র জমা থাকবে।</p> : null}
        </>
      )}
    </div>
  );
}

function Sheet({ attempt, onBack }: { attempt: Attempt; onBack: () => void }) {
  const items = attempt.review ?? [];
  const counts = { ok: 0, bad: 0, skip: 0 };
  for (const item of items) counts[stateOf(item)] += 1;
  const [filter, setFilter] = useState<Filter>(counts.bad + counts.skip > 0 ? "wrong" : "all");
  const shown = items.map((item, index) => ({ item, index })).filter(({ item }) => {
    const s = stateOf(item);
    return filter === "all" || (filter === "wrong" ? s !== "ok" : filter === "right" ? s === "ok" : s === "skip");
  });
  const tabs: { id: Filter; label: string; n: number }[] = [
    { id: "wrong", label: "ভুল ও বাদ", n: counts.bad + counts.skip },
    { id: "right", label: "সঠিক", n: counts.ok },
    { id: "all", label: "সব", n: items.length },
  ];
  const R = 38;
  return (
    <div className="ans-sheet">
      <button type="button" className="ans-back" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />সব উত্তরপত্র</button>
      <section className="ans-hero" data-tone={toneOf(attempt.percent)}>
        <div className="ans-ring" role="img" aria-label={`স্কোর ${toBn(Math.round(attempt.percent))} শতাংশ`}>
          <svg viewBox="0 0 90 90" aria-hidden="true"><circle className="bg" cx="45" cy="45" r={R} /><circle className="fg" cx="45" cy="45" r={R} pathLength={100} style={{ strokeDasharray: `${Math.max(2, attempt.percent)} 100` }} /></svg>
          <span><b><CountUp value={Math.round(attempt.percent)} />%</b></span>
        </div>
        <div>
          <h2>{attempt.title}</h2>
          <p>{formatDay(attempt.at)} · {formatTime(attempt.at)}</p>
          <ul>
            <li data-k="ok"><CheckCircle2 size={16} aria-hidden="true" /><b>{toBn(counts.ok)}</b> সঠিক</li>
            <li data-k="bad"><XCircle size={16} aria-hidden="true" /><b>{toBn(counts.bad)}</b> ভুল</li>
            <li data-k="skip"><MinusCircle size={16} aria-hidden="true" /><b>{toBn(counts.skip)}</b> বাদ</li>
          </ul>
        </div>
      </section>

      <div className="ans-tabs" role="tablist" aria-label="প্রশ্ন ফিল্টার">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={filter === tab.id} onClick={() => setFilter(tab.id)}>{tab.label}<em>{toBn(tab.n)}</em></button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="ans-empty is-small"><b>{filter === "wrong" ? "কোনো ভুল নেই, দারুণ!" : "এখানে কিছু নেই"}</b></div>
      ) : (
        <ol className="ans-qs" key={filter}>
          {shown.map(({ item, index }, i) => <Question key={index} item={item} number={index + 1} delay={Math.min(i, 8)} />)}
        </ol>
      )}
    </div>
  );
}

function Question({ item, number, delay }: { item: ReviewItem; number: number; delay: number }) {
  const state = stateOf(item);
  const [open, setOpen] = useState(state !== "ok");
  const body = useRef<HTMLDivElement>(null);
  return (
    <li className="ans-q" data-s={state} style={{ ["--i" as string]: delay }}>
      <div className="ans-q-top">
        <span className="ans-no">{toBn(number)}</span>
        <span className="ans-badge" data-s={state}>
          {state === "ok" ? <CheckCircle2 size={15} aria-hidden="true" /> : state === "bad" ? <XCircle size={15} aria-hidden="true" /> : <MinusCircle size={15} aria-hidden="true" />}
          {state === "ok" ? "সঠিক" : state === "bad" ? "ভুল" : "উত্তর দাওনি"}
        </span>
        {item.chapter ? <small className="ans-ch">{item.chapter}</small> : null}
      </div>
      <p className="ans-qt">{item.q}</p>
      <ul className="ans-opts">
        {item.options.map((text, i) => {
          const right = i === item.answer;
          const mine = i === item.given;
          return (
            <li key={i} data-o={right ? "right" : mine ? "wrong" : "plain"}>
              <b>{LETTERS[i]}</b>
              <span>{text}</span>
              {right ? <em><CheckCircle2 size={14} aria-hidden="true" />সঠিক উত্তর</em> : mine ? <em><XCircle size={14} aria-hidden="true" />তোমার উত্তর</em> : null}
            </li>
          );
        })}
      </ul>
      {item.explain ? (
        <>
          <button type="button" className="ans-why" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Lightbulb size={16} aria-hidden="true" />ব্যাখ্যা<span aria-hidden="true">{open ? "লুকাও" : "দেখো"}</span>
          </button>
          <div className={`ans-exp ${open ? "is-open" : ""}`}>
            <div ref={body}><p>{item.explain}</p></div>
          </div>
        </>
      ) : null}
    </li>
  );
}
