import { CalendarClock, Clock, ListChecks, Play, Radio, Trophy } from "lucide-react";
import { SubjectTile, useNow } from "@/components/exam/parts";
import type { QuizSession } from "@/components/exam/types";
import type { ExamBank } from "@/lib/exam/bankdb";
import { liveTestsFor, modelTestsFor } from "@/lib/exam/banktests";
import { buildMixedPaper, hashSeed, liveSeed, liveState, splitDuration } from "@/lib/exam/engine";
import { toBn } from "@/lib/exam-date";

const WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const pad = (n: number) => toBn(String(n).padStart(2, "0"));

export function ModelTests({ level, bank, onStart }: { level: string; bank: ExamBank; onStart: (session: QuizSession) => void }) {
  const now = useNow(1000);
  const models = modelTestsFor(level, bank.subjects);
  const lives = liveTestsFor(level, bank.subjects);
  const nameOf = (id: string) => bank.subjects.find((s) => s.id === id)?.name ?? "";
  if (models.length === 0 && lives.length === 0) {
    return (
      <section className="ex-card ex-none" aria-live="polite">
        <span className="ex-head-ico" aria-hidden="true"><Trophy size={22} /></span>
        <h2>{bank.isPending ? "প্রশ্ন আনা হচ্ছে…" : "এই লেভেলে মডেল টেস্টের মতো যথেষ্ট প্রশ্ন নেই"}</h2>
        <p>{bank.isPending ? "একটু অপেক্ষা করো।" : "প্রশ্নভান্ডারে এই লেভেলে অন্তত ৫টি প্রশ্ন যোগ হলেই মডেল ও লাইভ টেস্ট চালু হবে।"}</p>
      </section>
    );
  }

  return (
    <div className="ex-stack">
      {lives.length > 0 && <section className="ex-card" aria-labelledby="ex-live-h">
        <header className="ex-card-head">
          <span className="ex-head-ico ex-head-live" aria-hidden="true"><Radio size={22} /></span>
          <div>
            <h2 id="ex-live-h">লাইভ টেস্ট</h2>
            <p>নির্দিষ্ট সময়ে সবাই একসাথে একই প্রশ্নে পরীক্ষা দাও। শুরুর পর এক ঘণ্টা যোগ দেওয়া যায়।</p>
          </div>
        </header>
        <div className="ex-live-list">
          {lives.map((test) => {
            const state = liveState(test, now);
            const live = state.state === "live";
            const t = splitDuration(state.msLeft);
            const start = () =>
              onStart({
                title: test.title,
                kind: "live",
                mode: "exam",
                live: true,
                questions: buildMixedPaper(test.subjectIds, test.count, liveSeed(test, state.start), bank.pool),
                seconds: test.minutes * 60,
              });
            return (
              <article key={test.id} className="ex-live" data-live={live}>
                <div className="ex-live-main">
                  <div className="ex-live-tiles">{test.subjectIds.slice(0, 4).map((id) => <SubjectTile key={id} subjectId={id} size={34} />)}</div>
                  <div>
                    <h3>{test.title}{live && <i className="ex-live-badge"><Radio size={12} aria-hidden="true" /> এখন চলছে</i>}</h3>
                    <p>{test.note}</p>
                    <ul className="ex-meta">
                      <li><CalendarClock size={15} aria-hidden="true" />{WEEKDAYS[state.start.getDay()]}, রাত {toBn(((test.hour + 11) % 12) + 1)}টা</li>
                      <li><ListChecks size={15} aria-hidden="true" />{toBn(test.count)}টি প্রশ্ন</li>
                      <li><Clock size={15} aria-hidden="true" />{toBn(test.minutes)} মিনিট</li>
                    </ul>
                  </div>
                </div>
                <div className="ex-live-side">
                  {live ? (
                    <>
                      <small>যোগ দেওয়ার সময় বাকি</small>
                      <b className="ex-count">{pad(t.m)}:{pad(t.s)}</b>
                      <button type="button" className="ex-btn ex-btn-primary" onClick={start}><Play size={18} aria-hidden="true" /> এখনই অংশ নাও</button>
                    </>
                  ) : (
                    <>
                      <small>শুরু হতে বাকি</small>
                      <b className="ex-count" aria-live="off">
                        {t.d > 0 && <><span>{toBn(t.d)}<em>দিন</em></span></>}
                        <span>{pad(t.h)}<em>ঘণ্টা</em></span><span>{pad(t.m)}<em>মিনিট</em></span><span>{pad(t.s)}<em>সেকেন্ড</em></span>
                      </b>
                      <button type="button" className="ex-btn ex-btn-ghost" disabled>শুরুর সময় হলে চালু হবে</button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>}

      {models.length > 0 && <section className="ex-card" aria-labelledby="ex-model-h">
        <header className="ex-card-head">
          <span className="ex-head-ico" aria-hidden="true"><Trophy size={22} /></span>
          <div>
            <h2 id="ex-model-h">মডেল টেস্ট</h2>
            <p>পূর্ণ পরীক্ষার মতো সময় ধরে দাও—যখন খুশি, যতবার খুশি।</p>
          </div>
        </header>
        <div className="ex-model-grid">
          {models.map((test, index) => (
            <article key={test.id} className="ex-model-card" style={{ ["--i" as string]: index }}>
              <div className="ex-live-tiles">{test.subjectIds.map((id) => <SubjectTile key={id} subjectId={id} size={32} />)}</div>
              <h3>{test.title}</h3>
              <p>{test.note}</p>
              <ul className="ex-meta">
                <li><ListChecks size={15} aria-hidden="true" />{toBn(test.count)}টি প্রশ্ন</li>
                <li><Clock size={15} aria-hidden="true" />{toBn(test.minutes)} মিনিট</li>
                <li>{test.subjectIds.map(nameOf).join(", ")}</li>
              </ul>
              <button type="button" className="ex-btn ex-btn-primary" onClick={() => onStart({
                title: test.title,
                kind: "model",
                mode: "exam",
                questions: buildMixedPaper(test.subjectIds, test.count, hashSeed(test.id), bank.pool),
                seconds: test.minutes * 60,
              })}><Play size={18} aria-hidden="true" /> শুরু করো</button>
            </article>
          ))}
        </div>
      </section>}
    </div>
  );
}
