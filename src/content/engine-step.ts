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

/** The report's rows of a step the engine fills or filled (module header): the filler's progress as the reference's
 *  panel listed it, each listed label linked to the run's row for the field it names (`rows`: the step's own, from its
 *  scan; none while the filler still fills). */
export function engineViewRows(progress: EngineProgress, rows: readonly FillResult[], options: { live: boolean;
  stopped?: boolean; guesses?: readonly string[] }): EngineRows {
  const byWords = new Map<string, FillResult[]>();
  for (const row of rows) {
    const words = labelWords(row.label);
    if (words === '') continue;
    const held = byWords.get(words);
    if (held === undefined) byWords.set(words, [row]);
    else held.push(row);
  }
  return engineRows({ progress, live: options.live, ...(options.stopped === true ? { stopped: true } : {}),
    guesses: options.guesses ?? [],
    link: (label, taken) => {
      const row = byWords.get(labelWords(label))?.find((candidate) => !taken.has(candidate.key));
      return row === undefined ? null : { key: row.key, kind: row.kind, section: row.section, row };
    } });
}
