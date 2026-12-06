/*
 * Text matching for the engine's handlers (search.ts, answerer.ts): which of a list's option texts is the person's
 * answer. Words, not characters: "Univ. of California, Berkeley" is "University of California Berkeley", "B.S." is
 * "BS". Pure.
 */

const ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  ['univ', 'university'], ['u', 'university'], ['inst', 'institute'], ['tech', 'technology'], ['st', 'saint'],
  ['dept', 'department'], ['intl', 'international'], ['natl', 'national'], ['coll', 'college'],
  ['bs', 'bachelor'], ['ba', 'bachelor'], ['bsc', 'bachelor'], ['bachelors', 'bachelor'], ['bachelor', 'bachelor'],
  ['ms', 'master'], ['ma', 'master'], ['msc', 'master'], ['masters', 'master'], ['mba', 'master'],
  ['phd', 'doctorate'], ['doctor', 'doctorate'], ['doctoral', 'doctorate'],
  ['usa', 'united states'], ['us', 'united states'], ['uk', 'united kingdom'],
  ['inc', ''], ['llc', ''], ['ltd', ''], ['corp', ''], ['co', ''], ['the', ''], ['of', ''], ['and', ''], ['at', ''],
]);

/** Lower-case words with accents, punctuation and the common abbreviations normalized. */
export function words(text: string): string[] {
  const plain = text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/(\w)\.(\w)\./g, '$1$2').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (plain === '') return [];
  return plain.split(' ').flatMap((word) => {
    const expanded = ABBREVIATIONS.get(word);
    if (expanded === undefined) return [word];
    return expanded === '' ? [] : expanded.split(' ');
  });
}

/** How alike two texts are, 0 to 1: the share of words they hold in common (a word counts when one starts the other,
 *  at three letters or more), weighed against the longer text, with a bonus for the same text. */
export function similarity(a: string, b: string): number {
  const left = words(a);
  const right = words(b);
  if (left.length === 0 || right.length === 0) return 0;
  if (left.join(' ') === right.join(' ')) return 1;
  const used = new Set<number>();
  let common = 0;
  for (const word of left) {
    const index = right.findIndex((candidate, at) => !used.has(at) && (candidate === word
      || (word.length >= 3 && candidate.length >= 3 && (candidate.startsWith(word) || word.startsWith(candidate)))));
    if (index >= 0) {
      used.add(index);
      common += 1;
    }
  }
  return (2 * common) / (left.length + right.length);
}

/** The option text most like `answer`, at `threshold` or above (null: none is). Ties go to the shorter text. */
export function bestOption(answer: string, options: readonly string[], threshold = 0.6): string | null {
  let best: { text: string; score: number } | null = null;
  for (const option of options) {
    const score = similarity(answer, option);
    if (score < threshold) continue;
    if (best === null || score > best.score || (score === best.score && option.length < best.text.length)) {
      best = { text: option, score };
    }
  }
  return best?.text ?? null;
}
