import { nowIso, sessionUserId, uid, load } from "./store";
import type { AdminWithdrawals, AdminEdit } from "../../src/lib/admin";

/** Demo wallet + withdraw requests, kept in this browser. Mirrors the wallet_* / withdraw_* database functions. */
type Req = { id: string; userId: string; name: string; method: "bkash" | "nagad"; account: string; amount: number; status: "pending" | "approved" | "rejected"; at: string; decidedAt: string | null };
type Store = { balances: Record<string, number>; requests: Req[] };
const KEY = "prostuti-demo-wallet";
const START = 500; // demo only: new accounts start with ৳500 so the withdraw flow can be tried
const read = (): Store => { try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as Store; } catch { /* seed */ } const s = seed(); write(s); return s; };
const write = (s: Store) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* demo only */ } };
function seed(): Store {
  const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
  return { balances: {}, requests: [
    { id: "w-1", userId: "demo-rafi", name: "রাফি আহমেদ", method: "bkash", account: "01711223344", amount: 300, status: "pending", at: ago(2), decidedAt: null },
    { id: "w-2", userId: "demo-tania", name: "তানিয়া ইসলাম", method: "nagad", account: "01822334455", amount: 500, status: "pending", at: ago(5), decidedAt: null },
    { id: "w-3", userId: "demo-nusrat", name: "নুসরাত জাহান", method: "bkash", account: "01933445566", amount: 150, status: "approved", at: ago(30), decidedAt: ago(26) },
  ] };
}
const bal = (s: Store, id: string) => { if (s.balances[id] === undefined) s.balances[id] = START; return s.balances[id]!; };

export function walletRpc(name: string, args: Record<string, unknown>): { data: unknown; error: { message: string } | null } {
  const me = sessionUserId();
  if (!me) return { data: null, error: { message: "not signed in" } };
  const s = read();
  const ok = (data: unknown) => ({ data, error: null });
  if (name === "wallet_get") { const v = bal(s, me); write(s); return ok(v); }
  if (name === "withdraw_mine") return ok(s.requests.filter((r) => r.userId === me).sort((a, b) => b.at.localeCompare(a.at)).map((r) => ({ id: r.id, method: r.method, account_number: r.account, amount: r.amount, status: r.status, created_at: r.at })));
  if (name === "withdraw_request") {
    const amount = Number(args["p_amount"]); const account = String(args["p_account"] ?? ""); const method = String(args["p_method"]);
    const have = bal(s, me);
    if (!["bkash", "nagad"].includes(method) || !/^01[3-9]\d{8}$/.test(account)) return { data: null, error: { message: "invalid" } };
    if (!(amount >= 50)) return { data: null, error: { message: "min_amount" } };
    if (amount > have) return { data: null, error: { message: "insufficient" } };
    s.balances[me] = have - amount;
    s.requests.push({ id: uid(), userId: me, name: String(args["p_name"] ?? "").slice(0, 60) || load().users.find((u) => u.id === me)?.full_name || "শিক্ষার্থী", method: method as Req["method"], account, amount, status: "pending", at: nowIso(), decidedAt: null });
    write(s);
    return ok(s.balances[me]);
  }
  return { data: null, error: { message: `function ${name} does not exist` } };
}

export function adminWithdrawList(): AdminWithdrawals {
  const s = read();
  return { ok: true, items: [...s.requests].sort((a, b) => b.at.localeCompare(a.at)).map((r) => ({ id: r.id, userId: r.userId, name: r.name, method: r.method, accountNumber: r.account, amount: r.amount, status: r.status, createdAt: r.at, decidedAt: r.decidedAt ?? "" })) };
}
export function adminWithdrawDecide(id: string, status: "approved" | "rejected"): AdminEdit {
  const s = read();
  const r = s.requests.find((x) => x.id === id);
  if (!r || r.status !== "pending") return { ok: false, reason: "invalid" };
  r.status = status; r.decidedAt = nowIso();
  if (status === "rejected") s.balances[r.userId] = (s.balances[r.userId] ?? START) + r.amount;
  write(s);
  return { ok: true };
}
