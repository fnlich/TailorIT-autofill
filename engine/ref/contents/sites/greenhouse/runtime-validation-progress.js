var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "reconcileGreenhouseRuntimeValidationProgress",
    () => reconcileGreenhouseRuntimeValidationProgress
  );
let MATCHED_STATUSES = new Set(["matched", "retry_matched"]);
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").trim().toLowerCase()
}
function getRowStatus(fields) {
  return fields.some(field => "skipped" === field.status)
    ? "skipped"
    : fields.some(field => "missed" === field.status)
      ? "missed"
      : fields.length > 0 && fields.every(field => "filled" === field.status) ? "filled" : "pending"
}
function reconcileGreenhouseRuntimeValidationProgress(progressTracker, validationResults) {
  let checkedResults = validationResults.filter(result => "not_checked" !== result.status),
    educationSection = progressTracker.fieldStatus.sectionResults?.find(sectionResult => "education" === sectionResult.type),
    educationResults = checkedResults.filter(result => "location" !== result.fieldType),
    hasMismatch = educationResults.some(result => !MATCHED_STATUSES.has(result.status));
  if (educationSection && educationResults.length > 0) {
    let updatedRows = educationSection.rows.map(row => {
      let updatedFields = row.fields.map(field => {
        let matchingResult = educationResults.find(candidate => candidate.index === row.index && normalizeFieldLabel(candidate.fieldLabel) === normalizeFieldLabel(field.label));
        if (!matchingResult) return field;
        let updatedField = {
          ...field,
          status: MATCHED_STATUSES.has(matchingResult.status) ? "filled" : "missed"
        };
        return matchingResult.committedValue ? updatedField.value = matchingResult.committedValue : delete updatedField.value,
          updatedField
      });
      return { ...row, fields: updatedFields, status: getRowStatus(updatedFields) }
    });
    progressTracker.updateSectionResult({ ...educationSection, rows: updatedRows }),
      !hasMismatch && updatedRows.length > 0 && updatedRows.every(updatedRow => "filled" === updatedRow.status)
        ? progressTracker.updateFilledProgress(educationSection.label)
        : progressTracker.updateMissedProgress(educationSection.label)
  } else hasMismatch && progressTracker.updateMissedProgress("Education");
  for (let checkedResult of checkedResults)
    "location" === checkedResult.fieldType
      && (MATCHED_STATUSES.has(checkedResult.status)
        ? progressTracker.updateFilledProgress(checkedResult.fieldLabel)
        : progressTracker.updateMissedProgress(checkedResult.fieldLabel))
}
