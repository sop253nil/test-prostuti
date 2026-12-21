import { GraduationCap, Rocket } from "lucide-react";
import { Dialog } from "@/components/common/Liquid";
import { COURSE_THEME_BG, type PublicCourse } from "@/lib/courses";

/** The homepage popup opened by tapping a course card: its description and a way in. */
export function CourseDetail({ course, onClose, onStart }: { course: PublicCourse; onClose: () => void; onStart: () => void }) {
  return (
    <Dialog title={course.title} icon={GraduationCap} onClose={onClose}>
      {(close) => (
        <div className="cd">
          <div className="cd-hero" style={{ background: COURSE_THEME_BG[course.theme] ?? COURSE_THEME_BG[1]! }}>
            {course.badge ? <span className="cd-badge">{course.badge}</span> : null}
            <i aria-hidden="true">{course.icon}</i>
            <div><small>{course.label || course.code}</small><b>{course.code}</b>{course.subtitle ? <em>{course.subtitle}</em> : null}</div>
          </div>
          {course.description ? <p className="cd-text">{course.description}</p> : <p className="cd-text is-empty">এই কোর্সের বিস্তারিত বিবরণ শীঘ্রই যোগ করা হবে।</p>}
          <button type="button" className="cd-go" onClick={() => { close(); onStart(); }}><Rocket size={18} aria-hidden="true" />শুরু করো</button>
        </div>
      )}
    </Dialog>
  );
}
