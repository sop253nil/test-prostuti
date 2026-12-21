import { useMutation, useQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, Info, Lightbulb, MessagesSquare, Newspaper, Plus, SendHorizontal, ShieldCheck, Smile, Trash2, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Dialog, Liquid } from "@/components/common/Liquid";
import { FeedPage } from "@/components/community/FeedPage";
import { ArtImage } from "@/components/ArtImage";
import { profileQuery, settingsQuery } from "@/components/dashboard/data";
import { SECTION_FALLBACKS, SECTION_ICONS } from "@/components/dashboard/nav-icons";
import { supabase } from "@/integrations/supabase/client";
import { arrange, authorName, clock, EMOJI, hueOf, initialOf, MAX_MESSAGE, QUICK, RULES, type ChatMessage } from "@/lib/community";
import { bn } from "@/lib/study";

type Row = { id: string; user_id: string; author_name: string; body: string; created_at: string };
type Loose = {
  from: (table: string) => {
    select: (cols: string) => { order: (col: string, o: { ascending: boolean }) => { limit: (n: number) => Promise<{ data: Row[] | null; error: unknown }> } };
    insert: (row: Record<string, unknown>) => { select: (cols: string) => { single: () => Promise<{ data: Row | null; error: unknown }> } };
    delete: () => { eq: (col: string, v: string) => Promise<{ error: unknown }> };
  };
};
const db = () => supabase as unknown as Loose;
const KEY = ["community-messages"] as const;
const toMessage = (r: Row): ChatMessage => ({ id: r.id, userId: r.user_id, author: r.author_name, body: r.body, at: r.created_at });

const messagesQuery = queryOptions({
  queryKey: KEY,
  refetchInterval: 4000,
  queryFn: async (): Promise<ChatMessage[]> => {
    const { data, error } = await db().from("community_messages").select("id, user_id, author_name, body, created_at").order("created_at", { ascending: false }).limit(150);
    if (error) throw error;
    return (data ?? []).map(toMessage).reverse();
  },
});

function Avatar({ id, name, size = 34 }: { id: string; name: string; size?: number }) {
  return <span className={`cm-av h${hueOf(id)}`} style={{ width: size, height: size, fontSize: size * 0.44 }} aria-hidden="true">{initialOf(name)}</span>;
}

const TABS = [["emoji", "ইমোজি", Smile], ["quick", "দ্রুত বার্তা", Lightbulb], ["rules", "নিয়ম", ShieldCheck]] as const;

function PlusMenu({ onPick, onClose }: { onPick: (text: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("emoji");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest(".cm-plus")) onClose(); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [onClose]);
  return (
    <div ref={ref} className="cm-menu-wrap">
      <Liquid className="cm-menu" role="dialog" aria-label="আরও অপশন">
        <div className="cm-tabs" role="tablist">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}><Icon size={16} aria-hidden="true" />{label}</button>
          ))}
        </div>
        <div className="cm-pane" key={tab}>
          {tab === "emoji" ? (
            <div className="cm-emoji" role="group" aria-label="ইমোজি">
              {EMOJI.map((e, i) => <button key={e} type="button" style={{ ["--i" as string]: i }} aria-label={`ইমোজি ${e}`} onClick={() => onPick(e)}>{e}</button>)}
            </div>
          ) : tab === "quick" ? (
            <ul className="cm-quick">
              {QUICK.map((q, i) => <li key={q} style={{ ["--i" as string]: i }}><button type="button" onClick={() => { onPick(q); onClose(); }}>{q}</button></li>)}
            </ul>
          ) : (
            <ol className="cm-rules">{RULES.map((r, i) => <li key={r} style={{ ["--i" as string]: i }}>{r}</li>)}</ol>
          )}
        </div>
      </Liquid>
    </div>
  );
}

function GroupChat({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const client = useQueryClient();
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: settings } = useQuery(settingsQuery(userId));
  const list = useQuery(messagesQuery);
  const me = authorName(profile?.full_name || fallbackName, settings?.show_name === false);

  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<null | { k: "info" } | { k: "del"; message: ChatMessage }>(null);
  const [error, setError] = useState("");
  const [away, setAway] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const seen = useRef(0);

  const messages = list.data ?? [];
  const blocks = useMemo(() => arrange(messages), [messages]);

  const toBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => {
    const grew = messages.length > seen.current;
    const first = seen.current === 0;
    seen.current = messages.length;
    if (!grew) return;
    if (first || stick.current) toBottom(!first);
    else setAway(true);
  }, [messages.length, toBottom]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    stick.current = near;
    if (near) setAway(false);
  };

  // Grow the box with the text, up to about four lines.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  const send = useMutation({
    mutationFn: async (body: string) => {
      const { data, error: err } = await db().from("community_messages").insert({ user_id: userId, author_name: me, body }).select("id, user_id, author_name, body, created_at").single();
      if (err || !data) throw err ?? new Error("send failed");
      return toMessage(data);
    },
    onMutate: async (body) => {
      await client.cancelQueries({ queryKey: KEY });
      const previous = client.getQueryData<ChatMessage[]>(KEY) ?? [];
      const temp: ChatMessage = { id: `tmp-${Date.now()}`, userId, author: me, body, at: new Date().toISOString(), pending: true };
      client.setQueryData<ChatMessage[]>(KEY, [...previous, temp]);
      stick.current = true;
      return { previous };
    },
    onError: (_e, body, ctx) => {
      client.setQueryData(KEY, ctx?.previous ?? []);
      setText((t) => t || body);
      setError("বার্তা পাঠানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।");
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error: err } = await db().from("community_messages").delete().eq("id", id);
      if (err) throw err;
    },
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: KEY });
      client.setQueryData<ChatMessage[]>(KEY, (old) => (old ?? []).filter((m) => m.id !== id));
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });

  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    if (body.length > MAX_MESSAGE) return setError(`বার্তা সর্বোচ্চ ${bn(MAX_MESSAGE)} অক্ষরের হতে পারবে।`);
    setError("");
    setText("");
    setMenu(false);
    send.mutate(body);
    field.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };
  const insert = (value: string) => {
    setText((t) => (t && !t.endsWith(" ") && !/^\p{Extended_Pictographic}/u.test(value) ? `${t} ${value}` : `${t}${value}`).slice(0, MAX_MESSAGE));
    field.current?.focus();
  };
  const left = MAX_MESSAGE - text.length;

  return (
    <section className="cm" aria-label="কমিউনিটি গ্রুপ চ্যাট">
      <header className="cm-head">
        <Link to="/dashboard/$section" params={{ section: "profile" }} className="cm-back" aria-label="প্রোফাইলে ফিরে যাও"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <span className="cm-logo"><ArtImage src={SECTION_ICONS.community} size={46} fallback={SECTION_FALLBACKS.community} decoding="async" /></span>
        <div className="cm-title">
          <h1>কমিউনিটি</h1>
          <p>শিক্ষার্থীদের গ্রুপ চ্যাট{messages.length ? ` · ${bn(messages.length)}টি বার্তা` : ""}</p>
        </div>
        <button type="button" className="cm-icon-btn" aria-label="কমিউনিটির নিয়ম" onClick={() => setDialog({ k: "info" })}><Info size={20} aria-hidden="true" /></button>
      </header>

      <div className="cm-feed" ref={scroller} onScroll={onScroll} role="log" aria-live="polite" aria-label="বার্তার তালিকা">
        {list.isPending ? (
          <div className="cm-skel" aria-hidden="true"><i /><i /><i /><i /></div>
        ) : list.isError ? (
          <div className="cm-empty"><b>বার্তা আনা যায়নি</b><span>ইন্টারনেট দেখে আবার চেষ্টা করো।</span><button type="button" className="cm-retry" onClick={() => void list.refetch()}>আবার চেষ্টা করো</button></div>
        ) : messages.length === 0 ? (
          <div className="cm-empty"><ArtImage src={SECTION_ICONS.community} size={84} fallback={SECTION_FALLBACKS.community} /><b>এখনও কোনো বার্তা নেই</b><span>প্রথম বার্তাটি তুমিই পাঠাও, সহপাঠীরা দেখতে পাবে।</span></div>
        ) : (
          blocks.map((b) =>
            b.kind === "day" ? (
              <div key={b.key} className="cm-day"><span>{b.label}</span></div>
            ) : (
              <div key={b.key} className={`cm-row ${b.message.userId === userId ? "is-mine" : ""} ${b.first ? "is-first" : ""} ${b.last ? "is-last" : ""} ${b.message.pending ? "is-pending" : ""}`}>
                {b.message.userId !== userId ? (b.last ? <Avatar id={b.message.userId} name={b.message.author} /> : <span className="cm-av-gap" />) : null}
                <div className="cm-bubble">
                  {b.first && b.message.userId !== userId ? <b className={`cm-name h${hueOf(b.message.userId)}`}>{b.message.author}</b> : null}
                  <p>{b.message.body}</p>
                  <span className="cm-meta">{b.message.pending ? "পাঠানো হচ্ছে…" : clock(b.message.at)}</span>
                  {b.message.userId === userId && !b.message.pending ? <button type="button" className="cm-del" aria-label="বার্তা মুছো" onClick={() => setDialog({ k: "del", message: b.message })}><Trash2 size={14} aria-hidden="true" /></button> : null}
                </div>
              </div>
            ),
          )
        )}
      </div>

      {away ? <button type="button" className="cm-jump" onClick={() => { toBottom(true); setAway(false); }}><ArrowDown size={16} aria-hidden="true" />নতুন বার্তা</button> : null}

      <footer className="cm-compose">
        {menu ? <PlusMenu onPick={insert} onClose={() => setMenu(false)} /> : null}
        {error ? <p className="cm-error" role="alert">{error}</p> : null}
        <div className="cm-bar">
          <button type="button" className={`cm-plus ${menu ? "is-open" : ""}`} aria-label="আরও অপশন" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Plus size={22} aria-hidden="true" /></button>
          <div className="cm-field">
            <textarea ref={field} rows={1} value={text} maxLength={MAX_MESSAGE} placeholder="একটি বার্তা লেখো…" aria-label="বার্তা লেখো" onChange={(e) => { setText(e.target.value); if (error) setError(""); }} onKeyDown={onKey} />
            {left < 100 ? <small className={left < 20 ? "is-low" : ""}>{bn(left)}</small> : null}
          </div>
          <button type="button" className="cm-send" aria-label="বার্তা পাঠাও" disabled={!text.trim() || send.isPending} onClick={submit}><SendHorizontal size={21} aria-hidden="true" /></button>
        </div>
      </footer>

      {dialog?.k === "info" ? (
        <Dialog title="কমিউনিটির নিয়ম" icon={ShieldCheck} onClose={() => setDialog(null)}>
          <p className="cm-lead">এটা সবার জন্য একটি নিরাপদ পড়ার জায়গা। বার্তা পাঠানোর আগে মনে রেখো:</p>
          <ol className="cm-rules">{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
        </Dialog>
      ) : null}
      {dialog?.k === "del" ? <DeleteDialog message={dialog.message} onClose={() => setDialog(null)} onConfirm={() => remove.mutate(dialog.message.id)} /> : null}
    </section>
  );
}

function DeleteDialog({ message, onClose, onConfirm }: { message: ChatMessage; onClose: () => void; onConfirm: () => void }) {
  return (
    <Dialog title="বার্তা মুছবে?" icon={Trash2} onClose={onClose}>
      {(close) => (
        <>
          <p className="cm-lead">এই বার্তাটি সবার চ্যাট থেকে মুছে যাবে। এটি আর ফেরানো যাবে না।</p>
          <blockquote className="cm-quote">{message.body.length > 140 ? `${message.body.slice(0, 140)}…` : message.body}</blockquote>
          <div className="cm-actions">
            <button type="button" className="cm-btn" data-autofocus onClick={close}>না, থাক</button>
            <button type="button" className="cm-btn is-danger" onClick={() => { onConfirm(); close(); }}>হ্যাঁ, মুছো</button>
          </div>
        </>
      )}
    </Dialog>
  );
}

type Tab = "feed" | "community";
const TAB_KEY = "prostuti-community-tab";

/** Community hub: a newsfeed of posts ("ফিড") and the group chat ("কমিউনিটি"). */
export function CommunityPage({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const [tab, setTab] = useState<Tab>(() => { try { return sessionStorage.getItem(TAB_KEY) === "community" ? "community" : "feed"; } catch { return "feed"; } });
  const choose = (next: Tab) => { setTab(next); try { sessionStorage.setItem(TAB_KEY, next); } catch { /* optional */ } };
  return (
    <div className="cmx">
      <div className="cmx-tabs" role="tablist" aria-label="কমিউনিটি বিভাগ">
        <button type="button" role="tab" aria-selected={tab === "feed"} className={tab === "feed" ? "is-on" : ""} onClick={() => choose("feed")}><Newspaper size={19} aria-hidden="true" />ফিড</button>
        <button type="button" role="tab" aria-selected={tab === "community"} className={tab === "community" ? "is-on" : ""} onClick={() => choose("community")}><MessagesSquare size={19} aria-hidden="true" />কমিউনিটি</button>
      </div>
      {tab === "feed" ? <FeedPage userId={userId} fallbackName={fallbackName} /> : <GroupChat userId={userId} fallbackName={fallbackName} />}
    </div>
  );
}
