import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deadline, every, monotonicNow, startDeadline, yieldToPage,
  // 2026-12-09 (D2)
  FRAME_HIDDEN_MS, frameOrTimer, hiddenNow, setWakeSource, WAKE_MAX_MS,
} from './time';

describe("the content side's timers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fires a deadline once, after its time', () => {
    const fired = vi.fn();
    startDeadline(100, fired);
    vi.advanceTimersByTime(99);
    expect(fired).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.advanceTimersByTime(1000);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('never fires a deadline that was cancelled, or whose signal aborted', () => {
    const fired = vi.fn();
    const cancel = startDeadline(100, fired);
    cancel();
    cancel();
    const controller = new AbortController();
    startDeadline(100, fired, controller.signal);
    controller.abort();
    startDeadline(100, fired, controller.signal);
    vi.advanceTimersByTime(1000);
    expect(fired).not.toHaveBeenCalled();
  });

  it('resolves a cap as expired, or as aborted the moment its signal aborts', async () => {
    const expired = deadline(50);
    vi.advanceTimersByTime(50);
    await expect(expired).resolves.toBe('expired');
    const controller = new AbortController();
    const aborted = deadline(10_000, controller.signal);
    controller.abort();
    await expect(aborted).resolves.toBe('aborted');
    await expect(deadline(10, controller.signal)).resolves.toBe('aborted');
  });

  it('ticks a poll until it is cancelled or its signal aborts', () => {
    const tick = vi.fn();
    const cancel = every(100, tick);
    vi.advanceTimersByTime(350);
    expect(tick).toHaveBeenCalledTimes(3);
    cancel();
    vi.advanceTimersByTime(1000);
    expect(tick).toHaveBeenCalledTimes(3);
    const controller = new AbortController();
    const other = vi.fn();
    every(100, other, controller.signal);
    vi.advanceTimersByTime(100);
    controller.abort();
    vi.advanceTimersByTime(1000);
    expect(other).toHaveBeenCalledTimes(1);
  });

  it('measures with a monotonic clock', () => {
    const start = monotonicNow();
    vi.advanceTimersByTime(25);
    expect(monotonicNow() - start).toBeGreaterThanOrEqual(25);
  });
});

describe('yieldToPage', () => {
  it('lets other work run, and resolves', async () => {
    let ran = false;
    void Promise.resolve().then(() => {
      ran = true;
    });
    await yieldToPage();
    expect(ran).toBe(true);
  });
});

// ── 2026-12-09 (D2; the owner: "... including background tabs and unfocused windows") ──
/*
 * A hidden document's waits. Chrome checks a hidden page's timers once a second, and a chain of them once a minute
 * after five minutes hidden: here the page's timers are fake and advance only when a test says (held back, as a hidden
 * page's are), the clock is the test's own, and the document's visibility is stood in for. The worker's wake
 * (setWakeSource: content/runtime.ts's time/wake) is a source the test answers.
 */
describe("a hidden document's deadlines", () => {
  let clock = 0;
  let visibility: 'hidden' | 'visible' = 'hidden';
  /** Each wake asked for: its time, and its answer. */
  const wakes: Array<{ ms: number; answer: (woke: boolean) => void }> = [];

  beforeEach(() => {
    clock = 0;
    visibility = 'hidden';
    wakes.length = 0;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.stubGlobal('document', { get visibilityState() {
      return visibility;
    } });
    setWakeSource((ms) => new Promise((resolve) => wakes.push({ ms, answer: resolve })));
  });
  afterEach(() => {
    setWakeSource(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** The wake at `index` comes, `elapsed` after the last moment of the test's clock. */
  async function woken(index: number, elapsed: number, woke = true): Promise<void> {
    clock += elapsed;
    wakes[index]!.answer(woke);
    for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  }

  it('reads the visibility of the document named, else its own', () => {
    expect(hiddenNow()).toBe(true);
    expect(hiddenNow({ visibilityState: 'visible' } as Document)).toBe(false);
    visibility = 'visible';
    expect(hiddenNow()).toBe(false);
  });

  it("ends a deadline started while hidden at the worker's wake, its page timer held back", async () => {
    const fired = vi.fn();
    startDeadline(5_000, fired);
    expect(wakes.map((wake) => wake.ms)).toEqual([5_000]);
    await woken(0, 5_000);
    expect(fired).toHaveBeenCalledTimes(1);
    // Its page timer, when it comes at last, ends nothing more.
    vi.advanceTimersByTime(60_000);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('asks one wake for deadlines due near together, and never ends one cancelled meanwhile', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const cancel = startDeadline(1_000, first);
    startDeadline(1_010, second);
    expect(wakes.map((wake) => wake.ms)).toEqual([1_000]);
    cancel();
    await woken(0, 1_000);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    // The one left asks for its own time.
    expect(wakes.map((wake) => wake.ms)).toEqual([1_000, 10]);
    await woken(1, 10);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('asks again for what is left of a deadline longer than one wake', async () => {
    const fired = vi.fn();
    startDeadline(45_000, fired);
    expect(wakes.map((wake) => wake.ms)).toEqual([WAKE_MAX_MS]);
    await woken(0, WAKE_MAX_MS);
    expect(fired).not.toHaveBeenCalled();
    expect(wakes.map((wake) => wake.ms)).toEqual([WAKE_MAX_MS, 15_000]);
    await woken(1, 15_000);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('resolves a cap at the wake, or as aborted at once, the later wake ending nothing', async () => {
    const expired = deadline(500);
    await woken(0, 500);
    await expect(expired).resolves.toBe('expired');
    const controller = new AbortController();
    const aborted = deadline(500, controller.signal);
    controller.abort();
    await expect(aborted).resolves.toBe('aborted');
    await woken(1, 500);
    expect(wakes).toHaveLength(2);
  });

  it('leaves every deadline to its page timer once a wake is refused or comes early, until a source is set again',
    async () => {
      const refused = vi.fn();
      startDeadline(500, refused);
      await woken(0, 500, false);
      expect(refused).not.toHaveBeenCalled();
      const later = vi.fn();
      startDeadline(500, later);
      expect(wakes).toHaveLength(1);
      vi.advanceTimersByTime(500);
      expect(refused).toHaveBeenCalledTimes(1);
      expect(later).toHaveBeenCalledTimes(1);
      setWakeSource((ms) => new Promise((resolve) => wakes.push({ ms, answer: resolve })));
      const early = vi.fn();
      startDeadline(800, early);
      await woken(1, 100);
      expect(early).not.toHaveBeenCalled();
      startDeadline(800, vi.fn());
      expect(wakes).toHaveLength(2);
    });

  it('asks nothing while the document is shown: the page timer alone', () => {
    visibility = 'visible';
    const fired = vi.fn();
    startDeadline(100, fired);
    expect(wakes).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  // 2026-12-10 (wave 2 F4): a content runtime takes its own source back at teardown (content/runtime.ts).
  it('takes a source back only while it is the one set, never a source set since', () => {
    const first: number[] = [];
    const second: number[] = [];
    const unsetFirst = setWakeSource((ms) => {
      first.push(ms);
      return new Promise(() => undefined);
    });
    const unsetSecond = setWakeSource((ms) => {
      second.push(ms);
      return new Promise(() => undefined);
    });
    unsetFirst();
    startDeadline(300, vi.fn());
    expect([first, second]).toEqual([[], [300]]);
    unsetSecond();
    unsetSecond();
    startDeadline(400, vi.fn());
    expect([first, second]).toEqual([[], [300]]);
    expect(wakes).toEqual([]);
  });
});

describe('frameOrTimer', () => {
  /** A window whose next frame the test draws (`draw`), and whose document's visibility it sets. */
  function windowOf(visibility: 'hidden' | 'visible') {
    const frames = new Map<number, FrameRequestCallback>();
    const listeners = new Set<() => void>();
    let id = 0;
    const doc = {
      visibilityState: visibility,
      addEventListener: (type: string, listener: () => void) => void (type === 'visibilitychange' && listeners.add(listener)),
      removeEventListener: (type: string, listener: () => void) => void listeners.delete(listener),
    };
    const view = {
      document: doc,
      requestAnimationFrame: (run: FrameRequestCallback) => {
        frames.set(++id, run);
        return id;
      },
      cancelAnimationFrame: (at: number) => void frames.delete(at),
    } as unknown as Window;
    return {
      view, listeners,
      draw: () => [...frames.values()].forEach((run) => run(0)),
      hide: () => {
        doc.visibilityState = 'hidden';
        listeners.forEach((listener) => listener());
      },
    };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs at the next frame while shown, and never on the timer', () => {
    const page = windowOf('visible');
    const run = vi.fn();
    frameOrTimer(page.view, run);
    vi.advanceTimersByTime(FRAME_HIDDEN_MS * 10);
    expect(run).not.toHaveBeenCalled();
    page.draw();
    page.draw();
    expect(run).toHaveBeenCalledTimes(1);
    expect(page.listeners.size).toBe(0);
  });

  it('runs on the timer while hidden, where no frame is drawn, once', () => {
    const page = windowOf('hidden');
    const run = vi.fn();
    frameOrTimer(page.view, run);
    vi.advanceTimersByTime(FRAME_HIDDEN_MS);
    expect(run).toHaveBeenCalledTimes(1);
    page.draw();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs on the timer once its document is hidden while it waits', () => {
    const page = windowOf('visible');
    const run = vi.fn();
    frameOrTimer(page.view, run, undefined, 100);
    page.hide();
    vi.advanceTimersByTime(100);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs nothing once cancelled, or once its signal aborts', () => {
    const page = windowOf('hidden');
    const run = vi.fn();
    frameOrTimer(page.view, run)();
    const controller = new AbortController();
    frameOrTimer(page.view, run, controller.signal);
    controller.abort();
    vi.advanceTimersByTime(FRAME_HIDDEN_MS);
    page.draw();
    expect(run).not.toHaveBeenCalled();
    expect(page.listeners.size).toBe(0);
  });
});
// ── end 2026-12-09 ──
