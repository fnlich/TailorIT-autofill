/*
 * A step the autofill engine filled (engine/README.md "Steps of a run"; content/orchestrator.ts engineFillStep): the
 * reference's site filler wrote the page, so the run's rows for the step are what the page shows now, whoever gave
 * it. Each field a person can answer (shown, enabled) is a row: filled when the page shows an answer in it, else
 * flagged when required (the person's to answer) and skipped when not. An answer the worker says was the AI's guess
 * (engine/poll's `guesses`, by the field's label) is marked so, as the run's own guesses are: the agent counts them,
 * and the review marks them "AI guess". The Submit and Next checks read the page again themselves (required-left.ts),
 * so a row here never decides whether a required field is answered. Pure over a scan; no value is read beyond whether
 * one shows.
 */
import { sectionKey } from '../core/text/keys';
import type { FillResult } from '../core/types/fill';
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
