/*
 * What the autofill engine's frames say on their port (`tia-engine`, engine/src/platform/runtime.ts and engine/src/entries/content.ts),
 * parsed before anything reads it: a page's frame is never trusted. Two kinds:
 * - `req`: one of the reference's background messages (Plasmo's sendToBackground), its name and body, answered `res`
 *   with the same id (bridge.ts);
 * - `event`: the driver's word about the frame (`ready`, `probe`, `support`, `enter`) or its run (`started`, `progress`,
 *   `done`).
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
]);

// Two levels: `kind` tells a request from an event, `event` the events apart (one discriminator may not repeat a value).
export const EngineMessageSchema = z.union([
  z.object({ kind: z.literal('req'), id: z.number().int().nonnegative(), name: z.string().min(1).max(100),
    body: z.unknown().optional() }),
  EngineEventSchema,
]);
export type EngineMessage = z.infer<typeof EngineMessageSchema>;

/** What the worker tells a frame's driver (engine/src/entries/content.ts). */
export type EngineCommand =
  | { kind: 'cmd'; cmd: 'probe'; ref: number }
  | { kind: 'cmd'; cmd: 'support'; ref: number; urls: string[] }
  | { kind: 'cmd'; cmd: 'enter'; ref: number }
  | { kind: 'cmd'; cmd: 'start'; runId: string; resumeInfo?: Record<string, unknown> | null; disableUploadResume?: boolean;
    coverLetter?: Record<string, unknown> | null; jobId?: string; autofillInfo?: unknown; applicationKey?: string }
  | { kind: 'cmd'; cmd: 'cancel'; runId?: string }
  | { kind: 'cmd'; cmd: 'skip'; runId?: string };
