import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isWhatsappUrl, toEnDigits } from "@/lib/admin";

/** What the owner set in the admin panel (empty strings when not set). Readable by everyone, so the homepage footer can use it. */
export type SiteContact = { whatsappUrl: string; address: string; email: string; phone: string };
export const EMPTY_CONTACT: SiteContact = { whatsappUrl: "", address: "", email: "", phone: "" };

type Rpc = { rpc: (name: string) => Promise<{ data: unknown; error: unknown }> };
export async function fetchSiteContact(): Promise<SiteContact> {
  const { data, error } = await (supabase as unknown as Rpc).rpc("site_contact");
  if (error || !data || typeof data !== "object") return EMPTY_CONTACT;
  const d = data as Record<string, unknown>;
  const text = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  return { whatsappUrl: text("support_whatsapp"), address: text("footer_address"), email: text("footer_email"), phone: text("footer_phone") };
}
export const siteContactQuery = queryOptions({ queryKey: ["site-contact"], queryFn: fetchSiteContact, staleTime: 60000 });

const GREETING = "আসসালামু আলাইকুম, প্রস্তুতি অ্যাপে আমার একটি সাহায্য দরকার।";
/** The saved WhatsApp URL; chat links (wa.me, api.whatsapp.com/send) also get a ready greeting. */
export function supportLink(url: string): string | null {
  if (!isWhatsappUrl(url)) return null;
  const u = new URL(url);
  const chat = u.hostname === "wa.me" || (u.hostname.endsWith("whatsapp.com") && u.pathname.startsWith("/send"));
  if (chat && !u.searchParams.has("text")) u.searchParams.set("text", GREETING);
  return u.toString();
}
/** Phone as a tel: number. */
export const telHref = (phone: string) => `tel:${toEnDigits(phone).replace(/[^\d+]/g, "")}`;
