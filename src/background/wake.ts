/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): a content script's wait in a hidden document, timed by the
 * worker (time/wake; dom/time.ts setWakeSource). In a hidden document (a background tab, a window minimized or covered,
 * a locked screen) Chrome checks the page's timers once a second, and a chain of them once a minute after five minutes
 * hidden; the worker's own timers it does not hold back, and the answer reaches the page as a message, which no timer
 * chain holds back either. The reference's fix for Workday's waits (engine/src/background/handlers/workdayDelay.ts),
 * for every wait of a run. Nothing is read or kept: a number of milliseconds in, an empty answer out, that much later.
 */
import { ok, type Answer } from '../messaging/envelope';
import type { ContentMessage } from '../messaging/schemas';
import type { Timers } from './timers';

/** The longest one wake waits (the time/wake schema allows no more; dom/time.ts WAKE_MAX_MS asks no more). */
export const WAKE_MAX_MS = 30_000;

export interface Wake {
  /** Answers time/wake `ms` later (content/runtime.ts's wake source). */
  answer(message: Extract<ContentMessage, { type: 'time/wake' }>): Promise<Answer<Record<string, never>>>;
}

export function createWake(timers: Timers): Wake {
  return {
    answer(message) {
      const ms = Math.min(WAKE_MAX_MS, Math.max(0, message.ms));
      return new Promise((resolve) => {
        timers.after(ms, () => resolve(ok({})));
      });
    },
  };
}
