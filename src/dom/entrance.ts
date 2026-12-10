/*
 * A form that fades in (core pass Z2 of 2026-11-06, CORE-BLOCKERS item 33). Pinpoint draws its application panel with
 * animate.css's fadeIn, from opacity 0 over 1 s (fixtures/pinpoint/prophetx-form.html: <section class="external-panel
 * js-animated animate__fadeIn animate__animated" role="main" id="application-form-page"> around form#application-form):
 * a content script that scans in its first moments sees every control under the visibility threshold, finds no form,
 * and nothing mutates the page afterwards to make it look again. So, before a document's first scan is taken for "no
 * form here", the content runtime waits for the finite CSS animations and transitions running now on elements that
 * hold a form's controls (or on such a control) to finish, at most ENTRANCE_CAP_MS, as the fixture converter settles a
 * page's animations before it measures one. An endless animation (a spinner) is not waited for, nor one on anything
 * that holds no control; the wait ends on the animations' own end, the cap or the signal: no fixed sleep, and nothing on
 * the page is changed (no animation is finished or paused).
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): a hidden document (a background tab, a window minimized or
 * covered) draws no frame, so its animations' `finished` never comes there and the wait always ran to its cap. There
 * each animation is read at its end state instead: the wait ends when the last of them is due to end by its own timing
 * (its end time less its current time, at its playback rate; ENTRANCE_END_MARGIN_MS after), on the clock (the worker's
 * wake, where one is set: time.ts setWakeSource), at most the cap. Still nothing on the page is changed.
 */
import { CONTROL_SELECTOR, kindOf } from './kinds';
import { ENTRANCE_CAP_MS } from './thresholds';
import { deadline, hiddenNow } from './time';

/** 2026-12-09 (D2): a hidden document's entrance wait ends this long after its animations are due to end: the frame or
 *  two the browser's animation clock, which moves in frames, may read behind the page's timers. */
export const ENTRANCE_END_MARGIN_MS = 50;

/** The finite animations and transitions running now in `doc` on an element that is, or holds, a field control. */
export function entranceAnimations(doc: Document): Animation[] {
  let all: Animation[];
  try {
    all = doc.getAnimations?.() ?? [];
  } catch {
    return [];
  }
  return all.filter((animation) => {
    try {
      if (animation.playState !== 'running') return false;
      const effect = animation.effect;
      const end = effect?.getComputedTiming().endTime;
      if (typeof end !== 'number' || !Number.isFinite(end)) return false;
      const target = (effect as KeyframeEffect | null)?.target ?? null;
      if (target === null || target.nodeType !== 1) return false;
      const holds = (el: Element) => el.matches(CONTROL_SELECTOR) && kindOf(el).field;
      return holds(target) || Array.from(target.querySelectorAll(CONTROL_SELECTOR)).some(holds);
    } catch {
      return false;
    }
  });
}

/** 2026-12-09 (D2): how long from now, on the clock, until the last of `animations` ends by its own timing: its end time
 *  less its current time, at its playback rate (one played backwards ends at its start). Infinity where one cannot be
 *  read or never ends. */
export function entranceEndsIn(animations: readonly Animation[]): number {
  let longest = 0;
  for (const animation of animations) {
    try {
      const timing = animation.effect?.getComputedTiming();
      const end = timing?.endTime;
      const now = typeof timing?.localTime === 'number' ? timing.localTime : 0;
      const rate = animation.playbackRate;
      if (typeof end !== 'number' || !Number.isFinite(end) || !Number.isFinite(rate) || rate === 0) return Infinity;
      longest = Math.max(longest, (rate > 0 ? end - now : now) / Math.abs(rate));
    } catch {
      return Infinity;
    }
  }
  return longest;
}

/** Waits until the entrance animations running now (entranceAnimations) have finished, at most `capMs`; true when there
 *  were any to wait for. 2026-12-09 (D2): in a hidden document, until they are due to end (entranceEndsIn; the module
 *  header says why), at most `capMs`. */
export async function awaitEntrance(doc: Document, options: { capMs?: number; signal?: AbortSignal } = {}):
  Promise<boolean> {
  const running = entranceAnimations(doc);
  if (running.length === 0 || options.signal?.aborted === true) return false;
  const capMs = options.capMs ?? ENTRANCE_CAP_MS;
  const finished = Promise.all(running.map((animation) => animation.finished.then(() => undefined, () => undefined)));
  const waitMs = hiddenNow(doc) ? Math.min(capMs, entranceEndsIn(running) + ENTRANCE_END_MARGIN_MS) : capMs;
  await Promise.race([finished, deadline(waitMs, options.signal)]);
  return true;
}
