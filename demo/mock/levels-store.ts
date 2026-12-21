import { PLANS } from "../../src/lib/plans";
import { CQS, MCQS } from "../../src/lib/exam/bank";
import { DEFAULT_LEVELS } from "../../src/lib/levels.seed";

/** The demo's own levels table, kept in this browser. Starts from the Bangladesh defaults. */
export type DemoLevel = { value: string; label: string; group_name: string; description: string; sort_order: number; active: boolean };
export type DemoSubject = { id: string; level_value: string; name: string; group_name: string; sort_order: number; book_url?: string | null; topic_count?: number | null };
export type DemoLevels = { levels: DemoLevel[]; subjects: DemoSubject[] };

const KEY = "prostuti-demo-levels";

export function readLevels(): DemoLevels {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoLevels;
  } catch { /* fall through to the defaults */ }
  const levels = DEFAULT_LEVELS.map((l, i) => ({ value: l.value, label: l.label, group_name: l.group, description: "", sort_order: (i + 1) * 10, active: true }));
  const subjects = DEFAULT_LEVELS.flatMap((l) => l.subjects.map((s, i) => ({ id: crypto.randomUUID(), level_value: l.value, name: s.name, group_name: s.group, sort_order: (i + 1) * 10 })));
  const fresh = { levels, subjects };
  writeLevels(fresh);
  return fresh;
}
export function writeLevels(data: DemoLevels) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* demo only */ }
}

export type DemoQuestion = { id: string; levelValue: string; subjectId: string; body: string; difficulty: "easy" | "medium" | "hard"; options: string[]; correct: number; explanation: string; createdAt: string };
const QKEY = "prostuti-demo-questions";
/** First visit: the starter MCQs sit under SSC, like the real project's starter set. */
const STARTER_SUBJECT: Record<string, string> = { ict: "তথ্য ও যোগাযোগ প্রযুক্তি", physics: "পদার্থবিজ্ঞান", chemistry: "রসায়ন", math: "গণিত" };
function starterQuestions(): DemoQuestion[] {
  const { subjects } = readLevels();
  const at = new Date().toISOString();
  return MCQS.flatMap((m, i) => {
    const subject = subjects.find((s) => s.level_value === "ssc" && s.name === STARTER_SUBJECT[m.subjectId]);
    return subject ? [{ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, levelValue: "ssc", subjectId: subject.id, body: m.q, difficulty: m.difficulty, options: [...m.options], correct: m.answer, explanation: m.explain, createdAt: at }] : [];
  });
}
export function readQuestions(): DemoQuestion[] {
  try {
    const raw = localStorage.getItem(QKEY);
    if (raw) return JSON.parse(raw) as DemoQuestion[];
  } catch { /* fall through to the starter set */ }
  const fresh = starterQuestions();
  writeQuestions(fresh);
  return fresh;
}
export function writeQuestions(list: DemoQuestion[]) {
  try { localStorage.setItem(QKEY, JSON.stringify(list)); } catch { /* demo only */ }
}

export type DemoPlan = { id: string; name: string; tagline: string; monthly: number; year_months: number; popular: boolean; active: boolean; features: string[]; sort_order: number };
const PKEY = "prostuti-demo-plans";
export function readPlans(): DemoPlan[] {
  try {
    const raw = localStorage.getItem(PKEY);
    if (raw) return JSON.parse(raw) as DemoPlan[];
  } catch { /* fall through to the starter plans */ }
  const fresh = PLANS.map((p, i) => ({ id: p.id, name: p.name, tagline: p.tagline, monthly: p.monthly, year_months: p.yearMonths, popular: Boolean(p.popular), active: true, features: [...p.features], sort_order: (i + 1) * 10 }));
  writePlans(fresh);
  return fresh;
}
export function writePlans(list: DemoPlan[]) {
  try { localStorage.setItem(PKEY, JSON.stringify(list)); } catch { /* demo only */ }
}

export type DemoCreative = { id: string; levelValue: string; subjectId: string; difficulty: "easy" | "medium" | "hard"; stem: string; parts: { q: string; model: string }[]; createdAt: string };
const CKEY = "prostuti-demo-creatives";
const CQ_DIFFICULTY: Record<string, DemoCreative["difficulty"]> = { ict: "easy", physics: "medium", chemistry: "medium", math: "hard" };
/** First visit: the four starter creative questions sit under SSC, like the real project's starter set. */
function starterCreatives(): DemoCreative[] {
  const { subjects } = readLevels();
  const at = new Date().toISOString();
  return CQS.flatMap((c, i) => {
    const subject = subjects.find((s) => s.level_value === "ssc" && s.name === STARTER_SUBJECT[c.subjectId]);
    return subject ? [{ id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`, levelValue: "ssc", subjectId: subject.id, difficulty: CQ_DIFFICULTY[c.subjectId] ?? "medium", stem: c.stem, parts: c.parts.map((p) => ({ q: p.q, model: p.model })), createdAt: at }] : [];
  });
}
export function readCreatives(): DemoCreative[] {
  try {
    const raw = localStorage.getItem(CKEY);
    if (raw) return JSON.parse(raw) as DemoCreative[];
  } catch { /* fall through to the starter set */ }
  const fresh = starterCreatives();
  writeCreatives(fresh);
  return fresh;
}
export function writeCreatives(list: DemoCreative[]) {
  try { localStorage.setItem(CKEY, JSON.stringify(list)); } catch { /* demo only */ }
}

export type DemoChat = { id: string; user_id: string; author_name: string; body: string; created_at: string };
const MKEY = "prostuti-demo-community";
/** First visit: a few earlier messages from other (made-up) demo students, so the chat is not empty. */
function starterChat(): DemoChat[] {
  const t = Date.now();
  const m = (i: number, who: string, name: string, body: string, ago: number): DemoChat => ({ id: `demo-msg-${i}`, user_id: who, author_name: name, body, created_at: new Date(t - ago * 60_000).toISOString() });
  return [
    m(1, "demo-a", "Anik Das", "সবাইকে সালাম! আজ পদার্থবিজ্ঞানের গতি অধ্যায়টা শেষ করলাম 💪", 190),
    m(2, "demo-b", "Mim Akter", "ওয়াও! আমি এখনো দ্বিতীয় অধ্যায়ে 😅", 186),
    m(3, "demo-b", "Mim Akter", "কেউ কি ত্বরণের সূত্রটা সহজে বুঝিয়ে দিতে পারবে?", 185),
    m(4, "demo-a", "Anik Das", "অবশ্যই! ত্বরণ = বেগের পরিবর্তন ÷ সময়। প্রতিদিন দুটো অঙ্ক করলেই সহজ হয়ে যাবে।", 170),
    m(5, "demo-c", "Imran Hossain", "আজ রাতে কেউ মডেল টেস্ট দেবে?", 40),
  ];
}
export function readChat(): DemoChat[] {
  try { const raw = localStorage.getItem(MKEY); if (raw) return JSON.parse(raw) as DemoChat[]; } catch { /* seed */ }
  const fresh = starterChat(); writeChat(fresh); return fresh;
}
export function writeChat(list: DemoChat[]) { try { localStorage.setItem(MKEY, JSON.stringify(list)); } catch { /* demo only */ } }

export type DemoResource = { id: string; kind: "oneshot" | "bullet"; title: string; levelValue: string; subjectId: string; description: string; body: string; linkUrl?: string; filePath: string; fileName: string; fileSize: number; active: boolean; createdAt: string };
const RKEY = "prostuti-demo-resources";
function starterResources(): DemoResource[] {
  const { subjects } = readLevels();
  const find = (name: string) => subjects.find((s) => s.level_value === "ssc" && s.name === name)?.id ?? "";
  const at = new Date().toISOString();
  return [
    { id: "00000000-0000-4000-8000-000000000001", kind: "bullet", title: "নিউটনের গতিসূত্র", levelValue: "ssc", subjectId: find("পদার্থবিজ্ঞান"), description: "তিনটি সূত্র এক নজরে", body: "প্রথম সূত্র: বাইরে থেকে বল না দিলে স্থির বস্তু স্থির থাকে, গতিশীল বস্তু সমবেগে চলতে থাকে\nদ্বিতীয় সূত্র: বল = ভর × ত্বরণ (F = ma)\nতৃতীয় সূত্র: প্রতিটি ক্রিয়ার সমান ও বিপরীত প্রতিক্রিয়া আছে\nজড়তা হলো বস্তুর অবস্থা বদলানোর বাধা", filePath: "", fileName: "", fileSize: 0, active: true, createdAt: at },
    { id: "00000000-0000-4000-8000-000000000002", kind: "bullet", title: "পর্যায় সারণির মূল কথা", levelValue: "ssc", subjectId: find("রসায়ন"), description: "", body: "পর্যায় সারণিতে মৌলগুলো পরমাণু নম্বর অনুযায়ী সাজানো\nঊর্ধ্বমুখী কলামকে গ্রুপ আর আনুভূমিক সারিকে পর্যায় বলে\nএকই গ্রুপের মৌলগুলোর ধর্ম প্রায় একই রকম", filePath: "", fileName: "", fileSize: 0, active: true, createdAt: at },
  ];
}
export function readResources(): DemoResource[] {
  try { const raw = localStorage.getItem(RKEY); if (raw) return JSON.parse(raw) as DemoResource[]; } catch { /* seed */ }
  const fresh = starterResources(); writeResources(fresh); return fresh;
}
export function writeResources(list: DemoResource[]) { try { localStorage.setItem(RKEY, JSON.stringify(list)); } catch { /* demo only */ } }

/** Demo file store: small files are kept as data URLs in this browser; larger ones keep only a name. */
const FKEY = "prostuti-demo-files";
export function readFiles(): Record<string, string> { try { return JSON.parse(localStorage.getItem(FKEY) ?? "{}") as Record<string, string>; } catch { return {}; } }
export function writeFiles(files: Record<string, string>) { try { localStorage.setItem(FKEY, JSON.stringify(files)); } catch { /* quota: keep nothing */ } }
