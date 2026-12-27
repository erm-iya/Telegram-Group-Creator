// Clean deduplicated multilingual word list (fixed legacy typo "انگوز" -> "انگور" and duplicate "tangerine").
export const DEFAULT_RANDOM_WORDS: readonly string[] = [
  "سیب",
  "آلبالو",
  "cherry",
  "date",
  "خرما",
  "انگور",
  "grape",
  "honeydew",
  "kiwi",
  "lemon",
  "mango",
  "پرتقال",
  "orange",
  "انار",
  "quince",
  "tangerine",
  "نارنگی",
  "توت فرنگی",
  "watermelon",
];

export function pickRandomWords(
  count: number,
  pool: readonly string[] = DEFAULT_RANDOM_WORDS,
  rng: () => number = Math.random,
): string[] {
  if (count <= 0 || pool.length === 0) return [];
  const chosen: string[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    chosen.push(pool[idx]);
  }
  return chosen;
}
