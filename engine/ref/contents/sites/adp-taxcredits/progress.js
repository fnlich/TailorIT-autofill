var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "watchProgress", () => watchProgress);
var _rules = require("./rules");
function watchProgress(progressTracker, doc = document) {
  let syncTimer,
    lastSnapshot = "",
    isStopped = false,
    syncProgress = () => {
      if (isStopped) return;
      let rules = (0, _rules.extractRules)(doc),
        fieldStatuses = rules.map(rule => ({
          label: rule.label,
          required: rule.required,
          filled: (0, _rules.hasValue)(rule)
        })),
        snapshot = JSON.stringify(fieldStatuses);
      if (snapshot !== lastSnapshot) {
        for (let status of (lastSnapshot = snapshot,
          progressTracker.fieldStatus.fieldRequiredStatus = [],
          progressTracker.fieldStatus.filledFields = [],
          progressTracker.fieldStatus.missingFields = [],
          progressTracker.setFieldsRequiredStatus(rules),
          fieldStatuses))
          status.filled
            ? progressTracker.updateFilledProgress(status.label)
            : progressTracker.updateMissedProgress(status.label);
        progressTracker.syncProgress()
      }
    },
    scheduleSync = () => {
      clearTimeout(syncTimer),
        syncTimer = setTimeout(syncProgress, 30)
    },
    observer = new MutationObserver(scheduleSync),
    observeTarget = doc.querySelector("sdf-wizard-layout")
      || (/\/screening\/?$/.test(new URL(doc.URL).pathname) ? doc.body : doc.querySelector("form"));
  observeTarget
    && observer.observe(observeTarget, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-checked", "class", "disabled", "required", "hidden", "aria-hidden"]
    });
  let eventTypes = ["input", "change", "sdfInput", "sdfChange", "click"];
  for (let eventType of eventTypes) doc.addEventListener(eventType, scheduleSync, true);
  return syncProgress(),
    () => {
      for (let eventType of (isStopped = true,
        clearTimeout(syncTimer),
        observer.disconnect(),
        eventTypes))
        doc.removeEventListener(eventType, scheduleSync, true)
    }
}
