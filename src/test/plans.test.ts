import { describe, expect, it } from "vitest";
import { PLANS, priceOf } from "@/lib/plans";

describe("plans", () => {
  it("offers three plans with exactly one popular", () => {
    expect(PLANS.map((p) => p.id)).toEqual(["free", "pro", "premium"]);
    expect(PLANS.filter((p) => p.popular)).toHaveLength(1);
  });
  it("prices monthly and yearly cycles", () => {
    const [free, pro] = PLANS as [(typeof PLANS)[number], (typeof PLANS)[number]];
    expect(priceOf(free, "year")).toEqual({ perMonth: 0, total: 0, saved: 0 });
    expect(priceOf(pro, "month")).toEqual({ perMonth: 299, total: 299, saved: 0 });
    expect(priceOf(pro, "year")).toEqual({ perMonth: 249, total: 2990, saved: 598 });
  });
});

import { planInputSchema } from "@/lib/admin";
import { freeMonths, tierOf } from "@/lib/plans";

describe("admin-made plans", () => {
  const ok = { name: "বেসিক", tagline: "", monthly: 149, yearMonths: 10, popular: false, active: true, features: ["সুবিধা ১"] };
  it("validates plan input", () => {
    expect(planInputSchema.safeParse(ok).success).toBe(true);
    expect(planInputSchema.safeParse({ ...ok, features: [] }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...ok, yearMonths: 0 }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...ok, id: "free", monthly: 50 }).success).toBe(false);
    expect(planInputSchema.safeParse({ ...ok, monthly: 0, yearMonths: 0 }).success).toBe(true);
  });
  it("gives new plans a card style and counts the free months", () => {
    const [free, pro] = PLANS as [(typeof PLANS)[number], (typeof PLANS)[number]];
    expect(tierOf({ ...pro, id: "pl_1" }, 1)).toBe("pro");
    expect(tierOf({ ...pro, id: "pl_2" }, 2)).toBe("premium");
    expect(tierOf({ ...free, id: "pl_3" }, 0)).toBe("free");
    expect(freeMonths(PLANS)).toBe(2);
    expect(freeMonths([free])).toBe(0);
  });
});
