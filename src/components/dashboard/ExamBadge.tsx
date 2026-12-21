import { Link } from "@tanstack/react-router";
import { CalendarPlus, Hourglass } from "lucide-react";
import { CountUp } from "@/components/dashboard/ExamDateDialog";
import { useExamDate } from "@/components/dashboard/useExamDate";
import { countdown, daysUntil, formatExamDate } from "@/lib/exam-date";

/** The red "days left" badge on the profile card; it links to the page where the date is set. */
export function ExamBadge({ userId }: { userId: string }) {
  const { date, ready } = useExamDate(userId);
  if (!date && !ready) return null;

  const days = date ? daysUntil(date) : null;
  if (date === null || days === null) {
    return (
      <Link to="/dashboard/$section" params={{ section: "start-exam" }} className="ed-badge ed-badge-empty">
        <CalendarPlus size={16} aria-hidden="true" />
        পরীক্ষার তারিখ দাও
      </Link>
    );
  }
  const text = countdown(days);
  return (
    <Link
      to="/dashboard/$section"
      params={{ section: "start-exam" }}
      className="ed-badge"
      data-tone={text.tone}
      aria-label={`${text.number ? `পরীক্ষা শুরু হতে আর ${text.number} দিন বাকি` : text.text}, ${formatExamDate(date)}`}
    >
      <span className="ed-badge-ico" aria-hidden="true">
        <Hourglass size={15} />
      </span>
      {text.number ? (
        <span className="ed-badge-txt">
          পরীক্ষার আর <b><CountUp value={days} /></b> দিন বাকি
        </span>
      ) : (
        <span className="ed-badge-txt"><b>{text.text}</b></span>
      )}
    </Link>
  );
}
