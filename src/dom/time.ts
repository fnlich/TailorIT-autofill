/*
 * The content side's only timers (docs/ARCHITECTURE.md "Isolation", "settle()"). Every wait in the content script ends
 * on a DOM condition or one of these caps, never on a fixed sleep: a timer here only ever bounds a wait, polls the
 * address, spaces the polls for the LLM's answers (content/loop.ts, AI_POLL_MS) or waits for the browser's next frame
 * (nextFrame), and it is cleared by whoever started it or by the run's own AbortSignal. WXT's context timers are never
 * used, because a page can reach that context. Lint allows setTimeout and setInterval in this file alone.
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): in a hidden document (a background tab, a minimized or
 * covered window, a locked screen) Chrome draws no frame and checks the page's timers once a second, and after five
 * minutes hidden a chain of them once a minute. So a deadline started while hidden is also timed by the worker, where
 * the content script gave a wake source (setWakeSource: content/runtime.ts, the worker's time/wake), whose answer comes
 * as a message no timer chain holds back; and a frame awaited while hidden is a short timer instead (frameOrTimer).
 * Nothing changes while the document is shown.
 */

/** Cancels a timer started here; calling it twice is harmless. */
export type Cancel = () => void;

// ── 2026-12-09 (D2): the waits of a hidden document ──
/** A wake the worker times (content/runtime.ts sets it: the time/wake message, answered after `ms` by the worker's own
 *  timers): true once that time has passed; false, or a rejection, where it was refused or the worker is gone. */
export type WakeSource = (ms: number) => Promise<boolean>;
/** One wake asks for at most this long (the worker's own cap on time/wake); a longer deadline asks again. */
export const WAKE_MAX_MS = 30_000;
/** A deadline due at most this long before a wake already asked for waits for that wake rather than ask its own. */
export const WAKE_SHARE_MS = 15;
/** A frame awaited while its document is hidden (frameOrTimer) is this timer instead. */
export const FRAME_HIDDEN_MS = 250;

/** startDeadline's one hook: the race of a deadline started while hidden with the worker's wakes, or null while no
 *  wake source is set (then nothing of the race is in a bundle that never sets one: the sentinel's). */
let hiddenRace: ((ms: number, expire: () => void) => Cancel) | null = null;
/** The wake source set last (setWakeSource), so a runtime's teardown takes back its own and never another's. */
let wakeSource: WakeSource | null = null;

/** Whether `doc` (the content script's own document where none is named) is hidden now: its tab in the background, its
 *  window minimized or covered, the screen locked. */
export function hiddenNow(doc?: Document | null): boolean {
  return (doc ?? (globalThis as { document?: Document }).document)?.visibilityState === 'hidden';
}

/** Sets the worker's wake for every deadline started while the document is hidden (null: none, the page's timers
 *  alone). A wake refused, failed or early ends its use until it is set again. 2026-12-10 (F4): answers what takes
 *  this source back (as setWakeSource(null)) only while it is still the one set, so the content runtime's teardown
 *  (content/runtime.ts) never turns off a source another runtime of the same world set since. */
export function setWakeSource(source: WakeSource | null): Cancel {
  wakeSource = source;
  hiddenRace = source === null ? null : wakeRace(source);
  return () => {
    if (source !== null && wakeSource === source) setWakeSource(null);
  };
}

/** The race of the deadlines started while hidden with the worker's wakes: one wake asked for the earliest deadline due
 *  (a deadline due by then shares it), each wake that comes ending every deadline due and asking for the next. A wake
 *  refused, failed or come before its time ends the race: each deadline's own page timer ends it then, as with none. */
function wakeRace(source: WakeSource): (ms: number, expire: () => void) => Cancel {
  const dues = new Set<{ at: number; expire: () => void }>();
  /** When each wake asked for and not come yet is due. */
  const asked = new Set<number>();
  let off = false;
  const fail = (): void => {
    off = true;
    dues.clear();
    asked.clear();
    if (hiddenRace === race) hiddenRace = null;
  };
  const ask = (at: number): void => {
    if (off || [...asked].some((pending) => pending <= at + WAKE_SHARE_MS)) return;
    const asking = monotonicNow();
    const ms = Math.min(WAKE_MAX_MS, Math.max(0, Math.ceil(at - asking)));
    const wakeAt = asking + ms;
    asked.add(wakeAt);
    let woken: Promise<boolean>;
    try {
      woken = source(ms);
    } catch {
      fail();
      return;
    }
    woken.then((woke) => {
      if (off) return;
      asked.delete(wakeAt);
      const now = monotonicNow();
      if (woke !== true || now < wakeAt) {
        fail();
        return;
      }
      for (const due of [...dues].sort((a, b) => a.at - b.at)) {
        if (due.at > now) break;
        dues.delete(due);
        try {
          due.expire();
        } catch (error) {
          // Thrown on, as a page timer's callback would, once the rest are ended and the next wake asked.
          queueMicrotask(() => {
            throw error;
          });
        }
      }
      let next = Infinity;
      for (const due of dues) next = Math.min(next, due.at);
      if (next !== Infinity) ask(next);
    }, fail);
  };
  const race = (ms: number, expire: () => void): Cancel => {
    if (off) return () => undefined;
    const due = { at: monotonicNow() + Math.max(0, ms), expire };
    dues.add(due);
    ask(due.at);
    return () => void dues.delete(due);
  };
  return race;
}
// ── end 2026-12-09 ──

/** Calls `onExpire` once after `ms`, unless cancelled first or `signal` aborts. A cap, never a sleep. 2026-12-09 (D2):
 *  started while the document is hidden, the worker's wake may end it first (setWakeSource). */
export function startDeadline(ms: number, onExpire: () => void, signal?: AbortSignal): Cancel {
  if (signal?.aborted) return () => undefined;
  let id: ReturnType<typeof setTimeout> | undefined = setTimeout(expire, Math.max(0, ms));
  let unrace: Cancel | null = hiddenRace !== null && hiddenNow() ? hiddenRace(ms, expire) : null;
  function expire(): void {
    if (id === undefined) return;
    cancel();
    onExpire();
  }
  function cancel(): void {
    if (id !== undefined) clearTimeout(id);
    id = undefined;
    unrace?.();
    unrace = null;
    signal?.removeEventListener('abort', cancel);
  }
  signal?.addEventListener('abort', cancel, { once: true });
  return cancel;
}

/** Resolves 'expired' after `ms`, or 'aborted' as soon as `signal` aborts. Raced against a DOM condition as its cap. */
export function deadline(ms: number, signal?: AbortSignal): Promise<'expired' | 'aborted'> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve('aborted');
      return;
    }
    const onAbort = () => {
      cancel();
      resolve('aborted');
    };
    const cancel = startDeadline(ms, () => {
      signal?.removeEventListener('abort', onAbort);
      resolve('expired');
    }, signal);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Calls `tick` every `ms` until cancelled or `signal` aborts: the address poll where the Navigation API is missing. */
export function every(ms: number, tick: () => void, signal?: AbortSignal): Cancel {
  if (signal?.aborted) return () => undefined;
  let id: ReturnType<typeof setInterval> | undefined = setInterval(tick, Math.max(1, ms));
  function cancel(): void {
    if (id !== undefined) clearInterval(id);
    id = undefined;
    signal?.removeEventListener('abort', cancel);
  }
  signal?.addEventListener('abort', cancel, { once: true });
  return cancel;
}

/** Calls `run` once at the next frame the browser draws for `view` (requestAnimationFrame), unless cancelled first or
 *  `signal` aborts. A hidden tab draws no frame, so nothing waiting here runs there until the person shows the tab
 *  again: the v3 Phase 8 sentinel's readings of a page (the Phase 8 review, P2; docs/PRIVACY.md keeps them to a tab
 *  shown). A wait that must go on in a hidden tab takes frameOrTimer. */
export function nextFrame(view: Window, run: () => void, signal?: AbortSignal): Cancel {
  if (signal?.aborted || typeof view.requestAnimationFrame !== 'function') return () => undefined;
  let id: number | undefined = view.requestAnimationFrame(() => {
    id = undefined;
    signal?.removeEventListener('abort', cancel);
    run();
  });
  function cancel(): void {
    if (id !== undefined) view.cancelAnimationFrame(id);
    id = undefined;
    signal?.removeEventListener('abort', cancel);
  }
  signal?.addEventListener('abort', cancel, { once: true });
  return cancel;
}

/** 2026-12-09 (D2): calls `run` once at the next frame the browser draws for `view` (nextFrame) or, while its document
 *  is hidden (it draws no frame then), `hiddenMs` after the call or after it was hidden, whichever comes first; a view
 *  that draws no frames at all gets the timer alone. Unless cancelled first or `signal` aborts. The site adapter's and
 *  the embedded boards' readings of a page drawn after it loaded, in a queued or agent's tab that is never shown. */
export function frameOrTimer(view: Window, run: () => void, signal?: AbortSignal, hiddenMs: number = FRAME_HIDDEN_MS): Cancel {
  if (signal?.aborted) return () => undefined;
  const doc = view.document;
  const framed = typeof view.requestAnimationFrame === 'function';
  let done = false;
  let timer: Cancel | null = null;
  function once(): void {
    if (done) return;
    cancel();
    run();
  }
  function hidden(): void {
    if (!done && timer === null && (!framed || hiddenNow(doc))) timer = startDeadline(hiddenMs, once, signal);
  }
  const frame = nextFrame(view, once, signal);
  function cancel(): void {
    done = true;
    frame();
    timer?.();
    doc.removeEventListener('visibilitychange', hidden);
    signal?.removeEventListener('abort', cancel);
  }
  doc.addEventListener('visibilitychange', hidden);
  signal?.addEventListener('abort', cancel, { once: true });
  hidden();
  return cancel;
}

/** A monotonic clock in milliseconds, for measuring how long a slice or a settle took. */
export function monotonicNow(): number {
  return performance.now();
}

/** The Prioritized Task Scheduling API, which TypeScript's DOM library does not declare yet. */
interface TaskScheduler {
  yield(): Promise<void>;
}

/** Lets the page run between two slices of long work (the raw scan): scheduler.yield() where the browser has it,
 *  else one MessageChannel round trip, which yields without a timer. */
export function yieldToPage(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: Partial<TaskScheduler> }).scheduler;
  if (scheduler && typeof scheduler.yield === 'function') return scheduler.yield();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}
