import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarPlus, PencilLine } from "lucide-react";
import { useEffect, useState } from "react";
import { CountUp, ExamDateDialog } from "@/components/dashboard/ExamDateDialog";
import { profileQuery } from "@/components/dashboard/data";
import { useExamDate } from "@/components/dashboard/useExamDate";
import { ExamHub } from "@/components/exam/ExamHub";
import { countdown, daysUntil, formatExamDate } from "@/lib/exam-date";

/**
 * "পরীক্ষা শুরু": the first visit asks for the exam day (once); after that the page is the practice
 * and exam hub, with the days-left pill beside the heading.
 */
export function StartExamPage({ userId }: { userId: string; label?: string; note?: string }) {
  const { date, ready, save } = useExamDate(userId);
  const { data: profile } = useQuery(profileQuery(userId));
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Ask only when the account confirms there is no date yet, after a beat so the page settles first.
  useEffect(() => {
    if (!ready || date || dismissed) return;
    const timer = window.setTimeout(() => setOpen(true), 500);
    return () => window.clearTimeout(timer);
  }, [ready, date, dismissed]);

  const days = date ? daysUntil(date) : null;
  const text = days !== null ? countdown(days) : null;

  const aside = date && days !== null && text ? (
    <button type="button" className="ex-pill" data-tone={text.tone} onClick={() => setOpen(true)} aria-label={`${text.number ? `পরীক্ষার আর ${text.number} দিন বাকি` : text.text}, ${formatExamDate(date)}। তারিখ বদলাতে চাপো`}>
      <CalendarClock size={18} aria-hidden="true" />
      <span className="ex-pill-main"><span>{text.number ? <>পরীক্ষার আর <b><CountUp value={days} /></b> দিন বাকি</> : <b>{text.text}</b>}</span><small>{formatExamDate(date)}</small></span>
      <PencilLine size={15} aria-hidden="true" className="ex-pill-edit" />
    </button>
  ) : ready ? (
    <button type="button" className="ex-pill ex-pill-empty" onClick={() => setOpen(true)}>
      <CalendarPlus size={18} aria-hidden="true" />
      <span className="ex-pill-main"><span>পরীক্ষার তারিখ দাও</span></span>
    </button>
  ) : null;

  return (
    <>
      <ExamHub userId={userId} level={profile?.level ?? null} aside={aside} />
      <ExamDateDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setDismissed(true);
        }}
        current={date}
        onSave={save}
      />
    </>
  );
}
