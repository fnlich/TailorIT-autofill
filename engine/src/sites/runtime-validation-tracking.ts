import { trackEvent as trackEventFromTrace } from "../utils/trace";
import { RUNTIME_VALIDATION_DEVIATION_EVENT } from "../constants/sites/shared";
export { RUNTIME_VALIDATION_DEVIATION_EVENT };
function hasValidationDeviation(validation) {
  return !!validation?.status && (validation.status !== "matched" || Number(validation.retryCount ?? 0) > 0 || validation.resetApplied === true);
}
function buildDeviationRecord({
  fieldLabel,
  fieldType,
  index,
  section,
  validation
}: Record<string, any>) {
  return {
    section,
    ...(typeof index === "number" ? {
      index
    } : {}),
    fieldType,
    ...(fieldLabel ? {
      fieldLabel
    } : {}),
    status: validation.status,
    ...(validation.initialStatus ? {
      initialStatus: validation.initialStatus
    } : {}),
    ...(validation.initialCommittedValue !== undefined ? {
      initialCommittedValue: validation.initialCommittedValue
    } : {}),
    ...(validation.retryCount !== undefined ? {
      retryCount: validation.retryCount
    } : {}),
    ...(validation.resetApplied !== undefined ? {
      resetApplied: validation.resetApplied
    } : {}),
    ...(validation.clearApplied !== undefined ? {
      clearApplied: validation.clearApplied
    } : {}),
    ...(validation.refillApplied !== undefined ? {
      refillApplied: validation.refillApplied
    } : {}),
    ...(validation.resetAttempted !== undefined ? {
      resetAttempted: validation.resetAttempted
    } : {}),
    sourceValue: validation.sourceValue ?? "",
    resolveValue: validation.resolveValue ?? "",
    committedValue: validation.committedValue ?? "",
    attemptedCandidates: Array.isArray(validation.attemptedCandidates) ? validation.attemptedCandidates : []
  };
}
export function getRuntimeValidationDeviationRecords(trackingData) {
  const records = [];
  const educationValidations = trackingData?.validation?.education;
  if (Array.isArray(educationValidations)) educationValidations.forEach((educationEntry, entryIndex) => {
    ["school", "discipline"].forEach(fieldType => {
      const fieldValidation = educationEntry?.[fieldType];
      if (hasValidationDeviation(fieldValidation)) records.push(buildDeviationRecord({
        section: "education",
        index: entryIndex,
        fieldType,
        validation: fieldValidation
      }));
    });
  });
  const locationValidation = trackingData?.validation?.location;
  if (hasValidationDeviation(locationValidation)) records.push(buildDeviationRecord({
    section: "location",
    fieldType: "location",
    fieldLabel: locationValidation.label,
    validation: locationValidation
  }));
  return records;
}
export function buildRuntimeValidationDeviationEventPayload({
  formUrl,
  source,
  trackingData
}) {
  const deviations = getRuntimeValidationDeviationRecords(trackingData);
  return deviations.length === 0 ? null : {
    formUrl,
    source,
    validation: {
      deviationCount: deviations.length,
      deviations
    }
  };
}
export function sendRuntimeValidationDeviationEvent(params, trackEvent = trackEventFromTrace) {
  const payload = buildRuntimeValidationDeviationEventPayload(params);
  if (payload) trackEvent(RUNTIME_VALIDATION_DEVIATION_EVENT, payload);
}
