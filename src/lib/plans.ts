/**
 * The subscription plans shown on the Subscription page.
 * The live list comes from the `plans` table, which admins edit in the admin panel; this list is the starter set and the fallback when the table cannot be read. A student's own plan comes from the `subscriptions` table (see plan-query.ts); paying is not wired up yet, so everyone is on the free plan.
 */
export type PlanId = string;

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  /** Taka per month; 0 is free. */
  monthly: number;
  /** Months billed for a year of the plan. */
  yearMonths: number;
  popular?: boolean;
  features: readonly string[];
};

/** Colour and icon family of a plan card. Plans an admin adds borrow one by price and position. */
export type Tier = "free" | "pro" | "premium";
export function tierOf(plan: Plan, index: number): Tier {
  if (plan.id === "free" || plan.id === "pro" || plan.id === "premium") return plan.id;
  if (plan.monthly === 0) return "free";
  return index % 2 === 0 ? "premium" : "pro";
}

/** Months saved on the best yearly deal, for the "২ মাস ফ্রি" badge. 0 when no plan has a yearly discount. */
export const freeMonths = (plans: readonly Plan[]) => Math.max(0, ...plans.filter((p) => p.monthly > 0).map((p) => 12 - p.yearMonths));

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "ফ্রি",
    tagline: "শুরু করার জন্য দরকারি সবকিছু",
    monthly: 0,
    yearMonths: 0,
    features: ["সাইন-ইন ছাড়া লেভেল টেস্ট", "প্রতিদিন সীমিত MCQ অনুশীলন", "পড়ার সময় ট্র্যাকিং ও স্ট্রিক", "লিডারবোর্ডে অংশগ্রহণ", "এআই টিউটরে সীমিত প্রশ্ন"],
  },
  {
    id: "pro",
    name: "প্রো",
    tagline: "নিয়মিত প্রস্তুতির জন্য সেরা বাছাই",
    monthly: 299,
    yearMonths: 10,
    popular: true,
    features: ["ফ্রি প্ল্যানের সবকিছু", "সীমাহীন MCQ ও সৃজনশীল অনুশীলন", "মডেল টেস্ট ও লাইভ টেস্টে অংশগ্রহণ", "বিস্তারিত পারফরম্যান্স বিশ্লেষণ", "এআই টিউটরে বেশি প্রশ্ন ও ভয়েস চ্যাট"],
  },
  {
    id: "premium",
    name: "প্রিমিয়াম",
    tagline: "পূর্ণ প্রস্তুতি, কোনো সীমা ছাড়া",
    monthly: 599,
    yearMonths: 10,
    features: ["প্রো প্ল্যানের সবকিছু", "সীমাহীন এআই টিউটর ও ভয়েস চ্যাট", "সব বিষয়ের নোট ও সাজেশন", "অগ্রাধিকার সাপোর্ট", "নতুন সুবিধা সবার আগে"],
  },
];

export type Billing = "month" | "year";

/** What the student pays per month on this billing cycle, and for the whole cycle. */
export function priceOf(plan: Plan, billing: Billing) {
  if (plan.monthly === 0) return { perMonth: 0, total: 0, saved: 0 };
  if (billing === "month") return { perMonth: plan.monthly, total: plan.monthly, saved: 0 };
  const total = plan.monthly * plan.yearMonths;
  return { perMonth: Math.round(total / 12), total, saved: plan.monthly * 12 - total };
}
