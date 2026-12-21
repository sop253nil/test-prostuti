import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, Clock, Crown, DoorOpen, Loader2, MessageCircle, MinusCircle, Play, SendHorizontal, Trophy, Users, XCircle } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "@/components/challenge/ChallengeRoomPage";
import { Liquid } from "@/components/common/Liquid";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { CqRunner } from "@/components/exam/CqPractice";
import { QuizRunner } from "@/components/exam/QuizRunner";
import { ConfirmDialog } from "@/components/exam/parts";
import { CQ_PARTS } from "@/lib/admin";
import { api, countdown, CQ_PER_QUESTION, difficultyLabel, kindLabel, ranking, REASONS, roomSeconds, type CqQ, type Fail, type McqQ, type RoomMember, type RoomState } from "@/lib/challenge";
import { clock as timeOfDay, hueOf, initialOf } from "@/lib/community";
import { toBn } from "@/lib/exam-date";
import { clock } from "@/lib/exam/engine";
import type { Cq, Difficulty } from "@/lib/exam/bank";
import type { QuizQuestion } from "@/lib/exam/engine";

const LETTERS = ["ক", "খ", "গ", "ঘ"];
type Phase = "lobby" | "countdown" | "exam" | "result" | "closed";

type Snapshot = { state: RoomState; at: number };

/** Polls the room: members, chat, status and (once started) the questions. */
function useRoom(roomId: string, withQuestions: boolean) {
  const q = useQuery({
    queryKey: ["challenge-room", roomId, withQuestions],
    refetchInterval: 1500,
    refetchIntervalInBackground: true,
    queryFn: async (): Promise<Snapshot> => {
      const r = await api.state(roomId, withQuestions);
      if (!r.ok) throw new Error("gone");
      return { state: r, at: Date.now() };
    },
    retry: 1,
  });
  return q;
}

function Avatar({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  return <span className={`cm-av h${hueOf(id)}`} style={{ width: size, height: size, fontSize: size * 0.44 }} aria-hidden="true">{initialOf(name)}</span>;
}

export function RoomView({ roomId, userId, name, onLeave }: { roomId: string; userId: string; name: string; onLeave: (message?: string) => void }) {
  // Questions are only needed once the room runs; the lobby poll stays light.
  const [needQuestions, setNeedQuestions] = useState(false);
  const room = useRoom(roomId, needQuestions);
  const snap = room.data;
  const state = snap?.state;
  const status = state?.room.status;
  useEffect(() => { if ((status === "running" || status === "finished") && !needQuestions) setNeedQuestions(true); }, [status, needQuestions]);

  const [mine, setMine] = useState<{ score: number; total: number; seconds: number; answers: (number | null)[] } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = window.setInterval(() => setTick((v) => v + 1), 250); return () => window.clearInterval(id); }, []);
  void tick;

  const me = state?.members.find((m) => m.userId === userId);
  const left = state ? countdown(state.room.startAt, state.now, snap?.at ?? Date.now()) : 0;
  const done = Boolean(mine) || Boolean(me?.finished);

  let phase: Phase = "lobby";
  if (room.isError || status === "dismissed") phase = "closed";
  else if (status === "running" || status === "finished") phase = done ? "result" : left > 0 ? "countdown" : state && state.questions.length > 0 ? "exam" : "countdown";

  useEffect(() => {
    if (phase !== "closed") return;
    const id = window.setTimeout(() => onLeave(room.isError ? "রুমটি আর পাওয়া যায়নি।" : "রুমটি বন্ধ হয়ে গেছে।"), 1800);
    return () => window.clearTimeout(id);
  }, [phase, onLeave, room.isError]);

  if (!state) {
    return <section className="chr-room-view"><p className="chr-empty"><Loader2 size={18} className="chr-spin" aria-hidden="true" /> রুম খোলা হচ্ছে…</p></section>;
  }
  const isHost = state.room.hostId === userId;

  if (phase === "closed") {
    return <section className="chr-room-view"><div className="chr-card chr-center"><DoorOpen size={30} aria-hidden="true" /><h2>রুম বন্ধ হয়ে গেছে</h2><p>হোস্ট রুমটি বন্ধ করেছে। এই রুমের কোড আর কাজ করবে না।</p></div></section>;
  }
  if (phase === "countdown") return <Countdown state={state} left={left} />;
  if (phase === "exam") {
    return <Exam state={state} onDone={(r) => setMine(r)} onLeaveEarly={() => onLeave()} />;
  }
  if (phase === "result") return <Result state={state} mine={mine} me={me} userId={userId} name={name} onLeave={() => onLeave()} />;
  return <Lobby state={state} userId={userId} name={name} isHost={isHost} onLeave={onLeave} />;
}

function Countdown({ state, left }: { state: RoomState; left: number }) {
  return (
    <section className="chr-room-view">
      <div className="chr-card chr-center chr-count" role="status" aria-live="assertive">
        <small>পরীক্ষা শুরু হচ্ছে</small>
        <b key={left}>{left > 0 ? toBn(left) : "শুরু!"}</b>
        <p>{state.room.subject} · {toBn(state.room.count)}টি প্রশ্ন · {kindLabel(state.room.kind)}</p>
        <span className="chr-soft">সবাই একই সময়ে শুরু করবে। প্রস্তুত হও।</span>
      </div>
    </section>
  );
}

function MemberRow({ m, index }: { m: RoomMember; index: number }) {
  return (
    <li style={{ ["--i" as string]: index }}>
      <Avatar id={m.userId} name={m.name} />
      <span className="chr-mem-n"><b>{m.name}</b></span>
      {m.host && <em className="chr-host"><Crown size={13} aria-hidden="true" />Host</em>}
    </li>
  );
}

function Lobby({ state, userId, name, isHost, onLeave }: { state: RoomState; userId: string; name: string; isHost: boolean; onLeave: (m?: string) => void }) {
  const { room, members } = state;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

  const start = async () => {
    setBusy(true); setError("");
    try {
      const r = await api.start(room.id);
      if (!r.ok) setError(REASONS[(r as Fail).reason] ?? "শুরু করা যায়নি।");
    } catch { setError("শুরু করা যায়নি। আবার চেষ্টা করো।"); }
    setBusy(false);
  };
  const leave = async () => { try { await api.leave(room.id); } catch { /* the room closes by itself after a while */ } onLeave(isHost ? "তুমি রুমটি বন্ধ করেছ।" : ""); };

  return (
    <section className="chr-room-view">
      <header className="chr-rhead">
        <div>
          <h1>{room.subject ?? "চ্যালেঞ্জ রুম"}</h1>
          <p>{kindLabel(room.kind)} · {difficultyLabel(room.difficulty)} · {toBn(room.count)}টি প্রশ্ন · {toBn(Math.round(roomSeconds(room.kind, room.count) / 60))} মিনিট</p>
        </div>
        <button type="button" className="chr-btn chr-btn-ghost" onClick={() => (isHost ? setConfirm(true) : void leave())}><DoorOpen size={17} aria-hidden="true" />{isHost ? "রুম বন্ধ করো" : "রুম ছাড়ো"}</button>
      </header>

      {isHost && room.password && (
        <div className="chr-codes chr-codes-room">
          <div><small>রুম কোড</small><b className="chr-code">{room.code}</b><CopyButton value={room.code} label="রুম কোড" /></div>
          <div><small>পাসওয়ার্ড</small><b className="chr-code">{room.password}</b><CopyButton value={room.password} label="পাসওয়ার্ড" /></div>
        </div>
      )}

      <div className="chr-grid">
        <section className="chr-card" aria-labelledby="chr-mem-h">
          <h2 id="chr-mem-h"><Users size={18} aria-hidden="true" />রুমে আছে ({toBn(members.length)})</h2>
          <ul className="chr-members">{members.map((m, i) => <MemberRow key={m.userId} m={m} index={i} />)}</ul>
          {isHost ? (
            <div className="chr-startbox">
              <button type="button" className="chr-btn chr-btn-primary chr-wide" disabled={busy || members.length < 2} onClick={() => void start()}>{busy ? <Loader2 size={18} className="chr-spin" aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}Start</button>
              <small>{members.length < 2 ? "শুরু করতে অন্তত একজন বন্ধুকে রুমে আসতে হবে।" : "Start চাপলে ৬ সেকেন্ড পর সবার পরীক্ষা একসাথে শুরু হবে।"}</small>
            </div>
          ) : (
            <p className="chr-wait"><Loader2 size={16} className="chr-spin" aria-hidden="true" />হোস্ট পরীক্ষা শুরু করার অপেক্ষায়…</p>
          )}
          {error && <p className="chr-error" role="alert">{error}</p>}
        </section>
        <Chat state={state} userId={userId} name={name} />
      </div>

      <ConfirmDialog open={confirm} title="রুম বন্ধ করবে?" text="রুম বন্ধ করলে সবাই বের হয়ে যাবে এবং রুম কোড আর কাজ করবে না।" confirm="রুম বন্ধ করো" danger onConfirm={() => void leave()} onCancel={() => setConfirm(false)} />
    </section>
  );
}

/** Temporary room chat: only students who are in this room can read or write. */
function Chat({ state, userId, name }: { state: RoomState; userId: string; name: string }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const messages = state.messages;
  useLayoutEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [messages.length]);
  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { await api.send(state.room.id, body, name); setText(""); stick.current = true; } catch { /* keep the text so it can be sent again */ }
    setSending(false);
  };
  return (
    <Liquid className="chr-chat">
      <h2><MessageCircle size={18} aria-hidden="true" />রুম চ্যাট <small>শুধু এই রুমের সদস্যরা</small></h2>
      <div className="chr-msgs" ref={box} onScroll={() => { const el = box.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }} role="log" aria-live="polite" aria-label="রুমের বার্তা">
        {messages.length === 0 ? <p className="chr-empty">এখনও কোনো বার্তা নেই। সবাইকে হ্যালো বলো!</p> : messages.map((m) => (
          <div key={m.id} className="chr-msg" data-me={m.userId === userId}>
            {m.userId !== userId && <Avatar id={m.userId} name={m.name} size={28} />}
            <div><small>{m.userId === userId ? "তুমি" : m.name} · {timeOfDay(m.at)}</small><p>{m.body}</p></div>
          </div>
        ))}
      </div>
      <form className="chr-compose" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input value={text} maxLength={500} placeholder="বার্তা লেখো…" aria-label="বার্তা" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="chr-send" disabled={!text.trim() || sending} aria-label="পাঠাও"><SendHorizontal size={18} aria-hidden="true" /></button>
      </form>
    </Liquid>
  );
}

const DIFFS: Difficulty[] = ["easy", "medium", "hard"];

function Exam({ state, onDone, onLeaveEarly }: { state: RoomState; onDone: (r: { score: number; total: number; seconds: number; answers: (number | null)[] }) => void; onLeaveEarly: () => void }) {
  const { room } = state;
  const total = roomSeconds(room.kind, room.count);
  // Whoever re-opens the page mid-exam gets only the time that is really left on the shared clock.
  const startedAt = useRef(room.startAt ? new Date(room.startAt).getTime() - (new Date(state.now).getTime() - Date.now()) : Date.now());
  const used = Math.max(0, Math.round((Date.now() - startedAt.current) / 1000));
  const seconds = Math.max(5, total - used);
  const questions = useRef(state.questions).current;
  const sending = useRef(false);
  const [error, setError] = useState("");
  const [cqIndex, setCqIndex] = useState(0);
  const cqScores = useRef<number[]>([]);

  const submit = useCallback(async (answers: (number | null)[], secs: number) => {
    if (sending.current) return;
    sending.current = true;
    try {
      const r = await api.submit(room.id, answers, secs);
      if (r.ok) onDone({ score: r.score, total: r.total, seconds: secs, answers });
      else { sending.current = false; setError("জমা দেওয়া যায়নি।"); onLeaveEarly(); }
    } catch { sending.current = false; setError("জমা দেওয়া যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।"); }
  }, [room.id, onDone, onLeaveEarly]);

  if (room.kind === "mcq") {
    const list: QuizQuestion[] = (questions as McqQ[]).map((q) => ({ id: q.id, subjectId: room.id, chapterId: room.id, difficulty: DIFFS.includes(q.difficulty as Difficulty) ? (q.difficulty as Difficulty) : "medium", q: q.body, options: q.options, answer: -1, explain: "", topic: room.subject ?? "" }));
    return (
      <div className="ex-root ex-focus">
        {error && <p className="chr-error chr-top" role="alert">{error}</p>}
        <QuizRunner session={{ title: `${room.subject ?? "চ্যালেঞ্জ"} — চ্যালেঞ্জ রুম`, kind: "live", mode: "exam", questions: list, seconds }} onFinish={(answers, secs) => void submit(answers, secs)} onExit={() => void submit(list.map(() => null), used)} />
      </div>
    );
  }
  const items = questions as CqQ[];
  const current = items[cqIndex];
  if (!current) return null;
  const cq: Cq = { id: current.id, subjectId: room.id, chapterId: room.id, stem: current.stem, topic: room.subject ?? "", parts: CQ_PARTS.map((spec, i) => ({ label: spec.label, kind: spec.kind, marks: spec.marks, q: String(current.parts[i]?.q ?? ""), model: String(current.parts[i]?.model ?? "") })) };
  return (
    <div className="ex-root ex-focus" key={current.id}>
      {error && <p className="chr-error chr-top" role="alert">{error}</p>}
      <p className="chr-cq-progress" role="status">প্রশ্ন {toBn(cqIndex + 1)} / {toBn(items.length)} — সৃজনশীল চ্যালেঞ্জ</p>
      <CqRunner
        session={{ cq, mode: "exam" }}
        onFinish={(score) => {
          cqScores.current[cqIndex] = score;
          if (cqIndex + 1 < items.length) setCqIndex(cqIndex + 1);
          else void submit(items.map((_, i) => cqScores.current[i] ?? 0), Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)));
        }}
        onExit={() => void submit(items.map((_, i) => cqScores.current[i] ?? 0), used)}
      />
    </div>
  );
}

function Result({ state, mine, me, userId, name, onLeave }: { state: RoomState; mine: { score: number; total: number; seconds: number; answers: (number | null)[] } | null; me: RoomMember | undefined; userId: string; name: string; onLeave: () => void }) {
  const score = mine?.score ?? me?.score ?? 0;
  const total = mine?.total ?? me?.total ?? (state.room.kind === "cq" ? CQ_PER_QUESTION * state.room.count : state.room.count);
  const percent = total ? Math.round((score / total) * 100) : 0;
  const board = useMemo(() => ranking(state.members), [state.members]);
  const waiting = state.members.filter((m) => !m.finished).length;
  const place = board.findIndex((m) => m.userId === userId) + 1;
  // The correct answers arrive with the poll once this student has submitted.
  const review = state.room.kind === "mcq" ? (state.questions as McqQ[]).filter((q) => typeof q.correct === "number") : [];
  const [open, setOpen] = useState<number | null>(null);
  const R = 54;
  return (
    <section className="chr-room-view ex-root">
      <div className="ex-result">
        <section className="ex-card ex-hero" data-tone={percent >= 70 ? "good" : percent >= 50 ? "mid" : "low"}>
          <div className="ex-score" role="img" aria-label={`${toBn(score)} / ${toBn(total)}`}>
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="ex-score-bg" cx="60" cy="60" r={R} /><circle className="ex-score-fg" cx="60" cy="60" r={R} pathLength={100} style={{ strokeDasharray: `${percent} 100` }} /></svg>
            <span><b><CountUp value={score} /></b><small>/ {toBn(total)}</small></span>
          </div>
          <div className="ex-hero-copy">
            <p className="ex-eyebrow"><Trophy size={15} aria-hidden="true" /> {state.room.subject} — চ্যালেঞ্জ রুম</p>
            <h2>{name ? `${name}, ` : ""}তোমার নম্বর: {toBn(score)} / {toBn(total)}</h2>
            <p>{waiting > 0 ? `${toBn(waiting)} জন এখনও পরীক্ষা দিচ্ছে। র‍্যাংকিং নিজে নিজেই আপডেট হবে।` : `সবাই পরীক্ষা শেষ করেছে। তোমার স্থান ${toBn(place)}।`}</p>
            <ul className="ex-stats">
              <li data-k="ok"><CheckCircle2 size={18} aria-hidden="true" /><b>{toBn(percent)}%</b> স্কোর</li>
              <li data-k="time"><Clock size={18} aria-hidden="true" /><b>{clock(mine?.seconds ?? me?.seconds ?? 0)}</b> সময়</li>
            </ul>
          </div>
        </section>

        <section className="ex-card">
          <h3 className="ex-h3">রুমের র‍্যাংকিং</h3>
          <ol className="chr-board">
            {board.map((m, i) => (
              <li key={m.userId} data-me={m.userId === userId} data-wait={!m.finished}>
                <span className="chr-rank">{m.finished ? toBn(i + 1) : <Loader2 size={14} className="chr-spin" aria-hidden="true" />}</span>
                <Avatar id={m.userId} name={m.name} size={34} />
                <span className="chr-mem-n"><b>{m.name}{m.userId === userId ? " (তুমি)" : ""}</b>{m.host && <em className="chr-host"><Crown size={12} aria-hidden="true" />Host</em>}</span>
                <span className="chr-marks">{m.finished ? <><b>{toBn(m.score ?? 0)}</b>/{toBn(m.total ?? 0)}</> : "চলছে…"}</span>
              </li>
            ))}
          </ol>
        </section>

        {review.length > 0 && (
          <section className="ex-card">
            <h3 className="ex-h3">উত্তর পর্যালোচনা</h3>
            <ol className="ex-review">
              {review.map((q, i) => {
                const given = mine?.answers[i] ?? null;
                const state2 = given === null ? "skip" : given === q.correct ? "ok" : "bad";
                return (
                  <li key={q.id} data-state={state2}>
                    <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                      <span className="ex-review-n">{toBn(i + 1)}</span><span className="ex-review-q">{q.body}</span>
                      {state2 === "ok" ? <CheckCircle2 size={20} aria-label="সঠিক" /> : state2 === "bad" ? <XCircle size={20} aria-label="ভুল" /> : <MinusCircle size={20} aria-label="বাদ" />}
                    </button>
                    {open === i && (
                      <div className="ex-review-body">
                        <p>তোমার উত্তর: <b>{given === null ? "দেওয়া হয়নি" : `${LETTERS[given]}) ${q.options[given]}`}</b></p>
                        {state2 !== "ok" && <p>সঠিক উত্তর: <b className="ex-ok">{LETTERS[q.correct ?? 0]}) {q.options[q.correct ?? 0]}</b></p>}
                        {q.explain && <p className="ex-review-why">{q.explain}</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <div className="ex-actions"><button type="button" className="ex-btn ex-btn-primary" onClick={onLeave}><Check size={18} aria-hidden="true" /> রুম থেকে বের হও</button></div>
      </div>
    </section>
  );
}
