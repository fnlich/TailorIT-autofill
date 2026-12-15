/*
 * A step the autofill engine filled (engine/README.md "Steps of a run"; content/orchestrator.ts engineFillStep): the
 * reference's site filler wrote the page, so the run's rows for the step are what the page shows now, whoever gave
 * it. Each field a person can answer (shown, enabled) is a row: filled when the page shows an answer in it, else
 * flagged when required (the person's to answer) and skipped when not. An answer the worker says was the AI's guess
 * (engine/poll's `guesses`, by the field's label) is marked so, as the run's own guesses are: the agent counts them,
 * and the review marks them "AI guess". The Submit and Next checks read the page again themselves (required-left.ts),
 * so a row here never decides whether a required field is answered. Pure over a scan; no value is read beyond whether
 * one shows.
 * Those rows are the run's own (its checks, its re-reading of what the person filled). What its report shows is the
 * reference's own list (engineViewRows: shared/engine-rows.ts), the filler's progress as engine/poll carries it, each
 * listed label linked to the scanned field it names so the row keeps that field's key and what the page shows of it.
 */
import { sectionKey } from '../core/text/keys';
import type { FillResult } from '../core/types/fill';
import type { EngineProgress } from '../messaging/schemas';
import { engineRows, type EngineRows } from '../shared/engine-rows';
import type { ScanResult } from '../dom/types';
import { ANSWERABLE, emptyNow } from './required-left';

/** At most this many rows a step reports (the report's own cap). */
const MAX_ROWS = 500;

/** A label as the worker's guesses and the scan compare it: lower case, words only, no "required" mark. */
export function labelWords(label: string): string {
  return label.toLowerCase().replace(/\brequired\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** The rows of a step the engine filled, from its fresh scan (module header). */
export function engineStepRows(scanned: ScanResult, guesses: readonly string[]): FillResult[] {
  const guessed = new Set(guesses.map(labelWords).filter((words) => words !== ''));
  const rows: FillResult[] = [];
  for (const field of scanned.fields) {
    if (rows.length >= MAX_ROWS) break;
    if (!ANSWERABLE.has(field.visibility) || field.disabled || field.readOnly) continue;
    const filled = !emptyNow(field.current);
    const guess = filled && guessed.has(labelWords(field.label));
    rows.push({
      key: field.key,
      label: field.label.slice(0, 300),
      kind: field.kind,
      category: 'unknown',
      section: sectionKey(field.section),
      required: field.required,
      status: filled ? 'filled' : field.required ? 'flagged' : 'skipped',
      provenance: filled ? (guess ? 'llm-answer' : 'profile') : null,
      matcherStage: 'not-applicable',
      confidence: filled ? 1 : 0,
      reason: filled ? (guess ? 'ai-guess' : 'ok') : 'no-profile-value',
      wrote: filled,
      verification: 'not-checked',
      needsUserAction: !filled && field.required,
    });
  }
  return rows;
}

/** 2026-12-14 (the owner's AHEAD report, Lever: a question of one box, "AHEAD will consider ... will be
 *  disregarded✱" over "I Acknowledge", ticked, an empty circle in the list): the question each lone box holds as help
 *  text (the Lever and Ashby adapters' descriptionFor), by the box's key: the label a filler lists that box under,
 *  where the scan names it by its own words. */
export function engineQuestionsOf(scanned: ScanResult): ReadonlyMap<string, string> {
  const questions = new Map<string, string>();
  for (const field of scanned.fields) {
    if (field.kind === 'checkbox' && field.description.trim() !== '') questions.set(field.key, field.description);
  }
  return questions;
}

/** The report's rows of a step the engine fills or filled (module header): the filler's progress as the reference's
 *  panel listed it, each listed label linked to the run's row for the field it names (`rows`: the step's own, from its
 *  scan; none while the filler still fills): the row of that label, else (2026-12-14) the one whose label or lone box's
 *  question (`questions`: engineQuestionsOf) starts with it (namedBy). */
export function engineViewRows(progress: EngineProgress, rows: readonly FillResult[], options: { live: boolean;
  stopped?: boolean; guesses?: readonly string[]; questions?: ReadonlyMap<string, string> }): EngineRows {
  const byWords = new Map<string, FillResult[]>();
  for (const row of rows) {
    const words = labelWords(row.label);
    if (words === '') continue;
    const held = byWords.get(words);
    if (held === undefined) byWords.set(words, [row]);
    else held.push(row);
  }
  const questions = options.questions ?? new Map<string, string>();
  return engineRows({ progress, live: options.live, ...(options.stopped === true ? { stopped: true } : {}),
    guesses: options.guesses ?? [],
    link: (label, taken) => {
      const words = labelWords(label);
      const cut = label.length >= LISTED_LABEL_MAX;
      const row = byWords.get(words)?.find((candidate) => !taken.has(candidate.key))
        ?? namedBy(words, cut, rows, taken, (candidate) => labelWords(candidate.label))
        ?? namedBy(words, cut, rows, taken, (candidate) => labelWords(questions.get(candidate.key) ?? ''), true)
        // A field one of those took first, by its own label: read again under this label (engineRows `shared`).
        ?? byWords.get(words)?.[0];
      return row === undefined ? null : { key: row.key, kind: row.kind, section: row.section, row };
    } });
}

/** At least this many words a listed label has before it may name a field by its start (namedBy). */
const PREFIX_WORDS_MIN = 4;
/** The length the engine cuts a listed label to (engine/src/entries/content.ts progressOf: 300). */
const LISTED_LABEL_MAX = 300;

/**
 * 2026-12-14: the one field not yet linked whose words (`wordsOf`: its label's, or its lone box's question's) start with
 * a listed label's, at a word's end, or anywhere where the engine cut the listed label (`cut`: AHEAD's 348-character
 * question listed as its first 300, "… religion, or oth"); its question's words whole too (`whole`). The owner's Paxos
 * report: Ashby's filler lists a question under its title's first line ("… confirming candidate location."), the scan
 * under the whole title ("… Do you understand and consent to this process?"). Never a short label ("Phone" is not
 * "Phone number"), nor one several start with.
 */
function namedBy(words: string, cut: boolean, rows: readonly FillResult[], taken: ReadonlySet<string>,
  wordsOf: (row: FillResult) => string, whole = false): FillResult | undefined {
  if (words.split(' ').length < PREFIX_WORDS_MIN) return undefined;
  const found = rows.filter((row) => {
    if (taken.has(row.key)) return false;
    const own = wordsOf(row);
    return own !== '' && ((whole && own === words) || own.startsWith(`${words} `) || (cut && own.startsWith(words)));
  });
  return found.length === 1 ? found[0] : undefined;
}
