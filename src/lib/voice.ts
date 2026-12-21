export type VoiceGender = "female" | "male";
export type VoiceLike = { name: string; lang: string; default?: boolean };

/** Plain speech text: Markdown marks, links and list bullets are dropped so they are never read aloud. */
export function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, "")
    .replace(/^\s*#{1,6}\s*/gm, "")
    .replace(/[*_`~>#|]/g, "")
    .replace(/\s*\n+\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Splits streamed text into finished sentences (ended by । . ? ! or a line break) and the unfinished rest,
 * so speech can start before the whole answer has arrived.
 */
export function takeSentences(buffer: string, flush = false): { ready: string[]; rest: string } {
  const ready: string[] = [];
  let start = 0;
  for (let i = 0; i < buffer.length; i++) {
    const ch = buffer[i] as string;
    const end = ch === "।" || ch === "?" || ch === "!" || ch === "\n" || (ch === "." && (buffer[i + 1] === " " || buffer[i + 1] === "\n"));
    if (end) {
      const piece = stripForSpeech(buffer.slice(start, i + 1));
      if (piece) ready.push(piece);
      start = i + 1;
    }
  }
  let rest = buffer.slice(start);
  if (flush) {
    const piece = stripForSpeech(rest);
    if (piece) ready.push(piece);
    rest = "";
  }
  return { ready, rest };
}

const FEMALE = /nabanita|tanishaa|female|woman|girl|\bf\b/i;
const MALE = /pradeep|bashkar|bhaskar|(^|[^a-z])male|\bman\b|boy/i;
export const isBengali = (voice: VoiceLike) => /^bn([-_]|$)/i.test(voice.lang) || /bengali|bangla|বাংলা/i.test(voice.name);

export function genderOf(voice: VoiceLike): VoiceGender | null {
  if (/female|woman/i.test(voice.name) || FEMALE.test(voice.name)) return "female";
  if (MALE.test(voice.name)) return "male";
  return null;
}

/** Best installed Bengali voice for the chosen gender; the pitch tweak covers devices with one voice only. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], gender: VoiceGender): { voice: T | null; pitch: number; rate: number; exact: boolean } {
  const bengali = voices.filter(isBengali);
  const exact = bengali.find((v) => genderOf(v) === gender);
  const base = gender === "female" ? { pitch: 1.12, rate: 1 } : { pitch: 0.72, rate: 0.95 };
  if (exact) return { voice: exact, pitch: 1, rate: 1, exact: true };
  const bd = bengali.find((v) => /bd|bangladesh|বাংলাদেশ/i.test(v.lang + v.name));
  return { voice: bd ?? bengali[0] ?? null, ...base, exact: false };
}
