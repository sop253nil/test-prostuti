import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Copy, KeyRound, Loader2, Lock, Plus, Radio, Search, ShieldAlert, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ArtImage } from "@/components/ArtImage";
import { Dialog } from "@/components/common/Liquid";
import { profileQuery, settingsQuery } from "@/components/dashboard/data";
import { SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { Dropdown } from "@/components/exam/Dropdown";
import { RoomView } from "@/components/challenge/RoomView";
import { api, cleanCode, cleanPassword, countOptions, DIFFICULTIES, difficultyLabel, kindLabel, makeCode, makePassword, REASONS, validCode, validPassword, type ActiveRoom, type Fail, type RoomDifficulty, type RoomKind } from "@/lib/challenge";
import { authorName } from "@/lib/community";
import { toBn } from "@/lib/exam-date";
import { useLevels, levelSubjectsQuery } from "@/lib/levels.query";
import { supabase } from "@/integrations/supabase/client";

const ROOM_KEY = "prostuti-challenge-room";
const saved = () => { try { return sessionStorage.getItem(ROOM_KEY); } catch { return null; } };
const remember = (id: string | null) => { try { if (id) sessionStorage.setItem(ROOM_KEY, id); else sessionStorage.removeItem(ROOM_KEY); } catch { /* private mode */ } };

export const activeRoomsQuery = {
  queryKey: ["challenge-active"],
  refetchInterval: 4000,
  queryFn: () => api.active(),
} as const;

const clockNow = () => new Date().toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit" });

/** Challenge Room home: search a room by code, make a private one, and see which rooms are open right now. */
export function ChallengeRoomPage({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const [room, setRoom] = useState<string | null>(() => saved());
  const [dialog, setDialog] = useState<null | "search" | "make">(null);
  const [notice, setNotice] = useState("");
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: settings } = useQuery(settingsQuery(userId));
  const me = authorName(profile?.full_name || fallbackName, settings?.show_name === false);
  const active = useQuery(activeRoomsQuery);
  const { all: levels } = useLevels();
  const [now, setNow] = useState(clockNow);
  useEffect(() => { const id = window.setInterval(() => setNow(clockNow()), 30_000); return () => window.clearInterval(id); }, []);

  const enter = (id: string) => { remember(id); setRoom(id); setDialog(null); setNotice(""); };
  const leave = (message = "") => { remember(null); setRoom(null); setNotice(message); void active.refetch(); };

  if (room) return <RoomView roomId={room} userId={userId} name={me} onLeave={leave} />;

  const rooms = active.data ?? [];
  const labelOf = (value: string) => levels.find((l) => l.value === value)?.label ?? value;

  return (
    <section className="chr" aria-label="চ্যালেঞ্জ রুম">
      <header className="rf-head">
        <Link to="/dashboard/$section" params={{ section: "profile" }} className="cm-back rf-back" aria-label="প্রোফাইলে ফিরে যাও"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <div>
          <h1>চ্যালেঞ্জ রুম</h1>
          <p>বন্ধুদের সাথে একই প্রশ্নে, একই সময়ে পরীক্ষা দাও।</p>
        </div>
      </header>

      {notice && <p className="chr-notice" role="status"><ShieldAlert size={18} aria-hidden="true" />{notice}</p>}

      <div className="chr-options">
        <button type="button" className="chr-opt" data-k="search" onClick={() => setDialog("search")}>
          <span className="chr-opt-ic"><Search size={26} aria-hidden="true" /></span>
          <span className="chr-opt-t"><b>Search Room</b><small>রুম কোড ও পাসওয়ার্ড দিয়ে বন্ধুর রুমে ঢোকো</small></span>
          <ArrowRight size={20} aria-hidden="true" className="chr-opt-go" />
        </button>
        <button type="button" className="chr-opt" data-k="make" onClick={() => setDialog("make")}>
          <span className="chr-opt-ic"><Lock size={26} aria-hidden="true" /></span>
          <span className="chr-opt-t"><b>Private Room</b><small>নিজের রুম বানাও, বন্ধুদের কোড দাও</small></span>
          <ArrowRight size={20} aria-hidden="true" className="chr-opt-go" />
        </button>
      </div>

      <section className="chr-live" aria-labelledby="chr-live-h">
        <header>
          <span className="chr-art-sm"><ArtImage src={SECTION_ICONS.challenge} size={44} fallback={SECTION_FALLBACKS.challenge} decoding="async" /></span>
          <div><h2 id="chr-live-h">এখন চালু রুম</h2><p>এখন, {now} — খোলা রুমগুলো</p></div>
          <span className="chr-pulse"><i aria-hidden="true" />লাইভ</span>
        </header>
        {active.isPending ? (
          <p className="chr-empty"><Loader2 size={18} className="chr-spin" aria-hidden="true" /> রুম খোঁজা হচ্ছে…</p>
        ) : active.isError ? (
          <p className="chr-empty">রুমের তালিকা আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।</p>
        ) : rooms.length === 0 ? (
          <p className="chr-empty">এই মুহূর্তে কোনো রুম খোলা নেই। তুমি একটি প্রাইভেট রুম বানিয়ে শুরু করতে পারো।</p>
        ) : (
          <ul className="chr-rooms">
            {rooms.map((r, i) => <RoomCard key={r.id} room={r} level={labelOf(r.level)} index={i} onOpen={() => setDialog("search")} />)}
          </ul>
        )}
        <p className="chr-hint">কোড ও পাসওয়ার্ড লুকানো থাকে। রুমে ঢুকতে হোস্টের কাছ থেকে কোড ও পাসওয়ার্ড নাও।</p>
      </section>

      {dialog === "search" && <SearchDialog name={me} onClose={() => setDialog(null)} onJoined={enter} />}
      {dialog === "make" && <MakeDialog userId={userId} name={me} level={profile?.level ?? ""} levelLabel={labelOf(profile?.level ?? "")} onClose={() => setDialog(null)} onMade={enter} />}
    </section>
  );
}

function RoomCard({ room, level, index, onOpen }: { room: ActiveRoom; level: string; index: number; onOpen: () => void }) {
  const running = room.status === "running";
  return (
    <li style={{ ["--i" as string]: index }}>
      <button type="button" className="chr-room" onClick={onOpen} aria-label={`${room.host ?? "হোস্ট"} এর রুম, ${room.subject ?? ""}`}>
        <span className="chr-room-av" aria-hidden="true">{[...(room.host ?? "র")][0]}</span>
        <span className="chr-room-main">
          <b>{room.subject ?? "বিষয়"}</b>
          <small>{level} · {kindLabel(room.kind)} · {difficultyLabel(room.difficulty)} · {toBn(room.count)}টি প্রশ্ন</small>
          <small>হোস্ট: {room.host ?? "—"}</small>
        </span>
        <span className="chr-room-side">
          <em data-on={running}>{running ? <><Radio size={13} aria-hidden="true" />চলছে</> : "অপেক্ষা"}</em>
          <span><Users size={14} aria-hidden="true" />{toBn(room.members)}</span>
        </span>
      </button>
    </li>
  );
}

/** Step 1: room code. Step 2: password. Then Join. */
function SearchDialog({ name, onClose, onJoined }: { name: string; onClose: () => void; onJoined: (id: string) => void }) {
  const [step, setStep] = useState<"code" | "password">("code");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<{ id: string; host: string | null; subject: string | null; kind: RoomKind; count: number; members: number; member: boolean } | null>(null);

  const next = async () => {
    if (!validCode(code) || busy) return;
    setBusy(true); setError("");
    try {
      const r = await api.lookup(code);
      if (!r.ok) setError(REASONS[r.reason] ?? REASONS["closed"]!);
      else if (r.member) onJoined(r.id);
      else { setFound(r); setStep("password"); }
    } catch { setError("কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।"); }
    setBusy(false);
  };
  const join = async () => {
    if (!validPassword(password) || busy) return;
    setBusy(true); setError("");
    try {
      const r = await api.join(code, password, name);
      if (r.ok) { onJoined(r.id); return; }
      const f = r as Fail;
      setError(f.reason === "password" && typeof f.left === "number" ? `পাসওয়ার্ড ভুল। আর ${toBn(f.left)}বার চেষ্টা করতে পারবে।` : REASONS[f.reason] ?? "ঢোকা যায়নি।");
      if (f.reason !== "password") setStep("code");
      setPassword("");
    } catch { setError("কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।"); }
    setBusy(false);
  };

  return (
    <Dialog title="Search Room" icon={Search} onClose={onClose}>
      <form className="chr-form" onSubmit={(e) => { e.preventDefault(); void (step === "code" ? next() : join()); }}>
        <ol className="chr-steps" aria-label="ধাপ">
          <li data-on={step === "code"} data-done={step === "password"}><i>{step === "password" ? <Check size={13} aria-hidden="true" /> : "১"}</i>রুম কোড</li>
          <li data-on={step === "password"}><i>২</i>পাসওয়ার্ড</li>
        </ol>
        {step === "code" ? (
          <label className="chr-field">
            <span>রুম কোড</span>
            <input data-autofocus className="chr-code-in" inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="যেমন K7M2QX" value={code} maxLength={6} onChange={(e) => { setCode(cleanCode(e.target.value)); setError(""); }} />
            <small>হোস্ট যে ৬ অক্ষরের কোড দিয়েছে সেটি লেখো।</small>
          </label>
        ) : (
          <>
            {found && (
              <div className="chr-found" role="status">
                <Check size={18} aria-hidden="true" />
                <span><b>{found.subject ?? "রুম"}</b> · {kindLabel(found.kind)} · {toBn(found.count)}টি প্রশ্ন<small>হোস্ট: {found.host ?? "—"} · {toBn(found.members)} জন আছে</small></span>
              </div>
            )}
            <label className="chr-field">
              <span>রুম পাসওয়ার্ড</span>
              <input data-autofocus className="chr-code-in" inputMode="numeric" autoComplete="off" placeholder="৪ সংখ্যার পাসওয়ার্ড" value={password} maxLength={4} onChange={(e) => { setPassword(cleanPassword(e.target.value)); setError(""); }} type="password" />
              <small>হোস্টের দেওয়া ৪ সংখ্যার পাসওয়ার্ড।</small>
            </label>
          </>
        )}
        {error && <p className="chr-error" role="alert">{error}</p>}
        <footer className="chr-foot">
          {step === "password" && <button type="button" className="chr-btn chr-btn-ghost" onClick={() => { setStep("code"); setError(""); setPassword(""); }}>পিছনে</button>}
          {step === "code" ? (
            <button type="submit" className="chr-btn chr-btn-primary" disabled={!validCode(code) || busy}>{busy ? <Loader2 size={18} className="chr-spin" aria-hidden="true" /> : null}পরবর্তী <ArrowRight size={18} aria-hidden="true" /></button>
          ) : (
            <button type="submit" className="chr-btn chr-btn-primary" disabled={!validPassword(password) || busy}>{busy ? <Loader2 size={18} className="chr-spin" aria-hidden="true" /> : <KeyRound size={18} aria-hidden="true" />}Join</button>
          )}
        </footer>
      </form>
    </Dialog>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="chr-copy" aria-label={`${label} কপি করো`} data-done={done} onClick={async () => {
      try { await navigator.clipboard.writeText(value); } catch { /* clipboard blocked: the value is still on screen */ }
      setDone(true); window.setTimeout(() => setDone(false), 1600);
    }}>{done ? <><Check size={16} aria-hidden="true" />কপি হয়েছে</> : <><Copy size={16} aria-hidden="true" />কপি</>}</button>
  );
}

/** Private Room: code (with copy), the student's level, subject, MCQ or CQ, hardness and how many questions. */
function MakeDialog({ userId, name, level, levelLabel, onClose, onMade }: { userId: string; name: string; level: string; levelLabel: string; onClose: () => void; onMade: (id: string) => void }) {
  void userId;
  const client = useQueryClient();
  const [code] = useState(() => makeCode());
  const [password] = useState(() => makePassword());
  const [kind, setKind] = useState<RoomKind>("mcq");
  const [subject, setSubject] = useState("");
  const [difficulty, setDifficulty] = useState<RoomDifficulty>("mixed");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const subjects = useQuery(levelSubjectsQuery(level));

  // Which subjects hold questions of this kind, so the dropdown offers only what a room can actually use.
  const stock = useQuery({
    queryKey: ["challenge-stock", level],
    enabled: Boolean(level),
    staleTime: 60_000,
    queryFn: async () => {
      const read = async (table: string) => {
        const { data, error: err } = await (supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }> } } }).from(table).select("subject_id, difficulty").eq("level_value", level);
        if (err || !data) throw new Error("stock");
        return data;
      };
      return { mcq: await read("questions"), cq: await read("creative_questions") };
    },
  });
  const available = useMemo(() => {
    const rows = stock.data?.[kind] ?? [];
    const out = new Map<string, number>();
    for (const row of rows) if (difficulty === "mixed" || row["difficulty"] === difficulty) out.set(String(row["subject_id"]), (out.get(String(row["subject_id"])) ?? 0) + 1);
    return out;
  }, [stock.data, kind, difficulty]);
  const options = (subjects.data ?? []).filter((s) => (available.get(s.id) ?? 0) > 0);
  const maxHere = available.get(subject) ?? 0;
  const counts = countOptions(kind).filter((n) => n <= maxHere);

  useEffect(() => { if (!options.some((o) => o.id === subject)) setSubject(options[0]?.id ?? ""); }, [options, subject]);
  useEffect(() => { if (counts.length && !counts.includes(count)) setCount(counts[counts.length - 1]!); }, [counts, count]);

  const make = async () => {
    if (!subject || busy || !counts.includes(count)) return;
    setBusy(true); setError("");
    try {
      const r = await api.create({ code, password, subject, kind, difficulty, count, name });
      if (r.ok) { void client.invalidateQueries({ queryKey: ["challenge-active"] }); onMade(r.id); return; }
      setError(REASONS[(r as Fail).reason] ?? "রুম বানানো যায়নি।");
    } catch { setError("রুম বানানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।"); }
    setBusy(false);
  };

  const loading = subjects.isPending || stock.isPending;
  return (
    <Dialog title="Private Room" icon={Lock} onClose={onClose}>
      <form className="chr-form" onSubmit={(e) => { e.preventDefault(); void make(); }}>
        <div className="chr-codes">
          <div><small>রুম কোড</small><b className="chr-code" aria-label={`রুম কোড ${code.split("").join(" ")}`}>{code}</b><CopyButton value={code} label="রুম কোড" /></div>
          <div><small>পাসওয়ার্ড</small><b className="chr-code">{password}</b><CopyButton value={password} label="পাসওয়ার্ড" /></div>
        </div>
        <p className="chr-level"><small>তোমার লেভেল</small><b>{levelLabel || "—"}</b></p>

        <div className="chr-seg" role="radiogroup" aria-label="প্রশ্নের ধরন">
          {(["mcq", "cq"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>{k === "mcq" ? "MCQ" : "CQ (সৃজনশীল)"}</button>
          ))}
        </div>

        {loading ? (
          <p className="chr-empty"><Loader2 size={18} className="chr-spin" aria-hidden="true" /> বিষয় আনা হচ্ছে…</p>
        ) : options.length === 0 ? (
          <p className="chr-error" role="status">{kind === "cq" ? "এই লেভেলে এখনও সৃজনশীল প্রশ্ন যোগ হয়নি।" : "এই লেভেলে এই কঠিনতার MCQ নেই।"} অন্য ধরন বা কঠিনতা বেছে নাও।</p>
        ) : (
          <Dropdown label="বিষয়" value={subject} placeholder="বিষয় বেছে নাও" options={options.map((s) => ({ value: s.id, label: s.name, hint: `${toBn(available.get(s.id) ?? 0)}টি প্রশ্ন` }))} onChange={setSubject} />
        )}

        <div className="chr-field">
          <span>প্রশ্ন কতটা কঠিন</span>
          <div className="chr-seg chr-seg-4" role="radiogroup" aria-label="কঠিনতা">
            {DIFFICULTIES.map((d) => <button key={d.value} type="button" role="radio" aria-checked={difficulty === d.value} onClick={() => setDifficulty(d.value)}>{d.label}</button>)}
          </div>
        </div>

        <div className="chr-field">
          <span>কয়টি প্রশ্ন</span>
          <div className="chr-seg chr-seg-n" role="radiogroup" aria-label="প্রশ্নের সংখ্যা">
            {counts.length === 0 ? <small>প্রশ্ন নেই</small> : counts.map((n) => <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => setCount(n)}>{toBn(n)}</button>)}
          </div>
        </div>

        {error && <p className="chr-error" role="alert">{error}</p>}
        <footer className="chr-foot">
          <button type="submit" className="chr-btn chr-btn-primary chr-wide" disabled={!subject || busy || counts.length === 0}>{busy ? <Loader2 size={18} className="chr-spin" aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}Make Room</button>
        </footer>
      </form>
    </Dialog>
  );
}
