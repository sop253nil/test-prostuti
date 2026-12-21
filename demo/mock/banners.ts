import { bannerInputSchema, bannerUploadSchema, BANNER_IMAGE_TYPES, type AdminBanner, type AdminBanners, type BannerUploadTicket } from "@/lib/banners";
import { readFiles, writeFiles } from "./levels-store";
const isSignedIn = () => Boolean(sessionStorage.getItem("prostuti-demo-admin-session"));

const KEY = "prostuti-demo-banners";
export function readBanners(): AdminBanner[] {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as AdminBanner[]; } catch { /* empty */ }
  return [];
}
const write = (list: AdminBanner[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* demo only */ } };
const deny = { ok: false, reason: "unauthorized" } as const;

export async function adminBanners(): Promise<AdminBanners> {
  if (!isSignedIn()) return deny;
  return { ok: true, items: readBanners().sort((a, b) => a.createdAt.localeCompare(b.createdAt)) };
}
export async function adminBannerTicket({ data }: { data: unknown }): Promise<BannerUploadTicket> {
  if (!isSignedIn()) return deny;
  const p = bannerUploadSchema.safeParse(data);
  if (!p.success) return { ok: false, reason: "invalid" };
  return { ok: true, path: `${p.data.kind}/${crypto.randomUUID()}.${BANNER_IMAGE_TYPES[p.data.type]}`, token: "demo" };
}
export async function adminSaveBanner({ data }: { data: unknown }): Promise<{ ok: true } | { ok: false; reason: "unauthorized" | "invalid" | "unavailable" }> {
  if (!isSignedIn()) return deny;
  const p = bannerInputSchema.safeParse(data);
  if (!p.success) return { ok: false, reason: "invalid" };
  const b = p.data;
  const list = readBanners();
  const drop = (path: string | undefined) => { if (!path) return; const f = readFiles(); delete f[path]; writeFiles(f); };
  if (b.id) {
    const i = list.findIndex((x) => x.id === b.id);
    if (i < 0) return { ok: false, reason: "invalid" };
    const old = list[i]!;
    if (b.desktopPath && old.desktopPath !== b.desktopPath) drop(old.desktopPath);
    if ((b.mobilePath || b.clearMobile) && old.mobilePath !== (b.mobilePath ?? "")) drop(old.mobilePath);
    if ((b.detailPath || b.clearDetail) && old.detailPath !== (b.detailPath ?? "")) drop(old.detailPath);
    list[i] = { ...old, kind: b.kind, title: b.title, description: b.description, active: b.active, seconds: b.seconds, gapHours: b.gapHours, desktopPath: b.desktopPath ?? old.desktopPath, mobilePath: b.mobilePath ?? (b.clearMobile ? "" : old.mobilePath), detailPath: b.detailPath ?? (b.clearDetail ? "" : old.detailPath) };
  } else {
    list.push({ id: crypto.randomUUID(), kind: b.kind, title: b.title, description: b.description, active: b.active, seconds: b.seconds, gapHours: b.gapHours, desktopPath: b.desktopPath ?? "", mobilePath: b.mobilePath ?? "", detailPath: b.detailPath ?? "", createdAt: new Date().toISOString() });
  }
  write(list);
  return { ok: true };
}
export async function adminRemoveBanner({ data }: { data: { id: string } }): Promise<{ ok: true } | { ok: false; reason: "unauthorized" }> {
  if (!isSignedIn()) return deny;
  const list = readBanners();
  const gone = list.find((x) => x.id === data.id);
  write(list.filter((x) => x.id !== data.id));
  const f = readFiles();
  [gone?.desktopPath, gone?.mobilePath, gone?.detailPath].forEach((p) => { if (p) delete f[p]; });
  writeFiles(f);
  return { ok: true };
}
export function bannersPublicRpc() {
  const rows = readBanners().filter((b) => b.active).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((b) => ({ id: b.id, kind: b.kind, title: b.title, description: b.description, desktop_path: b.desktopPath, mobile_path: b.mobilePath || null, detail_path: b.detailPath || null, seconds: b.seconds, gap_hours: b.gapHours }));
  return { data: rows, error: null };
}
