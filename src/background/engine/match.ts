/*
 * Text matching for the engine's handlers (search.ts, answerer.ts): which of a list's option texts is the person's
 * answer. Words, not characters: "Univ. of California, Berkeley" is "University of California Berkeley", "B.S." is
 * "BS". A place (a site's city search: a filler's `field_type` "location") reads a US state's or a Canadian
 * province's code as its name ("Austin, TX, US" is "Austin, Texas, United States"), and an answer that names the city
 * alone takes the one option of that city. Pure.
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

/** US states' and Canadian provinces' postal codes, read as their names in a place (bestPlace). */
const REGION_CODES: ReadonlyMap<string, string> = new Map(Object.entries({
  al: 'alabama', ak: 'alaska', az: 'arizona', ar: 'arkansas', ca: 'california', co: 'colorado', ct: 'connecticut',
  de: 'delaware', dc: 'district columbia', fl: 'florida', ga: 'georgia', hi: 'hawaii', id: 'idaho', il: 'illinois',
  in: 'indiana', ia: 'iowa', ks: 'kansas', ky: 'kentucky', la: 'louisiana', me: 'maine', md: 'maryland',
  ma: 'massachusetts', mi: 'michigan', mn: 'minnesota', ms: 'mississippi', mo: 'missouri', mt: 'montana',
  ne: 'nebraska', nv: 'nevada', nh: 'new hampshire', nj: 'new jersey', nm: 'new mexico', ny: 'new york',
  nc: 'north carolina', nd: 'north dakota', oh: 'ohio', ok: 'oklahoma', or: 'oregon', pa: 'pennsylvania',
  ri: 'rhode island', sc: 'south carolina', sd: 'south dakota', tn: 'tennessee', tx: 'texas', ut: 'utah',
  vt: 'vermont', va: 'virginia', wa: 'washington', wv: 'west virginia', wi: 'wisconsin', wy: 'wyoming',
  pr: 'puerto rico', ab: 'alberta', bc: 'british columbia', mb: 'manitoba', nb: 'new brunswick',
  nl: 'newfoundland labrador', ns: 'nova scotia', on: 'ontario', pe: 'prince edward island', qc: 'quebec',
  sk: 'saskatchewan', nt: 'northwest territories', nu: 'nunavut', yt: 'yukon',
}));
/** The words a place drops: the country is read as named, and a few words carry nothing. */
const PLACE_ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  ['usa', 'united states'], ['us', 'united states'], ['uk', 'united kingdom'], ['st', 'saint'], ['ft', 'fort'],
  ['mt', 'mount'], ['the', ''], ['of', ''], ['and', ''],
]);

/** Lower-case words with accents, punctuation and the common abbreviations normalized. */
export function words(text: string): string[] {
  return wordsOf(text, ABBREVIATIONS);
}

/** A place's words: as words(), with a two-letter state or province code read as its name. */
export function placeWords(text: string): string[] {
  return wordsOf(text, PLACE_ABBREVIATIONS, REGION_CODES);
}

function wordsOf(text: string, abbreviations: ReadonlyMap<string, string>,
  regions?: ReadonlyMap<string, string>): string[] {
  const plain = text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/(\w)\.(\w)\./g, '$1$2').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (plain === '') return [];
  return plain.split(' ').flatMap((word) => {
    const region = regions?.get(word);
    if (region !== undefined) return region.split(' ');
    const expanded = abbreviations.get(word);
    if (expanded === undefined) return [word];
    return expanded === '' ? [] : expanded.split(' ');
  });
}

/** How alike two texts are, 0 to 1: the share of words they hold in common (a word counts when one starts the other,
 *  at three letters or more), weighed against the longer text, with a bonus for the same text. */
export function similarity(a: string, b: string, read: (text: string) => string[] = words): number {
  const left = read(a);
  const right = read(b);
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

/** The option that is the person's place (module header), at `threshold` or above; else, when the answer names a
 *  city (its part before the first comma), the one option of that city whose region and country, where both name
 *  them, are the answer's. Null: none is, or two are alike. */
export function bestPlace(answer: string, options: readonly string[], threshold = 0.6): string | null {
  // A postal code in the answer (Zoho Recruit's city search answers one place per code) narrows to the places naming it.
  const codes = answer.match(/\d{4,}/g) ?? [];
  const coded = codes.length === 0 ? [] : options.filter((option) => codes.every((code) => option.includes(code)));
  if (coded.length > 0 && coded.length < options.length) return bestPlace(answer, coded, threshold);
  let best: { text: string; score: number } | null = null;
  let tied = false;
  for (const option of options) {
    const score = similarity(answer, option, placeWords);
    if (score < threshold) continue;
    if (best === null || score > best.score) {
      best = { text: option, score };
      tied = false;
    } else if (score === best.score && placeWords(option).join(' ') !== placeWords(best.text).join(' ')) tied = true;
  }
  if (best !== null && !tied) return best.text;
  const parts = (text: string) => text.split(',').map((part) => placeWords(part).join(' ')).filter((part) => part !== '');
  const [city, ...rest] = parts(answer);
  if (city === undefined) return null;
  const same = options.filter((option) => {
    const [optionCity, ...optionRest] = parts(option);
    if (optionCity !== city) return false;
    // Each further part of the answer (its region, its country) is in the option where the option names as many.
    return rest.every((part, at) => optionRest[at] === undefined || optionRest.includes(part));
  });
  return same.length === 1 ? same[0]! : null;
}

/** The degree levels words() reads ("B.S." and "Bachelor's" are bachelor, "MBA" master, "Ph.D." doctorate). */
const DEGREE_LEVELS = ['associate', 'bachelor', 'master', 'doctorate'] as const;

function degreeLevelOf(text: string): string | null {
  const levels = new Set(words(text).filter((word) => (DEGREE_LEVELS as readonly string[]).includes(word)));
  return levels.size === 1 ? [...levels][0]! : null;
}

/** A degree's type where its text names one (B.S. and "of Science" are science, B.A. and "of Arts" arts). */
function degreeTypeOf(text: string): string | null {
  const plain = text.toLowerCase();
  if (/\b[bm]\.?\s?f\.?\s?a\b|fine arts/.test(plain)) return 'fine-arts';
  if (/\b[bm]\.?\s?eng\b|of engineering/.test(plain)) return 'engineering';
  if (/\b[bm]\.?\s?b\.?\s?a\b|business administration/.test(plain)) return 'business';
  if (/\b[bm]\.?\s?s\.?\s?c?\b|of science\b/.test(plain)) return 'science';
  if (/\b[bm]\.?\s?a\b|of arts\b/.test(plain)) return 'arts';
  return null;
}

/** The option that is the person's degree, among the options of no other level and no other type: the one most like
 *  the answer (bestOption); else, where the list names degree levels ("Bachelor's degree or equivalent", Kula's), the
 *  one option of the answer's level most like it. Null: none is, or two of that level are alike. Never "Bachelor of
 *  Arts" for a "B.S.", nor a master's for a bachelor's. */
export function bestDegree(answer: string, options: readonly string[], threshold = 0.6): string | null {
  const level = degreeLevelOf(answer);
  const type = degreeTypeOf(answer);
  const fits = options.filter((option) => {
    const optionLevel = degreeLevelOf(option);
    const optionType = degreeTypeOf(option);
    return (level === null || optionLevel === null || optionLevel === level)
      && (type === null || optionType === null || optionType === type);
  });
  const best = bestOption(answer, fits, threshold);
  if (best !== null) return best;
  if (level === null) return null;
  const same = fits.filter((option) => degreeLevelOf(option) === level);
  if (same.length <= 1) return same[0] ?? null;
  const scored = same.map((option) => ({ option, score: similarity(answer, option) }))
    .sort((a, b) => b.score - a.score);
  return scored[0]!.score > scored[1]!.score ? scored[0]!.option : null;
}
