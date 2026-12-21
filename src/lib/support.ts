/**
 * The support team's WhatsApp number (for example "01712345678"). Empty until the owner supplies
 * it: the support button then says so instead of opening a chat that goes nowhere.
 */
export const SUPPORT_WHATSAPP = "";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const GREETING = "আসসালামু আলাইকুম, প্রস্তুতি অ্যাপে আমার একটি সাহায্য দরকার।";

/** The WhatsApp chat link for a support number, or null when no number is set. */
export function whatsappLink(number: string): string | null {
  let digits = number.replace(/[০-৯]/g, (char) => String(BN_DIGITS.indexOf(char))).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = `88${digits}`;
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(GREETING)}` : null;
}
