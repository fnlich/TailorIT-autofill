var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "bindIcimsDependentProgress", () => bindIcimsDependentProgress);
var _fieldLabel = require("~utils/fieldLabel"),
  _committedProgress = require("./committed-progress"),
  _fieldFocus = require("./field-focus");
function bindIcimsDependentProgress(initialRules, collectRules, progressTracker, doc = document) {
  let refreshTimer;
  let getIndependentRules = _fieldFocus.getIcimsIndependentFieldRules,
    getDependentRules = rules => getIndependentRules(rules)
      .filter(rule => rule.$input instanceof HTMLElement && rule.$input.closest("table.iCIMS_dependentGroupTable")),
    trackedLabels = new Set(getDependentRules(initialRules).map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label))),
    isDisposed = false,
    refreshDependentProgress = () => {
      if (isDisposed) return;
      let currentRules = collectRules(),
        independentRules = getIndependentRules(currentRules),
        currentLabels = new Set(independentRules.map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label))),
        dependentRules = getDependentRules(currentRules),
        removedLabels = new Set([...trackedLabels].filter(label => !currentLabels.has(label))),
        hasChanged = removedLabels.size > 0;
      if (removedLabels.size) {
        let fieldStatus = progressTracker.fieldStatus;
        for (let removedLabel of (fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(requiredStatus => !removedLabels.has((0, _fieldLabel.normalizeFieldLabel)(requiredStatus.label))),
          fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !removedLabels.has((0, _fieldLabel.normalizeFieldLabel)(filledLabel))),
          fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !removedLabels.has((0, _fieldLabel.normalizeFieldLabel)(missingLabel))),
          removedLabels))
          fieldStatus.fieldItemResults && delete fieldStatus.fieldItemResults[removedLabel];
        fieldStatus.currentField
          && removedLabels.has((0, _fieldLabel.normalizeFieldLabel)(fieldStatus.currentField))
          && (fieldStatus.currentField = null)
      }
      for (let dependentRule of ((0, _fieldFocus.registerIcimsFieldFocusRules)(currentRules),
        dependentRules)) {
        let labelKey = (0, _fieldLabel.normalizeFieldLabel)(dependentRule.label);
        if (1 !== independentRules.filter(independentRule => (0, _fieldLabel.normalizeFieldLabel)(independentRule.label) === labelKey).length) continue;
        let existingStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(requiredStatus => (0, _fieldLabel.normalizeFieldLabel)(requiredStatus.label) === labelKey);
        existingStatus && existingStatus.required === dependentRule.required
          || (progressTracker.updateFieldRequiredStatus({
            label: dependentRule.label,
            required: dependentRule.required,
            type: dependentRule.type,
            options: dependentRule.options
          }),
            hasChanged = true);
        let committedValue = (0, _committedProgress.readIcimsCommittedValue)(dependentRule);
        if (undefined === committedValue) continue;
        let isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === labelKey),
          isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) === labelKey);
        committedValue === isMarkedFilled && (committedValue || isMarkedMissing)
          || (committedValue
            ? progressTracker.updateFilledProgress(dependentRule.label)
            : progressTracker.updateMissedProgress(dependentRule.label),
            hasChanged = true)
      }
      trackedLabels = new Set(dependentRules.map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label))),
        hasChanged && progressTracker.syncProgress()
    },
    dependentContainers = [
      ...new Set(Array
        .from(doc.querySelectorAll("table.iCIMS_dependentGroupTable"))
        .map(table => table.parentElement?.closest("td, th") ?? table.parentElement)
        .filter(container => container instanceof HTMLElement))
    ],
    scheduleRefresh = () => {
      clearTimeout(refreshTimer),
        refreshTimer = setTimeout(refreshDependentProgress, 0)
    },
    observer = new MutationObserver(scheduleRefresh);
  for (let container of dependentContainers)
    observer.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style", "hidden", "aria-hidden", "aria-required", "i_required", "disabled"]
    });
  let handleFieldEvent = event => {
    event.target instanceof Node
      && dependentContainers.some(container => container.contains(event.target))
      && scheduleRefresh()
  };
  return doc.addEventListener("input", handleFieldEvent, true),
    doc.addEventListener("change", handleFieldEvent, true),
    refreshDependentProgress(),
    () => {
      isDisposed = true,
        clearTimeout(refreshTimer),
        observer.disconnect(),
        doc.removeEventListener("input", handleFieldEvent, true),
        doc.removeEventListener("change", handleFieldEvent, true)
    }
}
