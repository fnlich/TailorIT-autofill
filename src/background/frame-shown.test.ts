/*
 * 2026-12-10 (wave 2 F4; the owner's D2; background FX2, iCIMS FX11): the worker's frame/shown (background/frame-shown.ts),
 * a hidden frame's frame check judged in the pages around it. Through the real worker: a frame of ours that said hello
 * from this document is answered from every frame's reading of its frame elements (one function run in every frame,
 * with its arguments), walking up to the top frame; never for a frame that did not, an extension page, or past its
 * rate; and the walk itself (shownInTab) on its own.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FRAME_DEPTH_MAX, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_SHOWN_LIMIT, shownInTab,
  type FrameVerdicts } from './frame-shown';
import { contentSender, LEVER_URL, pageSender, startTestWorker } from './worker.testkit';

let logs: MockInstance;
beforeEach(() => {
  logs = vi.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => logs.mockRestore());

/** A frame of ours inside the top frame (its id 3), and one a level deeper (5: an IForm leaf in its portal). */
const FRAME = contentSender({ frameId: 3, documentId: 'doc-3' });
const LEAF = contentSender({ frameId: 5, documentId: 'doc-5' });
const ASK = { v: 1, type: 'frame/shown' } as const;

describe("frame/shown, through the worker (index.ts, frame-shown.ts)", () => {
  it("reads every frame's frame elements, with its arguments, and answers from the top frame's reading", async () => {
    const worker = await startTestWorker();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, FRAME);
    let verdicts: FrameVerdicts = [[3, true], [9, false]];
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: verdicts }, { frameId: 3, result: [] }];
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: true } });
    expect(worker.fakes.probes).toEqual([{ target: { tabId: 7, allFrames: true },
      args: [FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS] }]);
    verdicts = [[3, false]];
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: false } });
    // The top frame unread (Chrome refused it, or its answer is no reading): it cannot say.
    worker.fakes.everyFrameAnswer = () => [{ frameId: 3, result: [] }];
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: null } });
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: 'shown' }, { frameId: 0, result: [[3, 'yes']] }];
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: null } });
    worker.fakes.everyFrameAnswer = () => {
      throw new Error('Cannot access contents of the page.');
    };
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: null } });
  });

  it('walks a leaf up through its portal frame: shown only where both are', async () => {
    const worker = await startTestWorker();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, LEAF);
    let portal = true;
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: [[3, portal]] }, { frameId: 3, result: [[5, true]] },
      { frameId: 5, result: [] }];
    expect(await worker.deliver(ASK, LEAF)).toEqual({ ok: true, data: { shown: true } });
    portal = false;
    expect(await worker.deliver(ASK, LEAF)).toEqual({ ok: true, data: { shown: false } });
  });

  it('answers nothing for a frame that said no hello from this document, the top frame, or an extension page', async () => {
    const worker = await startTestWorker();
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: [[3, true]] }];
    expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: false, error: 'expired' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, FRAME);
    expect(await worker.deliver(ASK, contentSender({ frameId: 3, documentId: 'doc-other' })))
      .toEqual({ ok: false, error: 'expired' });
    expect(await worker.deliver(ASK, contentSender({ url: LEVER_URL }))).toEqual({ ok: true, data: { shown: null } });
    expect(await worker.deliver(ASK, pageSender())).toEqual({ ok: false, error: 'bad_sender' });
    expect(await worker.deliver({ ...ASK, frameId: 3 }, FRAME)).toEqual({ ok: false, error: 'bad_message' });
    expect(worker.fakes.probes).toEqual([]);
  });

  it(`holds a stream of asks past ${FRAME_SHOWN_LIMIT.count} a minute for a frame`, async () => {
    const worker = await startTestWorker();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, FRAME);
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: [[3, true]] }];
    for (let index = 0; index < FRAME_SHOWN_LIMIT.count; index += 1) {
      expect(await worker.deliver(ASK, FRAME)).toEqual({ ok: true, data: { shown: true } });
    }
    expect(await worker.deliver(ASK, FRAME)).toMatchObject({ ok: false, error: 'rate_limited' });
  });
});

describe('shownInTab: the walk from a frame up to the top frame', () => {
  const at = (frameId: number, verdicts: FrameVerdicts) => ({ frameId, verdicts });

  it('is shown where every frame element on the way is, not where one is not', () => {
    expect(shownInTab([at(0, [[3, true]])], 3)).toBe(true);
    expect(shownInTab([at(0, [[3, true]]), at(3, [[5, true]])], 5)).toBe(true);
    expect(shownInTab([at(0, [[3, false]]), at(3, [[5, true]])], 5)).toBe(false);
    expect(shownInTab([at(0, [[3, true]]), at(3, [[5, false]])], 5)).toBe(false);
    expect(shownInTab([], 0)).toBe(true);
  });

  it('cannot say where a frame on the way did not answer, two name the same frame, or the walk goes too deep', () => {
    expect(shownInTab([at(3, [[5, true]])], 5)).toBeNull();
    expect(shownInTab([at(0, [[3, true]]), at(4, [[3, true]])], 3)).toBeNull();
    expect(shownInTab([at(3, [[3, true]])], 3)).toBeNull();
    const chain = Array.from({ length: FRAME_DEPTH_MAX + 1 }, (_, index) => at(index, [[index + 1, true]]));
    expect(shownInTab(chain, FRAME_DEPTH_MAX + 1)).toBeNull();
    expect(shownInTab(chain, FRAME_DEPTH_MAX - 1)).toBe(true);
  });
});
