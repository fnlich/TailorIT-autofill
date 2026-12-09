import { MATCHED_STATUSES } from "../../constants/sites/greenhouse";
function normalizeFieldLabel(label) {
  return label.replace(/\*/g, "").trim().toLowerCase();
}
function getRowStatus(fields) {
  return fields.some(field => field.status === "skipped") ? "skipped" : fields.some(field => field.status === "missed") ? "missed" : fields.length > 0 && fields.every(field => field.status === "filled") ? "filled" : "pending";
}
export function reconcileGreenhouseRuntimeValidationProgress(progressTracker, validationResults) {
  const checkedResults = validationResults.filter(result => result.status !== "not_checked");
  const educationSection = progressTracker.fieldStatus.sectionResults?.find(sectionResult => sectionResult.type === "education");
  const educationResults = checkedResults.filter(result => result.fieldType !== "location");
  const hasMismatch = educationResults.some(result => !MATCHED_STATUSES.has(result.status));
  if (educationSection && educationResults.length > 0) {
    const updatedRows = educationSection.rows.map(row => {
      const updatedFields = row.fields.map(field => {
        const matchingResult = educationResults.find(candidate => candidate.index === row.index && normalizeFieldLabel(candidate.fieldLabel) === normalizeFieldLabel(field.label));
        if (!matchingResult) return field;
        const updatedField = {
          ...field,
          status: MATCHED_STATUSES.has(matchingResult.status) ? "filled" : "missed"
        };
        if (matchingResult.committedValue) updatedField.value = matchingResult.committedValue;else delete updatedField.value;
        return updatedField;
      });
      return {
        ...row,
        fields: updatedFields,
        status: getRowStatus(updatedFields)
      };
    });
    progressTracker.updateSectionResult({
      ...educationSection,
      rows: updatedRows
    });
    if (!hasMismatch && updatedRows.length > 0 && updatedRows.every(updatedRow => updatedRow.status === "filled")) progressTracker.updateFilledProgress(educationSection.label);else progressTracker.updateMissedProgress(educationSection.label);
  } else if (hasMismatch) progressTracker.updateMissedProgress("Education");
  for (const checkedResult of checkedResults) if (checkedResult.fieldType === "location") if (MATCHED_STATUSES.has(checkedResult.status)) progressTracker.updateFilledProgress(checkedResult.fieldLabel);else progressTracker.updateMissedProgress(checkedResult.fieldLabel);
}
