import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** Student dashboard banners (carousel) and the timed popup, both managed from Admin → Study Materials ("Content Management"). */
export const BANNER_KINDS = ["banner", "popup", "home"] as const;
export type BannerKind = (typeof BANNER_KINDS)[number];
/** Banner artwork is cut to exactly these sizes in the browser before upload. */
export const BANNER_SIZE = { desktop: { w: 1171, h: 246 }, mobile: { w: 519, h: 246 } } as const;
export const POPUP_MAX_WIDTH = 900;
export const BANNER_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const BANNER_MAX_BYTES = 3 * 1024 * 1024;
export const POPUP_DEFAULTS = { seconds: 5, gapHours: 8 } as const;

export const bannerUploadSchema = z.object({ kind: z.enum(BANNER_KINDS), type: z.string().refine((t) => t in BANNER_IMAGE_TYPES), size: z.number().int().min(1).max(BANNER_MAX_BYTES) });
export type BannerUploadTicket = { ok: true; path: string; token: string } | { ok: false; reason: "unauthorized" | "invalid" | "unavailable" };

const PATH = /^(banner|popup|home)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const bannerInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    kind: z.enum(BANNER_KINDS),
    title: z.string().trim().max(120).default(""),
    description: z.string().trim().max(1500).default(""),
    desktopPath: z.string().regex(PATH).optional(),
    mobilePath: z.string().regex(PATH).optional(),
    /** Homepage banner only: a bigger picture shown inside the details popup. */
    detailPath: z.string().regex(PATH).optional(),
    clearDetail: z.boolean().default(false),
    /** Remove the mobile picture so the wide one is used on phones too. */
    clearMobile: z.boolean().default(false),
    active: z.boolean().default(true),
    seconds: z.number().int().min(3).max(30).default(POPUP_DEFAULTS.seconds),
    gapHours: z.number().int().min(1).max(24).default(POPUP_DEFAULTS.gapHours),
  })
  .refine((b) => b.kind === "popup" || b.title.length >= 2, { path: ["title"] })
  .refine((b) => Boolean(b.desktopPath) || Boolean(b.id), { path: ["desktopPath"] });
export type BannerInput = z.input<typeof bannerInputSchema>;
export type AdminBanner = { id: string; kind: BannerKind; title: string; description: string; desktopPath: string; mobilePath: string; detailPath: string; active: boolean; seconds: number; gapHours: number; createdAt: string };
export type AdminBanners = { ok: true; items: AdminBanner[] } | { ok: false; reason: "unauthorized" | "unavailable" };

/** What a student gets (active ones only). */
export type PublicBanner = { id: string; kind: BannerKind; title: string; description: string; desktopPath: string; mobilePath: string; detailPath: string; seconds: number; gapHours: number };
type Rpc = { rpc: (n: string) => PromiseLike<{ data: unknown; error: unknown }> };
export function parseBanners(data: unknown): PublicBanner[] {
  if (!Array.isArray(data)) return [];
  const out: PublicBanner[] = [];
  for (const r of data as Record<string, unknown>[]) {
    if (!r || typeof r !== "object" || typeof r["id"] !== "string" || typeof r["desktop_path"] !== "string") continue;
    const kind = r["kind"] === "popup" ? "popup" : r["kind"] === "home" ? "home" : "banner";
    const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
    out.push({ id: r["id"], kind, title: typeof r["title"] === "string" ? r["title"] : "", description: typeof r["description"] === "string" ? r["description"] : "", desktopPath: r["desktop_path"], mobilePath: typeof r["mobile_path"] === "string" ? r["mobile_path"] : "", detailPath: typeof r["detail_path"] === "string" ? r["detail_path"] : "", seconds: Math.min(30, Math.max(3, num(r["seconds"], POPUP_DEFAULTS.seconds))), gapHours: Math.min(24, Math.max(1, num(r["gap_hours"], POPUP_DEFAULTS.gapHours))) });
  }
  return out;
}
export const bannersQuery = queryOptions({
  queryKey: ["dashboard-banners"],
  staleTime: 60_000,
  queryFn: async (): Promise<PublicBanner[]> => {
    const { data, error } = await (supabase as unknown as Rpc).rpc("banners_public");
    if (error) throw error;
    return parseBanners(data);
  },
});
type Storage = { storage: { from: (b: string) => { getPublicUrl: (p: string) => { data: { publicUrl: string } } } } };
export const bannerUrl = (path: string) => (supabase as unknown as Storage).storage.from("banners").getPublicUrl(path).data.publicUrl;

/** Times per day a popup appears when it is shown every `gapHours` hours. */
export const popupsPerDay = (gapHours: number) => Math.max(1, Math.floor(24 / Math.max(1, gapHours)));
/** Shown again only once `gapHours` have passed since it was last shown on this device. */
export function popupDue(lastShown: number | null, gapHours: number, now = Date.now()) {
  return lastShown === null || !Number.isFinite(lastShown) || now - lastShown >= gapHours * 3_600_000 || lastShown > now;
}

/** Cuts an image to exactly w×h (centre crop, "cover") and returns a JPEG, or keeps the ratio when h is 0 (never wider than w). */
export async function fitImage(file: File, w: number, h: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = h === 0 ? Math.min(1, w / bmp.width) : Math.max(w / bmp.width, h / bmp.height);
  const outW = h === 0 ? Math.round(bmp.width * scale) : w;
  const outH = h === 0 ? Math.round(bmp.height * scale) : h;
  const canvas = document.createElement("canvas");
  canvas.width = outW; canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, outW, outH);
  const dw = bmp.width * scale, dh = bmp.height * scale;
  ctx.drawImage(bmp, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
  bmp.close?.();
  return await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("encode"))), "image/jpeg", 0.86));
}
