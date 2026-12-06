var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "watchProgress", () => watchProgress);
var _rules = require("~contents/sites/native-questionnaire/rules"),
  _rules2 = require("./rules");
function watchProgress(progressTracker, targetDocument = document) {
  let debounceTimer,
    lastSnapshot = "",
    isStopped = false,
    refreshProgress = () => {
      if (isStopped) return;
      let rules = (0, _rules2.extractRules)(targetDocument),
        fieldStates = rules.map(rule => ({
          label: rule.label,
          required: rule.required,
          filled: (0, _rules.hasValue)(rule)
        })),
        snapshot = JSON.stringify(fieldStates);
      if (snapshot !== lastSnapshot) {
        for (let fieldState of (lastSnapshot = snapshot,
          progressTracker.fieldStatus.fieldRequiredStatus = [],
          progressTracker.fieldStatus.filledFields = [],
          progressTracker.fieldStatus.missingFields = [],
          progressTracker.setFieldsRequiredStatus(rules),
          fieldStates))
          fieldState.filled
            ? progressTracker.updateFilledProgress(fieldState.label)
            : progressTracker.updateMissedProgress(fieldState.label);
        progressTracker.syncProgress()
      }
    },
    scheduleRefresh = () => {
      clearTimeout(debounceTimer),
        debounceTimer = setTimeout(refreshProgress, 30)
    },
    observer = new MutationObserver(scheduleRefresh),
    body = targetDocument.body;
  body
    && observer.observe(body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style", "aria-checked", "class", "disabled", "required", "hidden", "aria-hidden"]
    });
  let eventTypes = ["input", "change", "click"];
  for (let eventType of eventTypes)
    targetDocument.addEventListener(eventType, scheduleRefresh, true);
  return refreshProgress(),
    () => {
      for (let listenedEventType of (isStopped = true,
        clearTimeout(debounceTimer),
        observer.disconnect(),
        eventTypes))
        targetDocument.removeEventListener(listenedEventType, scheduleRefresh, true)
    }
}
