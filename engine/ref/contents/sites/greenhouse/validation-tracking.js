var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildGreenhouseRuntimeValidationTrackingData",
    () => buildGreenhouseRuntimeValidationTrackingData
  ),
  parcelHelpers.export(
    exports,
    "getGreenhouseRuntimeValidationLogEntries",
    () => getGreenhouseRuntimeValidationLogEntries
  );
var _rulesContract = require("./rules-contract");
let getDefaultLocationLabel = _rulesContract.locationField.defaultLabel,
  getEducationRecordLabels = () => (0, _rulesContract.education).recordLabels();
function toTextValue(value) {
  return "string" == typeof value
    ? value.trim()
    : Array.isArray(value) ? value.find(item => "string" == typeof item && item.trim()) ?? "" : ""
}
function normalizeForComparison(value) {
  return String(value ?? "").trim().toLowerCase().replace(/&/g, " and ").replace(
    /[^\p{L}\p{N}]+/gu,
    ""
  )
}
function addCandidate(candidates, value) {
  if (Array.isArray(value)) {
    value.forEach(item => addCandidate(candidates, item));
    return
  }
  let text = toTextValue(value);
  if (!text) return;
  let normalizedText = normalizeForComparison(text);
  !normalizedText
    || candidates.some(candidate => normalizeForComparison(candidate) === normalizedText)
    || candidates.push(text)
}
function normalizeLabel(label) {
  return String(label ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findRecordValue(record, label) {
  if (!record) return { found: false, value: "" };
  if (Object.prototype.hasOwnProperty.call(record, label)) return { found: true, value: toTextValue(record[label]) };
  let normalizedLabel = normalizeLabel(label);
  for (let[key, value]of Object.entries(record))
    if (normalizeLabel(key) === normalizedLabel) return { found: true, value: toTextValue(value) };
  return { found: false, value: "" }
}
function getResolveValue(resolveRecord, fieldType) {
  return "school" === fieldType ? toTextValue(resolveRecord?.school) : toTextValue(resolveRecord?.discipline)
}
function getResolvePayload(resolveRecord, fieldType) {
  return "school" === fieldType ? resolveRecord?.schoolPayload : resolveRecord?.disciplinePayload
}
function collectAttemptedCandidates({ record: record, resolveRecord: resolveRecord, fieldType: fieldType }) {
  let candidates = [],
    resolvePayload = getResolvePayload(resolveRecord, fieldType);
  return addCandidate(candidates, getResolveValue(resolveRecord, fieldType)),
    addCandidate(candidates, resolvePayload?.original_answer),
    "school" === fieldType
      ? (addCandidate(candidates, record?.rawSchool),
        addCandidate(candidates, record?.["School original answer"]),
        addCandidate(candidates, record?.School))
      : (addCandidate(candidates, record?.rawMajor),
        addCandidate(candidates, record?.rawDegree),
        addCandidate(candidates, record?.["Discipline original answer"]),
        addCandidate(candidates, record?.Discipline)),
    candidates
}
function buildValidationResult({
  sourceValue: sourceValue,
  resolveValue: resolveValue,
  committedValue: committedValue,
  attemptedCandidates: attemptedCandidates,
  fallbackValue: fallbackValue
}) {
  let normalizedCommittedValue = normalizeForComparison(committedValue),
    isCommittedAttempted = !!normalizedCommittedValue
      && attemptedCandidates.some(candidate => normalizeForComparison(candidate) === normalizedCommittedValue);
  return {
    status: attemptedCandidates.length
      ? normalizedCommittedValue
        ? isCommittedAttempted
          ? fallbackValue && normalizeForComparison(fallbackValue) === normalizedCommittedValue ? "fallback_matched" : "matched"
          : "mismatched"
        : "empty"
      : "not_checked",
    sourceValue: sourceValue,
    resolveValue: resolveValue,
    committedValue: committedValue,
    attemptedCandidates: attemptedCandidates
  }
}
function findRetryResult(retryResults, fieldType, index) {
  return retryResults?.find(retryResult => retryResult.fieldType === fieldType && ("location" === fieldType || retryResult.index === index))
}
function getResetStatus(initialStatus) {
  return "empty" === initialStatus
    ? "reset_after_empty"
    : "not_checked" === initialStatus ? "reset_after_not_checked" : "reset_after_mismatch"
}
function applyRetryResult(validation, retryResult) {
  if (!validation || !retryResult) return validation;
  let status = "matched" === validation.status
    ? "retry_matched"
    : "fallback_matched" === validation.status
      ? "retry_fallback_matched"
      : retryResult.resetApplied && "empty" === validation.status
        ? getResetStatus(retryResult.initialStatus)
        : retryResult.resetAttempted || retryResult.resetApplied ? "reset_failed" : validation.status;
  return {
    ...validation,
    status: status,
    initialStatus: retryResult.initialStatus,
    initialCommittedValue: retryResult.initialCommittedValue,
    retryCount: retryResult.retryCount,
    ...undefined !== retryResult.clearApplied ? { clearApplied: retryResult.clearApplied } : {},
    ...undefined !== retryResult.refillApplied ? { refillApplied: retryResult.refillApplied } : {},
    ...undefined !== retryResult.resetAttempted ? { resetAttempted: retryResult.resetAttempted } : {},
    resetApplied: true === retryResult.resetApplied
  }
}
function buildEducationFieldValidation({
  record: record,
  snapshotRecord: snapshotRecord,
  resolveRecord: resolveRecord,
  fieldType: fieldType
}) {
  let fieldLabel = getEducationRecordLabels()[fieldType],
    committed = findRecordValue(snapshotRecord, fieldLabel),
    resolveValue = getResolveValue(resolveRecord, fieldType),
    resolvePayload = getResolvePayload(resolveRecord, fieldType);
  if (!committed.found && !resolveValue && !resolvePayload) return null;
  let attemptedCandidates = collectAttemptedCandidates({ record: record, resolveRecord: resolveRecord, fieldType: fieldType });
  return buildValidationResult({
    sourceValue: resolvePayload?.original_answer ?? attemptedCandidates[0] ?? "",
    resolveValue: resolveValue,
    committedValue: committed.value,
    attemptedCandidates: attemptedCandidates,
    ..."school" === fieldType ? { fallbackValue: (0, _rulesContract.answerRules).schoolFallbackOption() } : {}
  })
}
function buildLocationValidation({ autofillSnapshot: autofillSnapshot, location: location }) {
  if (!location) return null;
  let attemptedCandidates = [];
  for (let candidate of location.attemptedCandidates ?? [])
    addCandidate(attemptedCandidates, candidate);
  addCandidate(attemptedCandidates, location.resolveValue);
  let committed = findRecordValue(autofillSnapshot, location.label);
  return {
    label: location.label,
    ...buildValidationResult({
      sourceValue: location.sourceValue,
      resolveValue: location.resolveValue ?? "",
      committedValue: committed.value,
      attemptedCandidates: attemptedCandidates
    })
  }
}
function buildGreenhouseRuntimeValidationTrackingData({
  educationRecords: educationRecords = [],
  educationSnapshotRecords: educationSnapshotRecords = [],
  educationResolveRecords: educationResolveRecords = [],
  autofillSnapshot: autofillSnapshot,
  location: location,
  retryResults: retryResults
}) {
  let validation = {};
  Array.isArray(educationRecords)
    && educationRecords.length > 0
    && (validation.education = Array.from({ length: educationRecords.length }, (_item, index) => {
      let record = educationRecords[index] ?? {},
        snapshotRecord = educationSnapshotRecords[index],
        resolveRecord = educationResolveRecords[index];
      return {
        school: applyRetryResult(
          buildEducationFieldValidation({
            record: record,
            snapshotRecord: snapshotRecord,
            resolveRecord: resolveRecord,
            fieldType: "school"
          }),
          findRetryResult(retryResults, "school", index)
        ),
        discipline: applyRetryResult(
          buildEducationFieldValidation({
            record: record,
            snapshotRecord: snapshotRecord,
            resolveRecord: resolveRecord,
            fieldType: "discipline"
          }),
          findRetryResult(retryResults, "discipline", index)
        )
      }
    }));
  let locationValidation = applyRetryResult(
    buildLocationValidation({ autofillSnapshot: autofillSnapshot, location: location }),
    findRetryResult(retryResults, "location")
  );
  return locationValidation && (validation.location = locationValidation),
    Object.keys(validation).length > 0 ? { validation: validation } : {}
}
function buildValidationLogEntry(validation, fieldType, fieldLabel, index) {
  return {
    ..."number" == typeof index ? { index: index } : {},
    fieldType: fieldType,
    fieldLabel: fieldLabel,
    level: "matched" === validation.status || "retry_matched" === validation.status ? "info" : "warn",
    status: validation.status,
    committedValue: validation.committedValue ?? "",
    attemptedCandidates: Array.isArray(validation.attemptedCandidates) ? validation.attemptedCandidates : []
  }
}
function getGreenhouseRuntimeValidationLogEntries(trackingData) {
  let logEntries = [],
    educationValidations = trackingData?.validation?.education;
  Array.isArray(educationValidations)
    && educationValidations.forEach((educationValidation, index) => {
      (0, _rulesContract.education).resolvableLabels()
        .forEach(fieldType => {
          let fieldValidation = educationValidation?.[fieldType];
          fieldValidation?.status
            && logEntries.push(buildValidationLogEntry(
              fieldValidation,
              fieldType,
              getEducationRecordLabels()[fieldType],
              index
            ))
        })
    });
  let locationValidation = trackingData?.validation?.location;
  return locationValidation?.status
    && logEntries.push(buildValidationLogEntry(
      locationValidation,
      "location",
      locationValidation.label || getDefaultLocationLabel()
    )),
    logEntries
}
