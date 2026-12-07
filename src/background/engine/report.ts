/*
 * An engine run's progress as the review panel's frame report (shared/report.ts), so the side panel and the page's
 * panel show the reference's fills in the extension's own UI, listed as the reference's panel listed them
 * (shared/engine-rows.ts). The engine's snapshot (wire.ts) holds the labels the filler listed (`fields`), filled and
 * missed, the one it is on, and its education and employment rows with their fields; a report holds labels and
 * statuses alone, never a value. Pure.
 */
import type { Platform } from '../../core/enums';
import { engineRows } from '../../shared/engine-rows';
import { FrameReportSchema, type FrameReport } from '../../shared/report';
import type { EngineSnapshot } from './wire';

/** How the report's run stands: filling (a live report), at rest after it (review), or stopped. */
export type EngineReportStatus = 'fill-step' | 'review' | 'stopped';

/** The report of one engine frame's run now. `live`: a report mid-fill, whose unanswered rows are still pending. The
 *  rows are the reference's own list (shared/engine-rows.ts): its Required and Optional fields, its education and
 *  employment rows as the panel's entries. */
export function engineReport(input: { runId: string; frameId: number; platform: Platform; snapshot: EngineSnapshot;
  status: EngineReportStatus; now: number; passes?: number }): FrameReport {
  const live = input.status === 'fill-step';
  const { rows, pending, current } = engineRows({ progress: input.snapshot, live, stopped: input.status === 'stopped',
    section: 'Application' });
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
