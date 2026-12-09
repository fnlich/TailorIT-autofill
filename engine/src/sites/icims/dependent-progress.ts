import { normalizeFieldLabel } from "../../utils/field-label";
import { readIcimsCommittedValue } from "./committed-progress";
import { getIcimsIndependentFieldRules, registerIcimsFieldFocusRules } from "./field-focus";
export function bindIcimsDependentProgress(initialRules, collectRules, progressTracker, doc = document) {
  let refreshTimer;
  const getIndependentRules = getIcimsIndependentFieldRules;
  const getDependentRules = rules => getIndependentRules(rules).filter(rule => rule.$input instanceof HTMLElement && rule.$input.closest("table.iCIMS_dependentGroupTable"));
  let trackedLabels = new Set(getDependentRules(initialRules).map(rule => normalizeFieldLabel(rule.label)));
  let isDisposed = false;
  const refreshDependentProgress = () => {
    if (isDisposed) return;
    const currentRules = collectRules();
    const independentRules = getIndependentRules(currentRules);
    const currentLabels = new Set(independentRules.map(rule => normalizeFieldLabel(rule.label)));
    const dependentRules = getDependentRules(currentRules);
    const removedLabels = new Set([...trackedLabels].filter(label => !currentLabels.has(label)));
    let hasChanged = removedLabels.size > 0;
    if (removedLabels.size) {
      const fieldStatus = progressTracker.fieldStatus;
      for (const removedLabel of (fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(requiredStatus => !removedLabels.has(normalizeFieldLabel(requiredStatus.label))), fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !removedLabels.has(normalizeFieldLabel(filledLabel))), fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !removedLabels.has(normalizeFieldLabel(missingLabel))), removedLabels)) if (fieldStatus.fieldItemResults) delete fieldStatus.fieldItemResults[removedLabel];
      if (fieldStatus.currentField && removedLabels.has(normalizeFieldLabel(fieldStatus.currentField))) fieldStatus.currentField = null;
    }
    for (const dependentRule of (registerIcimsFieldFocusRules(currentRules), dependentRules)) {
      const labelKey = normalizeFieldLabel(dependentRule.label);
      if (independentRules.filter(independentRule => normalizeFieldLabel(independentRule.label) === labelKey).length !== 1) continue;
      const existingStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(requiredStatus => normalizeFieldLabel(requiredStatus.label) === labelKey);
      if (!(existingStatus && existingStatus.required === dependentRule.required)) {
        progressTracker.updateFieldRequiredStatus({
          label: dependentRule.label,
          required: dependentRule.required,
          type: dependentRule.type,
          options: dependentRule.options
        });
        hasChanged = true;
      }
      const committedValue = readIcimsCommittedValue(dependentRule);
      if (committedValue === undefined) continue;
      const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === labelKey);
      const isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => normalizeFieldLabel(missingLabel) === labelKey);
      if (!(committedValue === isMarkedFilled && (committedValue || isMarkedMissing))) {
        if (committedValue) progressTracker.updateFilledProgress(dependentRule.label);else progressTracker.updateMissedProgress(dependentRule.label);
        hasChanged = true;
      }
    }
    trackedLabels = new Set(dependentRules.map(rule => normalizeFieldLabel(rule.label)));
    if (hasChanged) progressTracker.syncProgress();
  };
  const dependentContainers = [...new Set(Array.from(doc.querySelectorAll("table.iCIMS_dependentGroupTable")).map(table => table.parentElement?.closest("td, th") ?? table.parentElement).filter(container => container instanceof HTMLElement))];
  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshDependentProgress, 0);
  };
  const observer = new MutationObserver(scheduleRefresh);
  for (const container of dependentContainers) observer.observe(container, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["style", "hidden", "aria-hidden", "aria-required", "i_required", "disabled"]
  });
  const handleFieldEvent = event => {
    if (event.target instanceof Node && dependentContainers.some(container => container.contains(event.target))) scheduleRefresh();
  };
  doc.addEventListener("input", handleFieldEvent, true);
  doc.addEventListener("change", handleFieldEvent, true);
  refreshDependentProgress();
  return () => {
    isDisposed = true;
    clearTimeout(refreshTimer);
    observer.disconnect();
    doc.removeEventListener("input", handleFieldEvent, true);
    doc.removeEventListener("change", handleFieldEvent, true);
  };
}
