/*
 * TailorIT (engine/README.md "Changes since v4.0", 2026-12-16; the owner: "You should use skills and soft skills in
 * resume. Currently there is some skills that is not mentioned on skills on my resume on workday. Double check it and
 * fix it", "You don't need to write 30 all. you should use only skills in resume"): whether a skill a page shows (a
 * search's result, a chosen pill) is one the resume names, so a filler picks no other skill and keeps none. Never a
 * part of another ("SQL" is not "Microsoft SQL Server", "Project Management" not "Agile Project Management"), never a
 * near spelling: the same words, case, spaces and marks aside (a symbol is kept: "C", "C++" and "C#" differ), or the
 * same name with a note in brackets ("Python (Programming Language)" is Python), or a name with its own abbreviation
 * ("Amazon Web Services (AWS)" is AWS, and Amazon Web Services). Plain data: no page is read here.
 */

/** Workday's mark on a skill it suggested from the resume it read ("Python (Suggested)"). */
const SUGGESTED = /\s*\(suggested\)\s*$/i;
/** A name and the note in brackets at its end ("Amazon Web Services (AWS)"). */
const NOTED = /^(.+?)\s*\(([^()]+)\)$/;

/** Text as compared: lower case, spaces as one, Workday's "(Suggested)" left out, and text a page doubles
 *  ("PythonPython", "Python Python") once. */
function wordsOf(text: unknown): string {
  const words = String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase().replace(SUGGESTED, "");
  for (const gap of ["", " "]) {
    const size = (words.length - gap.length) / 2;
    if (size >= 2 && Number.isInteger(size) && words.slice(size, size + gap.length) === gap && words.slice(0, size) === words.slice(size + gap.length)) {
      return words.slice(0, size).replace(SUGGESTED, "");
    }
  }
  return words;
}

/** A skill's key: its letters, digits and the symbols a skill is told by (+, #, .), a closing full stop aside. */
function keyOf(words: string): string {
  return words.replace(/[^a-z0-9+#.]/g, "").replace(/\.+$/, "");
}

interface SkillParts {
  /** The whole name's key. */
  whole: string;
  /** Before a closing note in brackets, and that note: keys and words ("" without one). */
  base: string;
  note: string;
  baseWords: string;
  noteWords: string;
}

function partsOf(text: unknown): SkillParts {
  const words = wordsOf(text);
  const noted = NOTED.exec(words);
  return {
    whole: keyOf(words),
    base: noted ? keyOf(noted[1]) : "",
    note: noted ? keyOf(noted[2]) : "",
    baseWords: noted ? noted[1] : "",
    noteWords: noted ? noted[2] : ""
  };
}

/** Whether `short` (one word, 2 to 8 letters) abbreviates `long`: its letters in order in `long`'s, the first first. */
function abbreviates(short: string, long: string): boolean {
  const letters = short.replace(/[^a-z0-9]/g, "");
  const full = long.replace(/[^a-z0-9]/g, "");
  if (/\s/.test(short.trim()) || letters.length < 2 || letters.length > 8 || letters.length >= full.length || letters[0] !== full[0]) return false;
  let found = 0;
  for (const char of full) if (char === letters[found]) found += 1;
  return found >= letters.length;
}

/** Whether a name and its note are each other's abbreviation ("Amazon Web Services (AWS)", "AWS (Amazon Web Services)"). */
const abbreviated = (parts: SkillParts) => !!parts.note && (abbreviates(parts.noteWords, parts.baseWords) || abbreviates(parts.baseWords, parts.noteWords));

/** Whether `shown` (a page's result or pill) is the resume's skill `skill`. */
export function isSameSkill(shown: unknown, skill: unknown): boolean {
  const page = partsOf(shown);
  const resume = partsOf(skill);
  if (!page.whole || !resume.whole) return false;
  if (page.whole === resume.whole) return true;
  if (page.base && (page.base === resume.whole || page.base === resume.base)) return true;
  if (resume.base && resume.base === page.whole) return true;
  if (abbreviated(page) && page.note === resume.whole) return true;
  return abbreviated(resume) && resume.note === page.whole;
}

/** The result among `options` (elements, read by their text) that is the resume's `skill`: one of the same name first,
 *  else one isSameSkill takes; null when none is. */
export function pickSameSkillOption<T extends { textContent?: string | null }>(skill: unknown, options: readonly T[]): T | null {
  const wanted = partsOf(skill).whole;
  if (!wanted) return null;
  return options.find(option => partsOf(option?.textContent).whole === wanted) ?? options.find(option => isSameSkill(option?.textContent, skill)) ?? null;
}
