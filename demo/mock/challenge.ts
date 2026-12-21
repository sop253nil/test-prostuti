import { readCreatives, readLevels, readQuestions } from "./levels-store";
import { load, nowIso, sessionUserId, uid } from "./store";

/**
 * Demo Challenge Room backend. Everything is in this browser, so friends are simulated: made-up students join your room,
 * chat once, take the exam and finish. Rules mirror the real database functions (codes, passwords, start, grading).
 */
type Bot = { id: string; name: string; joinAfter: number; finishAfter: number; accuracy: number };
type Member = { userId: string; name: string; joinedAt: number; finishedAt: number | null; score: number | null; total: number | null; seconds: number | null; bot?: Bot };
type Msg = { id: string; userId: string; name: string; body: string; at: number; botKey?: string };
type Room = {
  id: string; code: string; password: string; hostId: string; level: string; subjectId: string; kind: "mcq" | "cq";
  difficulty: string; count: number; status: "lobby" | "running" | "finished" | "dismissed"; ids: string[]; startAt: number | null; createdAt: number;
  members: Member[]; messages: Msg[]; wrong: Record<string, number>; hostBot?: { startAfterJoin: number; joinedAt: number | null };
};

const KEY = "prostuti-demo-challenge";
const BOTS: Omit<Bot, "joinAfter">[] = [
  { id: "bot-rafi", name: "রাফি আহমেদ", finishAfter: 55, accuracy: 0.7 },
  { id: "bot-tania", name: "তানিয়া ইসলাম", finishAfter: 80, accuracy: 0.85 },
];
const CHATS: [string, number, string][] = [["bot-rafi", 7, "আমি রেডি! 🔥"], ["bot-tania", 11, "সবাই আছো তো? শুরু করো, আমি প্রস্তুত 😄"]];

let cache: Room[] | null = null;
const read = (): Room[] => {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Room[]; } catch { cache = []; }
  return cache;
};
const write = (list: Room[]) => { cache = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* demo only */ } };
export const resetChallengeCache = () => { cache = null; };

const open = (r: Room) => r.status === "lobby" || r.status === "running";
const pick = (id: string, n: number) => { let h = 7; for (const ch of id + n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h / 4294967295; };

function seedDemoRoom(list: Room[]) {
  if (list.some((r) => r.code === "DEMO24")) return;
  const { subjects } = readLevels();
  const qs = readQuestions();
  const s = subjects.find((x) => qs.some((q) => q.subjectId === x.id));
  if (!s) return;
  const now = Date.now();
  list.push({ id: "demo-room-1", code: "DEMO24", password: "1234", hostId: "bot-host", level: s.level_value, subjectId: s.id, kind: "mcq", difficulty: "mixed", count: Math.min(5, qs.filter((q) => q.subjectId === s.id).length), status: "lobby", ids: [], startAt: null, createdAt: now - 4 * 60_000,
    members: [{ userId: "bot-host", name: "নাফিস হোসেন", joinedAt: now - 4 * 60_000, finishedAt: null, score: null, total: null, seconds: null, bot: { id: "bot-host", name: "নাফিস হোসেন", joinAfter: 0, finishAfter: 50, accuracy: 0.8 } }], messages: [], wrong: {}, hostBot: { startAfterJoin: 20, joinedAt: null } });
}

function questionsFor(r: Room): string[] {
  const t = r.kind === "mcq" ? readQuestions().map((q) => ({ id: q.id, l: q.levelValue, s: q.subjectId, d: q.difficulty })) : readCreatives().map((q) => ({ id: q.id, l: q.levelValue, s: q.subjectId, d: q.difficulty }));
  const ok = t.filter((q) => q.l === r.level && q.s === r.subjectId && (r.difficulty === "mixed" || q.d === r.difficulty));
  return ok.sort(() => Math.random() - 0.5).slice(0, r.count).map((q) => q.id);
}

/** Moves the simulated students along with the clock. */
function tick(list: Room[]) {
  const now = Date.now();
  for (const r of list) {
    if (open(r) && now - r.createdAt > 3 * 3600_000) { r.status = "dismissed"; continue; }
    if (r.status === "lobby") {
      if (r.hostId !== "bot-host") {
        BOTS.forEach((b, i) => {
          const joinAfter = (i + 1) * 4;
          if (!r.members.some((m) => m.userId === b.id) && now - r.createdAt > joinAfter * 1000) r.members.push({ userId: b.id, name: b.name, joinedAt: now, finishedAt: null, score: null, total: null, seconds: null, bot: { ...b, joinAfter } });
        });
      }
      for (const [who, after, body] of CHATS) {
        const m = r.members.find((x) => x.userId === who);
        if (m && now - m.joinedAt > after * 1000 && !r.messages.some((x) => x.botKey === who)) r.messages.push({ id: uid(), userId: who, name: m.name, body, at: now, botKey: who });
      }
      if (r.hostBot) {
        const mine = r.members.find((m) => !m.userId.startsWith("bot-"));
        if (mine && r.hostBot.joinedAt === null) { r.hostBot.joinedAt = now; r.messages.push({ id: uid(), userId: "bot-host", name: "নাফিস হোসেন", body: "সবাই এসে গেছ? ২০ সেকেন্ডের মধ্যে শুরু করছি! ⏱️", at: now }); }
        if (r.hostBot.joinedAt !== null && now - r.hostBot.joinedAt > r.hostBot.startAfterJoin * 1000) { startRoom(r); r.hostBot = undefined; }
      }
    }
    if (r.status === "running" && r.startAt) {
      for (const m of r.members) {
        if (m.bot && m.finishedAt === null && now > r.startAt + m.bot.finishAfter * 1000) {
          const per = r.kind === "mcq" ? 1 : 10;
          const total = r.ids.length * per;
          const score = Math.round(total * Math.min(1, m.bot.accuracy + (pick(m.userId, r.ids.length) - 0.5) * 0.2));
          Object.assign(m, { finishedAt: now, score, total, seconds: m.bot.finishAfter });
        }
      }
      if (r.members.every((m) => m.finishedAt !== null)) r.status = "finished";
    }
  }
}

function startRoom(r: Room): boolean {
  const ids = questionsFor(r);
  if (!ids.length) return false;
  r.ids = ids; r.count = ids.length; r.status = "running"; r.startAt = Date.now() + 6000;
  return true;
}

const subjectName = (id: string) => readLevels().subjects.find((s) => s.id === id)?.name ?? null;

export function challengeRpc(name: string, a: Record<string, unknown>): unknown {
  const me = sessionUserId();
  if (!me) return { ok: false, reason: "auth" };
  const list = read();
  seedDemoRoom(list);
  tick(list);
  const save = () => write(list);
  const byCode = (c: unknown) => list.find((r) => r.code === String(c ?? "").toUpperCase().trim() && open(r));
  const byId = (id: unknown) => list.find((r) => r.id === id);
  const mem = (r: Room) => r.members.find((m) => m.userId === me);
  const out = (v: unknown) => { save(); return v; };

  if (name === "challenge_active") {
    return list.filter(open).sort((x, y) => y.createdAt - x.createdAt).map((r) => ({ id: r.id, host: r.members.find((m) => m.userId === r.hostId)?.name ?? null, level: r.level, subject: subjectName(r.subjectId), kind: r.kind, difficulty: r.difficulty, count: r.count, status: r.status, members: r.members.length, at: new Date(r.createdAt).toISOString() }));
  }
  if (name === "challenge_lookup") {
    const r = byCode(a["p_code"]);
    if (!r) return { ok: false, reason: "closed" };
    const mine = Boolean(mem(r));
    if (r.status === "running" && !mine) return { ok: false, reason: "started" };
    return { ok: true, member: mine, id: r.id, host: r.members.find((m) => m.userId === r.hostId)?.name ?? null, subject: subjectName(r.subjectId), kind: r.kind, count: r.count, members: r.members.length, level: r.level };
  }
  if (name === "challenge_join") {
    const r = byCode(a["p_code"]);
    const nm = String(a["p_name"] ?? "").trim().slice(0, 60);
    if (!r || !nm) return { ok: false, reason: "closed" };
    if (mem(r)) return { ok: true, id: r.id };
    const bad = r.wrong[me] ?? 0;
    if (bad >= 5) return { ok: false, reason: "locked" };
    if (r.password !== String(a["p_password"] ?? "").trim()) { r.wrong[me] = bad + 1; return out({ ok: false, reason: "password", left: Math.max(0, 4 - bad) }); }
    if (r.status === "running") return { ok: false, reason: "started" };
    if (r.members.length >= 20) return { ok: false, reason: "full" };
    r.members.push({ userId: me, name: nm, joinedAt: Date.now(), finishedAt: null, score: null, total: null, seconds: null });
    return out({ ok: true, id: r.id });
  }
  if (name === "challenge_create") {
    const level = load().profiles.find((p) => p.id === me)?.level;
    const kind = a["p_kind"] === "cq" ? "cq" : "mcq";
    const count = Number(a["p_count"]);
    const code = String(a["p_code"]);
    const nm = String(a["p_name"] ?? "").trim().slice(0, 60);
    if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{4}$/.test(String(a["p_password"])) || !(count >= 1 && count <= (kind === "cq" ? 5 : 30)) || !nm) return { ok: false, reason: "invalid" };
    if (!level) return { ok: false, reason: "level" };
    const subjectId = String(a["p_subject"]);
    if (!readLevels().subjects.some((s) => s.id === subjectId && s.level_value === level)) return { ok: false, reason: "invalid" };
    const room: Room = { id: uid(), code, password: String(a["p_password"]), hostId: me, level, subjectId, kind, difficulty: String(a["p_difficulty"]), count, status: "lobby", ids: [], startAt: null, createdAt: Date.now(), members: [{ userId: me, name: nm, joinedAt: Date.now(), finishedAt: null, score: null, total: null, seconds: null }], messages: [], wrong: {} };
    const have = questionsFor({ ...room, count: 999 }).length;
    if (have < count) return { ok: false, reason: "few", available: have };
    if (list.some((r) => r.code === code && open(r))) return { ok: false, reason: "taken" };
    for (const r of list) if (r.hostId === me && open(r)) r.status = "dismissed";
    list.push(room);
    return out({ ok: true, id: room.id });
  }

  const r = byId(a["p_room"]);
  if (!r || !mem(r)) return { ok: false, reason: "none" };
  if (name === "challenge_state") {
    const mine = mem(r)!;
    let questions: unknown[] = [];
    if (a["p_questions"] && (r.status === "running" || r.status === "finished")) {
      if (r.kind === "mcq") {
        const all = readQuestions();
        questions = r.ids.flatMap((id) => { const q = all.find((x) => x.id === id); if (!q) return []; return [{ id: q.id, body: q.body, options: q.options, difficulty: q.difficulty, ...(mine.finishedAt ? { correct: q.correct, explain: q.explanation } : {}) }]; });
      } else {
        const all = readCreatives();
        questions = r.ids.flatMap((id) => { const q = all.find((x) => x.id === id); return q ? [{ id: q.id, stem: q.stem, parts: q.parts, difficulty: q.difficulty }] : []; });
      }
    }
    return out({ ok: true, now: nowIso(), room: { id: r.id, code: r.code, password: r.hostId === me ? r.password : null, status: r.status, kind: r.kind, difficulty: r.difficulty, count: r.count, level: r.level, subject: subjectName(r.subjectId), hostId: r.hostId, startAt: r.startAt ? new Date(r.startAt).toISOString() : null },
      members: r.members.map((m) => ({ userId: m.userId, name: m.name, host: m.userId === r.hostId, finished: m.finishedAt !== null, score: m.score, total: m.total, seconds: m.seconds })),
      messages: r.messages.slice(-100).map((m) => ({ id: m.id, userId: m.userId, name: m.name, body: m.body, at: new Date(m.at).toISOString() })), questions });
  }
  if (name === "challenge_start") {
    if (r.hostId !== me || r.status !== "lobby") return { ok: false, reason: "invalid" };
    if (r.members.length < 2) return { ok: false, reason: "alone" };
    return startRoom(r) ? out({ ok: true }) : { ok: false, reason: "empty" };
  }
  if (name === "challenge_send") {
    const body = String(a["p_body"] ?? "").trim();
    if (!body || body.length > 500 || r.status === "dismissed") return { ok: false };
    r.messages.push({ id: uid(), userId: me, name: mem(r)!.name, body, at: Date.now() });
    return out({ ok: true });
  }
  if (name === "challenge_leave") {
    if (r.hostId === me && open(r)) r.status = "dismissed";
    else if (r.status === "lobby") r.members = r.members.filter((m) => m.userId !== me);
    return out({ ok: true });
  }
  if (name === "challenge_submit") {
    const m = mem(r)!;
    const answers = a["p_answers"];
    if (r.status !== "running" || m.finishedAt !== null || !Array.isArray(answers)) return { ok: false, reason: "invalid" };
    let score = 0, total = 0;
    if (r.kind === "mcq") {
      const all = readQuestions();
      total = r.ids.length;
      r.ids.forEach((id, i) => { if (typeof answers[i] === "number" && answers[i] === all.find((q) => q.id === id)?.correct) score += 1; });
    } else {
      total = 10 * r.ids.length;
      r.ids.forEach((_, i) => { if (typeof answers[i] === "number") score += Math.min(Math.max(answers[i] as number, 0), 10); });
    }
    Object.assign(m, { finishedAt: Date.now(), score, total, seconds: Math.max(0, Math.min(Number(a["p_seconds"]) || 0, 86400)) });
    tick(list);
    if (r.members.every((x) => x.finishedAt !== null)) r.status = "finished";
    return out({ ok: true, score, total });
  }
  return { ok: false };
}
