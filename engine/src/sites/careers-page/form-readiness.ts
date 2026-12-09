import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
export class CareersPageReadinessError extends Error {
  constructor() {
    super("Careers-Page application is still loading");
    this.name = "CareersPageReadinessError";
  }
}
export async function waitForCareersPageFormReady(timeoutMs = 10000) {
  checkpoint();
  const initialApp = document.getElementById("app");
  if (!initialApp || getComputedStyle(initialApp).display !== "none") return;
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    checkpoint();
    const appElement = document.getElementById("app");
    if (appElement && getComputedStyle(appElement).display !== "none" && appElement.querySelector("form input:not([type=hidden]), form select, form textarea")) return;
    await cancellableDelay(Math.min(100, timeoutMs - (Date.now() - startTime)));
  }
  checkpoint();
  throw new CareersPageReadinessError();
}
