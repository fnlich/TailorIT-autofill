/*
 * What the autofill engine's frames say on their port (`tia-engine`, engine/shims/runtime.js and engine/entries/content.js),
 * parsed before anything reads it: a page's frame is never trusted. Two kinds:
 * - `req`: one of the reference's background messages (Plasmo's sendToBackground), its name and body, answered `res`
 *   with the same id (bridge.ts);
 * - `event`: the driver's word about the frame (`ready`, `probe`, `support`) or its run (`started`, `progress`, `done`).
 * A run's snapshot holds labels and statuses only (the driver's snapshotOf): never a value.
 */
import { z } from 'zod';

/** The port's name, as engine/shims/runtime.js opens it. */
export const ENGINE_PORT = 'tia-engine';

/** The public file the worker injects (wxt.config.ts publishes engine/dist/content.js under it). */
export const ENGINE_FILE = 'engine.js';

const Label = z.string().max(300);

export const EngineProbeSchema = z.object({
  site: z.string().max(80).nullable(),
  top: z.boolean(),
  fills: z.boolean(),
  url: z.string().max(4096),
  running: z.boolean(),
});
export type EngineProbe = z.infer<typeof EngineProbeSchema>;

export const EngineSnapshotSchema = z.object({
  fields: z.array(z.object({ label: Label, required: z.boolean() })).max(500),
  filled: z.array(Label).max(1000),
  missing: z.array(Label).max(1000),
  current: Label.nullable(),
  sections: z.array(z.object({
    type: z.string().max(40),
    label: Label,
    rows: z.array(z.object({ title: Label, status: z.string().max(20) })).max(100),
  })).max(20),
});
export type EngineSnapshot = z.infer<typeof EngineSnapshotSchema>;

export const ENGINE_OUTCOMES = ['done', 'cancelled', 'failed', 'not-supported', 'busy'] as const;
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

/** What the worker tells a frame's driver (engine/entries/content.js). */
export type EngineCommand =
  | { kind: 'cmd'; cmd: 'probe'; ref: number }
  | { kind: 'cmd'; cmd: 'support'; ref: number; urls: string[] }
  | { kind: 'cmd'; cmd: 'start'; runId: string; resumeInfo?: Record<string, unknown> | null; disableUploadResume?: boolean;
    coverLetter?: Record<string, unknown> | null; jobId?: string; autofillInfo?: unknown }
  | { kind: 'cmd'; cmd: 'cancel'; runId?: string }
  | { kind: 'cmd'; cmd: 'skip'; runId?: string };
