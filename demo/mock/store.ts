/**
 * Demo backend: every table lives in this browser's localStorage, so the full site runs as a
 * static page. Falls back to memory when storage is blocked.
 */
export type DemoUser = {
  id: string;
  email: string;
  password: string | null;
  providers: string[];
  full_name: string;
  created_at: string;
  meta?: Record<string, unknown>;
};
export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  level: string | null;
  institution: string | null;
  photo_updated_at: string | null;
};
export type StudyRow = {
  id: string;
  user_id: string;
  subject: string;
  minutes: number;
  studied_on: string;
  created_at: string;
};
export type LinkRow = { owner_id: string; linked_user_id: string; provider: string; email: string };
export type Db = {
  users: DemoUser[];
  profiles: Profile[];
  study_sessions: StudyRow[];
  user_settings: Record<string, unknown>[];
  account_links: LinkRow[];
  avatars: Record<string, string>;
};

const KEY = "prostuti-demo-db";
const SESSION = "prostuti-demo-session";
const empty = (): Db => ({
  users: [],
  profiles: [],
  study_sessions: [],
  user_settings: [],
  account_links: [],
  avatars: {},
});

let memory: Db | null = null;
let memorySession: string | null = null;

export function load(): Db {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    memory = raw ? { ...empty(), ...(JSON.parse(raw) as Partial<Db>) } : empty();
  } catch {
    memory = empty();
  }
  return memory;
}

export function save(db: Db) {
  memory = db;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* Storage full or blocked: the change still lasts for this visit. */
  }
}

export function sessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION) ?? memorySession;
  } catch {
    return memorySession;
  }
}

export function setSessionUserId(id: string | null) {
  memorySession = id;
  try {
    if (id) localStorage.setItem(SESSION, id);
    else localStorage.removeItem(SESSION);
  } catch {
    /* Memory only. */
  }
}

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;

export const nowIso = () => new Date().toISOString();
