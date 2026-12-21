import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CalendarDays, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { BN_MONTHS, BN_WEEKDAYS, countdown, daysUntil, formatExamDate, parseExamDate, toBn, toIsoDay } from "@/lib/exam-date";

/** Counts up to `value` so a changing number feels alive; jumps straight there for reduced motion. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min((now - start) / 700, 1);
      setShown(Math.round(origin + (value - origin) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
      else from.current = value;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{toBn(shown)}</>;
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The day already saved, when the student is changing it. */
  current: string | null;
  onSave: (day: string) => Promise<boolean>;
};

/** Asks when the exam is, with a calendar and a live "days left" preview. */
export function ExamDateDialog({ open, onOpenChange, current, onSave }: Props) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const [picked, setPicked] = useState<Date | undefined>(undefined);
  const [phase, setPhase] = useState<"pick" | "saving" | "done">("pick");
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!open) return;
    const existing = current ? parseExamDate(current) : null;
    setPicked(existing && existing >= today ? existing : undefined);
    setPhase("pick");
    setOffline(false);
  }, [open, current, today]);

  const iso = picked ? toIsoDay(picked) : null;
  const days = iso ? daysUntil(iso) : null;
  const text = days !== null ? countdown(days) : null;
  const editing = Boolean(current);

  const confirm = async () => {
    if (!iso || phase !== "pick") return;
    setPhase("saving");
    const synced = await onSave(iso).catch(() => false);
    setOffline(!synced);
    setPhase("done");
    window.setTimeout(() => onOpenChange(false), synced ? 1400 : 2600);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => phase !== "saving" && onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ed-overlay" />
        <DialogPrimitive.Content className="ed-modal" data-phase={phase} aria-describedby="ed-desc">
          <span className="ed-glow" aria-hidden="true" />
          <DialogPrimitive.Close className="ed-x" aria-label="বন্ধ করো">
            <X size={18} aria-hidden="true" />
          </DialogPrimitive.Close>

          <header className="ed-head">
            <span className="ed-icon" aria-hidden="true">
              <i />
              <CalendarDays size={28} />
            </span>
            <DialogPrimitive.Title>{editing ? "পরীক্ষার তারিখ বদলাও" : "তোমার পরীক্ষা কবে?"}</DialogPrimitive.Title>
            <DialogPrimitive.Description id="ed-desc">
              ক্যালেন্ডার থেকে তারিখটা বেছে নাও। প্রোফাইলে রোজ দেখাব পরীক্ষা শুরু হতে আর কত দিন বাকি।
            </DialogPrimitive.Description>
          </header>

          <div className="ed-cal">
            <DayPicker
              mode="single"
              selected={picked}
              onSelect={setPicked}
              disabled={{ before: today }}
              defaultMonth={picked ?? today}
              startMonth={new Date(today.getFullYear(), today.getMonth())}
              endMonth={new Date(today.getFullYear() + 3, 11)}
              weekStartsOn={6}
              showOutsideDays
              formatters={{
                formatCaption: (date) => `${BN_MONTHS[date.getMonth()]} ${toBn(date.getFullYear())}`,
                formatDay: (date) => toBn(date.getDate()),
                formatWeekdayName: (date) => BN_WEEKDAYS[date.getDay()] ?? "",
              }}
              labels={{
                labelNext: () => "পরের মাস",
                labelPrevious: () => "আগের মাস",
                labelDayButton: (date) => formatExamDate(toIsoDay(date)),
              }}
            />
          </div>

          <div className="ed-preview" data-on={Boolean(text)} aria-live="polite">
            {iso && text && days !== null ? (
              <>
                <span className="ed-prev-num" key={iso}>
                  {text.number ? (
                    <>
                      <b><CountUp value={days} /></b> {text.text}
                    </>
                  ) : (
                    <b>{text.text}</b>
                  )}
                </span>
                <small>{formatExamDate(iso)}</small>
              </>
            ) : (
              <small>একটি তারিখ বেছে নাও</small>
            )}
          </div>

          <div className="ed-actions">
            <button type="button" className="ed-primary" disabled={!iso || phase !== "pick"} onClick={() => void confirm()}>
              {phase === "saving" ? "সেভ হচ্ছে…" : "তারিখ নিশ্চিত করো"}
            </button>
            <button type="button" className="ed-ghost" onClick={() => onOpenChange(false)} disabled={phase !== "pick"}>
              পরে ঠিক করব
            </button>
          </div>

          <div className="ed-done" role="status" aria-hidden={phase !== "done"}>
            <svg viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="23" />
              <path d="M15 27l8 8 15-17" />
            </svg>
            <strong>তারিখ সেভ হয়েছে</strong>
            <p>{offline ? "এই ডিভাইসে সেভ হয়েছে; ইন্টারনেট এলে আবার চেষ্টা করো।" : "এখন থেকে প্রোফাইলে দিন গুনে দেখতে পাবে।"}</p>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
