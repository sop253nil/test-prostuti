import type { AdminSite, SiteSettings } from "../../src/lib/admin";
const KEY = "prostuti-demo-site";
export const readSite = (): SiteSettings => { try { return { whatsappUrl: "", address: "", email: "", phone: "", ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SiteSettings>) }; } catch { return { whatsappUrl: "", address: "", email: "", phone: "" }; } };
export const writeSite = (s: SiteSettings) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* demo only */ } };
export const siteRpc = () => { const s = readSite(); return { data: { support_whatsapp: s.whatsappUrl, footer_address: s.address, footer_email: s.email, footer_phone: s.phone }, error: null }; };
export const adminSiteGet = (): AdminSite => ({ ok: true, settings: readSite() });
