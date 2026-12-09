/*
 * The reference filler's own progress, as the engine's driver reads it off the filler (engine/src/entries/content.ts
 * snapshotOf) and as engine/poll hands it to a content run (messaging/schemas.ts EnginePollAnswerSchema). Its own module,
 * zod alone, so the worker's engine wire (background/engine/wire.ts, which wxt.config.ts reads) parses the same without
 * the messages' build-time constants.
 */
import { z } from 'zod';

const Text = (max: number) => z.string().max(max);

/** The reference filler's own progress (its progress tracker's fieldStatus, as engine/src/entries/content.ts snapshotOf
 *  reads it; background/engine/wire.ts parses the same off the engine's port): the fields it lists, each with whether
 *  it is required (its Required and Optional lists), those it filled and missed, the one it is on, and its education
 *  and employment sections' rows, each row's fields with their status. Labels and statuses only, never a value. */
export const EngineProgressSchema = z.object({
  fields: z.array(z.object({ label: Text(300), required: z.boolean() })).max(500),
  filled: z.array(Text(300)).max(1000),
  missing: z.array(Text(300)).max(1000),
  current: Text(300).nullable(),
  sections: z.array(z.object({
    type: z.string().max(40),
    label: Text(300),
    rows: z.array(z.object({
      index: z.number().int().min(0).max(999).optional(),
      title: Text(300),
      status: z.string().max(20),
      fields: z.array(z.object({ label: Text(300), status: z.string().max(20), required: z.boolean().optional() }))
        .max(60).optional(),
    })).max(100),
  })).max(20),
});
export type EngineProgress = z.infer<typeof EngineProgressSchema>;
