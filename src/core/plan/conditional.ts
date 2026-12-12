/*
 * Conditional follow-ups (the Phase 7a review): a question whose label opens with "If you answered…", "If you
 * selected…", "If yes", "If no" or "If so" asks for something only when the question before it was answered that way
 * ("If yes, please mention your CloudFactory email"; 27 such questions in 14 of the capture's 120 Workable forms). The
 * planner drafts or guesses one only once the answer above, as written now (what the page shows, or what this plan
 * writes into it), is the one it follows: what it asks may not apply before, and an answer there would say something
 * the person did not; until then it is left (conditional-question). 2026-12-11 (the owner: "if send the request at a
 * once, maybe able to say `If so, describe it`"; "write all answer without human as possible"): once it applies, an
 * optional one is answered as a required one is; where TailorIT's AI is asked the answer above, the follow-up is asked
 * in the same round, under its own words and the question it follows (followUpLabel), and written only once that
 * answer is in and is the one it follows. The question before is the nearest earlier field of the same section that
 * is no follow-up itself. Labels are page text: nothing here reads a profile value.
 */
import { sectionKey } from '../text/keys';
import type { FieldSpec } from '../types/field';
import type { WriteValue } from '../types/intent';

/** What a follow-up waits for: the answer above being yes, no, an option's words, or something it does not say. */
export type Condition = { kind: 'yes' } | { kind: 'no' } | { kind: 'words'; words: string } | { kind: 'unknown' };

/** A label that opens as a follow-up does. */
const LEAD = /^\s*if\s+(?:you\s+(?:answered|selected|chose|picked|checked|said|replied|responded)|yes|no|so)\b/i;
/** "If yes", "If so", "If no". */
const BARE = /^\s*if\s+(yes|so|no)\b/i;
/** "If you answered (\"yes\"|no) ...". */
const SAID = /^\s*if\s+you\s+\w+\s+["“'‘]?\s*(yes|no)\b/i;
/** "If you answered \"I am represented by an external agency\" ...". */
const QUOTED = /^\s*if\s+you\s+\w+\s+["“'‘]([^"”'’]{1,120})["”'’]/i;
/** "If you selected Other, please specify". */
const UNQUOTED = /^\s*if\s+you\s+(?:answered|selected|chose|picked)\s+(.{1,60}?)\s*(?:[,.:;(]|\b(?:to|above|in|for|on|please)\b|$)/i;

/** The words of a label or an answer, compared: lower case, letters and digits, single spaces. */
function wordsOf(text: string): string {
  return text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** What a question waits for, or null when it is no follow-up. */
export function conditionOf(label: string): Condition | null {
  if (!LEAD.test(label)) return null;
  const bare = BARE.exec(label)?.[1]?.toLowerCase();
  if (bare !== undefined) return bare === 'no' ? { kind: 'no' } : { kind: 'yes' };
  const said = SAID.exec(label)?.[1]?.toLowerCase();
  if (said !== undefined) return said === 'no' ? { kind: 'no' } : { kind: 'yes' };
  const words = wordsOf(QUOTED.exec(label)?.[1] ?? UNQUOTED.exec(label)?.[1] ?? '');
  return words === '' ? { kind: 'unknown' } : { kind: 'words', words };
}

/** The question a follow-up follows: the nearest earlier field of its section that is no follow-up itself. */
export function antecedentOf(spec: FieldSpec, specs: readonly FieldSpec[]): FieldSpec | null {
  const section = sectionKey(spec.section);
  let found: FieldSpec | null = null;
  for (const other of specs) {
    if (other.domOrder >= spec.domOrder || sectionKey(other.section) !== section) continue;
    if (conditionOf(other.label) !== null || other.kind === 'file') continue;
    if (found === null || other.domOrder > found.domOrder) found = other;
  }
  return found;
}

/** The answer a field holds, as words: what this plan writes into it, else what the page shows; null for none. */
export function answerWords(spec: FieldSpec, written: WriteValue | undefined): string[] | null {
  if (written !== undefined) {
    switch (written.kind) {
      case 'text':
        return [written.text];
      case 'option':
        return [written.cleanLabel];
      case 'options':
        return written.cleanLabels;
      case 'check':
        return ['yes'];
      default:
        return null;
    }
  }
  const current = spec.current;
  if (current.kind === 'text') return current.text.trim() === '' ? null : [current.text];
  if (current.kind === 'selected') return current.labels.length === 0 ? null : current.labels;
  if (current.kind === 'checked') return [current.checked ? 'yes' : 'no'];
  return null;
}

/** jr6 RULES (JV-6, fixtures jr6-sikich-step3: "If yes, do the terms of the agreement restrict you from working at
 *  Sikich?" after a non-compete question answered No): whether the answer above is the explicit opposite of what the
 *  follow-up waits for (a No to an "If yes", a Yes to an "If no"); never for a follow-up that waits for an option's
 *  words, nor for an answer that says both or neither. */
export function conditionOpposed(condition: Condition, answer: readonly string[] | null): boolean {
  if (condition.kind !== 'yes' && condition.kind !== 'no') return false;
  const opposite: Condition = condition.kind === 'yes' ? { kind: 'no' } : { kind: 'yes' };
  return conditionHolds(opposite, answer) && !conditionHolds(condition, answer);
}

/** jr6 RULES (JV-6): an option that says the question does not apply, as wordsOf reads it. */
const NOT_APPLICABLE_OPTION = /^(?:not\s+applicable|n\s*a|does\s+not\s+apply|none)$/;

/** jr6 RULES (JV-6): the place, among a list's option labels, of its one "Not Applicable" ("N/A", "Does not apply",
 *  "None"); null when it has none, or several. */
export function notApplicableOption(labels: readonly string[]): number | null {
  const found = labels.flatMap((label, at) => (NOT_APPLICABLE_OPTION.test(wordsOf(label)) ? [at] : []));
  return found.length === 1 ? found[0]! : null;
}

/** How much of the question above a follow-up's question names, in code points. */
const ABOVE_MAX = 300;

/** 2026-12-11 (the owner: "if send the request at a once, maybe able to say `If so, describe it`"): a follow-up's
 *  question as TailorIT's AI is asked it: its own words first, then the question it follows ("If so, describe it (this
 *  follows the question: "Have you owned a production incident?")"), never the answer given there. Page text only. */
export function followUpLabel(label: string, above: string): string {
  const question = above.replace(/\s+/g, ' ').trim();
  if (question === '') return label;
  const points = [...question];
  const named = points.length > ABOVE_MAX ? `${points.slice(0, ABOVE_MAX).join('').trimEnd()}…` : question;
  return `${label.trim()} (this follows the question: "${named}")`;
}

/** Whether an answer is the one a follow-up waits for. */
export function conditionHolds(condition: Condition, answer: readonly string[] | null): boolean {
  if (answer === null || answer.length === 0) return false;
  const said = answer.map(wordsOf).filter((words) => words !== '');
  switch (condition.kind) {
    case 'yes':
      return said.some((words) => /^(?:yes|y|true)\b/.test(words));
    case 'no':
      return said.some((words) => /^(?:no|n|false)\b/.test(words));
    case 'words':
      return said.some((words) => words === condition.words || words.includes(condition.words)
        || (words.length >= 3 && condition.words.includes(words)));
    default:
      return false;
  }
}
