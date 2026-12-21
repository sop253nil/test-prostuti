import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Plus, Square, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { bn, dayKey, formatMinutes, MAX_SESSION_MINUTES, SUBJECTS, timerMinutes } from "@/lib/study";
import { recentQuery, studyKey } from "./data";

type RunningTimer = { subject: string; startedAt: number };

const clock = (elapsedMs: number) => {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const part = (value: number) => bn(String(value).padStart(2, "0"));
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${part(hours)}:` : ""}${part(Math.floor(seconds / 60) % 60)}:${part(seconds % 60)}`;
};

export function StudyTracker({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const storageKey = `prostuti-study-timer:${userId}`;
  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [minutes, setMinutes] = useState("");
  const [timer, setTimer] = useState<RunningTimer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState("");
  const { data: recent } = useQuery(recentQuery(userId));

  // A running timer survives a reload or a visit to another page.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Partial<RunningTimer> | null;
      if (saved && typeof saved.subject === "string" && typeof saved.startedAt === "number") {
        setTimer({ subject: saved.subject, startedAt: saved.startedAt });
        setSubject(saved.subject);
      }
    } catch {
      /* A broken saved timer is ignored. */
    }
  }, [storageKey]);

  useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer]);

  const add = useMutation({
    mutationFn: async (entry: { subject: string; minutes: number }) => {
      const { error } = await supabase
        .from("study_sessions")
        .insert({ ...entry, studied_on: dayKey(new Date()) });
      if (error) throw error;
    },
    onSuccess: (_, entry) => {
      setNotice(`${entry.subject} — ${formatMinutes(entry.minutes)} যোগ হয়েছে।`);
      return queryClient.invalidateQueries({ queryKey: studyKey(userId) });
    },
    onError: () => setNotice("সেভ করা যায়নি। আবার চেষ্টা করো।"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("study_sessions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studyKey(userId) }),
    onError: () => setNotice("মুছে ফেলা যায়নি। আবার চেষ্টা করো।"),
  });

  const saveTimer = (value: RunningTimer | null) => {
    setTimer(value);
    try {
      if (value) localStorage.setItem(storageKey, JSON.stringify(value));
      else localStorage.removeItem(storageKey);
    } catch {
      /* The timer still runs on this page without storage. */
    }
  };

  const toggleTimer = () => {
    setNotice("");
    if (!timer) return saveTimer({ subject, startedAt: Date.now() });
    const spent = timerMinutes(Date.now() - timer.startedAt);
    saveTimer(null);
    if (spent < 1) return setNotice("এক মিনিটের কম সময় সেভ হয় না।");
    add.mutate({ subject: timer.subject, minutes: spent });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1 || value > MAX_SESSION_MINUTES) {
      return setNotice(`১ থেকে ${bn(MAX_SESSION_MINUTES)} মিনিটের মধ্যে লেখো।`);
    }
    setMinutes("");
    add.mutate({ subject, minutes: value });
  };

  return (
    <section className="db-panel db-tracker" data-loaded={recent !== undefined}>
      <h2>স্টাডি ট্র্যাকার</h2>
      <p className="db-muted">টাইমার চালিয়ে পড়ো, অথবা পড়ার সময় নিজে লিখে যোগ করো</p>

      <label className="db-label" htmlFor="db-subject">বিষয়</label>
      <select id="db-subject" className="db-field" value={timer?.subject ?? subject} disabled={Boolean(timer)} onChange={(event) => setSubject(event.target.value)}>
        {SUBJECTS.map((item) => <option key={item}>{item}</option>)}
      </select>

      <div className="db-timer" data-running={Boolean(timer)}>
        <output aria-label="টাইমার" aria-live="off">{clock(timer ? now - timer.startedAt : 0)}</output>
        <button type="button" className="db-btn" onClick={toggleTimer} disabled={add.isPending}>
          {timer ? <Square size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          {timer ? "থামাও ও সেভ করো" : "টাইমার শুরু"}
        </button>
      </div>

      <form className="db-manual" onSubmit={submit} noValidate>
        <div>
          <label className="db-label" htmlFor="db-minutes">কত মিনিট পড়েছো</label>
          <input id="db-minutes" className="db-field" type="number" inputMode="numeric" min={1} max={MAX_SESSION_MINUTES} placeholder="যেমন 45" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </div>
        <button type="submit" className="db-btn db-btn-ghost" disabled={add.isPending || Boolean(timer)}>
          <Plus size={18} aria-hidden="true" />
          যোগ করো
        </button>
      </form>
      <p className="db-notice" role="status">{notice}</p>

      <h3>সাম্প্রতিক পড়া</h3>
      {recent && recent.length > 0 ? (
        <ul className="db-recent">
          {recent.map((entry) => (
            <li key={entry.id}>
              <span>{entry.subject}</span>
              <b>{formatMinutes(entry.minutes)}</b>
              <button type="button" className="db-icon-btn" aria-label={`${entry.subject} — ${formatMinutes(entry.minutes)} মুছে ফেলো`} disabled={remove.isPending} onClick={() => remove.mutate(entry.id)}>
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="db-empty">এখনো কিছু যোগ করা হয়নি।</p>
      )}
    </section>
  );
}
