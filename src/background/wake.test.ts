/*
 * 2026-12-09 (D2; the owner: "... including background tabs and unfocused windows"): the worker's time/wake, a hidden
 * document's wait timed by the worker's own timers (background/wake.ts): answered once its time passed on them, never
 * sooner, and never longer than WAKE_MAX_MS; and the message carries a number alone.
 */
import { describe, expect, it } from 'vitest';
import { ContentMessageSchema } from '../messaging/schemas';
import { manualTimers } from './timers';
import { createWake, WAKE_MAX_MS } from './wake';
import { contentSender, startTestWorker } from './worker.testkit';

/** Whether `promise` settled by now: its value, or 'pending'. */
async function now(promise: Promise<unknown>): Promise<unknown> {
  let said: unknown = 'pending';
  void promise.then((value) => {
    said = value;
  });
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  return said;
}

describe("the worker's wake for a hidden document's wait", () => {
  it('answers once its time passed on the worker\'s timers, never sooner', async () => {
    const timers = manualTimers();
    const wake = createWake(timers);
    const woken = wake.answer({ v: 1, type: 'time/wake', ms: 1_500 });
    timers.advance(1_499);
    expect(await now(woken)).toBe('pending');
    timers.advance(1);
    expect(await now(woken)).toEqual({ ok: true, data: {} });
    const at = wake.answer({ v: 1, type: 'time/wake', ms: 0 });
    timers.advance(0);
    expect(await now(at)).toEqual({ ok: true, data: {} });
  });

  it(`waits ${WAKE_MAX_MS} ms at most`, async () => {
    const timers = manualTimers();
    const woken = createWake(timers).answer({ v: 1, type: 'time/wake', ms: 10 * WAKE_MAX_MS });
    timers.advance(WAKE_MAX_MS);
    expect(await now(woken)).toEqual({ ok: true, data: {} });
  });

  it('takes a whole number of milliseconds from 0 to 30 s, and nothing else', () => {
    expect(ContentMessageSchema.safeParse({ v: 1, type: 'time/wake', ms: 250 }).success).toBe(true);
    for (const ms of [-1, 30_001, 2.5, '250']) {
      expect(ContentMessageSchema.safeParse({ v: 1, type: 'time/wake', ms }).success, String(ms)).toBe(false);
    }
    expect(ContentMessageSchema.safeParse({ v: 1, type: 'time/wake', ms: 250, url: 'https://x' }).success).toBe(false);
  });

  // 2026-12-10 (wave 2 F4): the worker answers it (background/index.ts), ungated.
  it("is answered by the worker on its own timers, from any content frame, before the start-up's storage read", async () => {
    let release: () => void = () => undefined;
    const worker = await startTestWorker({ awaitStartUp: false, before: (fakes) => {
      release = fakes.holdAccessLevel();
    } });
    expect(worker.state.storageAccess).toBe('pending');
    const woken = worker.deliver({ v: 1, type: 'time/wake', ms: 2_000 }, contentSender({ frameId: 3 }));
    worker.timers.advance(1_999);
    expect(await now(woken)).toBe('pending');
    worker.timers.advance(1);
    expect(await now(woken)).toEqual({ ok: true, data: {} });
    expect(worker.state.storageAccess).toBe('pending');
    release();
    expect(await worker.deliver({ v: 1, type: 'time/wake', ms: WAKE_MAX_MS + 1 }, contentSender()))
      .toEqual({ ok: false, error: 'bad_message' });
  });
});
