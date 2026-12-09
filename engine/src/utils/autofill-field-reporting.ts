import { normalizeFieldLabel } from "./field-label";
export function isEducationEmploymentProgressLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label).replace(/[_-]+/g, " ").replace(/\s+/g, " ").replace(/:$/, "").trim();
  return /^(education|education history|education experience|educational details|employment|employment history|experience|work experience|workexperience|work history|experience details)( \d+)?$/.test(normalizedLabel);
}
function isResumeFieldLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s*:\s*$/, "");
  return /^(resume|resume \/ cv|cv|cv \/ resume)$/.test(normalizedLabel);
}
export function snapshotAutofillReportingFields(fields) {
  return fields.map(({
    label,
    type,
    $input: input
  }) => ({
    label,
    type: input?.type || type
  }));
}
function normalizeReportingLabel(label) {
  return normalizeFieldLabel(label).replace(/\s*:\s*$/, "");
}
export function createAutofillFieldReportingFilter(fields = []) {
  const coverLetterFileLabels = new Set();
  const nonFileLabels = new Set();
  for (const field of fields) {
    const normalizedLabel = normalizeReportingLabel(field.label);
    const fieldType = field.$input?.type || field.type;
    if (fieldType === "file" && /\bcover[\s_-]*letter\b/i.test(normalizedLabel)) coverLetterFileLabels.add(normalizedLabel);else if (fieldType && fieldType !== "file") nonFileLabels.add(normalizedLabel);
  }
  return label => !isEducationEmploymentProgressLabel(label) && !/^skills?$/.test(normalizeReportingLabel(label)) && !isResumeFieldLabel(label) && (!coverLetterFileLabels.has(normalizeReportingLabel(label)) || nonFileLabels.has(normalizeReportingLabel(label)));
}
function intersectLabels(labels, allowedLabels) {
  const allowedLabelSet = new Set(allowedLabels);
  return [...new Set(labels)].filter(label => allowedLabelSet.has(label));
}
export function filterAutofillSubmitStatusSections(submitStatus, fields = []) {
  const filteredStatus = {
    ...submitStatus
  };
  const shouldReportField = createAutofillFieldReportingFilter(fields);
  let hasChanges = false;
  for (const sectionKey of ["totalFields", "requiredFields", "filledFields", "missingFields", "filledRequiredFields"]) {
    const sectionLabels = submitStatus[sectionKey];
    if (!Array.isArray(sectionLabels)) continue;
    const filteredLabels = sectionLabels.filter(shouldReportField);
    if (filteredLabels.length !== sectionLabels.length) {
      filteredStatus[sectionKey] = filteredLabels;
      hasChanges = true;
    }
  }
  if (hasChanges) {
    if (Array.isArray(filteredStatus.totalFields)) {
      filteredStatus.totalCount = filteredStatus.totalFields.length;
      if (Array.isArray(filteredStatus.filledFields)) filteredStatus.filledCount = intersectLabels(filteredStatus.totalFields, filteredStatus.filledFields).length;
    }
    if (Array.isArray(filteredStatus.requiredFields)) {
      filteredStatus.requiredCount = filteredStatus.requiredFields.length;
      if (Array.isArray(filteredStatus.filledFields)) {
        filteredStatus.filledRequiredFields = intersectLabels(filteredStatus.requiredFields, filteredStatus.filledFields);
        filteredStatus.filledRequiredCount = filteredStatus.filledRequiredFields.length;
      }
    }
  }
  if (submitStatus.formData && typeof submitStatus.formData === "object" && !Array.isArray(submitStatus.formData)) filteredStatus.formData = Object.fromEntries(Object.entries(submitStatus.formData).filter(([fieldKey, fieldValue]) => {
    const fieldLabel = fieldValue?.label;
    return shouldReportField(fieldKey) && !(typeof fieldLabel === "string" && !shouldReportField(fieldLabel));
  }));
  if (Array.isArray(submitStatus.userInput)) filteredStatus.userInput = submitStatus.userInput.filter(userInputEntry => shouldReportField(userInputEntry.question));
  return filteredStatus;
}
