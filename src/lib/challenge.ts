import { supabase } from "@/integrations/supabase/client";

export type RoomKind = "mcq" | "cq";
export type RoomDifficulty = "easy" | "medium" | "hard" | "mixed";
export type RoomStatus = "lobby" | "running" | "finished" | "dismissed";

export const DIFFICULTIES: { value: RoomDifficulty; label: string }[] = [
  { value: "easy", label: "সহজ" },
  { value: "medium", label: "মাঝারি" },
  { value: "hard", label: "কঠিন" },
  { value: "mixed", label: "মিশ্র" },
];
export const difficultyLabel = (d: string) => DIFFICULTIES.find((x) => x.value === d)?.label ?? d;
export const kindLabel = (k: string) => (k === "cq" ? "সৃজনশীল (CQ)" : "MCQ");

/** Question counts a host may pick: up to 30 MCQs, up to 5 creative questions. */
export const countOptions = (kind: RoomKind): number[] => (kind === "cq" ? [1, 2, 3, 4, 5] : [5, 10, 15, 20, 25, 30]);
/** Seconds per question on the shared clock: one minute per MCQ, fifteen per creative question. */
export const roomSeconds = (kind: RoomKind, count: number) => (kind === "cq" ? count * 15 * 60 : count * 60);
export const CQ_PER_QUESTION = 10;

// No 0/O/1/I so a code read aloud or from a screenshot is not mixed up.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode(random: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return out;
}
export function makePassword(random: () => number = Math.random): string {
  return String(Math.floor(random() * 10000)).padStart(4, "0");
}
export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const cleanPassword = (value: string) => value.replace(/\D/g, "").slice(0, 4);
export const validCode = (value: string) => /^[A-Z0-9]{6}$/.test(value);
export const validPassword = (value: string) => /^\d{4}$/.test(value);

export type ActiveRoom = { id: string; host: string | null; level: string; subject: string | null; kind: RoomKind; difficulty: RoomDifficulty; count: number; status: RoomStatus; members: number; at: string };
export type RoomMember = { userId: string; name: string; host: boolean; finished: boolean; score: number | null; total: number | null; seconds: number | null };
export type RoomMessage = { id: string; userId: string; name: string; body: string; at: string };
export type McqQ = { id: string; body: string; options: string[]; correct?: number; explain?: string; difficulty: string };
export type CqQ = { id: string; stem: string; parts: { q: string; model?: string }[]; difficulty: string };
export type RoomState = {
  ok: true;
  now: string;
  room: { id: string; code: string; password: string | null; status: RoomStatus; kind: RoomKind; difficulty: RoomDifficulty; count: number; level: string; subject: string | null; hostId: string; startAt: string | null };
  members: RoomMember[];
  messages: RoomMessage[];
  questions: (McqQ | CqQ)[];
};
export type Lookup = { ok: true; member: boolean; id: string; host: string | null; subject: string | null; kind: RoomKind; count: number; members: number; level: string } | { ok: false; reason: string };
export type Fail = { ok: false; reason: string; left?: number; available?: number };

/** Rank for the room scoreboard: higher score first, then less time, then name. Unfinished students go last. */
export function ranking(members: RoomMember[]): RoomMember[] {
  return [...members].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    const s = (b.score ?? 0) - (a.score ?? 0);
    if (s) return s;
    const t = (a.seconds ?? 0) - (b.seconds ?? 0);
    return t || a.name.localeCompare(b.name);
  });
}

/** Seconds until the shared start, using the server clock so a slow phone clock does not start early or late. */
export function countdown(startAt: string | null, serverNow: string, receivedAt: number, now = Date.now()): number {
  if (!startAt) return 0;
  const offset = new Date(serverNow).getTime() - receivedAt;
  return Math.max(0, Math.ceil((new Date(startAt).getTime() - (now + offset)) / 1000));
}

export const REASONS: Record<string, string> = {
  closed: "এই রুম কোডটি সঠিক নয়, অথবা রুমটি আর খোলা নেই।",
  started: "রুমে পরীক্ষা শুরু হয়ে গেছে, এখন আর ঢোকা যাবে না।",
  full: "রুমটি পূর্ণ হয়ে গেছে।",
  locked: "অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। এই রুমে আর ঢোকা যাবে না।",
  password: "পাসওয়ার্ড ভুল হয়েছে।",
  few: "এই বিষয়ে এত প্রশ্ন নেই।",
  level: "প্রোফাইলে লেভেল ঠিক করা নেই।",
  taken: "কোডটি আগেই নেওয়া হয়েছে, আবার চেষ্টা করো।",
  alone: "শুরু করতে অন্তত একজন বন্ধুকে রুমে আসতে হবে।",
  empty: "এই রুমের জন্য প্রশ্ন পাওয়া যায়নি।",
};

type Rpc = (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (supabase as unknown as { rpc: Rpc }).rpc(name, args);
  if (error || data === null || typeof data !== "object") throw new Error(`${name} failed`);
  return data as T;
}

export const api = {
  active: () => call<ActiveRoom[]>("challenge_active"),
  lookup: (code: string) => call<Lookup>("challenge_lookup", { p_code: code }),
  join: (code: string, password: string, name: string) => call<{ ok: true; id: string } | Fail>("challenge_join", { p_code: code, p_password: password, p_name: name }),
  create: (a: { code: string; password: string; subject: string; kind: RoomKind; difficulty: RoomDifficulty; count: number; name: string }) =>
    call<{ ok: true; id: string } | Fail>("challenge_create", { p_code: a.code, p_password: a.password, p_subject: a.subject, p_kind: a.kind, p_difficulty: a.difficulty, p_count: a.count, p_name: a.name }),
  state: (room: string, questions: boolean) => call<RoomState | { ok: false; reason: string }>("challenge_state", { p_room: room, p_questions: questions }),
  start: (room: string) => call<{ ok: true } | Fail>("challenge_start", { p_room: room }),
  submit: (room: string, answers: (number | null)[], seconds: number) => call<{ ok: true; score: number; total: number } | Fail>("challenge_submit", { p_room: room, p_answers: answers, p_seconds: seconds }),
  send: (room: string, body: string, name: string) => call<{ ok: boolean }>("challenge_send", { p_room: room, p_body: body, p_name: name }),
  leave: (room: string) => call<{ ok: boolean }>("challenge_leave", { p_room: room }),
};
