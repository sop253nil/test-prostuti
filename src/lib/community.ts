import { bn } from "@/lib/study";

export const MAX_MESSAGE = 1000;

export type ChatMessage = { id: string; userId: string; author: string; body: string; at: string; pending?: boolean };

/** Colour slot 0–4 for a student's avatar, stable per account. */
export const hueOf = (id: string) => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;

export const initialOf = (name: string) => [...name.trim()][0] ?? "প";

/** Name shown next to a message: the profile name, or a neutral label when the student hides their name. */
export const authorName = (name: string | null | undefined, hidden: boolean) => (hidden ? "শিক্ষার্থী" : name?.trim() || "শিক্ষার্থী");

export function clock(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const part = h < 4 ? "রাত" : h < 12 ? "সকাল" : h < 16 ? "দুপুর" : h < 18 ? "বিকেল" : h < 20 ? "সন্ধ্যা" : "রাত";
  return `${bn(String(h % 12 || 12))}:${bn(String(d.getMinutes()).padStart(2, "0"))} ${part}`;
}

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayOf(d) === dayOf(now)) return "আজ";
  if (dayOf(d) === dayOf(yesterday)) return "গতকাল";
  return `${bn(d.getDate())} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? "" : ` ${bn(d.getFullYear())}`}`;
}

export type Block =
  | { kind: "day"; key: string; label: string }
  | { kind: "msg"; key: string; message: ChatMessage; first: boolean; last: boolean };

/** Day separators plus first/last flags so a run of messages from one student reads as one group. */
export function arrange(messages: ChatMessage[], now = new Date()): Block[] {
  const out: Block[] = [];
  messages.forEach((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || dayOf(new Date(prev.at)) !== dayOf(new Date(m.at));
    if (newDay) out.push({ kind: "day", key: `d${m.id}`, label: dayLabel(m.at, now) });
    const joinsPrev = !!prev && !newDay && prev.userId === m.userId && +new Date(m.at) - +new Date(prev.at) < 5 * 60_000;
    const nextNewDay = !!next && dayOf(new Date(next.at)) !== dayOf(new Date(m.at));
    const joinsNext = !!next && !nextNewDay && next.userId === m.userId && +new Date(next.at) - +new Date(m.at) < 5 * 60_000;
    out.push({ kind: "msg", key: m.id, message: m, first: !joinsPrev, last: !joinsNext });
  });
  return out;
}

export const EMOJI = ["😀", "😄", "😁", "😂", "🥹", "😊", "😍", "🤩", "😎", "🤔", "😅", "😭", "🙏", "👍", "👏", "🙌", "💪", "🔥", "✨", "🎉", "📚", "✏️", "💡", "✅", "❤️", "💯", "🏆", "⭐", "🎯", "☕", "😴", "🤝"];

export const QUICK = [
  "কেউ কি এই প্রশ্নটা বুঝিয়ে দিতে পারবে?",
  "আজকের পড়া শেষ! তোমরা কতদূর?",
  "অনেক ধন্যবাদ, এখন বুঝেছি 🙏",
  "চলো আজ একসাথে একটা মডেল টেস্ট দিই।",
  "সবাইকে পরীক্ষার জন্য শুভকামনা! 💪",
];

export const RULES = [
  "সবার সাথে ভদ্র ও সম্মানজনক ভাষায় কথা বলো।",
  "পড়াশোনা নিয়ে প্রশ্ন, উত্তর ও পরামর্শ শেয়ার করো।",
  "ব্যক্তিগত তথ্য (ফোন নম্বর, ঠিকানা, পাসওয়ার্ড) কখনো লিখো না।",
  "গালাগালি, বিজ্ঞাপন ও বিরক্তিকর বার্তা দিও না।",
  "নিজের পাঠানো বার্তা তুমি নিজেই মুছে ফেলতে পারবে।",
];
