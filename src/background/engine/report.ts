/*
 * An engine run's progress as the review panel's frame report (shared/report.ts), so the side panel and the page's
 * panel show the reference's fills in the extension's own UI. The engine's snapshot (wire.ts) holds the labels the
 * filler planned (`fields`), filled and missed, the one it is on, and its education and employment rows; a report holds
 * labels and statuses alone, never a value. Pure.
 */
import type { Platform } from '../../core/enums';
import { FrameReportSchema, type FrameReport } from '../../shared/report';
import type { EngineSnapshot } from './wire';

type Row = FrameReport['fields'][number];

/** How the report's run stands: filling (a live report), at rest after it (review), or stopped. */
export type EngineReportStatus = 'fill-step' | 'review' | 'stopped';

const slug = (label: string) => label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80)
  || 'field';

function row(key: string, label: string, required: boolean, state: 'filled' | 'missing' | 'pending' | 'skipped',
  section: string): Row {
  const filled = state === 'filled';
  return {
    key,
    label: label.slice(0, 300) || 'Field',
    kind: 'text',
    category: 'freeText.other',
    section: section.slice(0, 200),
    required,
    status: filled ? 'filled' : state === 'missing' ? 'flagged' : 'skipped',
    provenance: filled ? 'profile' : null,
    matcherStage: 'not-applicable',
    confidence: filled ? 1 : 0,
    reason: filled ? 'ok' : state === 'skipped' ? 'user-stopped' : 'no-profile-value',
    wrote: filled,
    verification: 'not-checked',
    needsUserAction: state === 'missing' && required,
  };
}

/** The report of one engine frame's run now. `live`: a report mid-fill, whose unanswered rows are still pending. */
export function engineReport(input: { runId: string; frameId: number; platform: Platform; snapshot: EngineSnapshot;
  status: EngineReportStatus; now: number; passes?: number }): FrameReport {
  const { snapshot } = input;
  const live = input.status === 'fill-step';
  const filled = new Set(snapshot.filled);
  const missing = new Set(snapshot.missing);
  const rows: Row[] = [];
  const keys = new Set<string>();
  const keyOf = (label: string) => {
    const base = `engine|${slug(label)}`;
    let key = base;
    for (let n = 1; keys.has(key); n += 1) key = `${base}|${n}`;
    keys.add(key);
    return key;
  };
  const listed = new Set<string>();
  const stateOf = (label: string): 'filled' | 'missing' | 'pending' | 'skipped' =>
    filled.has(label) ? 'filled' : missing.has(label) ? 'missing' : live ? 'pending'
      : input.status === 'stopped' ? 'skipped' : 'missing';
  let current: string | null = null;
  const pending: string[] = [];
  for (const field of snapshot.fields) {
    if (listed.has(field.label) || rows.length >= 450) continue;
    listed.add(field.label);
    const state = stateOf(field.label);
    const key = keyOf(field.label);
    if (state === 'pending') pending.push(key);
    if (snapshot.current === field.label) current = key;
    rows.push(row(key, field.label, field.required, state, 'Application'));
  }
  for (const label of [...snapshot.filled, ...snapshot.missing]) {
    if (listed.has(label) || rows.length >= 450) continue;
    listed.add(label);
    rows.push(row(keyOf(label), label, false, stateOf(label), 'Application'));
  }
  for (const section of snapshot.sections) {
    section.rows.forEach((sectionRow, index) => {
      if (rows.length >= 500) return;
      const label = `${section.label || section.type} ${index + 1}${sectionRow.title ? `: ${sectionRow.title}` : ''}`;
      const state = sectionRow.status === 'filled' ? 'filled' : sectionRow.status === 'pending' && live ? 'pending'
        : sectionRow.status === 'skipped' ? 'skipped' : 'missing';
      const key = keyOf(label);
      if (state === 'pending') pending.push(key);
      rows.push(row(key, label, false, state, section.label || section.type));
    });
  }
  const report: FrameReport = {
    v: 1,
    runId: input.runId,
    frameId: input.frameId,
    platform: input.platform,
    adapter: input.platform,
    mode: 'fill',
    status: input.status,
    pauseReason: null,
    fields: rows,
    ...(live ? { filling: { current, pending: pending.slice(0, 500) } } : {}),
    notices: [],
    counters: { passes: input.passes ?? 1, hiddenControlsIgnored: 0, deferredFields: 0 },
    updatedAt: input.now,
  };
  return FrameReportSchema.parse(report);
}
