import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, BookOpen, CalendarDays, Clock3, Eye, Flame, Search, Trophy, UsersRound, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { adminStudent, adminStudents } from "@/lib/admin.functions";
import { isOnline, type StudentRow } from "@/lib/admin";
import { buildPerformance } from "@/lib/performance";
import { bn, dayKey, formatMinutes, weekdayLabel } from "@/lib/study";

type Filter = "all" | "active" | "inactive";
const initials = (name: string) => [...name.trim()].slice(0, 2).join("").toUpperCase() || "?";
const hue = (id: string) => [...id].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 360, 7);

function ago(iso: string | null, now: number) {
  if (!iso) return "কখনো আসেনি";
  const sec = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (sec < 60) return "এইমাত্র";
  const min = Math.round(sec / 60);
  if (min < 60) return `${bn(min)} মিনিট আগে`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${bn(hr)} ঘণ্টা আগে`;
  return `${bn(Math.round(hr / 24))} দিন আগে`;
}

function Avatar({ student, big }: { student: StudentRow; big?: boolean }) {
  return (
    <span className={`stu-av ${big ? "is-big" : ""}`} style={{ ["--h" as string]: hue(student.id) }} aria-hidden="true">
      {initials(student.name)}
    </span>
  );
}

function Status({ online }: { online: boolean }) {
  return (
    <span className={`stu-status ${online ? "is-on" : ""}`}>
      <i aria-hidden="true" />
      {online ? "Active" : "Inactive"}
    </span>
  );
}

export function StudentsPage() {
  const load = useServerFn(adminStudents);
  const list = useQuery({ queryKey: ["admin-students"], queryFn: () => load(), refetchInterval: 15000, refetchIntervalInBackground: false });
  const [filter, setFilter] = useState<Filter>("all");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<StudentRow | null>(null);
  const data = list.data?.ok ? list.data : undefined;
  const now = data ? new Date(data.now).getTime() : 0;

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = term.trim().toLowerCase();
    return data.students
      .map((student) => ({ student, online: isOnline(student.lastSeenAt, now) }))
      .filter(({ student, online }) => (filter === "all" || (filter === "active") === online) && (!needle || `${student.name} ${student.phone ?? ""}`.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.online) - Number(a.online));
  }, [data, filter, term, now]);

  const onlineCount = data ? data.students.filter((s) => isOnline(s.lastSeenAt, now)).length : 0;
  const total = data?.students.length ?? 0;
  const failed = list.isError || (list.data && !list.data.ok);

  return (
    <>
      <section className="stu-top">
        <div className="stu-counts">
          <span><UsersRound size={18} aria-hidden="true" /><b>{data ? bn(total) : "–"}</b><small>মোট</small></span>
          <span className="is-on"><Activity size={18} aria-hidden="true" /><b>{data ? bn(onlineCount) : "–"}</b><small>এখন Active</small></span>
          <span className="stu-live"><i aria-hidden="true" />লাইভ · প্রতি ১৫ সেকেন্ডে আপডেট</span>
        </div>
        <label className="stu-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="নাম বা নম্বর দিয়ে খোঁজো" aria-label="শিক্ষার্থী খোঁজো" maxLength={60} />
        </label>
        <div className="stu-tabs" role="tablist" aria-label="ফিল্টার">
          {(["all", "active", "inactive"] as const).map((key) => (
            <button key={key} type="button" role="tab" aria-selected={filter === key} className={filter === key ? "is-on" : ""} onClick={() => setFilter(key)}>
              {key === "all" ? "সবাই" : key === "active" ? "Active" : "Inactive"}
            </button>
          ))}
        </div>
      </section>

      {failed ? (
        <p className="adm-note" role="status">
          {list.data && !list.data.ok && list.data.reason === "unauthorized" ? "সেশন শেষ হয়ে গেছে, আবার লগ ইন করো।" : "তালিকা আনা যাচ্ছে না। সার্ভারে SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।"}
        </p>
      ) : (
        <section className="stu-table" aria-busy={list.isPending} aria-label="শিক্ষার্থীর তালিকা">
          <div className="stu-head" aria-hidden="true"><span>#</span><span>নাম</span><span>নম্বর</span><span>স্ট্যাটাস</span><span /></div>
          {list.isPending
            ? Array.from({ length: 5 }, (_, i) => <div key={i} className="stu-row is-skel"><i className="adm-skel" /></div>)
            : rows.map(({ student, online }, index) => (
                <div key={student.id} className="stu-row" style={{ ["--i" as string]: Math.min(index, 12) }}>
                  <span className="stu-no">{bn(index + 1)}</span>
                  <span className="stu-name"><Avatar student={student} /><span><b>{student.name}</b><small>{[student.level, student.institution].filter(Boolean).join(" · ") || "—"}</small></span></span>
                  <span className="stu-phone" dir="ltr">{student.phone || "—"}</span>
                  <span className="stu-st"><Status online={online} /><small>{online ? "এখন অনলাইনে" : ago(student.lastSeenAt, now)}</small></span>
                  <button type="button" className="stu-view" onClick={() => setOpen(student)}><Eye size={16} aria-hidden="true" />View</button>
                </div>
              ))}
          {!list.isPending && rows.length === 0 ? <p className="stu-empty">{total === 0 ? "এখনও কোনো শিক্ষার্থী নিবন্ধন করেনি।" : "কিছু পাওয়া যায়নি।"}</p> : null}
        </section>
      )}

      {open ? <StudentModal student={open} online={isOnline(open.lastSeenAt, now)} now={now} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function StudentModal({ student, online, now, onClose }: { student: StudentRow; online: boolean; now: number; onClose: () => void }) {
  const load = useServerFn(adminStudent);
  const detail = useQuery({ queryKey: ["admin-student", student.id], queryFn: () => load({ data: { id: student.id } }) });
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(typeof document === "undefined" ? null : document.activeElement);

  const close = () => {
    setLeaving(true);
    window.setTimeout(() => { onClose(); (opener.current as HTMLElement | null)?.focus?.(); }, 220);
  };
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "Tab" && box.current) {
        const items = [...box.current.querySelectorAll<HTMLElement>("button,a")];
        if (!items.length) return;
        const first = items[0]!; const last = items[items.length - 1]!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", keys);
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>(".stu-x")?.focus();
    return () => { document.removeEventListener("keydown", keys); document.body.style.overflow = lock; };
  }, []);

  const perf = useMemo(() => (detail.data?.ok ? buildPerformance(detail.data.summary, detail.data.attempts, dayKey(new Date())) : null), [detail.data]);
  const maxDay = perf ? Math.max(1, ...perf.week.map((d) => d.minutes)) : 1;
  const recent = detail.data?.ok ? detail.data.attempts.slice(0, 6) : [];

  return (
    <div className={`stu-modal ${leaving ? "is-leaving" : ""}`} role="presentation">
      <button type="button" className="stu-back" tabIndex={-1} aria-label="বন্ধ করো" onClick={close} />
      <div ref={box} className="stu-card" role="dialog" aria-modal="true" aria-labelledby="stu-title">
        <header className="stu-card-head">
          <Avatar student={student} big />
          <div>
            <h2 id="stu-title">{student.name}</h2>
            <p dir="ltr">{student.phone || "নম্বর নেই"}{student.level ? ` · ${student.level}` : ""}</p>
            <Status online={online} /> <small className="stu-seen">{online ? "এখন অনলাইনে" : `শেষ দেখা: ${ago(student.lastSeenAt, now)}`}</small>
          </div>
          <button type="button" className="stu-x" aria-label="বন্ধ করো" onClick={close}><X size={20} aria-hidden="true" /></button>
        </header>

        {detail.isPending ? (
          <div className="stu-body"><i className="adm-skel stu-skel-a" /><i className="adm-skel stu-skel-b" /></div>
        ) : !perf ? (
          <p className="adm-note" role="status">পারফরম্যান্স আনা যাচ্ছে না।</p>
        ) : (
          <div className="stu-body">
            <ul className="stu-tiles">
              <li style={{ ["--i" as string]: 0 }}><Clock3 size={20} aria-hidden="true" /><b>{formatMinutes(perf.totalMinutes)}</b><small>মোট পড়া</small></li>
              <li style={{ ["--i" as string]: 1 }}><Flame size={20} aria-hidden="true" /><b>{bn(perf.current)} দিন</b><small>বর্তমান স্ট্রিক</small></li>
              <li style={{ ["--i" as string]: 2 }}><BookOpen size={20} aria-hidden="true" /><b>{bn(perf.exams.count)}টি</b><small>পরীক্ষা দিয়েছে</small></li>
              <li style={{ ["--i" as string]: 3 }}><Trophy size={20} aria-hidden="true" /><b>{bn(perf.exams.passed)}টি</b><small>পাস ({bn(perf.exams.passRate)}%)</small></li>
            </ul>

            <div className="stu-block">
              <h3><CalendarDays size={16} aria-hidden="true" />এই সপ্তাহ <em>{formatMinutes(perf.weekMinutes)}</em></h3>
              <div className="stu-bars">
                {perf.week.map((d, i) => (
                  <span key={d.day} style={{ ["--i" as string]: i }}>
                    <i style={{ ["--h" as string]: d.minutes / maxDay }} title={formatMinutes(d.minutes)} />
                    <small>{weekdayLabel(d.day)}</small>
                  </span>
                ))}
              </div>
            </div>

            <div className="stu-two">
              <div className="stu-block">
                <h3>পরীক্ষার ফল <em>গড় {bn(perf.exams.average)}% · সেরা {bn(perf.exams.best)}%</em></h3>
                {recent.length === 0 ? <p className="stu-none">এখনও কোনো পরীক্ষা দেয়নি।</p> : (
                  <ul className="stu-exams">
                    {recent.map((a) => (
                      <li key={a.id}><span title={a.title}>{a.title}</span><b className={a.percent >= 50 ? "ok" : "no"}>{bn(Math.round(a.percent))}%</b></li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="stu-block">
                <h3>বিষয়ভিত্তিক পড়া</h3>
                {perf.subjects.length === 0 ? <p className="stu-none">এখনও পড়ার হিসাব নেই।</p> : (
                  <ul className="stu-subj">
                    {perf.subjects.slice(0, 5).map((s) => (
                      <li key={s.subject}><span>{s.subject}</span><em>{formatMinutes(s.minutes)}</em><i style={{ ["--p" as string]: s.share / 100 }} /></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <p className="stu-foot">মোট {bn(perf.sessions)}টি সেশন · {bn(perf.studyDays)} দিন পড়েছে · নিবন্ধন: {student.joinedAt ? new Date(student.joinedAt).toLocaleDateString("bn-BD") : "—"}</p>
          </div>
        )}
      </div>
    </div>
  );
}
