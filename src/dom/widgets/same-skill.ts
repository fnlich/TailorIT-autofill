/*
 * 2026-12-17 (the owner: "these are skills on my resume, and skills filled on workday / Find the issue and fix it as
 * well": Workday's skills box held "Java (Programming Language)" and, added after every other skill, "Java" again):
 * whether a chip or a search's result is the same skill as a value, as the autofill engine reads one
 * (engine/src/fill/methods/same-skill.ts isSameSkill, which the engine's own build keeps apart from this one; the two
 * agree): the same words, case, spaces and marks aside (a symbol is kept: "C", "C++" and "C#" differ); or the same name
 * with a note in brackets ("Java (Programming Language)" and "Jenkins (Software)" are Java and Jenkins); or a name
 * with its own abbreviation ("Simple Object Access Protocol (SOAP)" is SOAP, and Simple Object Access Protocol).
 * Workday's "(Suggested)" mark is no part of a name. Never a part of another ("SQL" is not "Microsoft SQL Server") nor
 * a near spelling. Plain text: nothing here reads a page, logs or sends a value.
 */

/** Workday's mark on a skill it suggested from the resume it read ("Python (Suggested)"). */
const SUGGESTED = /\s*\(suggested\)\s*$/i;
/** A name and the note in brackets at its end ("Amazon Web Services (AWS)"). */
const NOTED = /^(.+?)\s*\(([^()]+)\)$/;

/** Text as compared: lower case, spaces as one, Workday's "(Suggested)" left out. */
const wordsOf = (text: string): string => text.replace(/\s+/g, ' ').trim().toLowerCase().replace(SUGGESTED, '');

/** A skill's key: its letters, digits and the symbols a skill is told by (+, #, .), a closing full stop aside. */
const keyOf = (words: string): string => words.replace(/[^\p{L}\p{N}+#.]/gu, '').replace(/\.+$/, '');

interface SkillParts {
  whole: string;
  /** Before a closing note in brackets, and that note: keys and words ('' without one). */
  base: string;
  note: string;
  baseWords: string;
  noteWords: string;
}

function partsOf(text: string): SkillParts {
  const words = wordsOf(text);
  const noted = NOTED.exec(words);
  return { whole: keyOf(words), base: noted ? keyOf(noted[1]!) : '', note: noted ? keyOf(noted[2]!) : '',
    baseWords: noted ? noted[1]! : '', noteWords: noted ? noted[2]! : '' };
}

/** Whether `short` (one word, 2 to 8 letters) abbreviates `long`: its letters in order in `long`'s, the first first. */
function abbreviates(short: string, long: string): boolean {
  const letters = short.replace(/[^\p{L}\p{N}]/gu, '');
  const full = long.replace(/[^\p{L}\p{N}]/gu, '');
  if (/\s/.test(short.trim()) || letters.length < 2 || letters.length > 8 || letters.length >= full.length
    || letters[0] !== full[0]) return false;
  let found = 0;
  for (const char of full) if (char === letters[found]) found += 1;
  return found >= letters.length;
}

/** Whether a name and its note are each other's abbreviation ("Amazon Web Services (AWS)"). */
const abbreviated = (parts: SkillParts): boolean => parts.note !== ''
  && (abbreviates(parts.noteWords, parts.baseWords) || abbreviates(parts.baseWords, parts.noteWords));

/** Whether `shown` (a chip's or a result's words) is the skill `value`. */
export function isSameSkill(shown: string, value: string): boolean {
  const page = partsOf(shown);
  const wanted = partsOf(value);
  if (page.whole === '' || wanted.whole === '') return false;
  if (page.whole === wanted.whole) return true;
  if (page.base !== '' && (page.base === wanted.whole || page.base === wanted.base)) return true;
  if (wanted.base !== '' && wanted.base === page.whole) return true;
  if (abbreviated(page) && page.note === wanted.whole) return true;
  return abbreviated(wanted) && wanted.note === page.whole;
}
