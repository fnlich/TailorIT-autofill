var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CareersPageReadinessError", () => CareersPageReadinessError),
  parcelHelpers.export(
    exports,
    "waitForCareersPageFormReady",
    () => waitForCareersPageFormReady
  );
var _cancellation = require("~contents/methods/cancellation");
class CareersPageReadinessError extends Error {
  constructor() {
    super("Careers-Page application is still loading"),
      this.name = "CareersPageReadinessError"
  }
}
async function waitForCareersPageFormReady(timeoutMs = 1e4) {
  (0, _cancellation.checkpoint)();
  let initialApp = document.getElementById("app");
  if (!initialApp || "none" !== getComputedStyle(initialApp).display) return;
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    (0, _cancellation.checkpoint)();
    let appElement = document.getElementById("app");
    if (appElement
      && "none" !== getComputedStyle(appElement).display
      && appElement.querySelector("form input:not([type=hidden]), form select, form textarea"))
      return;
    await (0, _cancellation.cancellableDelay)(Math.min(100, timeoutMs - (Date.now() - startTime)))
  }
  throw (0, _cancellation.checkpoint)(), new CareersPageReadinessError
}
