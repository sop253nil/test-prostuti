import { LEVELS } from "@/lib/account";

export type LevelItem = { value: string; label: string; group: string; description: string; sort: number; active: boolean };
export type SubjectItem = { id: string; levelValue: string; name: string; group: string; sort: number; bookUrl: string; /** 0 = not set by the admin */ topicCount: number };

/** Levels in display order, gathered under their group headings (in the order the groups first appear). */
export function groupLevels<T extends { group: string }>(levels: readonly T[]): { group: string; items: T[] }[] {
  const out: { group: string; items: T[] }[] = [];
  for (const level of levels) {
    let bucket = out.find((entry) => entry.group === level.group);
    if (!bucket) out.push((bucket = { group: level.group, items: [] }));
    bucket.items.push(level);
  }
  return out;
}

/** Same grouping for a level's subjects; subjects without a group come first. */
export function groupSubjects<T extends { group: string }>(subjects: readonly T[]): { group: string; items: T[] }[] {
  return groupLevels(subjects).sort((a, b) => Number(Boolean(a.group)) - Number(Boolean(b.group)));
}

/** Shown until the database list arrives, and kept if it cannot be read. */
export const FALLBACK_LEVELS: LevelItem[] = LEVELS.map((level, index) => ({
  value: level.value,
  label: level.label,
  group: index < 5 ? "স্কুল" : "মাধ্যমিক ও উচ্চ মাধ্যমিক",
  description: "",
  sort: (index + 1) * 10,
  active: true,
}));
