import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Check, Clock3, Crown, Rocket, Sparkles, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArtImage } from "@/components/ArtImage";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { planQuery, plansQuery } from "@/lib/plan-query";
import { PLANS, freeMonths, priceOf, tierOf, type Billing, type Tier } from "@/lib/plans";
import { bn } from "@/lib/study";

const ICONS: Record<Tier, LucideIcon> = { free: Rocket, pro: Sparkles, premium: Crown };
const style = (vars: Record<string, string | number>) => vars as CSSProperties;

/** On phones the plans sit in one row that is swiped (or mouse-dragged); the card nearest the middle is the active one. */
function usePlanRail(count: number, startAt: number) {
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(startAt);

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let nearest = 0;
    let best = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const card = child as HTMLElement;
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      card.style.setProperty("--off", String(Math.min(1, distance / (card.offsetWidth * 0.9))));
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    setActive(nearest);
  }, []);

  const goTo = useCallback((index: number, smooth = true) => {
    const el = rail.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    // Open on the recommended plan when the cards are laid out in a row.
    if (el.scrollWidth > el.clientWidth + 8) goTo(startAt, false);
    measure();

    let startX = 0;
    let startLeft = 0;
    let dragging = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || el.scrollWidth <= el.clientWidth + 8) return;
      dragging = true;
      startX = e.clientX;
      startLeft = el.scrollLeft;
      el.classList.add("is-drag");
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (dragging) el.scrollLeft = startLeft - (e.clientX - startX);
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("is-drag");
      measure();
      const cards = Array.from(el.children) as HTMLElement[];
      const mid = el.scrollLeft + el.clientWidth / 2;
      const nearest = cards.reduce((best, card, i) => (Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid) < Math.abs((cards[best] as HTMLElement).offsetLeft + (cards[best] as HTMLElement).offsetWidth / 2 - mid) ? i : best), 0);
      goTo(nearest);
    };
    const onResize = () => measure();
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      window.removeEventListener("resize", onResize);
    };
  }, [count, startAt, measure, goTo]);

  return { rail, active, goTo };
}

export function SubscriptionPage({ userId }: { userId: string }) {
  const [billing, setBilling] = useState<Billing>("month");
  const { data: plansData } = useQuery(plansQuery);
  const plans = plansData ?? PLANS;
  const { rail, active, goTo } = usePlanRail(plans.length, Math.max(0, plans.findIndex((plan) => plan.popular)));
  const { data: owned } = useQuery(planQuery(userId));
  const currentId = owned?.plan ?? "free";
  const currentIndex = Math.max(0, plans.findIndex((plan) => plan.id === currentId));
  const current = plans[currentIndex] ?? plans.find((plan) => plan.monthly === 0) ?? PLANS[0]!;
  const CurrentIcon = ICONS[tierOf(current, currentIndex)];
  const saved = freeMonths(plans);

  return (
    <section className="subs">
      <header className="lb-head">
        <Link to="/dashboard" className="lb-back" aria-label="ড্যাশবোর্ডে ফিরে যাও"><ArrowLeft size={22} /></Link>
        <ArtImage src={SECTION_ICONS.subscription} size={34} fallback={Crown} />
        <h1>সাবস্ক্রিপশন</h1>
      </header>

      <section className="subs-now" aria-label="তোমার বর্তমান প্ল্যান">
        <span className="subs-now-ic"><CurrentIcon size={30} aria-hidden="true" /></span>
        <div className="subs-now-tx">
          <small>তোমার বর্তমান প্ল্যান</small>
          <h2>{current.name} প্ল্যান <em><BadgeCheck size={15} aria-hidden="true" />সক্রিয়</em></h2>
          <p>{current.tagline}। আরও সুবিধা পেতে নিচের প্ল্যানগুলো দেখো।</p>
        </div>
        <ul className="subs-now-perks" aria-label="বর্তমান প্ল্যানের সুবিধা">
          {current.features.slice(0, 3).map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}
        </ul>
      </section>

      <div className="subs-switch" role="tablist" aria-label="বিলিং সময়সীমা">
        <i style={{ transform: `translateX(${billing === "month" ? 0 : 100}%)` }} aria-hidden="true" />
        <button type="button" role="tab" aria-selected={billing === "month"} onClick={() => setBilling("month")}>মাসিক</button>
        <button type="button" role="tab" aria-selected={billing === "year"} onClick={() => setBilling("year")}>বার্ষিক {saved > 0 && <b>{bn(saved)} মাস ফ্রি</b>}</button>
      </div>

      <div className="subs-grid" ref={rail} role="group" aria-label="প্ল্যানগুলো, বাঁ-ডানে সোয়াইপ করে দেখো" tabIndex={0}>
        {plans.map((plan, index) => {
          const tier = tierOf(plan, index);
          const Icon = ICONS[tier];
          const price = priceOf(plan, billing);
          const isCurrent = plan.id === currentId;
          return (
            <article key={plan.id} className="subs-card" data-plan={tier} data-popular={plan.popular ? "true" : undefined} data-current={isCurrent ? "true" : undefined} style={style({ "--i": index })}>
              {plan.popular && <span className="subs-ribbon"><Sparkles size={13} aria-hidden="true" />সবচেয়ে জনপ্রিয়</span>}
              <span className="subs-ic"><Icon size={26} aria-hidden="true" /></span>
              <h2>{plan.name}</h2>
              <p className="subs-tag">{plan.tagline}</p>
              <div className="subs-price">
                {price.perMonth === 0 ? <b>বিনামূল্যে</b> : <><span>৳</span><b><CountUp value={price.perMonth} /></b><small>/ মাস</small></>}
              </div>
              <p className="subs-bill" data-on={price.perMonth > 0 && billing === "year"}>
                {price.perMonth === 0 ? "সবসময় ফ্রি, কোনো কার্ড লাগবে না" : billing === "year" ? `বছরে ৳${bn(price.total)} · ৳${bn(price.saved)} সাশ্রয়` : "প্রতি মাসে নবায়ন"}
              </p>
              {isCurrent ? (
                <button type="button" className="subs-cta is-current" disabled><BadgeCheck size={17} aria-hidden="true" />বর্তমান প্ল্যান</button>
              ) : (
                <button type="button" className="subs-cta" disabled><Clock3 size={17} aria-hidden="true" />শীঘ্রই চালু হচ্ছে</button>
              )}
              <ul className="subs-features">
                {plan.features.map((feature, i) => (
                  <li key={feature} style={style({ "--j": i })}><span><Check size={13} strokeWidth={3} aria-hidden="true" /></span>{feature}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="subs-dots" role="tablist" aria-label="প্ল্যান বেছে নাও">
        {plans.map((plan, i) => (
          <button key={plan.id} type="button" role="tab" aria-selected={active === i} aria-label={`${plan.name} প্ল্যান`} onClick={() => goTo(i)} />
        ))}
      </div>
    </section>
  );
}
