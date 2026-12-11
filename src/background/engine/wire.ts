/*
 * What the autofill engine's frames say on their port (`tia-engine`, engine/src/platform/runtime.ts and engine/src/entries/content.ts),
 * parsed before anything reads it: a page's frame is never trusted. Two kinds:
 * - `req`: one of the reference's background messages (Plasmo's sendToBackground), its name and body, answered `res`
 *   with the same id (bridge.ts);
 * - `event`: the driver's word about the frame (`ready`, `probe`, `support`, `enter`) or its run (`started`, `progress`,
 *   `done`), a fill its filler began itself (`self-start`), and (2026-12-10, S2-01) the success rule the page after a
 *   Submit matched (`confirm`).
 * A run's snapshot holds labels and statuses only (the driver's snapshotOf): never a value.
 */
import { z } from 'zod';
import { EngineProgressSchema, type EngineProgress } from '../../shared/engine-progress';

/** The port's name, as engine/src/platform/runtime.ts opens it. */
export const ENGINE_PORT = 'tia-engine';

/** The public file the worker injects (wxt.config.ts publishes engine/dist/content.js under it). */
export const ENGINE_FILE = 'engine.js';

export const EngineProbeSchema = z.object({
  site: z.string().max(80).nullable(),
  top: z.boolean(),
  fills: z.boolean(),
  url: z.string().max(4096),
  running: z.boolean(),
  /** 2026-12-10 (the audit's review, B-6): the frame's filler goes on by itself on a new page (a native questionnaire's
   *  saved continuation): the only kind whose next document the worker gives the driver unasked (service.ts
   *  pageLoaded). Absent: it does not. */
  continues: z.boolean().optional(),
});
export type EngineProbe = z.infer<typeof EngineProbeSchema>;

/** The filler's progress: messaging/schemas.ts EngineProgressSchema, which engine/poll hands a content run as it is. */
export const EngineSnapshotSchema = EngineProgressSchema;
export type EngineSnapshot = EngineProgress;

/** 2026-12-06 (the owner: "Apply is not working on comeet"): what the top frame's driver did when asked to open the
 *  application (engine/src/entries/content.ts enter): whether it pressed the site's own control, and whether the
 *  application shows now. */
export const EngineEnterSchema = z.object({ pressed: z.boolean(), open: z.boolean() });
export type EngineEnter = z.infer<typeof EngineEnterSchema>;

/** 2026-12-10 (wave 2): 'moved', the filler ended its own fill, nobody asking (its own check of the page: Workday's
 *  step check once the page shows another step; engine/src/driver/fill-end.ts), apart from 'cancelled' (a stop asked). */
export const ENGINE_OUTCOMES = ['done', 'cancelled', 'moved', 'failed', 'not-supported', 'busy'] as const;
export type EngineOutcome = (typeof ENGINE_OUTCOMES)[number];

export const EngineDoneSchema = z.object({
  outcome: z.enum(ENGINE_OUTCOMES),
  result: z.unknown().optional(),
  detail: z.string().max(300).optional(),
  snapshot: EngineSnapshotSchema,
});
export type EngineDone = z.infer<typeof EngineDoneSchema>;

/** 2026-12-10 (the audit's S2-01): what the driver answers `confirm` with (engine/src/driver/confirm.ts): the id of the
 *  site's success rule that matched the page, or null; nothing else of the page. */
export const EngineConfirmSchema = z.strictObject({ ruleId: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).nullable() });
export type EngineConfirm = z.infer<typeof EngineConfirmSchema>;

const RunId = z.string().min(1).max(64);
const Ref = z.number().int().nonnegative();

const EngineEventSchema = z.discriminatedUnion('event', [
  z.object({ kind: z.literal('event'), event: z.literal('ready'), data: EngineProbeSchema }),
  z.object({ kind: z.literal('event'), event: z.literal('probe'), ref: Ref, data: EngineProbeSchema }),
  z.object({ kind: z.literal('event'), event: z.literal('support'), ref: Ref, data: z.array(z.boolean()).max(200) }),
  z.object({ kind: z.literal('event'), event: z.literal('enter'), ref: Ref, data: EngineEnterSchema }),
  z.object({ kind: z.literal('event'), event: z.literal('started'), runId: RunId, data: EngineProbeSchema }),
  z.object({ kind: z.literal('event'), event: z.literal('progress'), runId: RunId, data: EngineSnapshotSchema }),
  z.object({ kind: z.literal('event'), event: z.literal('done'), runId: RunId, data: EngineDoneSchema }),
  // 2026-12-10 (the audit's S3-02): the filler began a fill of its own while the driver ran none (its next page after
  // the person's Next: engine/src/driver/self-fill.ts); the worker answers `adopt` with the same ref.
  z.object({ kind: z.literal('event'), event: z.literal('self-start'), ref: Ref, data: EngineProbeSchema }),
  // 2026-12-10 (the audit's S2-01): the page after a Submit, read for the site's success rules (`confirm`): the id of the
  // rule that matched, or null.
  z.object({ kind: z.literal('event'), event: z.literal('confirm'), ref: Ref, data: EngineConfirmSchema }),
]);

// Two levels: `kind` tells a request from an event, `event` the events apart (one discriminator may not repeat a value).
export const EngineMessageSchema = z.union([
  z.object({ kind: z.literal('req'), id: z.number().int().nonnegative(), name: z.string().min(1).max(100),
    body: z.unknown().optional() }),
  EngineEventSchema,
]);
export type EngineMessage = z.infer<typeof EngineMessageSchema>;

/** What a driver's run starts with (`start`, and `adopt` for a fill its filler began itself): the run's id, and what the
 *  reference's stores put on the filler before a run. */
export interface EngineRunStart {
  runId: string;
  resumeInfo?: Record<string, unknown> | null;
  disableUploadResume?: boolean;
  coverLetter?: Record<string, unknown> | null;
  jobId?: string;
  autofillInfo?: unknown;
  applicationKey?: string;
}

/** What the worker tells a frame's driver (engine/src/entries/content.ts). 2026-12-10 (the audit's S3-02): `adopt`
 *  answers a `self-start` (null runId: refused), and `wake` makes the frame's filler now, as the reference made it at
 *  the page's load, so a continuation it saved on the page before restores itself. */
export type EngineCommand =
  | { kind: 'cmd'; cmd: 'probe'; ref: number }
  | { kind: 'cmd'; cmd: 'support'; ref: number; urls: string[] }
  | { kind: 'cmd'; cmd: 'enter'; ref: number }
  | ({ kind: 'cmd'; cmd: 'start' } & EngineRunStart)
  | ({ kind: 'cmd'; cmd: 'adopt'; ref: number } & (EngineRunStart | { runId: null }))
  | { kind: 'cmd'; cmd: 'wake' }
  // 2026-12-10 (the audit's S2-01): read the document as the page after a Submit armed on `site` at `armedHref`.
  | { kind: 'cmd'; cmd: 'confirm'; ref: number; site: string; armedHref: string }
  | { kind: 'cmd'; cmd: 'cancel'; runId?: string }
  | { kind: 'cmd'; cmd: 'skip'; runId?: string };
