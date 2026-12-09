import { hasValue } from "../native-questionnaire/rules";
import { extractRules } from "./rules";
export function watchProgress(progressTracker, targetDocument = document) {
  let debounceTimer;
  let lastSnapshot = "";
  let isStopped = false;
  const refreshProgress = () => {
    if (isStopped) return;
    const rules = extractRules(targetDocument);
    const fieldStates = rules.map(rule => ({
      label: rule.label,
      required: rule.required,
      filled: hasValue(rule)
    }));
    const snapshot = JSON.stringify(fieldStates);
    if (snapshot !== lastSnapshot) {
      for (const fieldState of (lastSnapshot = snapshot, progressTracker.fieldStatus.fieldRequiredStatus = [], progressTracker.fieldStatus.filledFields = [], progressTracker.fieldStatus.missingFields = [], progressTracker.setFieldsRequiredStatus(rules), fieldStates)) if (fieldState.filled) progressTracker.updateFilledProgress(fieldState.label);else progressTracker.updateMissedProgress(fieldState.label);
      progressTracker.syncProgress();
    }
  };
  const scheduleRefresh = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refreshProgress, 30);
  };
  const observer = new MutationObserver(scheduleRefresh);
  const body = targetDocument.body;
  if (body) observer.observe(body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["style", "aria-checked", "class", "disabled", "required", "hidden", "aria-hidden"]
  });
  const eventTypes = ["input", "change", "click"];
  for (const eventType of eventTypes) targetDocument.addEventListener(eventType, scheduleRefresh, true);
  refreshProgress();
  return () => {
    for (const listenedEventType of (isStopped = true, clearTimeout(debounceTimer), observer.disconnect(), eventTypes)) targetDocument.removeEventListener(listenedEventType, scheduleRefresh, true);
  };
}
