import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const METHODS = [
  { id: "bkash", label: "বিকাশ", en: "bKash", color: "#e2136e" },
  { id: "nagad", label: "নগদ", en: "Nagad", color: "#f6921e" },
] as const;
export type MethodId = (typeof METHODS)[number]["id"];
export const methodOf = (id: string) => METHODS.find((m) => m.id === id) ?? METHODS[0];

export const MIN_WITHDRAW = 50;
export const MAX_WITHDRAW = 100000;

export type WithdrawStatus = "pending" | "approved" | "rejected";
export const STATUS_BN: Record<WithdrawStatus, string> = { pending: "অপেক্ষমাণ", approved: "অনুমোদিত", rejected: "বাতিল" };
export type MyWithdraw = { id: string; method: MethodId; accountNumber: string; amount: number; status: WithdrawStatus; at: string };

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
/** Accepts Bangla or English digits, drops spaces/dashes and a +88 prefix. */
export function cleanNumber(raw: string): string {
  const digits = [...raw].map((c) => { const i = BN_DIGITS.indexOf(c); return i >= 0 ? String(i) : c; }).join("").replace(/\D/g, "");
  return digits.startsWith("88") && digits.length === 13 ? digits.slice(2) : digits;
}
export const validNumber = (n: string) => /^01[3-9]\d{8}$/.test(n);

type Rpc = { rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> };
const call = async <T>(name: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase as unknown as Rpc).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
};

export const walletKey = (userId: string) => ["wallet", userId] as const;
export const withdrawKey = (userId: string) => ["withdraw-mine", userId] as const;

export const walletQuery = (userId: string) => queryOptions({ queryKey: walletKey(userId), queryFn: async () => Number(await call<number>("wallet_get")), staleTime: 15000 });
export const myWithdrawsQuery = (userId: string) => queryOptions({
  queryKey: withdrawKey(userId),
  refetchInterval: 20000,
  queryFn: async (): Promise<MyWithdraw[]> => (await call<{ id: string; method: MethodId; account_number: string; amount: number; status: WithdrawStatus; created_at: string }[]>("withdraw_mine")).map((r) => ({ id: r.id, method: r.method, accountNumber: r.account_number, amount: Number(r.amount), status: r.status, at: r.created_at })),
});

export const requestWithdraw = (method: MethodId, account: string, amount: number, name: string) => call<number>("withdraw_request", { p_method: method, p_account: account, p_amount: amount, p_name: name });
