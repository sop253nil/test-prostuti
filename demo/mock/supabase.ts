import { readFiles, readResources, writeFiles, readChat, writeChat, readCreatives, readLevels, readPlans, readQuestions } from "./levels-store";
import { challengeRpc } from "./challenge";
import { feedRpc } from "./feed";
import { bannersPublicRpc } from "./banners";
import { coursesPublicRpc } from "./courses";
import { walletRpc } from "./wallet";
import { siteRpc } from "./site";
import { load, nowIso, save, sessionUserId, setSessionUserId, uid, type Db } from "./store";

type AuthEvent = "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED" | "TOKEN_REFRESHED" | "INITIAL_SESSION";
type Listener = (event: AuthEvent, session: Session | null) => void;
type Session = { access_token: string; refresh_token: string; user: User };
type User = {
  id: string;
  email: string;
  aud: string;
  created_at: string;
  user_metadata: Record<string, unknown>;
  app_metadata: Record<string, unknown>;
};
type Result<T> = { data: T; error: null } | { data: null; error: { message: string; code?: string } };

const listeners = new Set<Listener>();
const fail = (message: string, code?: string) => ({ data: null, error: { message, code } });

function toUser(db: Db, id: string): User | null {
  const row = db.users.find((user) => user.id === id);
  if (!row) return null;
  const provider = row.providers[0] ?? "email";
  return {
    id: row.id,
    email: row.email,
    aud: "authenticated",
    created_at: row.created_at,
    user_metadata: { ...(row.full_name ? { full_name: row.full_name, name: row.full_name } : {}), ...(row.meta ?? {}) },
    app_metadata: { provider, providers: row.providers },
  };
}

function currentSession(): Session | null {
  const id = sessionUserId();
  if (!id) return null;
  const user = toUser(load(), id);
  if (!user) {
    setSessionUserId(null);
    return null;
  }
  return { access_token: `demo.${id}`, refresh_token: `demo-refresh.${id}`, user };
}

function emit(event: AuthEvent) {
  const session = currentSession();
  setTimeout(() => listeners.forEach((listener) => listener(event, session)), 0);
}

/** Signs this browser in as a stored user (used by the demo OAuth and the server functions). */
export function signInAs(id: string) {
  setSessionUserId(id);
  emit("SIGNED_IN");
}

const auth = {
  async getSession() {
    return { data: { session: currentSession() }, error: null };
  },
  async getUser() {
    const session = currentSession();
    return session
      ? { data: { user: session.user }, error: null }
      : { data: { user: null }, error: { message: "Auth session missing!" } };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const user = load().users.find((row) => row.email === email && row.password === password);
    if (!user) return { data: { user: null, session: null }, error: { message: "Invalid login credentials", code: "invalid_credentials" } };
    signInAs(user.id);
    const session = currentSession();
    return { data: { user: session?.user ?? null, session }, error: null };
  },
  async updateUser({ data }: { data?: Record<string, unknown> }) {
    const id = sessionUserId();
    const db = load();
    const row = id ? db.users.find((user) => user.id === id) : undefined;
    if (!row) return { data: { user: null }, error: { message: "Auth session missing!" } };
    row.meta = { ...(row.meta ?? {}), ...(data ?? {}) };
    save(db);
    emit("USER_UPDATED");
    return { data: { user: currentSession()?.user ?? null }, error: null };
  },
  async signOut(_options?: { scope?: string }) {
    setSessionUserId(null);
    emit("SIGNED_OUT");
    return { error: null };
  },
  async setSession({ access_token }: { access_token: string; refresh_token?: string }) {
    const id = access_token.startsWith("demo.") ? access_token.slice(5) : "";
    if (!id || !load().users.some((user) => user.id === id)) return fail("Invalid session");
    signInAs(id);
    return { data: { session: currentSession(), user: currentSession()?.user ?? null }, error: null };
  },
  async verifyOtp({ token_hash }: { token_hash: string; type?: string }) {
    const id = token_hash.startsWith("owner:") ? token_hash.slice(6) : "";
    if (!id || !load().users.some((user) => user.id === id)) return fail("Token has expired or is invalid");
    signInAs(id);
    return { data: { session: currentSession(), user: currentSession()?.user ?? null }, error: null };
  },
  async refreshSession() {
    return { data: { session: currentSession() }, error: null };
  },
  onAuthStateChange(listener: Listener) {
    listeners.add(listener);
    setTimeout(() => listener("INITIAL_SESSION", currentSession()), 0);
    return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
  },
};

/** Which column ties a row to its owner; the browser only ever sees its own rows, as under RLS. */
const OWNER: Record<string, string> = {
  profiles: "id",
  study_sessions: "user_id",
  user_settings: "user_id",
  account_links: "owner_id",
};
type Row = Record<string, unknown>;

class Query implements PromiseLike<Result<unknown>> {
  private op: "select" | "insert" | "delete" | "upsert" | "update" = "select";
  private filters: [string, unknown][] = [];
  private orders: [string, boolean][] = [];
  private max: number | null = null;
  private mode: "maybe" | "one" | null = null;
  private payload: Row | Row[] | null = null;

  constructor(private table: string) {}

  select(_columns?: string) {
    return this;
  }
  insert(values: Row | Row[]) {
    this.op = "insert";
    this.payload = values;
    return this;
  }
  upsert(values: Row | Row[]) {
    this.op = "upsert";
    this.payload = values;
    return this;
  }
  update(values: Row) {
    this.op = "update";
    this.payload = values;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push([column, { in: values }]);
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push([column, options?.ascending ?? true]);
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  private window: [number, number] | null = null;
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }
  maybeSingle() {
    this.mode = "maybe";
    return this;
  }
  single() {
    this.mode = "one";
    return this;
  }
  singleRow() {
    this.mode = "one";
    return this;
  }

  private matches(row: Row) {
    return this.filters.every(([column, value]) =>
      value && typeof value === "object" && "in" in value
        ? (value as { in: unknown[] }).in.includes(row[column])
        : row[column] === value,
    );
  }

  private run(): Result<unknown> {
    if (this.table === "reviews" && this.op === "insert") {
      // Visitors need no account to leave a review; rows wait for approval, as in the real table.
      const db = load() as unknown as Record<string, Row[]>;
      const list = (db["reviews"] ??= []);
      for (const item of Array.isArray(this.payload) ? this.payload : this.payload ? [this.payload] : []) list.push({ id: uid(), created_at: nowIso(), approved: false, ...item });
      save(db as never);
      return { data: null, error: null };
    }
    if (this.op === "select" && this.table === "resources") {
      // Visible resources for signed-in students, as under the real table's policy.
      if (!sessionUserId()) return fail("JWT expired", "PGRST301");
      let rows: Row[] = readResources().filter((r) => r.active).map((r) => ({ id: r.id, kind: r.kind, title: r.title, level_value: r.levelValue || null, subject_id: r.subjectId || null, description: r.description, body: r.body, link_url: r.linkUrl || null, file_path: r.filePath || null, file_name: r.fileName || null, file_size: r.fileSize || null, created_at: r.createdAt }));
      for (const [column, ascending] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * String(a[column]).localeCompare(String(b[column])));
      return { data: rows, error: null };
    }
    if (this.table === "community_messages") {
      // One shared room, as under the real table's policies: everyone signed in reads, you add and delete only your own.
      const me = sessionUserId();
      if (!me) return fail("JWT expired", "PGRST301");
      const list = readChat();
      if (this.op === "select") {
        let rows = list.map((r) => ({ ...r }));
        for (const [column, ascending] of [...this.orders].reverse()) rows = rows.sort((a, b) => (ascending ? 1 : -1) * String(a[column as keyof typeof a]).localeCompare(String(b[column as keyof typeof b])));
        if (this.max !== null) rows = rows.slice(0, this.max);
        return { data: rows, error: null };
      }
      if (this.op === "insert") {
        const item = (Array.isArray(this.payload) ? this.payload[0] : this.payload) as Row;
        const body = String(item["body"] ?? "").trim();
        if (!body || body.length > 1000) return fail("check constraint", "23514");
        const row = { id: uid(), user_id: me, author_name: String(item["author_name"] ?? "শিক্ষার্থী").slice(0, 60), body, created_at: nowIso() };
        list.push(row); writeChat(list);
        return { data: this.mode ? row : [row], error: null };
      }
      if (this.op === "delete") {
        writeChat(list.filter((r) => !(r.user_id === me && this.matches(r as unknown as Row))));
        return { data: null, error: null };
      }
    }
    if (this.op === "select" && this.table === "creative_questions") {
      if (!sessionUserId()) return fail("JWT expired", "PGRST301");
      let rows: Row[] = readCreatives().map((c) => ({ id: c.id, level_value: c.levelValue, subject_id: c.subjectId, difficulty: c.difficulty, stem: c.stem, parts: c.parts }));
      rows = rows.filter((row) => this.matches(row));
      for (const [column, ascending] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * String(a[column]).localeCompare(String(b[column])));
      return { data: rows, error: null };
    }
    if (this.op === "select" && this.table === "plans") {
      // Visible plans are public, as under the real table's policy.
      let rows: Row[] = readPlans().filter((p) => p.active) as unknown as Row[];
      for (const [column, ascending] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * (Number(a[column]) - Number(b[column])));
      return { data: rows.map((row) => ({ ...row })), error: null };
    }
    if (this.op === "select" && this.table === "questions") {
      // Signed-in students read the question bank, as under the real table's policy.
      if (!sessionUserId()) return fail("JWT expired", "PGRST301");
      let rows: Row[] = readQuestions().map((q) => ({ id: q.id, level_value: q.levelValue, subject_id: q.subjectId, body: q.body, difficulty: q.difficulty, options: q.options, correct_index: q.correct, explanation: q.explanation }));
      rows = rows.filter((row) => this.matches(row));
      for (const [column, ascending] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * String(a[column]).localeCompare(String(b[column])));
      if (this.window) rows = rows.slice(this.window[0], this.window[1] + 1);
      return { data: rows, error: null };
    }
    if (this.op === "select" && (this.table === "levels" || this.table === "level_subjects")) {
      // Levels are public reading, as under the real table's policy.
      const store = readLevels();
      let rows: Row[] = (this.table === "levels" ? store.levels : store.subjects) as unknown as Row[];
      rows = rows.filter((row) => this.matches(row));
      for (const [column, ascending] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (ascending ? 1 : -1) * (Number(a[column]) - Number(b[column])));
      return { data: rows.map((row) => ({ ...row })), error: null };
    }
    const me = sessionUserId();
    if (!me) return fail("JWT expired", "PGRST301");
    const db = load();
    const ownerColumn = OWNER[this.table];
    const list = (db as unknown as Record<string, Row[]>)[this.table];
    if (!ownerColumn || !Array.isArray(list)) return fail(`relation "${this.table}" does not exist`, "42P01");
    const mine = (row: Row) => row[ownerColumn] === me;

    if (this.op === "select") {
      let rows = list.filter((row) => mine(row) && this.matches(row));
      for (const [column, ascending] of [...this.orders].reverse()) {
        rows = [...rows].sort((a, b) => {
          const x = String(a[column] ?? "");
          const y = String(b[column] ?? "");
          return ascending ? x.localeCompare(y) : y.localeCompare(x);
        });
      }
      if (this.max !== null) rows = rows.slice(0, this.max);
      rows = rows.map((row) => ({ ...row }));
      if (this.mode) {
        if (this.mode === "one" && rows.length !== 1) return fail("No rows", "PGRST116");
        return { data: rows[0] ?? null, error: null };
      }
      return { data: rows, error: null };
    }

    const items = Array.isArray(this.payload) ? this.payload : this.payload ? [this.payload] : [];
    if (this.op === "insert") {
      for (const item of items) {
        if (this.table === "study_sessions") {
          const minutes = Number(item["minutes"]);
          if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) return fail("check constraint", "23514");
        }
        list.push({ id: uid(), created_at: nowIso(), ...item, [ownerColumn]: me });
      }
    } else if (this.op === "upsert") {
      for (const item of items) {
        const index = list.findIndex(mine);
        const row = { ...item, [ownerColumn]: me };
        if (index >= 0) list[index] = { ...list[index], ...row };
        else list.push(row);
      }
    } else if (this.op === "update") {
      list.forEach((row, index) => {
        if (mine(row) && this.matches(row)) list[index] = { ...row, ...(this.payload as Row) };
      });
    } else if (this.op === "delete") {
      const keep = list.filter((row) => !(mine(row) && this.matches(row)));
      list.splice(0, list.length, ...keep);
    }
    save(db);
    return { data: null, error: null };
  }

  then<A = Result<unknown>, B = never>(
    resolve?: ((value: Result<unknown>) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return new Promise<Result<unknown>>((done) => setTimeout(() => done(this.run()), 60)).then(resolve, reject);
  }
}

/** The same totals the database's study_summary() returns. */
function studySummary() {
  const me = sessionUserId();
  const rows = load().study_sessions.filter((row) => row.user_id === me);
  const days = new Map<string, number>();
  const subjects = new Map<string, number>();
  for (const row of rows) {
    days.set(row.studied_on, (days.get(row.studied_on) ?? 0) + row.minutes);
    subjects.set(row.subject, (subjects.get(row.subject) ?? 0) + row.minutes);
  }
  return {
    total_minutes: rows.reduce((sum, row) => sum + row.minutes, 0),
    session_count: rows.length,
    days: [...days].map(([day, minutes]) => ({ day, minutes })).sort((a, b) => a.day.localeCompare(b.day)),
    subjects: [...subjects]
      .map(([subject, minutes]) => ({ subject, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
  };
}

const blobUrls = new Map<string, string>();
const storage = {
  from(_bucket: string) {
    return {
      async upload(path: string, file: Blob) {
        const url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(file); });
        const files = readFiles(); files[path] = url; writeFiles(files);
        return { data: { path }, error: null };
      },
      async remove(paths: string[]) { const files = readFiles(); paths.forEach((p) => { delete files[p]; blobUrls.delete(p); }); writeFiles(files); return { data: [], error: null }; },
      async uploadToSignedUrl(path: string, _token: string, file: File) {
        if (file.size <= 3 * 1024 * 1024) {
          const url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(file); });
          const files = readFiles(); files[path] = url; writeFiles(files);
        }
        return { data: { path }, error: null };
      },
      getPublicUrl(path: string) {
        const cached = blobUrls.get(path);
        if (cached) return { data: { publicUrl: cached } };
        const data = readFiles()[path];
        if (!data) return { data: { publicUrl: "about:blank" } };
        const [head, b64] = data.split(",");
        const bytes = Uint8Array.from(atob(b64 ?? ""), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: /:(.*?);/.exec(head ?? "")?.[1] ?? "application/octet-stream" }));
        blobUrls.set(path, url);
        return { data: { publicUrl: url } };
      },
    };
  },
};

export const supabase = {
  auth,
  from: (table: string) => new Query(table),
  async rpc(name: string, args: Record<string, unknown> = {}) {
    await new Promise((done) => setTimeout(done, 60));
    if (name === "site_contact") return siteRpc();
    if (name === "banners_public") return bannersPublicRpc();
    if (name === "courses_public") return coursesPublicRpc();
    if (!sessionUserId()) return fail("JWT expired");
    if (name.startsWith("feed_")) return feedRpc(name, args);
    if (name === "wallet_get" || name.startsWith("withdraw_")) return walletRpc(name, args);
    if (name.startsWith("challenge_")) return { data: challengeRpc(name, args), error: null };
    if (name === "study_summary") return { data: studySummary(), error: null };
    if (name === "touch_last_seen") return { data: null, error: null };
    return fail(`function ${name} does not exist`);
  },
  storage: {
    from: (bucket: string) => bucket === "resources" || bucket === "feed" || bucket === "banners" ? storage.from(bucket) : ({
      async createSignedUrl(path: string, _expires: number) {
        const id = path.split("/")[0] ?? "";
        const url = id === sessionUserId() ? load().avatars[id] : undefined;
        return url ? { data: { signedUrl: url }, error: null } : fail("Object not found");
      },
    }),
  },
};
