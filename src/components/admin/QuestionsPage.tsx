import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CircleHelp, Pencil, Plus, Search, Trash2, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/admin/Modal";
import { adminLevels, adminQuestions, adminRemoveQuestion, adminSaveQuestion } from "@/lib/admin.functions";
import { DIFFICULTIES, DIFFICULTY_BN, type AdminLevel, type AdminQuestion, type Difficulty } from "@/lib/admin";
import { bn } from "@/lib/study";

const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];
const FAIL: Record<string, string> = {
  invalid: "তথ্য ঠিক নেই। অপশনগুলো আলাদা হতে হবে আর সঠিক উত্তর বেছে নিতে হবে।",
  unauthorized: "সেশন শেষ, আবার লগ ইন করো।",
  unavailable: "সার্ভারে সমস্যা হয়েছে। SUPABASE_SERVICE_ROLE_KEY বসানো আছে কিনা দেখো।",
};
const why = (reason: string) => FAIL[reason] ?? FAIL["unavailable"]!;

type Dialog = { k: "form"; question?: AdminQuestion } | { k: "del"; question: AdminQuestion };

/** Question bank: MCQs per level and subject, with difficulty, options and the correct answer. */
export function QuestionsPage() {
  const client = useQueryClient();
  const loadLevels = useServerFn(adminLevels);
  const loadQuestions = useServerFn(adminQuestions);
  const removeQuestion = useServerFn(adminRemoveQuestion);
  const levelsQ = useQuery({ queryKey: ["admin-levels"], queryFn: () => loadLevels() });
  const questionsQ = useQuery({ queryKey: ["admin-questions"], queryFn: () => loadQuestions() });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [level, setLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [diff, setDiff] = useState<"" | Difficulty>("");
  const [term, setTerm] = useState("");

  const levels: AdminLevel[] = levelsQ.data?.ok ? levelsQ.data.levels : [];
  const all: AdminQuestion[] = questionsQ.data?.ok ? questionsQ.data.questions : [];
  const levelOf = useMemo(() => new Map(levels.map((l) => [l.value, l])), [levels]);
  const subjectName = useMemo(() => new Map(levels.flatMap((l) => l.subjects.map((s) => [s.id, s.name] as const))), [levels]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-questions"] });

  const shown = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return all.filter((q) => (!level || q.levelValue === level) && (!subject || q.subjectId === subject) && (!diff || q.difficulty === diff) && (!needle || q.body.toLowerCase().includes(needle) || q.options.some((o) => o.toLowerCase().includes(needle))));
  }, [all, level, subject, diff, term]);
  const count = (d: Difficulty) => all.filter((q) => q.difficulty === d).length;
  const failed = questionsQ.isError || (questionsQ.data && !questionsQ.data.ok);
  const subjects = levelOf.get(level)?.subjects ?? [];

  return (
    <div className="qb">
      {failed ? (
        <p className="adm-note" role="status">{why(questionsQ.data && !questionsQ.data.ok ? questionsQ.data.reason : "unavailable")}</p>
      ) : (
        <>
          <div className="qb-stats">
            {[["মোট প্রশ্ন", all.length, "all"], ["সহজ", count("easy"), "easy"], ["মাঝারি", count("medium"), "medium"], ["কঠিন", count("hard"), "hard"]].map(([label, n, tone], i) => (
              <div key={String(tone)} className={`qb-stat is-${tone}`} style={{ ["--i" as string]: i }}><b>{questionsQ.isPending ? "–" : bn(n as number)}</b><span>{label}</span></div>
            ))}
            <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={19} aria-hidden="true" />নতুন প্রশ্ন</button>
          </div>

          <div className="qb-filters">
            <label className="stu-search"><Search size={18} aria-hidden="true" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="প্রশ্ন খোঁজো" aria-label="প্রশ্ন খোঁজো" maxLength={60} /></label>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setSubject(""); }} aria-label="লেভেল">
              <option value="">সব লেভেল</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!level} aria-label="বিষয়">
              <option value="">সব বিষয়</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="qb-chips" role="group" aria-label="কঠিনতা">
              {DIFFICULTIES.map((d) => <button key={d} type="button" className={`qb-chip is-${d} ${diff === d ? "is-on" : ""}`} aria-pressed={diff === d} onClick={() => setDiff(diff === d ? "" : d)}>{DIFFICULTY_BN[d]}</button>)}
            </div>
          </div>

          {questionsQ.isPending ? (
            <div className="qb-list"><i className="adm-skel" /><i className="adm-skel" /></div>
          ) : all.length === 0 ? (
            <div className="qb-empty">
              <span><CircleHelp size={30} aria-hidden="true" /></span>
              <b>এখনও কোনো প্রশ্ন নেই</b>
              <small>লেভেল আর বিষয় বেছে প্রথম MCQ প্রশ্নটি যোগ করো।</small>
              <button type="button" className="qb-add" onClick={() => setDialog({ k: "form" })}><Plus size={18} aria-hidden="true" />নতুন প্রশ্ন</button>
            </div>
          ) : shown.length === 0 ? (
            <p className="stu-empty">এই ফিল্টারে কোনো প্রশ্ন নেই।</p>
          ) : (
            <ol className="qb-list" key={`${level}|${subject}|${diff}|${term}`}>
              {shown.slice(0, 100).map((q, i) => (
                <li key={q.id} className="qb-card" style={{ ["--i" as string]: Math.min(i, 10) }}>
                  <header>
                    <span className="qb-no">{bn(i + 1)}</span>
                    <div className="qb-tags">
                      <em>{levelOf.get(q.levelValue)?.label ?? q.levelValue}</em>
                      <em>{subjectName.get(q.subjectId) ?? "বিষয়"}</em>
                      <em className={`qb-diff is-${q.difficulty}`}>{DIFFICULTY_BN[q.difficulty]}</em>
                    </div>
                    <div className="qb-row-acts">
                      <button type="button" aria-label="প্রশ্ন এডিট" onClick={() => setDialog({ k: "form", question: q })}><Pencil size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label="প্রশ্ন মুছো" className="is-del" onClick={() => setDialog({ k: "del", question: q })}><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </header>
                  <h3>{q.body}</h3>
                  <ul>
                    {q.options.map((o, k) => (
                      <li key={k} className={k === q.correct ? "is-right" : ""}><i aria-hidden="true">{LETTERS[k]}</i><span>{o}</span>{k === q.correct ? <Check size={16} aria-label="সঠিক উত্তর" /> : null}</li>
                    ))}
                  </ul>
                  {q.explanation ? <p className="qb-why"><b>ব্যাখ্যা:</b> {q.explanation}</p> : null}
                </li>
              ))}
              {shown.length > 100 ? <li className="qb-more">আরও {bn(shown.length - 100)}টি আছে। ফিল্টার দিয়ে খুঁজে নাও।</li> : null}
            </ol>
          )}
        </>
      )}

      {dialog?.k === "form" ? <QuestionDialog levels={levels} question={dialog.question} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); setToast({ text, id: Date.now() }); void refresh(); }} /> : null}
      {dialog?.k === "del" ? <DeleteDialog question={dialog.question} onClose={() => setDialog(null)} onConfirm={async () => {
        const result = await removeQuestion({ data: { id: dialog.question.id } });
        if (result.ok) { setDialog(null); setToast({ text: "প্রশ্ন মোছা হয়েছে", id: Date.now() }); void refresh(); return ""; }
        return why(result.reason);
      }} /> : null}
      {toast ? <div key={toast.id} className="alv-toast" role="status"><Check size={17} aria-hidden="true" />{toast.text}</div> : null}
    </div>
  );
}

function QuestionDialog({ levels, question, onClose, onDone }: { levels: AdminLevel[]; question?: AdminQuestion | undefined; onClose: () => void; onDone: (text: string) => void }) {
  const save = useServerFn(adminSaveQuestion);
  const [level, setLevel] = useState(question?.levelValue ?? "");
  const [subject, setSubject] = useState(question?.subjectId ?? "");
  const [body, setBody] = useState(question?.body ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(question?.difficulty ?? "medium");
  const [options, setOptions] = useState<string[]>(question?.options ?? ["", "", "", ""]);
  const [correct, setCorrect] = useState<number | null>(question ? question.correct : null);
  const [explanation, setExplanation] = useState(question?.explanation ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const subjects = levels.find((l) => l.value === level)?.subjects ?? [];

  const setOption = (i: number, value: string) => setOptions((list) => list.map((o, k) => (k === i ? value : o)));
  const removeOption = (i: number) => {
    setOptions((list) => list.filter((_, k) => k !== i));
    setCorrect((c) => (c === null ? c : c === i ? null : c > i ? c - 1 : c));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = options.map((o) => o.trim());
    if (!level) return setError("প্রথমে লেভেল বেছে নাও।");
    if (!subject) return setError("এবার বিষয় বেছে নাও।");
    if (body.trim().length < 3) return setError("প্রশ্ন লেখো।");
    if (clean.some((o) => !o)) return setError("সব অপশনে উত্তর লেখো, না লাগলে অপশনটা সরিয়ে দাও।");
    if (new Set(clean.map((o) => o.toLowerCase())).size !== clean.length) return setError("দুটো অপশন একই হতে পারবে না।");
    if (correct === null) return setError("কোনটি সঠিক উত্তর সেটা বেছে নাও।");
    setBusy(true); setError("");
    const result = await save({ data: { ...(question ? { id: question.id } : {}), levelValue: level, subjectId: subject, body, difficulty, options: clean, correct, explanation } });
    setBusy(false);
    if (result.ok) onDone(question ? "প্রশ্ন আপডেট হয়েছে" : "প্রশ্ন যোগ হয়েছে"); else setError(why(result.reason));
  };

  return (
    <Modal title={question ? "প্রশ্ন এডিট" : "নতুন MCQ প্রশ্ন"} onClose={onClose} wide>
      <form className="alv-form qb-form" onSubmit={submit} noValidate>
        <div className="qb-two">
          <label className="alv-field"><span>১. লেভেল</span>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setSubject(""); }}>
              <option value="">লেভেল বেছে নাও</option>
              {levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
          <label className="alv-field"><span>২. বিষয়</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!level}>
              <option value="">{level ? "বিষয় বেছে নাও" : "আগে লেভেল বেছে নাও"}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        <label className="alv-field"><span>৩. প্রশ্ন</span>
          <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="প্রশ্নটি এখানে লেখো" />
        </label>

        <fieldset className="qb-seg">
          <legend>৪. কঠিনতা</legend>
          <div role="radiogroup" aria-label="কঠিনতা">
            {DIFFICULTIES.map((d) => <button key={d} type="button" role="radio" aria-checked={difficulty === d} className={`is-${d} ${difficulty === d ? "is-on" : ""}`} onClick={() => setDifficulty(d)}>{DIFFICULTY_BN[d]}</button>)}
          </div>
        </fieldset>

        <fieldset className="qb-opts">
          <legend>৫. অপশন ও সঠিক উত্তর <small>(সঠিক অপশনের পাশের গোল দাগ দাও)</small></legend>
          {options.map((o, i) => (
            <div key={i} className={`qb-opt ${correct === i ? "is-right" : ""}`}>
              <button type="button" role="radio" aria-checked={correct === i} aria-label={`অপশন ${LETTERS[i]} সঠিক উত্তর`} className="qb-radio" onClick={() => setCorrect(i)}>{correct === i ? <Check size={15} aria-hidden="true" /> : null}</button>
              <i aria-hidden="true">{LETTERS[i]}</i>
              <input value={o} onChange={(e) => setOption(i, e.target.value)} maxLength={300} placeholder={`অপশন ${LETTERS[i]}`} aria-label={`অপশন ${LETTERS[i]}`} />
              {options.length > 2 ? <button type="button" className="qb-x" aria-label={`অপশন ${LETTERS[i]} সরাও`} onClick={() => removeOption(i)}><X size={16} aria-hidden="true" /></button> : null}
            </div>
          ))}
          {options.length < 6 ? <button type="button" className="qb-addopt" onClick={() => setOptions((list) => [...list, ""])}><Plus size={16} aria-hidden="true" />আরেকটি অপশন</button> : null}
        </fieldset>

        <label className="alv-field"><span>৬. উত্তরের ব্যাখ্যা <small>(ঐচ্ছিক)</small></span>
          <textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} maxLength={1000} placeholder="কেন এটি সঠিক, ছোট করে লেখো" />
        </label>

        <p className="alv-err" role="alert">{error ? <><TriangleAlert size={15} aria-hidden="true" /> {error}</> : ""}</p>
        <div className="alv-foot"><button type="button" className="alv-btn" onClick={onClose}>বাতিল</button><button type="submit" className="alv-btn is-primary" disabled={busy}>{busy ? "সেভ হচ্ছে…" : question ? "সেভ করো" : "Add Question"}</button></div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ question, onClose, onConfirm }: { question: AdminQuestion; onClose: () => void; onConfirm: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title="প্রশ্ন মুছবে?" onClose={onClose}>
      <div className="alv-form">
        <p className="alv-body">“{question.body.length > 120 ? `${question.body.slice(0, 120)}…` : question.body}” প্রশ্নটি স্থায়ীভাবে মুছে যাবে।</p>
        <p className="alv-err" role="alert">{error}</p>
        <div className="alv-foot">
          <button type="button" className="alv-btn" onClick={onClose}>বাতিল</button>
          <button type="button" className="alv-btn is-danger-solid" disabled={busy} onClick={async () => { setBusy(true); const m = await onConfirm(); setBusy(false); if (m) setError(m); }}>{busy ? "অপেক্ষা করো…" : "হ্যাঁ, মুছো"}</button>
        </div>
      </div>
    </Modal>
  );
}
