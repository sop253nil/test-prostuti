import { nowIso, sessionUserId, uid } from "./store";

/** Demo Newsfeed backend: posts, likes and comments live in this browser. Mirrors the feed_* database functions. */
type Post = { id: string; user_id: string; author_name: string; body: string; image_paths: string[]; created_at: string };
type Like = { post_id: string; user_id: string };
type Comment = { id: string; post_id: string; user_id: string; author_name: string; body: string; created_at: string };
type Store = { posts: Post[]; likes: Like[]; comments: Comment[] };
const KEY = "prostuti-demo-feed";

function seed(): Store {
  const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString();
  return {
    posts: [
      { id: "f-1", user_id: "demo-rafi", author_name: "রাফি আহমেদ", body: "আজ পদার্থবিজ্ঞানের নিউটনের সূত্র শেষ করলাম 💪 তোমরা কে কে আজ পড়ছ? আমরা একসাথে চ্যালেঞ্জ রুমে বসতে পারি!", image_paths: [], created_at: ago(35) },
      { id: "f-2", user_id: "demo-tania", author_name: "তানিয়া ইসলাম", body: "টিপস: প্রতিদিন সকালে ১০টি MCQ সমাধান করলে এক মাসেই অনেক উন্নতি হয়। আমি এটা ২ সপ্তাহ ধরে করছি ✨", image_paths: [], created_at: ago(190) },
      { id: "f-3", user_id: "demo-nusrat", author_name: "নুসরাত জাহান", body: "রসায়নের পর্যায় সারণি মুখস্থ করার কোনো সহজ উপায় আছে? 🤔", image_paths: [], created_at: ago(60 * 27) },
    ],
    likes: [{ post_id: "f-1", user_id: "demo-tania" }, { post_id: "f-1", user_id: "demo-nusrat" }, { post_id: "f-2", user_id: "demo-rafi" }],
    comments: [{ id: "fc-1", post_id: "f-3", user_id: "demo-tania", author_name: "তানিয়া ইসলাম", body: "গল্প বানিয়ে মনে রাখো, আমার খুব কাজে লেগেছে 😄", created_at: ago(60 * 26) }],
  };
}
const read = (): Store => { try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as Store; } catch { /* seed */ } const s = seed(); write(s); return s; };
const write = (s: Store) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* demo only */ } };

export function feedRpc(name: string, args: Record<string, unknown>): { data: unknown; error: { message: string } | null } {
  const me = sessionUserId();
  if (!me) return { data: null, error: { message: "not signed in" } };
  const s = read();
  const ok = (data: unknown) => ({ data, error: null });
  const no = (message: string) => ({ data: null, error: { message } });
  if (name === "feed_list") {
    const limit = Math.min(100, Math.max(1, Number(args["p_limit"] ?? 40)));
    return ok([...s.posts].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit).map((p) => ({
      ...p, likes: s.likes.filter((l) => l.post_id === p.id).length, liked: s.likes.some((l) => l.post_id === p.id && l.user_id === me), comments: s.comments.filter((c) => c.post_id === p.id).length,
    })));
  }
  if (name === "feed_post") {
    const body = String(args["p_body"] ?? "").slice(0, 2000);
    const images = Array.isArray(args["p_images"]) ? (args["p_images"] as string[]) : [];
    if (!body.trim() && images.length === 0) return no("empty");
    if (images.length > 4 || images.some((i) => i.split("/")[0] !== me)) return no("bad image");
    const post = { id: uid(), user_id: me, author_name: String(args["p_author"] ?? "শিক্ষার্থী").slice(0, 60) || "শিক্ষার্থী", body, image_paths: images, created_at: nowIso() };
    s.posts.push(post); write(s);
    return ok(post.id);
  }
  if (name === "feed_delete") {
    const id = String(args["p_id"]);
    const post = s.posts.find((p) => p.id === id && p.user_id === me);
    if (!post) return ok([]);
    s.posts = s.posts.filter((p) => p.id !== id); s.likes = s.likes.filter((l) => l.post_id !== id); s.comments = s.comments.filter((c) => c.post_id !== id); write(s);
    return ok(post.image_paths);
  }
  if (name === "feed_like") {
    const id = String(args["p_id"]);
    const had = s.likes.some((l) => l.post_id === id && l.user_id === me);
    s.likes = had ? s.likes.filter((l) => !(l.post_id === id && l.user_id === me)) : [...s.likes, { post_id: id, user_id: me }]; write(s);
    return ok([{ liked: !had, likes: s.likes.filter((l) => l.post_id === id).length }]);
  }
  if (name === "feed_comments") return ok(s.comments.filter((c) => c.post_id === String(args["p_id"])).sort((a, b) => a.created_at.localeCompare(b.created_at)));
  if (name === "feed_comment") {
    const body = String(args["p_body"] ?? "").trim();
    if (!body || body.length > 500 || !s.posts.some((p) => p.id === String(args["p_id"]))) return no("invalid");
    const c = { id: uid(), post_id: String(args["p_id"]), user_id: me, author_name: String(args["p_author"] ?? "শিক্ষার্থী").slice(0, 60), body, created_at: nowIso() };
    s.comments.push(c); write(s);
    return ok(c.id);
  }
  if (name === "feed_comment_delete") { s.comments = s.comments.filter((c) => !(c.id === String(args["p_id"]) && c.user_id === me)); write(s); return ok(null); }
  return no(`function ${name} does not exist`);
}
