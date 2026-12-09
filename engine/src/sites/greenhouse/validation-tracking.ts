import { locationField, education, answerRules } from "./rules-contract";
const getDefaultLocationLabel = locationField.defaultLabel;
const getEducationRecordLabels = () => education.recordLabels();
function toTextValue(value) {
  return typeof value === "string" ? value.trim() : Array.isArray(value) ? value.find(item => typeof item === "string" && item.trim()) ?? "" : "";
}
function normalizeForComparison(value) {
  return String(value ?? "").trim().toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, "");
}
function addCandidate(candidates, value) {
  if (Array.isArray(value)) {
    value.forEach(item => addCandidate(candidates, item));
    return;
  }
  const text = toTextValue(value);
  if (!text) return;
  const normalizedText = normalizeForComparison(text);
  if (!(!normalizedText || candidates.some(candidate => normalizeForComparison(candidate) === normalizedText))) candidates.push(text);
}
function normalizeLabel(label) {
  return String(label ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findRecordValue(record, label) {
  if (!record) return {
    found: false,
    value: ""
  };
  if (Object.prototype.hasOwnProperty.call(record, label)) return {
    found: true,
    value: toTextValue(record[label])
  };
  const normalizedLabel = normalizeLabel(label);
  for (const [key, value] of Object.entries(record)) if (normalizeLabel(key) === normalizedLabel) return {
    found: true,
    value: toTextValue(value)
  };
  return {
    found: false,
    value: ""
  };
}
function getResolveValue(resolveRecord, fieldType) {
  return fieldType === "school" ? toTextValue(resolveRecord?.school) : toTextValue(resolveRecord?.discipline);
}
function getResolvePayload(resolveRecord, fieldType) {
  return fieldType === "school" ? resolveRecord?.schoolPayload : resolveRecord?.disciplinePayload;
}
function collectAttemptedCandidates({
  record,
  resolveRecord,
  fieldType
}) {
  const candidates = [];
  const resolvePayload = getResolvePayload(resolveRecord, fieldType);
  addCandidate(candidates, getResolveValue(resolveRecord, fieldType));
  addCandidate(candidates, resolvePayload?.original_answer);
  if (fieldType === "school") {
    addCandidate(candidates, record?.rawSchool);
    addCandidate(candidates, record?.["School original answer"]);
    addCandidate(candidates, record?.School);
  } else {
    addCandidate(candidates, record?.rawMajor);
    addCandidate(candidates, record?.rawDegree);
    addCandidate(candidates, record?.["Discipline original answer"]);
    addCandidate(candidates, record?.Discipline);
  }
  return candidates;
}
function buildValidationResult({
  sourceValue,
  resolveValue,
  committedValue,
  attemptedCandidates,
  fallbackValue
}: Record<string, any>) {
  const normalizedCommittedValue = normalizeForComparison(committedValue);
  const isCommittedAttempted = !!normalizedCommittedValue && attemptedCandidates.some(candidate => normalizeForComparison(candidate) === normalizedCommittedValue);
  return {
    status: attemptedCandidates.length ? normalizedCommittedValue ? isCommittedAttempted ? fallbackValue && normalizeForComparison(fallbackValue) === normalizedCommittedValue ? "fallback_matched" : "matched" : "mismatched" : "empty" : "not_checked",
    sourceValue,
    resolveValue,
    committedValue,
    attemptedCandidates
  };
}
function findRetryResult(retryResults, fieldType, index?) {
  return retryResults?.find(retryResult => retryResult.fieldType === fieldType && (fieldType === "location" || retryResult.index === index));
}
function getResetStatus(initialStatus) {
  return initialStatus === "empty" ? "reset_after_empty" : initialStatus === "not_checked" ? "reset_after_not_checked" : "reset_after_mismatch";
}
function applyRetryResult(validation, retryResult) {
  if (!validation || !retryResult) return validation;
  const status = validation.status === "matched" ? "retry_matched" : validation.status === "fallback_matched" ? "retry_fallback_matched" : retryResult.resetApplied && validation.status === "empty" ? getResetStatus(retryResult.initialStatus) : retryResult.resetAttempted || retryResult.resetApplied ? "reset_failed" : validation.status;
  return {
    ...validation,
    status,
    initialStatus: retryResult.initialStatus,
    initialCommittedValue: retryResult.initialCommittedValue,
    retryCount: retryResult.retryCount,
    ...(retryResult.clearApplied !== undefined ? {
      clearApplied: retryResult.clearApplied
    } : {}),
    ...(retryResult.refillApplied !== undefined ? {
      refillApplied: retryResult.refillApplied
    } : {}),
    ...(retryResult.resetAttempted !== undefined ? {
      resetAttempted: retryResult.resetAttempted
    } : {}),
    resetApplied: retryResult.resetApplied === true
  };
}
function buildEducationFieldValidation({
  record,
  snapshotRecord,
  resolveRecord,
  fieldType
}) {
  const fieldLabel = getEducationRecordLabels()[fieldType];
  const committed = findRecordValue(snapshotRecord, fieldLabel);
  const resolveValue = getResolveValue(resolveRecord, fieldType);
  const resolvePayload = getResolvePayload(resolveRecord, fieldType);
  if (!committed.found && !resolveValue && !resolvePayload) return null;
  const attemptedCandidates = collectAttemptedCandidates({
    record,
    resolveRecord,
    fieldType
  });
  return buildValidationResult({
    sourceValue: resolvePayload?.original_answer ?? attemptedCandidates[0] ?? "",
    resolveValue,
    committedValue: committed.value,
    attemptedCandidates,
    ...(fieldType === "school" ? {
      fallbackValue: answerRules.schoolFallbackOption()
    } : {})
  });
}
function buildLocationValidation({
  autofillSnapshot,
  location
}) {
  if (!location) return null;
  const attemptedCandidates = [];
  for (const candidate of location.attemptedCandidates ?? []) addCandidate(attemptedCandidates, candidate);
  addCandidate(attemptedCandidates, location.resolveValue);
  const committed = findRecordValue(autofillSnapshot, location.label);
  return {
    label: location.label,
    ...buildValidationResult({
      sourceValue: location.sourceValue,
      resolveValue: location.resolveValue ?? "",
      committedValue: committed.value,
      attemptedCandidates
    })
  };
}
export function buildGreenhouseRuntimeValidationTrackingData({
  educationRecords = [],
  educationSnapshotRecords = [],
  educationResolveRecords = [],
  autofillSnapshot,
  location,
  retryResults
}) {
  const validation: Record<string, any> = {};
  if (Array.isArray(educationRecords) && educationRecords.length > 0) validation.education = Array.from({
    length: educationRecords.length
  }, (_item, index) => {
    const record = educationRecords[index] ?? {};
    const snapshotRecord = educationSnapshotRecords[index];
    const resolveRecord = educationResolveRecords[index];
    return {
      school: applyRetryResult(buildEducationFieldValidation({
        record,
        snapshotRecord,
        resolveRecord,
        fieldType: "school"
      }), findRetryResult(retryResults, "school", index)),
      discipline: applyRetryResult(buildEducationFieldValidation({
        record,
        snapshotRecord,
        resolveRecord,
        fieldType: "discipline"
      }), findRetryResult(retryResults, "discipline", index))
    };
  });
  const locationValidation = applyRetryResult(buildLocationValidation({
    autofillSnapshot,
    location
  }), findRetryResult(retryResults, "location"));
  if (locationValidation) validation.location = locationValidation;
  return Object.keys(validation).length > 0 ? {
    validation
  } : {};
}
function buildValidationLogEntry(validation, fieldType, fieldLabel, index?) {
  return {
    ...(typeof index === "number" ? {
      index
    } : {}),
    fieldType,
    fieldLabel,
    level: validation.status === "matched" || validation.status === "retry_matched" ? "info" : "warn",
    status: validation.status,
    committedValue: validation.committedValue ?? "",
    attemptedCandidates: Array.isArray(validation.attemptedCandidates) ? validation.attemptedCandidates : []
  };
}
export function getGreenhouseRuntimeValidationLogEntries(trackingData) {
  const logEntries = [];
  const educationValidations = trackingData?.validation?.education;
  if (Array.isArray(educationValidations)) educationValidations.forEach((educationValidation, index) => {
    education.resolvableLabels().forEach(fieldType => {
      const fieldValidation = educationValidation?.[fieldType];
      if (fieldValidation?.status) logEntries.push(buildValidationLogEntry(fieldValidation, fieldType, getEducationRecordLabels()[fieldType], index));
    });
  });
  const locationValidation = trackingData?.validation?.location;
  if (locationValidation?.status) logEntries.push(buildValidationLogEntry(locationValidation, "location", locationValidation.label || getDefaultLocationLabel()));
  return logEntries;
}
