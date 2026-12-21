import { useLang } from "@/lib/prefs";
import dict from "./dict.json";

/** English for the settings pages, from the owner's reference; text without an entry stays Bengali. */
const WORDS: Record<string, string> = {
  ...dict,
  "ফিরে যাও": "Go back",
  "বেছে নাও": "Choose",
  "বন্ধ করো": "Close",
  "দেখাও": "show",
  "এই নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে": "This number already has an account",
  "সংরক্ষণ করা যায়নি, আবার চেষ্টা করো": "Could not save, please try again",
  "সংরক্ষিত হয়েছে — এখন থেকে নতুন নম্বর দিয়ে লগ ইন করবে": "Saved — log in with the new number from now on",
  "Google বা Apple দিয়ে খোলা অ্যাকাউন্টে মোবাইল নম্বর লাগে না": "Accounts opened with Google or Apple do not need a mobile number",
  "তুমি Google বা Apple দিয়ে লগ ইন করো, তাই এই অ্যাকাউন্টে আলাদা পাসওয়ার্ড নেই।": "You log in with Google or Apple, so this account has no separate password.",
  "বর্তমান পাসওয়ার্ড ঠিক নয়": "The current password is not correct",
  "এই পাসওয়ার্ডটি সহজে অনুমান করা যায়, অন্য একটি দাও": "This password is too easy to guess, choose another",
  "পাসওয়ার্ড বদলানো যায়নি, আবার চেষ্টা করো": "Could not change the password, please try again",
  "সেটিংস সংরক্ষণ করা যায়নি": "Could not save the setting",
  "অ্যাকাউন্ট মুছে ফেলা যায়নি, আবার চেষ্টা করো": "Could not delete the account, please try again",
  "অ্যাকাউন্ট মুছে ফেলা হয়েছে": "Account deleted",
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function useT() {
  const lang = useLang();
  return {
    lang,
    t: (text: string) => (lang === "en" ? (WORDS[text] ?? text) : text),
    num: (value: number | string) =>
      lang === "en" ? String(value) : String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit),
  };
}
