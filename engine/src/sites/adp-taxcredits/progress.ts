import { extractRules, hasValue } from "./rules";
export function watchProgress(progressTracker, doc = document) {
  let syncTimer;
  let lastSnapshot = "";
  let isStopped = false;
  const syncProgress = () => {
    if (isStopped) return;
    const rules = extractRules(doc);
    const fieldStatuses = rules.map(rule => ({
      label: rule.label,
      required: rule.required,
      filled: hasValue(rule)
    }));
    const snapshot = JSON.stringify(fieldStatuses);
    if (snapshot !== lastSnapshot) {
      for (const status of (lastSnapshot = snapshot, progressTracker.fieldStatus.fieldRequiredStatus = [], progressTracker.fieldStatus.filledFields = [], progressTracker.fieldStatus.missingFields = [], progressTracker.setFieldsRequiredStatus(rules), fieldStatuses)) if (status.filled) progressTracker.updateFilledProgress(status.label);else progressTracker.updateMissedProgress(status.label);
      progressTracker.syncProgress();
    }
  };
  const scheduleSync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncProgress, 30);
  };
  const observer = new MutationObserver(scheduleSync);
  const observeTarget = doc.querySelector("sdf-wizard-layout") || (/\/screening\/?$/.test(new URL(doc.URL).pathname) ? doc.body : doc.querySelector("form"));
  if (observeTarget) observer.observe(observeTarget, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-checked", "class", "disabled", "required", "hidden", "aria-hidden"]
  });
  const eventTypes = ["input", "change", "sdfInput", "sdfChange", "click"];
  for (const eventType of eventTypes) doc.addEventListener(eventType, scheduleSync, true);
  syncProgress();
  return () => {
    for (const eventType of (isStopped = true, clearTimeout(syncTimer), observer.disconnect(), eventTypes)) doc.removeEventListener(eventType, scheduleSync, true);
  };
}
