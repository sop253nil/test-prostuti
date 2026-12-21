/** Dashboard pages other than the home page, in sidebar order. */
export const SECTIONS = [
  { slug: "leaderboard", label: "লিডারবোর্ড", note: "স্ট্রিক অনুযায়ী সেরা শিক্ষার্থীদের তালিকা।" },
  { slug: "daily-task", label: "ডেইলি টাস্ক", note: "প্রতিদিনের পড়ার লক্ষ্য ও টাস্ক এখানে দেখা যাবে।" },
  { slug: "community", label: "কমিউনিটি", note: "সহপাঠীদের সাথে আলোচনা, প্রশ্ন-উত্তর ও একসাথে শেখার জায়গা।" },
  { slug: "challenge", label: "চ্যালেঞ্জ রুম", note: "বন্ধুদের সাথে প্রতিযোগিতায় নিজেকে যাচাই করো।" },
  { slug: "subjects", label: "বিষয়সমূহ", note: "তোমার লেভেলের সব বিষয় ও অধ্যায় এখানে সাজানো থাকবে।" },
  { slug: "resources", label: "শিক্ষা উপকরণ", note: "বুলেট পয়েন্টস ও রিভিশন নোট এখানে থাকবে।" },
  { slug: "oneshot", label: "ওয়ান শট বই", note: "পুরো বিষয় এক বইয়ে — পরীক্ষার আগে দ্রুত রিভিশনের জন্য।" },
  { slug: "start-exam", label: "পরীক্ষা শুরু", note: "বিষয় ও অধ্যায় বেছে নিয়ে এখান থেকে পরীক্ষা দিতে পারবে।" },
  { slug: "exam-history", label: "পরীক্ষার ইতিহাস", note: "আগে দেওয়া সব পরীক্ষার তালিকা এখানে দেখা যাবে।" },
  { slug: "results", label: "ফলাফল", note: "প্রতিটি পরীক্ষার নম্বর ও ফলাফল এখানে পাওয়া যাবে।" },
  { slug: "answer-sheets", label: "উত্তরপত্র", note: "তোমার উত্তর ও সঠিক উত্তর মিলিয়ে দেখার জায়গা।" },
  { slug: "performance", label: "পারফরম্যান্স", note: "কোন বিষয়ে তুমি এগিয়ে আর কোথায় আরও অনুশীলন দরকার, তা এখানে দেখা যাবে।" },
  { slug: "referral", label: "রেফারেল", note: "বন্ধুদের আমন্ত্রণ জানাও, একসাথে পড়ো।" },
  { slug: "subscription", label: "সাবস্ক্রিপশন", note: "তোমার প্যাকেজ ও পেমেন্টের তথ্য এখানে দেখা যাবে।" },
] as const;

export const PROFILE_SECTION = { slug: "profile", label: "প্রোফাইল", note: "" } as const;

/** Opened by tapping the balance on the profile page; not a menu entry. */
export const BALANCE_SECTION = { slug: "balance", label: "অ্যাকাউন্ট ব্যালেন্স", note: "তোমার ব্যালেন্স দেখো ও উইথড্র রিকোয়েস্ট পাঠাও।" } as const;

/** Opened by the profile page's button only; it is not a menu entry. */
export const MORE_SECTION = { slug: "more", label: "আরও দেখুন", note: "এখানে আরও নতুন সুবিধা যোগ হবে।" } as const;

/** Pages opened from the More page's rows, at /dashboard/more/<slug>. */
export const MORE_PAGES = [
  { slug: "personal", label: "ব্যক্তিগত তথ্য" },
  { slug: "settings", label: "অ্যাপ সেটিংস" },
  { slug: "support", label: "সাপোর্ট" },
  { slug: "terms", label: "নীতিমালা" },
  { slug: "privacy", label: "গোপনীয়তা" },
] as const;
export type MorePageSlug = (typeof MORE_PAGES)[number]["slug"];
export const findMorePage = (slug: string) => MORE_PAGES.find((page) => page.slug === slug);

export type SectionSlug = (typeof SECTIONS)[number]["slug"];

export const findSection = (slug: string) =>
  [PROFILE_SECTION, MORE_SECTION, BALANCE_SECTION].find((section) => section.slug === slug) ?? SECTIONS.find((section) => section.slug === slug);
