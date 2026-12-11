// 2026-12-10 (the audit's S3-02): a fill a site's filler begins itself, the driver running none: its own next page
// after the person's Next (ADP's tax-credit screening, a native questionnaire's continuation, Apple's step after its
// own Continue), as the reference's helper app let one run at any time and its background answered it. The driver hears
// it here: it asks the worker (`self-start`) whether the fill is a run's and, adopted, runs it as that run (its
// progress and end reported, the person's Cancel and Skip reaching it, its questions answered). One the driver's own
// fill overtook while it asked (the person's press) does not run: that fill fills the page.
// 2026-12-10 (the audit's review, B-1): a fill the worker refuses (no run of the person's to go on with: After page
// turn Manual, a Stop, the while past, a press of the person's or a run of TailorIT's own on the frame), or does not
// answer within SELF_START_WAIT_MS, never runs: no run stands behind it (nothing reports it, the person's Stop cannot
// reach it), and it ran under Manual and after a Stop, JobCredits' SSN typed first. What its filler armed to fill its
// next page by itself goes with it (`drop`), so the next Next does not ask again. A second fill begun while one is
// asked about is dropped too: the first one's answer decides.
import { SELF_START_WAIT_MS } from "../constants/driver";

/**
 * `deps`:
 * - `post(message)`: posts to the worker; false where nothing can hear it;
 * - `busy()`: whether the driver runs a fill now (its own `start`, or one adopted): a fill begun then goes on as it is;
 * - `probe()`: the frame as the driver says it (`ready`'s data);
 * - `adopt(filler, start, fill)`: runs `fill(signal, shouldContinue)` as the run `start` names (`start.runId`, and what a
 *   `start` puts on the filler), resolving or throwing as the fill does;
 * - `decline(runId)`: ends a run the worker opened for a fill the driver no longer runs as it (answered too late, or a
 *   fill of the driver's own began meanwhile);
 * - `drop(filler)`: what the filler armed to fill its next page by itself goes (a fill refused or not answered).
 * `hear(filler)` wraps the filler's `fillForm`; `answered(message)` takes the worker's `adopt`.
 */
export function createSelfFills(deps) {
  const waiters = new Map();
  let nextRef = 1;
  let asking = false;
  function ask() {
    const ref = nextRef++;
    return new Promise<any>(resolve => {
      const timer = setTimeout(() => {
        waiters.delete(ref);
        resolve(null);
      }, SELF_START_WAIT_MS);
      waiters.set(ref, answer => {
        clearTimeout(timer);
        waiters.delete(ref);
        resolve(answer);
      });
      let sent = false;
      try {
        sent = deps.post({
          kind: 'event',
          event: 'self-start',
          ref,
          data: deps.probe()
        });
      } catch {
        sent = false;
      }
      if (!sent) {
        clearTimeout(timer);
        waiters.delete(ref);
        resolve(null);
      }
    });
  }
  async function selfFill(filler, own, args) {
    asking = true;
    let answer = null;
    try {
      answer = await ask();
    } finally {
      asking = false;
    }
    const runId = answer && typeof answer.runId === 'string' ? answer.runId : null;
    // A fill of the driver's own began while it asked (the person pressed Autofill): that one fills the page, never two.
    if (deps.busy()) {
      if (runId !== null) deps.decline(runId);
      return undefined;
    }
    // Refused, or no answer in time: no run of the person's stands behind it, so nothing of it runs (B-1).
    if (runId === null) {
      deps.drop(filler);
      return undefined;
    }
    return deps.adopt(filler, answer, (signal, shouldContinue) => own.call(filler, args.length > 0 ? args[0] : false, signal, shouldContinue));
  }
  function hear(filler) {
    const own = filler && filler.fillForm;
    if (typeof own !== 'function') return;
    filler.fillForm = function (...args) {
      // The driver's own fill (its `start` runs it), or a fill begun inside one: as the reference ran it.
      if (deps.busy()) return own.apply(this, args);
      // A second fill of its own while the first is asked about: the first one's answer decides (B-1).
      if (asking) return Promise.resolve(undefined);
      return selfFill(this, own, args);
    };
  }
  function answered(message) {
    const waiter = waiters.get(message.ref);
    if (waiter) {
      waiter(message);
      return;
    }
    if (typeof message.runId === 'string') deps.decline(message.runId);
  }
  return {
    hear,
    answered
  };
}
