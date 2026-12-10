import { cancellableDelay } from "../../fill/methods/cancellation";
/** Workday's delay. The reference timed its delays of 2 s or less in the worker while the document was hidden, on
 *  *.myworkdayjobs.com alone (background/handlers/workdayDelay.ts). 2026-12-09 (the owner: "... including background
 *  tabs and unfocused windows"): every wait of every site is timed so now (fill/methods/cancellation.ts
 *  hiddenWorkerTimer), of any length and on myworkdaysite.com too, so this is that wait. */
export function delay(ms) {
  return cancellableDelay(ms);
}
