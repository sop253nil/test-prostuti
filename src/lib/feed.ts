import { supabase } from "@/integrations/supabase/client";
import { bn } from "@/lib/study";

export const MAX_POST = 2000;
export const MAX_COMMENT = 500;
export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
export const PAGE = 30;

export type FeedPost = { id: string; userId: string; author: string; body: string; images: string[]; at: string; likes: number; liked: boolean; comments: number; pending?: boolean };
export type FeedComment = { id: string; userId: string; author: string; body: string; at: string; pending?: boolean };

type PostRow = { id: string; user_id: string; author_name: string; body: string; image_paths: string[] | null; created_at: string; likes: number | string; liked: boolean; comments: number | string };
type CommentRow = { id: string; user_id: string; author_name: string; body: string; created_at: string };
type Rpc = { rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }> };
const call = async <T>(name: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase as unknown as Rpc).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
};

export const toPost = (r: PostRow): FeedPost => ({ id: r.id, userId: r.user_id, author: r.author_name, body: r.body, images: r.image_paths ?? [], at: r.created_at, likes: Number(r.likes), liked: Boolean(r.liked), comments: Number(r.comments) });
const toComment = (r: CommentRow): FeedComment => ({ id: r.id, userId: r.user_id, author: r.author_name, body: r.body, at: r.created_at });

export const feedApi = {
  list: async (limit: number) => (await call<PostRow[]>("feed_list", { p_limit: limit })).map(toPost),
  post: (author: string, body: string, images: string[]) => call<string>("feed_post", { p_author: author, p_body: body, p_images: images }),
  remove: async (id: string) => {
    const paths = await call<string[] | null>("feed_delete", { p_id: id });
    if (paths?.length) void supabase.storage.from("feed").remove(paths);
  },
  like: (id: string) => call<{ liked: boolean; likes: number }[] | { liked: boolean; likes: number }>("feed_like", { p_id: id }),
  comments: async (id: string) => (await call<CommentRow[]>("feed_comments", { p_id: id })).map(toComment),
  comment: (id: string, author: string, body: string) => call<string>("feed_comment", { p_id: id, p_author: author, p_body: body }),
  removeComment: (id: string) => call<null>("feed_comment_delete", { p_id: id }),
};

export const photoUrl = (path: string) => supabase.storage.from("feed").getPublicUrl(path).data.publicUrl;

/** Shrinks a chosen photo (long side ≤ 1600 px, JPEG) so uploads stay fast on mobile data. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("decode")); i.src = url; });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadPhoto(userId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("feed").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

/** "এইমাত্র", "৫ মিনিট আগে", "২ ঘণ্টা আগে", "গতকাল", else a date. */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "এইমাত্র";
  if (s < 3600) return `${bn(Math.max(1, Math.round(s / 60)))} মিনিট আগে`;
  if (s < 86400) return `${bn(Math.round(s / 3600))} ঘণ্টা আগে`;
  if (s < 172800) return "গতকাল";
  if (s < 7 * 86400) return `${bn(Math.round(s / 86400))} দিন আগে`;
  const d = new Date(iso);
  return `${bn(d.getDate())}/${bn(d.getMonth() + 1)}/${bn(d.getFullYear())}`;
}
