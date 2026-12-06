var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isEducationEmploymentProgressLabel",
    () => isEducationEmploymentProgressLabel
  ),
  parcelHelpers.export(
    exports,
    "snapshotAutofillReportingFields",
    () => snapshotAutofillReportingFields
  ),
  parcelHelpers.export(
    exports,
    "createAutofillFieldReportingFilter",
    () => createAutofillFieldReportingFilter
  ),
  parcelHelpers.export(
    exports,
    "filterAutofillSubmitStatusSections",
    () => filterAutofillSubmitStatusSections
  );
var _fieldLabel = require("./fieldLabel");
function isEducationEmploymentProgressLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(
      /:$/,
      ""
    )
    .trim();
  return /^(education|education history|education experience|educational details|employment|employment history|experience|work experience|workexperience|work history|experience details)( \d+)?$/.test(normalizedLabel)
}
function isResumeFieldLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /\s*:\s*$/,
      ""
    );
  return /^(resume|resume \/ cv|cv|cv \/ resume)$/.test(normalizedLabel)
}
function snapshotAutofillReportingFields(fields) {
  return fields.map(({ label: label, type: type, $input: input }) => ({ label: label, type: input?.type || type }))
}
function normalizeReportingLabel(label) {
  return (0, _fieldLabel.normalizeFieldLabel)(label).replace(/\s*:\s*$/, "")
}
function createAutofillFieldReportingFilter(fields = []) {
  let coverLetterFileLabels = new Set, nonFileLabels = new Set;
  for (let field of fields) {
    let normalizedLabel = normalizeReportingLabel(field.label),
      fieldType = field.$input?.type || field.type;
    "file" === fieldType && /\bcover[\s_-]*letter\b/i.test(normalizedLabel)
      ? coverLetterFileLabels.add(normalizedLabel)
      : fieldType && "file" !== fieldType && nonFileLabels.add(normalizedLabel)
  }
  return label => !isEducationEmploymentProgressLabel(label)
    && !/^skills?$/.test(normalizeReportingLabel(label))
    && !isResumeFieldLabel(label)
    && (!coverLetterFileLabels.has(normalizeReportingLabel(label)) || nonFileLabels.has(normalizeReportingLabel(label)))
}
function intersectLabels(labels, allowedLabels) {
  let allowedLabelSet = new Set(allowedLabels);
  return [...new Set(labels)].filter(label => allowedLabelSet.has(label))
}
function filterAutofillSubmitStatusSections(submitStatus, fields = []) {
  let filteredStatus = { ...submitStatus },
    shouldReportField = createAutofillFieldReportingFilter(fields),
    hasChanges = false;
  for (let sectionKey of ["totalFields", "requiredFields", "filledFields", "missingFields", "filledRequiredFields"]) {
    let sectionLabels = submitStatus[sectionKey];
    if (!Array.isArray(sectionLabels)) continue;
    let filteredLabels = sectionLabels.filter(shouldReportField);
    filteredLabels.length !== sectionLabels.length && (filteredStatus[sectionKey] = filteredLabels, hasChanges = true)
  }
  return hasChanges
    && (Array.isArray(filteredStatus.totalFields)
      && (filteredStatus.totalCount = filteredStatus.totalFields.length,
        Array.isArray(filteredStatus.filledFields)
          && (filteredStatus.filledCount = intersectLabels(filteredStatus.totalFields, filteredStatus.filledFields).length)),
      Array.isArray(filteredStatus.requiredFields)
        && (filteredStatus.requiredCount = filteredStatus.requiredFields.length,
          Array.isArray(filteredStatus.filledFields)
            && (filteredStatus.filledRequiredFields = intersectLabels(filteredStatus.requiredFields, filteredStatus.filledFields),
              filteredStatus.filledRequiredCount = filteredStatus.filledRequiredFields.length))),
    submitStatus.formData
      && "object" == typeof submitStatus.formData
      && !Array.isArray(submitStatus.formData)
      && (filteredStatus.formData = Object.fromEntries(Object.entries(submitStatus.formData)
        .filter(([fieldKey, fieldValue]) => {
          let fieldLabel = fieldValue?.label;
          return shouldReportField(fieldKey) && !("string" == typeof fieldLabel && !shouldReportField(fieldLabel))
        }))),
    Array.isArray(submitStatus.userInput)
      && (filteredStatus.userInput = submitStatus.userInput.filter(userInputEntry => shouldReportField(userInputEntry.question))),
    filteredStatus
}
