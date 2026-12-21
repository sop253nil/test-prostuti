import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ImagePlus, Loader2, MessageCircle, MoreHorizontal, Newspaper, PenLine, SendHorizontal, Smile, Trash2, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Dialog } from "@/components/common/Liquid";
import { profileQuery, settingsQuery } from "@/components/dashboard/data";
import { authorName, EMOJI, hueOf, initialOf } from "@/lib/community";
import { ago, feedApi, MAX_COMMENT, MAX_PHOTO_BYTES, MAX_PHOTOS, MAX_POST, PAGE, photoUrl, shrinkPhoto, uploadPhoto, type FeedComment, type FeedPost } from "@/lib/feed";
import { bn } from "@/lib/study";

const KEY = ["feed-posts"] as const;
const commentsKey = (id: string) => ["feed-comments", id] as const;

function Avatar({ id, name, size = 42 }: { id: string; name: string; size?: number }) {
  return <span className={`cm-av h${hueOf(id)}`} style={{ width: size, height: size, fontSize: size * 0.44 }} aria-hidden="true">{initialOf(name)}</span>;
}

/** Newsfeed: every student's posts (text + photos), with likes and comments. */
export function FeedPage({ userId, fallbackName }: { userId: string; fallbackName: string }) {
  const client = useQueryClient();
  const { data: profile } = useQuery(profileQuery(userId));
  const { data: settings } = useQuery(settingsQuery(userId));
  const me = authorName(profile?.full_name || fallbackName, settings?.show_name === false);
  const [composer, setComposer] = useState(false);
  const [confirm, setConfirm] = useState<FeedPost | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [lightbox, setLightbox] = useState<{ post: FeedPost; index: number } | null>(null);

  const feed = useQuery({ queryKey: [...KEY, limit], queryFn: () => feedApi.list(limit), refetchInterval: 20000, placeholderData: (prev) => prev });
  const posts = feed.data ?? [];

  const patch = (id: string, fn: (p: FeedPost) => FeedPost) => client.setQueriesData<FeedPost[]>({ queryKey: KEY }, (old) => old?.map((p) => (p.id === id ? fn(p) : p)));
  const remove = useMutation({
    mutationFn: (id: string) => feedApi.remove(id),
    onMutate: (id) => { client.setQueriesData<FeedPost[]>({ queryKey: KEY }, (old) => old?.filter((p) => p.id !== id)); },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
  const like = useMutation({
    mutationFn: (p: FeedPost) => feedApi.like(p.id),
    onMutate: (p) => patch(p.id, (x) => ({ ...x, liked: !x.liked, likes: Math.max(0, x.likes + (x.liked ? -1 : 1)) })),
    onError: (_e, p) => patch(p.id, (x) => ({ ...x, liked: p.liked, likes: p.likes })),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });

  return (
    <div className="fd" aria-label="নিউজফিড">
      <button type="button" className="fd-compose" onClick={() => setComposer(true)} aria-label="নতুন পোস্ট লেখো">
        <Avatar id={userId} name={me} />
        <span className="fd-prompt">কী ভাবছ{me !== "শিক্ষার্থী" ? `, ${me.split(" ")[0]}` : ""}? সহপাঠীদের সাথে শেয়ার করো…</span>
        <span className="fd-chips" aria-hidden="true"><i><ImagePlus size={18} /></i><i><Smile size={18} /></i></span>
        <span className="fd-new"><PenLine size={17} aria-hidden="true" />পোস্ট</span>
      </button>

      {feed.isPending ? (
        <div className="fd-skel" aria-hidden="true"><i /><i /></div>
      ) : feed.isError ? (
        <div className="fd-empty"><TriangleAlert size={30} aria-hidden="true" /><b>ফিড আনা যায়নি</b><span>ইন্টারনেট দেখে আবার চেষ্টা করো।</span><button type="button" className="cm-retry" onClick={() => void feed.refetch()}>আবার চেষ্টা করো</button></div>
      ) : posts.length === 0 ? (
        <div className="fd-empty"><Newspaper size={34} aria-hidden="true" /><b>এখনও কোনো পোস্ট নেই</b><span>প্রথম পোস্টটি তুমিই করো, সহপাঠীরা দেখতে পাবে।</span><button type="button" className="cm-retry" onClick={() => setComposer(true)}>পোস্ট করো</button></div>
      ) : (
        <>
          <ol className="fd-list">
            {posts.map((p, i) => (
              <PostCard key={p.id} post={p} index={i} userId={userId} me={me} onLike={() => like.mutate(p)} onDelete={() => setConfirm(p)} onOpen={(index) => setLightbox({ post: p, index })} />
            ))}
          </ol>
          {posts.length >= limit ? <button type="button" className="fd-more" disabled={feed.isFetching} onClick={() => setLimit((n) => n + PAGE)}>{feed.isFetching ? <Loader2 size={16} className="bk-spin" aria-hidden="true" /> : null}আরও পোস্ট দেখো</button> : <p className="fd-end">সব পোস্ট দেখা হয়ে গেছে 🎉</p>}
        </>
      )}

      {composer ? <Composer userId={userId} me={me} onClose={() => setComposer(false)} onDone={() => { setComposer(false); setLimit(PAGE); void client.invalidateQueries({ queryKey: KEY }); }} /> : null}
      {confirm ? (
        <Dialog title="পোস্ট মুছবে?" icon={Trash2} onClose={() => setConfirm(null)}>
          {(close) => (
            <>
              <p className="cm-lead">এই পোস্ট, এর লাইক ও কমেন্টগুলো মুছে যাবে। এটি আর ফেরানো যাবে না।</p>
              <div className="cm-actions">
                <button type="button" className="cm-btn" data-autofocus onClick={close}>না, থাক</button>
                <button type="button" className="cm-btn is-danger" onClick={() => { remove.mutate(confirm.id); close(); }}>হ্যাঁ, মুছো</button>
              </div>
            </>
          )}
        </Dialog>
      ) : null}
      {lightbox ? <Lightbox post={lightbox.post} index={lightbox.index} onClose={() => setLightbox(null)} /> : null}
    </div>
  );
}

function Composer({ userId, me, onClose, onDone }: { userId: string; me: string; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [shots, setShots] = useState<{ id: string; blob: Blob; url: string }[]>([]);
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    const room = MAX_PHOTOS - shots.length;
    const chosen = [...files].slice(0, room);
    if (files.length > room) setError(`একটি পোস্টে সর্বোচ্চ ${bn(MAX_PHOTOS)}টি ছবি দেওয়া যায়।`);
    for (const f of chosen) {
      if (!f.type.startsWith("image/")) { setError("শুধু ছবি (JPG, PNG, WebP) দেওয়া যাবে।"); continue; }
      if (f.size > MAX_PHOTO_BYTES) { setError(`একটি ছবি সর্বোচ্চ ${bn(12)} MB হতে পারবে।`); continue; }
      try {
        const blob = await shrinkPhoto(f);
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        setShots((s) => (s.length >= MAX_PHOTOS ? s : [...s, { id: crypto.randomUUID(), blob, url }]));
      } catch { setError("ছবিটি পড়া যায়নি। অন্য একটি ছবি বেছে নাও।"); }
    }
    if (pick.current) pick.current.value = "";
  };
  const insert = (e: string) => {
    const el = box.current;
    const at = el?.selectionStart ?? text.length;
    const next = (text.slice(0, at) + e + text.slice(el?.selectionEnd ?? at)).slice(0, MAX_POST);
    setText(next);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + e.length, at + e.length); });
  };
  const can = (text.trim().length > 0 || shots.length > 0) && !busy;
  const submit = async () => {
    if (!can) return;
    setBusy(true); setError("");
    const uploaded: string[] = [];
    try {
      for (const s of shots) uploaded.push(await uploadPhoto(userId, s.blob));
      await feedApi.post(me, text.trim(), uploaded);
      onDone();
    } catch {
      if (uploaded.length) void import("@/integrations/supabase/client").then(({ supabase }) => supabase.storage.from("feed").remove(uploaded));
      setError("পোস্ট করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।");
      setBusy(false);
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(); } };
  const left = MAX_POST - text.length;

  return (
    <Dialog title="নতুন পোস্ট" icon={PenLine} onClose={onClose}>
      <div className="fd-cp">
        <div className="fd-cp-who"><Avatar id={userId} name={me} size={40} /><b>{me}</b></div>
        <textarea ref={box} data-autofocus rows={5} value={text} maxLength={MAX_POST} placeholder="তোমার মনে কী আছে? পড়াশোনার টিপস, প্রশ্ন বা অর্জন শেয়ার করো…" aria-label="পোস্টের লেখা" onChange={(e) => { setText(e.target.value); if (error) setError(""); }} onKeyDown={onKey} />
        {shots.length ? (
          <ul className={`fd-prev n${shots.length}`} aria-label="বেছে নেওয়া ছবি">
            {shots.map((s) => (
              <li key={s.id}><img src={s.url} alt="" /><button type="button" aria-label="ছবি সরাও" onClick={() => setShots((all) => all.filter((x) => x.id !== s.id))}><X size={15} aria-hidden="true" /></button></li>
            ))}
          </ul>
        ) : null}
        {emoji ? (
          <div className="fd-emoji" role="group" aria-label="ইমোজি">
            {EMOJI.map((e) => <button key={e} type="button" aria-label={`ইমোজি ${e}`} onClick={() => insert(e)}>{e}</button>)}
          </div>
        ) : null}
        <p className="cm-error" role="alert">{error}</p>
        <div className="fd-cp-bar">
          <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => void add(e.target.files)} />
          <button type="button" className="fd-tool" disabled={shots.length >= MAX_PHOTOS || busy} onClick={() => pick.current?.click()}><ImagePlus size={19} aria-hidden="true" />ছবি{shots.length ? ` (${bn(shots.length)}/${bn(MAX_PHOTOS)})` : ""}</button>
          <button type="button" className={`fd-tool ${emoji ? "is-on" : ""}`} aria-pressed={emoji} onClick={() => setEmoji((v) => !v)}><Smile size={19} aria-hidden="true" />ইমোজি</button>
          {left < 200 ? <small className={left < 30 ? "is-low" : ""}>{bn(left)}</small> : null}
          <button type="button" className="fd-post" disabled={!can} onClick={() => void submit()}>{busy ? <><Loader2 size={17} className="bk-spin" aria-hidden="true" />পোস্ট হচ্ছে…</> : <><SendHorizontal size={17} aria-hidden="true" />পোস্ট করো</>}</button>
        </div>
      </div>
    </Dialog>
  );
}

function PostCard({ post: p, index, userId, me, onLike, onDelete, onOpen }: { post: FeedPost; index: number; userId: string; me: string; onLike: () => void; onDelete: () => void; onOpen: (i: number) => void }) {
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const long = p.body.length > 320 && !more;
  const mine = p.userId === userId;
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  const imgs = useMemo(() => p.images.map(photoUrl), [p.images]);

  return (
    <li className="fd-card" style={{ ["--i" as string]: Math.min(index, 8) }}>
      <header>
        <Avatar id={p.userId} name={p.author} />
        <div><b>{p.author}</b><time dateTime={p.at}>{ago(p.at)}</time></div>
        {mine ? (
          <div className="fd-menu" ref={menuRef}>
            <button type="button" aria-label="আরও অপশন" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><MoreHorizontal size={20} aria-hidden="true" /></button>
            {menu ? <button type="button" className="fd-menu-item" onClick={() => { setMenu(false); onDelete(); }}><Trash2 size={16} aria-hidden="true" />পোস্ট মুছো</button> : null}
          </div>
        ) : null}
      </header>
      {p.body ? <p className="fd-body">{long ? `${p.body.slice(0, 320)}… ` : p.body}{long ? <button type="button" className="fd-link" onClick={() => setMore(true)}>আরও পড়ো</button> : null}</p> : null}
      {imgs.length ? (
        <div className={`fd-imgs n${imgs.length}`}>
          {imgs.map((u, i) => <button key={u} type="button" aria-label={`ছবি ${bn(i + 1)} বড় করে দেখো`} onClick={() => onOpen(i)}><img src={u} alt="" loading="lazy" decoding="async" /></button>)}
        </div>
      ) : null}
      {p.likes || p.comments ? <div className="fd-count"><span>{p.likes ? <><Heart size={13} fill="currentColor" aria-hidden="true" /> {bn(p.likes)}</> : null}</span><span>{p.comments ? `${bn(p.comments)}টি কমেন্ট` : ""}</span></div> : null}
      <footer>
        <button type="button" className={p.liked ? "is-liked" : ""} aria-pressed={p.liked} onClick={onLike}><Heart size={19} fill={p.liked ? "currentColor" : "none"} aria-hidden="true" />{p.liked ? "লাইক করেছ" : "লাইক"}</button>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}><MessageCircle size={19} aria-hidden="true" />কমেন্ট</button>
      </footer>
      {open ? <Comments post={p} userId={userId} me={me} /> : null}
    </li>
  );
}

function Comments({ post, userId, me }: { post: FeedPost; userId: string; me: string }) {
  const client = useQueryClient();
  const q = useQuery({ queryKey: commentsKey(post.id), queryFn: () => feedApi.comments(post.id), refetchInterval: 15000 });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const refresh = () => { void client.invalidateQueries({ queryKey: commentsKey(post.id) }); void client.invalidateQueries({ queryKey: KEY }); };
  const add = useMutation({
    mutationFn: (body: string) => feedApi.comment(post.id, me, body),
    onMutate: (body) => { client.setQueryData<FeedComment[]>(commentsKey(post.id), (old) => [...(old ?? []), { id: `tmp-${Date.now()}`, userId, author: me, body, at: new Date().toISOString(), pending: true }]); },
    onError: (_e, body) => { setText((t) => t || body); setError("কমেন্ট করা যায়নি। আবার চেষ্টা করো।"); },
    onSettled: refresh,
  });
  const del = useMutation({
    mutationFn: (id: string) => feedApi.removeComment(id),
    onMutate: (id) => { client.setQueryData<FeedComment[]>(commentsKey(post.id), (old) => old?.filter((c) => c.id !== id)); },
    onSettled: refresh,
  });
  const send = () => { const b = text.trim(); if (!b || add.isPending) return; setError(""); setText(""); add.mutate(b); };

  return (
    <div className="fd-comments">
      {q.isPending ? <p className="fd-cm-note">কমেন্ট আনা হচ্ছে…</p> : q.isError ? <p className="fd-cm-note">কমেন্ট আনা যায়নি।</p> : (q.data ?? []).length === 0 ? <p className="fd-cm-note">এখনও কোনো কমেন্ট নেই। প্রথম কমেন্টটি তুমি করো।</p> : (
        <ul>
          {(q.data ?? []).map((c) => (
            <li key={c.id} className={c.pending ? "is-pending" : ""}>
              <Avatar id={c.userId} name={c.author} size={32} />
              <div className="fd-cm-bubble"><b>{c.author}</b><p>{c.body}</p><small>{c.pending ? "পাঠানো হচ্ছে…" : ago(c.at)}</small></div>
              {c.userId === userId && !c.pending ? <button type="button" className="fd-cm-del" aria-label="কমেন্ট মুছো" onClick={() => del.mutate(c.id)}><Trash2 size={14} aria-hidden="true" /></button> : null}
            </li>
          ))}
        </ul>
      )}
      <div className="fd-cm-form">
        <Avatar id={userId} name={me} size={32} />
        <input value={text} maxLength={MAX_COMMENT} placeholder="কমেন্ট লেখো…" aria-label="কমেন্ট লেখো" onChange={(e) => { setText(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button type="button" aria-label="কমেন্ট পাঠাও" disabled={!text.trim() || add.isPending} onClick={send}><SendHorizontal size={18} aria-hidden="true" /></button>
      </div>
      {error ? <p className="cm-error" role="alert">{error}</p> : null}
    </div>
  );
}

function Lightbox({ post, index, onClose }: { post: FeedPost; index: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const urls = post.images.map(photoUrl);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => Math.min(urls.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose, urls.length]);
  return (
    <div className="fd-lb" role="dialog" aria-modal="true" aria-label="ছবি" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className="fd-lb-x" aria-label="বন্ধ করো" onClick={onClose} autoFocus><X size={22} aria-hidden="true" /></button>
      <img src={urls[i]} alt={`${post.author}-এর পোস্টের ছবি`} />
      {urls.length > 1 ? (
        <div className="fd-lb-nav"><button type="button" disabled={i === 0} onClick={() => setI(i - 1)} aria-label="আগের ছবি">‹</button><span>{bn(i + 1)} / {bn(urls.length)}</span><button type="button" disabled={i === urls.length - 1} onClick={() => setI(i + 1)} aria-label="পরের ছবি">›</button></div>
      ) : null}
    </div>
  );
}
