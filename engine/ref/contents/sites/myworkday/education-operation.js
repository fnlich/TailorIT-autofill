var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildWorkdayEducationRuntimeValidationRetryRecord",
    () => buildWorkdayEducationRuntimeValidationRetryRecord
  ),
  parcelHelpers.export(
    exports,
    "shouldResolveWorkdayEducationLabel",
    () => shouldResolveWorkdayEducationLabel
  ),
  parcelHelpers.export(
    exports,
    "getWorkdayEducationOriginalAnswerFromRecord",
    () => getWorkdayEducationOriginalAnswerFromRecord
  ),
  parcelHelpers.export(
    exports,
    "buildWorkdayEducationOperation",
    () => buildWorkdayEducationOperation
  ),
  parcelHelpers.export(
    exports,
    "mergeWorkdayEducationOperationIntoRecord",
    () => mergeWorkdayEducationOperationIntoRecord
  ),
  parcelHelpers.export(
    exports,
    "applyWorkdayEducationResolveResult",
    () => applyWorkdayEducationResolveResult
  ),
  parcelHelpers.export(
    exports,
    "buildWorkdayEducationResolveTrackingData",
    () => buildWorkdayEducationResolveTrackingData
  ),
  parcelHelpers.export(
    exports,
    "buildWorkdayEducationRuntimeValidationTrackingData",
    () => buildWorkdayEducationRuntimeValidationTrackingData
  ),
  parcelHelpers.export(
    exports,
    "getWorkdayEducationRuntimeValidationLogEntries",
    () => getWorkdayEducationRuntimeValidationLogEntries
  ),
  parcelHelpers.export(
    exports,
    "getUnresolvedWorkdayEducationRuntimeValidationLogEntries",
    () => getUnresolvedWorkdayEducationRuntimeValidationLogEntries
  ),
  parcelHelpers.export(
    exports,
    "resolveWorkdayEducationRecord",
    () => resolveWorkdayEducationRecord
  ),
  parcelHelpers.export(
    exports,
    "resolveWorkdayEducationRecordsInParallel",
    () => resolveWorkdayEducationRecordsInParallel
  );
var _resolveTraceTracking = require("~contents/sites/resolve-trace-tracking"),
  _enums = require("../../../core/enums"),
  _rulesContract = require("./rules-contract");
function buildWorkdayEducationRuntimeValidationRetryRecord({ record: record, ruleLabel: ruleLabel, attemptedCandidates: attemptedCandidates }) {
  let uniqueCandidates = Array.from(new Set(attemptedCandidates.map(candidate => String(candidate ?? "").trim()).filter(Boolean)));
  return ruleLabel && 0 !== uniqueCandidates.length ? { ...record, [ruleLabel]: uniqueCandidates } : { ...record }
}
let EDUCATION_FIELD_LABELS = { school: "School", discipline: "Field of Study", degree: "Degree" },
  EDUCATION_FIELD_TYPE_ALIASES = {
    school: new Set(["school"]),
    discipline: new Set(["fieldofstudy", "discipline"]),
    degree: new Set(["degree"])
  };
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase()
}
function getEducationFieldType(label) {
  return (0, _rulesContract.answerFormatting).educationFieldTypeByLabel(normalizeText(label))
}
function getEducationRecordKey(label) {
  return (0, _rulesContract.answerFormatting).educationRecordKeyByLabel(normalizeText(label)) ?? label
}
function getOperationFieldType(operation) {
  return "string" == typeof operation?.field_type && operation.field_type.trim() ? normalizeText(operation.field_type) : ""
}
function isOperationForFieldType(operation, fieldType) {
  return EDUCATION_FIELD_TYPE_ALIASES[fieldType].has(getOperationFieldType(operation))
}
function findEducationOperation(record, fieldType) {
  let operations = Array.isArray(record?.operation) ? record.operation : [];
  return operations.find(operation => isOperationForFieldType(operation ?? {}, fieldType)) ?? null
}
function toOriginalAnswerPayload(operation) {
  return operation ? { original_answer: String(operation.original_answer ?? "") } : null
}
function buildEducationResolveTrace(records) {
  return Array.from({ length: records.length }, (_value, index) => {
    let record = records[index] ?? {},
      schoolOperation = findEducationOperation(record, "school"),
      disciplineOperation = findEducationOperation(record, "discipline"),
      degreeOperation = findEducationOperation(record, "degree");
    return {
      recordIndex: index,
      school: (0, _resolveTraceTracking.buildResolveTraceField)(
        "school",
        schoolOperation,
        getResolvedEducationValue(record, "school")
      ),
      discipline: (0, _resolveTraceTracking.buildResolveTraceField)(
        "discipline",
        disciplineOperation,
        getResolvedEducationValue(record, "discipline")
      ),
      degree: (0, _resolveTraceTracking.buildResolveTraceField)(
        "degree",
        degreeOperation,
        getResolvedEducationValue(record, "degree")
      )
    }
  })
}
function buildEducationCommonPayload(records) {
  let schoolRecord = records.find(record => findEducationOperation(record ?? {}, "school")),
    disciplineRecord = records.find(record => findEducationOperation(record ?? {}, "discipline")),
    degreeRecord = records.find(record => findEducationOperation(record ?? {}, "degree"));
  return {
    school: (0, _resolveTraceTracking.cloneAutofillOperationCommon)(findEducationOperation(schoolRecord ?? {}, "school")),
    discipline: (0, _resolveTraceTracking.cloneAutofillOperationCommon)(findEducationOperation(disciplineRecord ?? {}, "discipline")),
    degree: (0, _resolveTraceTracking.cloneAutofillOperationCommon)(findEducationOperation(degreeRecord ?? {}, "degree"))
  }
}
function getResolvedEducationValue(record, fieldType) {
  return "school" === fieldType
    ? getFirstString(record?.["School or University"]) || getFirstString(record?.School)
    : "degree" === fieldType
      ? getFirstString(record?.Degree) || getFirstString(record?.rawDegree)
      : getFirstString(record?.["Field of Study"]) || getFirstString(record?.Study)
}
function isResolvableEducationRule(rule) {
  let fieldType = getEducationFieldType(rule.label);
  return !!fieldType
    && ("school" === fieldType
      ? rule.type === _enums.FIELD_TYPE.SEARCH || rule.type === _enums.FIELD_TYPE.MULTI_SELECT
      : "discipline" === fieldType)
}
function getFirstSelectedValue(result) {
  return result.selected_values.find(value => "string" == typeof value && value.trim()) ?? ""
}
function getFirstString(value) {
  return "string" == typeof value
    ? value.trim()
    : Array.isArray(value) ? value.find(item => "string" == typeof item && item.trim()) ?? "" : ""
}
function isNumericIdValue(value) {
  let text = value.trim();
  if (!text) return false;
  if (/^\d+$/.test(text)) return true;
  try {
    let parsed = JSON.parse(text);
    if (Array.isArray(parsed) && parsed.length > 0)
      return parsed.every(item => "string" == typeof item && /^\d+$/.test(item.trim()))
  } catch {}
  return false
}
function normalizeCompareKey(value) {
  return String(value ?? "").trim().toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "")
}
function addUniqueCandidate(candidates, value) {
  let candidate = getFirstString(value);
  if (!candidate) return;
  let candidateKey = normalizeCompareKey(candidate);
  !candidateKey
    || candidates.some(existingCandidate => normalizeCompareKey(existingCandidate) === candidateKey)
    || candidates.push(candidate)
}
function getAttemptedCandidates(record, fieldType) {
  let operation = findEducationOperation(record, fieldType),
    candidates = [];
  return operation
    ? (addUniqueCandidate(candidates, getResolvedEducationValue(record, fieldType)),
      addUniqueCandidate(candidates, operation.original_answer))
    : (addUniqueCandidate(candidates, getResolvedEducationValue(record, fieldType)),
      "discipline" === fieldType
        ? (addUniqueCandidate(candidates, record?.rawDegree),
          addUniqueCandidate(candidates, record?.Study))
        : "degree" === fieldType
          ? (addUniqueCandidate(candidates, record?.rawDegree),
            addUniqueCandidate(candidates, record?.Degree))
          : (addUniqueCandidate(candidates, record?.rawSchool),
            addUniqueCandidate(candidates, record?.School))),
    candidates
}
function getCommittedValue(snapshotRecord, fieldType) {
  return snapshotRecord
    ? "discipline" === fieldType
      ? getFirstString(snapshotRecord?.["Field of Study"]) || getFirstString(snapshotRecord?.Study)
      : "degree" === fieldType
        ? getFirstString(snapshotRecord?.Degree)
        : getFirstString(snapshotRecord?.["School or University"]) || getFirstString(snapshotRecord?.School)
    : ""
}
function buildFieldValidationResult({ record: record, snapshotRecord: snapshotRecord, fieldType: fieldType }) {
  let operation = findEducationOperation(record ?? {}, fieldType),
    attemptedCandidates = getAttemptedCandidates(record ?? {}, fieldType),
    committedValue = getCommittedValue(snapshotRecord, fieldType),
    committedKey = normalizeCompareKey(committedValue),
    isMatched = !!committedKey && attemptedCandidates.some(candidate => normalizeCompareKey(candidate) === committedKey);
  return {
    status: attemptedCandidates.length ? committedKey ? isMatched ? "matched" : "mismatched" : "empty" : "not_checked",
    sourceValue: operation?.original_answer ?? attemptedCandidates[0] ?? "",
    resolveValue: operation ? getResolvedEducationValue(record ?? {}, fieldType) : "",
    committedValue: committedValue,
    attemptedCandidates: attemptedCandidates
  }
}
function findRetryState(retryStates, fieldType, index) {
  return retryStates?.find(retryState => retryState.fieldType === fieldType && retryState.index === index)
}
function getResetStatus(initialStatus) {
  return "empty" === initialStatus
    ? "reset_after_empty"
    : "not_checked" === initialStatus ? "reset_after_not_checked" : "reset_after_mismatch"
}
function applyRetryState(validation, retryState) {
  return validation && retryState
    ? {
      ...validation,
      status: retryState.resetApplied
        ? getResetStatus(retryState.initialStatus)
        : "matched" === validation.status ? "retry_matched" : validation.status,
      initialStatus: retryState.initialStatus,
      initialCommittedValue: retryState.initialCommittedValue,
      retryCount: retryState.retryCount,
      resetApplied: true === retryState.resetApplied
    }
    : validation
}
function shouldValidateSchool({ record: record, rule: rule }) {
  return !!ruleHasEducationField(rule, "school")
    && (!!findEducationOperation(record ?? {}, "school")
      || (rule?.children ?? []).some(child => "school" === getEducationFieldType(child.label) && isResolvableEducationRule(child)))
}
function ruleHasEducationField(rule, fieldType) {
  return !rule || (rule.children ?? []).some(child => getEducationFieldType(child.label) === fieldType)
}
function shouldResolveWorkdayEducationLabel(label) {
  let fieldType = getEducationFieldType(label);
  return "discipline" === fieldType
}
function getWorkdayEducationOriginalAnswerFromRecord(record, label) {
  let fieldType = getEducationFieldType(label);
  if ("school" === fieldType) {
    let rawSchool = getFirstString(record?.rawSchool);
    if (rawSchool) return rawSchool;
    let schoolOrUniversity = getFirstString(record?.["School or University"]);
    return schoolOrUniversity || getFirstString(record?.School)
  }
  if ("degree" === fieldType) {
    let rawDegree = getFirstString(record?.rawDegree);
    return rawDegree || getFirstString(record?.Degree)
  }
  let fieldOfStudy = getFirstString(record?.["Field of Study"]);
  if (fieldOfStudy && !isNumericIdValue(fieldOfStudy)) return fieldOfStudy;
  let study = getFirstString(record?.Study);
  if (study && !isNumericIdValue(study)) return study;
  let fallbackRawDegree = getFirstString(record?.rawDegree);
  return fallbackRawDegree || ""
}
function buildWorkdayEducationOperation({ apiBase: apiBase, label: label, originalAnswer: originalAnswer }) {
  let fieldType = getEducationFieldType(label);
  if (!apiBase || !apiBase.trim())
    throw Error(`Unable to build workday education operation for ${label}: apiBase is empty`);
  if (!fieldType)
    throw Error(`Unable to build workday education operation for ${label}: unsupported label`);
  let operationConfigs = {
      school: {
        question: "What school did you attend?",
        description: "Search and select your school.",
        searchRequestUrl: `${apiBase}${(0, _rulesContract.workdayApi).schoolSearchPath()}`,
        searchParamDescription: "Search term for the school dropdown."
      },
      discipline: {
        question: "What was your field of study?",
        description: "Search and select your field of study.",
        searchRequestUrl: `${apiBase}${(0, _rulesContract.workdayApi).fieldOfStudySearchPath()}`,
        searchParamDescription: "Search term for the field of study dropdown."
      },
      degree: {
        question: "What degree did you earn?",
        description: "Search and select your degree.",
        searchRequestUrl: `${apiBase}${(0, _rulesContract.workdayApi).degreeOptionsPath()}`,
        searchParamDescription: "Search term for the degree dropdown."
      }
    },
    {
      question: question,
      description: description,
      searchRequestUrl: searchRequestUrl,
      searchParamDescription: searchParamDescription
    } = operationConfigs[fieldType];
  return {
    field_type: fieldType,
    question: question,
    description: description,
    original_answer: originalAnswer,
    search_request_schema: {
      url: searchRequestUrl,
      allowed_methods: ["GET"],
      headers: { accept: "application/json" },
      params: [
        {
          name: (0, _rulesContract.workdayApi).searchParamName(),
          location: "query",
          description: searchParamDescription,
          default_value: "",
          isSearchParam: true
        }
      ]
    }
  }
}
function mergeWorkdayEducationOperationIntoRecord(record, label, operation) {
  let operations = Array.isArray(record.operation) ? [...record.operation] : [],
    mergedRecord = { ...record, operation: operations },
    fieldType = getEducationFieldType(label)
      ?? ("school" === getOperationFieldType(operation)
        ? "school"
        : "degree" === getOperationFieldType(operation) ? "degree" : "discipline"),
    existingIndex = operations.findIndex(existingOperation => isOperationForFieldType(existingOperation ?? {}, fieldType));
  return existingIndex >= 0 ? operations.splice(existingIndex, 1, operation) : operations.push(operation),
    mergedRecord
}
function applyWorkdayEducationResolveResult({ record: record, label: label, operation: operation, result: result }) {
  if ("SELECT_OPTIONS" !== result.action) return record;
  let selectedValue = getFirstSelectedValue(result);
  return selectedValue
    ? {
      ...mergeWorkdayEducationOperationIntoRecord(record, label, operation),
      [getEducationRecordKey(label)]: selectedValue
    }
    : record
}
function buildWorkdayEducationResolveTrackingData(records) {
  return Array.isArray(records) && 0 !== records.length
    ? {
      resolve: {
        education: Array.from({ length: records.length }, (_value, index) => {
          let record = records[index],
            schoolOperation = findEducationOperation(record ?? {}, "school"),
            disciplineOperation = findEducationOperation(record ?? {}, "discipline"),
            degreeOperation = findEducationOperation(record ?? {}, "degree");
          return {
            school: schoolOperation ? getResolvedEducationValue(record ?? {}, "school") : "",
            discipline: disciplineOperation ? getResolvedEducationValue(record ?? {}, "discipline") : "",
            degree: degreeOperation ? getResolvedEducationValue(record ?? {}, "degree") : ""
          }
        })
      },
      resolvePayload: {
        educationCommon: buildEducationCommonPayload(records),
        education: Array.from({ length: records.length }, (_value, index) => {
          let record = records[index];
          return {
            school: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "school")),
            discipline: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "discipline")),
            degree: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "degree"))
          }
        })
      },
      resolveTrace: { education: buildEducationResolveTrace(records) }
    }
    : {}
}
function scoreSnapshotMatch(record, snapshotRecord) {
  return snapshotRecord
    ? ["school", "discipline", "degree"].map(fieldType => {
        let committedKey = normalizeCompareKey(getCommittedValue(snapshotRecord, fieldType));
        return committedKey
          && getAttemptedCandidates(record, fieldType)
            .some(candidate => normalizeCompareKey(candidate) === committedKey)
          ? 1
          : 0
      })
      .reduce(
        (total, score) => total + score,
        0
      )
    : 0
}
function matchSnapshotRecords(records, snapshotRecords) {
  let usedIndexes = new Set;
  return records.map((record, index) => {
    let bestIndex = -1, bestScore = 0;
    for (let snapshotIndex = 0; snapshotIndex < snapshotRecords.length; snapshotIndex++) {
      if (usedIndexes.has(snapshotIndex)) continue;
      let score = scoreSnapshotMatch(record ?? {}, snapshotRecords[snapshotIndex]);
      score > bestScore && (bestScore = score, bestIndex = snapshotIndex)
    }
    return -1 !== bestIndex
      ? (usedIndexes.add(bestIndex), snapshotRecords[bestIndex])
      : usedIndexes.has(index) ? undefined : (usedIndexes.add(index), snapshotRecords[index])
  })
}
function buildWorkdayEducationRuntimeValidationTrackingData(records, snapshotRecords = [], rules = [], retryStates = []) {
  if (!Array.isArray(records) || 0 === records.length) return {};
  let matchedSnapshots = matchSnapshotRecords(records, snapshotRecords);
  return {
    validation: {
      education: Array.from({ length: records.length }, (_value, index) => {
        let record = records[index] ?? {},
          snapshotRecord = matchedSnapshots[index],
          rule = rules[index];
        return {
          school: shouldValidateSchool({ record: record, rule: rule })
            ? applyRetryState(
              buildFieldValidationResult({ record: record, snapshotRecord: snapshotRecord, fieldType: "school" }),
              findRetryState(retryStates, "school", index)
            )
            : null,
          discipline: ruleHasEducationField(rule, "discipline")
            ? applyRetryState(
              buildFieldValidationResult({ record: record, snapshotRecord: snapshotRecord, fieldType: "discipline" }),
              findRetryState(retryStates, "discipline", index)
            )
            : null,
          degree: ruleHasEducationField(rule, "degree")
            ? applyRetryState(
              buildFieldValidationResult({ record: record, snapshotRecord: snapshotRecord, fieldType: "degree" }),
              findRetryState(retryStates, "degree", index)
            )
            : null
        }
      })
    }
  }
}
function getWorkdayEducationRuntimeValidationLogEntries(trackingData) {
  let educationValidations = trackingData?.validation?.education;
  return Array.isArray(educationValidations)
    ? educationValidations.flatMap((validation, index) => ["school", "discipline", "degree"].map(fieldType => {
        let fieldValidation = validation?.[fieldType];
        return fieldValidation?.status
          ? {
            index: index,
            fieldType: fieldType,
            fieldLabel: EDUCATION_FIELD_LABELS[fieldType],
            level: "matched" === fieldValidation.status || "retry_matched" === fieldValidation.status ? "info" : "warn",
            status: fieldValidation.status,
            committedValue: fieldValidation.committedValue ?? "",
            attemptedCandidates: Array.isArray(fieldValidation.attemptedCandidates) ? fieldValidation.attemptedCandidates : []
          }
          : null
      })
      .filter(entry => null !== entry))
    : []
}
function getUnresolvedWorkdayEducationRuntimeValidationLogEntries(trackingData) {
  return getWorkdayEducationRuntimeValidationLogEntries(trackingData)
    .filter(entry => "warn" === entry.level && entry.attemptedCandidates.length > 0)
}
async function resolveWorkdayEducationRecord({ apiBase: apiBase, rule: rule, record: record, resolveOperation: resolveOperation }) {
  if (!isResolvableEducationRule(rule)) return record;
  let originalAnswer = getWorkdayEducationOriginalAnswerFromRecord(record, rule.label);
  if (!originalAnswer) return record;
  let operation = buildWorkdayEducationOperation({ apiBase: apiBase, label: rule.label, originalAnswer: originalAnswer }),
    resolved = await resolveOperation(operation);
  return resolved
    ? applyWorkdayEducationResolveResult({
      record: record,
      label: rule.label,
      operation: resolved.operation,
      result: resolved.result
    })
    : record
}
async function resolveWorkdayEducationRecordsInParallel({ apiBase: apiBase, rules: rules, records: records, resolveOperation: resolveOperation }) {
  let resolvedRecords = await Promise.all(records.map(async(record, index) => {
    if (!record) return record;
    let children = rules[index]?.children ?? [],
      resolvableRules = children.filter(child => isResolvableEducationRule(child));
    if (0 === resolvableRules.length) return record;
    let resolveResults = await Promise.all(resolvableRules.map(async childRule => {
      let originalAnswer = getWorkdayEducationOriginalAnswerFromRecord(record, childRule.label);
      if (!originalAnswer) return null;
      let operation = buildWorkdayEducationOperation({ apiBase: apiBase, label: childRule.label, originalAnswer: originalAnswer }),
        resolved = await resolveOperation(operation);
      return resolved ? {
        label: childRule.label,
        operation: resolved.operation,
        result: resolved.result
      } : null
    }));
    return resolveResults.reduce(
      (currentRecord, resolveResult) => resolveResult
        ? applyWorkdayEducationResolveResult({
          record: currentRecord,
          label: resolveResult.label,
          operation: resolveResult.operation,
          result: resolveResult.result
        })
        : currentRecord,
      record
    )
  }));
  return resolvedRecords.forEach((resolvedRecord, index) => {
    resolvedRecord && (records[index] = resolvedRecord)
  }),
    records
}
