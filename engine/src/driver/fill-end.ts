// How the driver (entries/content.ts) says a site filler's run ended, and the waits of its `enter`, beside the fillers'
// own (fill/methods/cancellation.ts).
import { CancelledError, hiddenWorkerTimer } from "../fill/methods/cancellation";

/**
 * 2026-12-10 (wave 2; the owner: "sometimes myworkday", the next step not filled by itself after a page turn, with Next
 * and After page turn on Auto): how a filler's run ended, for the run's `done` (entries/content.ts start):
 * - 'cancelled': someone asked it to stop (the worker's `cancel`: the person's Stop or Cancel, the run's own stop at its
 *   cap, the extension gone), whatever the filler threw then;
 * - 'moved': the filler stopped itself with the reference's CancelledError, nobody asking: its own check of the page
 *   ended its fill (Workday's step check, sites/myworkday captureSiteFillOwnership, once the progress bar shows another
 *   step; iCIMS's and Oracle's once their page changed under them). The reference then started a new fill on the new
 *   step (its pagination observer); the extension's run follows the step (src/content/orchestrator.ts engineFillStep).
 *   Read as 'cancelled' before, it ended the run as the person's Stop, and no later page was filled;
 * - 'failed': anything else the filler threw.
 */
export function fillEnd(error, stopAsked) {
  if (stopAsked) return "cancelled";
  return error instanceof CancelledError ? "moved" : "failed";
}

/**
 * 2026-12-10 (wave 2; 2026-12-09, the owner: "every element filled and the application completed end to end with no
 * human, in every case, including background tabs and unfocused windows"): a wait of the driver's `enter` (its control
 * drawn, the application it opens drawn): the page's timer, and while the document is hidden the worker's too
 * (hiddenWorkerTimer, as cancellableDelay times every fill's wait), whichever ends first. A fill may begin while `enter`
 * waits: no Cancel or Skip of it ends this wait, and none is taken by it. Shown, the page's timer alone, as before.
 */
export function driverWait(ms) {
  return new Promise<void>(resolve => {
    let stopWorkerTimer = null;
    const elapsed = () => {
      clearTimeout(timer);
      stopWorkerTimer?.();
      resolve();
    };
    const timer = setTimeout(elapsed, ms);
    stopWorkerTimer = hiddenWorkerTimer(ms, elapsed);
  });
}
