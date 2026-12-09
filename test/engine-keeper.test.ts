/*
 * The frame's one site filler (engine/src/driver/keeper.ts). 2026-12-08, the owner: "In UltiPro, when it is entered to 2nd
 * step(after 1st step), autofill is re-applied for all ... 1st step and 2nd step is on 1 page". The driver made a filler
 * anew whenever the frame's address changed, and UltiPro's own `href="#"` links add a `#` to it, so the second step's
 * filler forgot the first run (UltiPro's hasCompletedRegularFillRun): it uploaded the resume again and refilled all.
 */
import { describe, expect, it } from 'vitest';

interface Keeper {
  get(): object | null;
  forRun(application: string | undefined, href: string, busy: boolean): object | null;
  current(): object | null;
}

/** A page script the tools' typecheck does not read. */
const KEEPER = '../engine/src/driver/keeper.ts';

async function keeper(fills = true): Promise<{ keeper: Keeper; made: () => number }> {
  const { createKeeper } = await import(/* @vite-ignore */ KEEPER) as { createKeeper(make: () => object | null): Keeper };
  let count = 0;
  const made = createKeeper(() => {
    if (!fills) return null;
    count += 1;
    return { id: count };
  });
  return { keeper: made, made: () => count };
}

const APPLY = 'https://recruiting.ultipro.com/acme/JobBoard/board-1/OpportunityApply?opportunityId=job-1';

describe("the engine's filler of a frame", () => {
  it('keeps the filler of an application when its address gains a fragment', async () => {
    const { keeper: kept, made } = await keeper();
    const first = kept.forRun('ultipro:acme:job-1', APPLY, false);
    expect(kept.forRun('ultipro:acme:job-1', `${APPLY}#`, false)).toBe(first);
    expect(made()).toBe(1);
  });

  it('keeps it by the address without its fragment when the run names no application', async () => {
    const { keeper: kept } = await keeper();
    const first = kept.forRun(undefined, APPLY, false);
    expect(kept.forRun(undefined, `${APPLY}#`, false)).toBe(first);
    expect(kept.forRun('', `${APPLY}#section`, false)).toBe(first);
  });

  it('makes a new filler for another application, never while a run goes on', async () => {
    const { keeper: kept, made } = await keeper();
    const first = kept.forRun('ultipro:acme:job-1', APPLY, false);
    expect(kept.forRun('ultipro:acme:job-2', APPLY.replace('job-1', 'job-2'), true)).toBe(first);
    const second = kept.forRun('ultipro:acme:job-2', APPLY.replace('job-1', 'job-2'), false);
    expect(second).not.toBe(first);
    expect(made()).toBe(2);
    expect(kept.current()).toBe(second);
  });

  it("adopts the filler the reference's own getter made before any run, and that getter never replaces it", async () => {
    const { keeper: kept, made } = await keeper();
    const early = kept.get();
    expect(kept.forRun('ultipro:acme:job-1', APPLY, false)).toBe(early);
    expect(kept.get()).toBe(early);
    expect(made()).toBe(1);
  });

  it('makes none where no filler owns the frame', async () => {
    const { keeper: kept, made } = await keeper(false);
    expect(kept.forRun('site:x', 'https://example.com/apply', false)).toBeNull();
    expect(kept.get()).toBeNull();
    expect(made()).toBe(0);
  });
});
