var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "RUNTIME_VALIDATION_DEVIATION_EVENT",
    () => RUNTIME_VALIDATION_DEVIATION_EVENT
  ),
  parcelHelpers.export(
    exports,
    "getRuntimeValidationDeviationRecords",
    () => getRuntimeValidationDeviationRecords
  ),
  parcelHelpers.export(
    exports,
    "buildRuntimeValidationDeviationEventPayload",
    () => buildRuntimeValidationDeviationEventPayload
  ),
  parcelHelpers.export(
    exports,
    "sendRuntimeValidationDeviationEvent",
    () => sendRuntimeValidationDeviationEvent
  );
var _trace = require("~utils/trace");
let RUNTIME_VALIDATION_DEVIATION_EVENT = "autofill_dropdown_validation";
function hasValidationDeviation(validation) {
  return !!validation?.status
    && ("matched" !== validation.status || Number(validation.retryCount ?? 0) > 0 || true === validation.resetApplied)
}
function buildDeviationRecord({
  fieldLabel: fieldLabel,
  fieldType: fieldType,
  index: index,
  section: section,
  validation: validation
}) {
  return {
    section: section,
    ..."number" == typeof index ? { index: index } : {},
    fieldType: fieldType,
    ...fieldLabel ? { fieldLabel: fieldLabel } : {},
    status: validation.status,
    ...validation.initialStatus ? { initialStatus: validation.initialStatus } : {},
    ...undefined !== validation.initialCommittedValue ? { initialCommittedValue: validation.initialCommittedValue } : {},
    ...undefined !== validation.retryCount ? { retryCount: validation.retryCount } : {},
    ...undefined !== validation.resetApplied ? { resetApplied: validation.resetApplied } : {},
    ...undefined !== validation.clearApplied ? { clearApplied: validation.clearApplied } : {},
    ...undefined !== validation.refillApplied ? { refillApplied: validation.refillApplied } : {},
    ...undefined !== validation.resetAttempted ? { resetAttempted: validation.resetAttempted } : {},
    sourceValue: validation.sourceValue ?? "",
    resolveValue: validation.resolveValue ?? "",
    committedValue: validation.committedValue ?? "",
    attemptedCandidates: Array.isArray(validation.attemptedCandidates) ? validation.attemptedCandidates : []
  }
}
function getRuntimeValidationDeviationRecords(trackingData) {
  let records = [],
    educationValidations = trackingData?.validation?.education;
  Array.isArray(educationValidations)
    && educationValidations.forEach((educationEntry, entryIndex) => {
      ["school", "discipline"].forEach(fieldType => {
        let fieldValidation = educationEntry?.[fieldType];
        hasValidationDeviation(fieldValidation)
          && records.push(buildDeviationRecord({
            section: "education",
            index: entryIndex,
            fieldType: fieldType,
            validation: fieldValidation
          }))
      })
    });
  let locationValidation = trackingData?.validation?.location;
  return hasValidationDeviation(locationValidation)
    && records.push(buildDeviationRecord({
      section: "location",
      fieldType: "location",
      fieldLabel: locationValidation.label,
      validation: locationValidation
    })),
    records
}
function buildRuntimeValidationDeviationEventPayload({ formUrl: formUrl, source: source, trackingData: trackingData }) {
  let deviations = getRuntimeValidationDeviationRecords(trackingData);
  return 0 === deviations.length
    ? null
    : {
      formUrl: formUrl,
      source: source,
      validation: { deviationCount: deviations.length, deviations: deviations }
    }
}
function sendRuntimeValidationDeviationEvent(params, trackEvent = _trace.trackEvent) {
  let payload = buildRuntimeValidationDeviationEventPayload(params);
  payload && trackEvent(RUNTIME_VALIDATION_DEVIATION_EVENT, payload)
}
