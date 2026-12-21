import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen, Eye, GraduationCap, Hourglass, Library, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { profileQuery } from "@/components/dashboard/data";
import { levelLabel } from "@/lib/account";
import { toBn } from "@/lib/exam-date";
import { groupSubjects } from "@/lib/levels";
import { levelSubjectsQuery, useLevels } from "@/lib/levels.query";

/** Cover colour (HSL hue) from the subject's name, so a subject keeps its colour everywhere. */
const hueOf = (name: string) => [...name].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 360, 7);

/** The subject books of the student's own level. Each is a plain book with a "দেখো" button that opens its link. */
export function SubjectsPage({ userId }: { userId: string; fallbackName?: string }) {
  const { data: profile, isPending } = useQuery(profileQuery(userId));
  const level = profile?.level ?? null;
  useLevels();
  const { data: subjects = [], isPending: loading } = useQuery(levelSubjectsQuery(level));
  const tag = levelLabel(level) ?? "";
  const [term, setTerm] = useState("");

  const buckets = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return groupSubjects(needle ? subjects.filter((s) => s.name.toLowerCase().includes(needle)) : subjects);
  }, [subjects, term]);
  const shown = buckets.reduce((sum, b) => sum + b.items.length, 0);
  const waiting = isPending || (Boolean(level) && loading);

  let index = 0;
  return (
    <section className="sb" aria-busy={waiting}>
      <header className="sb-head">
        <div>
          <h1>বিষয়সমূহ</h1>
          <p>তোমার লেভেলের সব বিষয়ের বই এখানে। বইয়ের নিচের “দেখো” বাটনে চাপ দিলে বইটি খুলবে।</p>
        </div>
        <div className="sb-chips">
          {tag ? <span className="sb-chip"><GraduationCap size={18} aria-hidden="true" />{tag}</span> : null}
          <span className="sb-chip"><Library size={18} aria-hidden="true" />{toBn(subjects.length)}টি বই</span>
        </div>
      </header>

      {subjects.length > 8 ? (
        <label className="sb-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="বিষয় খোঁজো" aria-label="বিষয় খোঁজো" maxLength={60} /></label>
      ) : null}

      {waiting ? (
        <div className="sb-grid" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className="sb-skel" />)}</div>
      ) : !level ? (
        <div className="sb-empty"><BookOpen size={30} aria-hidden="true" /><b>লেভেল বেছে নেওয়া হয়নি</b><span>প্রোফাইল থেকে তোমার লেভেল ঠিক করলে বইগুলো এখানে দেখা যাবে।</span><Link to="/dashboard/$section" params={{ section: "more" }} className="sb-view">আরও দেখুন</Link></div>
      ) : subjects.length === 0 ? (
        <div className="sb-empty"><Hourglass size={30} aria-hidden="true" /><b>এখনও কোনো বই নেই</b><span>{tag} লেভেলের বিষয় ও বই শীঘ্রই যোগ করা হবে।</span></div>
      ) : shown === 0 ? (
        <p className="sb-empty"><span>“{term}” নামে কোনো বিষয় পাওয়া যায়নি।</span></p>
      ) : (
        buckets.map((bucket) => (
          <section key={bucket.group || "_"} className="sb-group">
            {bucket.group ? <h2>{bucket.group}</h2> : null}
            <ul className="sb-grid">
              {bucket.items.map((subject) => {
                const n = index++;
                const link = subject.bookUrl;
                return (
                  <li key={subject.id} className="sb-card" style={{ ["--i" as string]: Math.min(n, 16), ["--hue" as string]: hueOf(subject.name) }}>
                    <div className="sb-book" aria-hidden="true">
                      <span className="sb-spine" />
                      <span className="sb-cover">
                        <span className="sb-label">{tag}</span>
                        <b>{subject.name}</b>
                        <em>প্রস্তুতি</em>
                      </span>
                    </div>
                    <span className="sb-name">{subject.name}</span>
                    {link ? (
                      <a className="sb-view" href={link} target="_blank" rel="noopener noreferrer" aria-label={`${subject.name} বইটি দেখো`}><Eye size={17} aria-hidden="true" />দেখো</a>
                    ) : (
                      <span className="sb-view is-off" aria-disabled="true" title="বইয়ের লিংক এখনও যোগ হয়নি">শীঘ্রই আসছে</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}
