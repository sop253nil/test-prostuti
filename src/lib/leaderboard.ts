export type Entry = { id: string; name: string; streak: number; me?: boolean; photo?: string | null; sample?: boolean };

/** Highest streak first; equal streaks keep their order, so the list never reshuffles between renders. */
export const rank = (entries: readonly Entry[]): (Entry & { place: number })[] =>
  entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.streak - a.entry.streak || a.index - b.index)
    .map(({ entry }, i) => ({ ...entry, place: i + 1 }));

/** Podium order on screen: 2nd, 1st, 3rd; a missing place is null. */
export const podium = (ranked: readonly (Entry & { place: number })[]) =>
  ([2, 1, 3] as const).map((place) => ({ place, entry: ranked[place - 1] ?? null }));

/** Progress towards a 7-day streak goal, 0 to 100. */
export const goalPercent = (streak: number, goal = 7) => Math.min(100, Math.round((streak / goal) * 100));

/** Names used only for the clearly labelled sample list, until the database shares real rankings. */
const SAMPLE_NAMES = [
  "Arifa Sultana", "Tanvir Hasan", "Sumaiya Akter", "Rakib Hossain", "Nusrat Jahan", "Farhan Islam", "Mim Akter", "Sakib Ahmed", "Tahmina Khatun", "Imran Hossain",
  "Jannatul Ferdous", "Mehedi Hasan", "Rifa Tabassum", "Abid Rahman", "Sharmin Sultana", "Naim Uddin", "Fahmida Yasmin", "Samin Yasar", "Lamia Rahman", "Anik Das",
  "Priya Sarkar", "Shuvro Chowdhury", "Tasnim Zara", "Roni Mojumder", "Iffat Ara", "Sajib Mondal", "Nabila Karim", "Mahin Alam", "Sadia Islam", "Wasim Akram",
] as const;

const mulberry = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** `count` sample students, picked and given streaks from a seed (the day), so the list is stable within a day and varies across days. */
export function sampleStudents(seedKey: string, count = 14): Entry[] {
  const random = mulberry(hash(seedKey));
  const pool: string[] = [...SAMPLE_NAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = pool[i] as string; pool[i] = pool[j] as string; pool[j] = tmp;
  }
  return pool.slice(0, count).map((name, i) => ({ id: `sample-${i}`, name, streak: 1 + Math.floor(random() * random() * 30) + Math.floor(random() * 4), sample: true }));
}

/** At most `limit` rows with the signed-in student always included (their real streak decides the place). */
export function withMe(others: readonly Entry[], me: Entry, limit = 15): Entry[] {
  const rest = others.filter((entry) => entry.id !== me.id);
  const kept = rank(rest).slice(0, limit - 1);
  return [...kept, me];
}
