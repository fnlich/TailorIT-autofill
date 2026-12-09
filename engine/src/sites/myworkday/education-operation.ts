import { buildResolveTraceField, cloneAutofillOperationCommon } from "../resolve-trace-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { answerFormatting, workdayApi } from "./rules-contract";
import { EDUCATION_FIELD_LABELS, EDUCATION_FIELD_TYPE_ALIASES } from "../../constants/sites/myworkday";
export function buildWorkdayEducationRuntimeValidationRetryRecord({
  record,
  ruleLabel,
  attemptedCandidates
}) {
  const uniqueCandidates = Array.from(new Set(attemptedCandidates.map(candidate => String(candidate ?? "").trim()).filter(Boolean)));
  return ruleLabel && uniqueCandidates.length !== 0 ? {
    ...record,
    [ruleLabel]: uniqueCandidates
  } : {
    ...record
  };
}
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase();
}
function getEducationFieldType(label) {
  return answerFormatting.educationFieldTypeByLabel(normalizeText(label));
}
function getEducationRecordKey(label) {
  return answerFormatting.educationRecordKeyByLabel(normalizeText(label)) ?? label;
}
function getOperationFieldType(operation) {
  return typeof operation?.field_type === "string" && operation.field_type.trim() ? normalizeText(operation.field_type) : "";
}
function isOperationForFieldType(operation, fieldType) {
  return EDUCATION_FIELD_TYPE_ALIASES[fieldType].has(getOperationFieldType(operation));
}
function findEducationOperation(record, fieldType) {
  const operations = Array.isArray(record?.operation) ? record.operation : [];
  return operations.find(operation => isOperationForFieldType(operation ?? {}, fieldType)) ?? null;
}
function toOriginalAnswerPayload(operation) {
  return operation ? {
    original_answer: String(operation.original_answer ?? "")
  } : null;
}
function buildEducationResolveTrace(records) {
  return Array.from({
    length: records.length
  }, (_value, index) => {
    const record = records[index] ?? {};
    const schoolOperation = findEducationOperation(record, "school");
    const disciplineOperation = findEducationOperation(record, "discipline");
    const degreeOperation = findEducationOperation(record, "degree");
    return {
      recordIndex: index,
      school: buildResolveTraceField("school", schoolOperation, getResolvedEducationValue(record, "school")),
      discipline: buildResolveTraceField("discipline", disciplineOperation, getResolvedEducationValue(record, "discipline")),
      degree: buildResolveTraceField("degree", degreeOperation, getResolvedEducationValue(record, "degree"))
    };
  });
}
function buildEducationCommonPayload(records) {
  const schoolRecord = records.find(record => findEducationOperation(record ?? {}, "school"));
  const disciplineRecord = records.find(record => findEducationOperation(record ?? {}, "discipline"));
  const degreeRecord = records.find(record => findEducationOperation(record ?? {}, "degree"));
  return {
    school: cloneAutofillOperationCommon(findEducationOperation(schoolRecord ?? {}, "school")),
    discipline: cloneAutofillOperationCommon(findEducationOperation(disciplineRecord ?? {}, "discipline")),
    degree: cloneAutofillOperationCommon(findEducationOperation(degreeRecord ?? {}, "degree"))
  };
}
function getResolvedEducationValue(record, fieldType) {
  return fieldType === "school" ? getFirstString(record?.["School or University"]) || getFirstString(record?.School) : fieldType === "degree" ? getFirstString(record?.Degree) || getFirstString(record?.rawDegree) : getFirstString(record?.["Field of Study"]) || getFirstString(record?.Study);
}
function isResolvableEducationRule(rule) {
  const fieldType = getEducationFieldType(rule.label);
  return !!fieldType && (fieldType === "school" ? rule.type === FIELD_TYPE.SEARCH || rule.type === FIELD_TYPE.MULTI_SELECT : fieldType === "discipline");
}
function getFirstSelectedValue(result) {
  return result.selected_values.find(value => typeof value === "string" && value.trim()) ?? "";
}
function getFirstString(value) {
  return typeof value === "string" ? value.trim() : Array.isArray(value) ? value.find(item => typeof item === "string" && item.trim()) ?? "" : "";
}
function isNumericIdValue(value) {
  const text = value.trim();
  if (!text) return false;
  if (/^\d+$/.test(text)) return true;
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.every(item => typeof item === "string" && /^\d+$/.test(item.trim()));
  } catch {}
  return false;
}
function normalizeCompareKey(value) {
  return String(value ?? "").trim().toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "");
}
function addUniqueCandidate(candidates, value) {
  const candidate = getFirstString(value);
  if (!candidate) return;
  const candidateKey = normalizeCompareKey(candidate);
  if (!(!candidateKey || candidates.some(existingCandidate => normalizeCompareKey(existingCandidate) === candidateKey))) candidates.push(candidate);
}
function getAttemptedCandidates(record, fieldType) {
  const operation = findEducationOperation(record, fieldType);
  const candidates = [];
  if (operation) {
    addUniqueCandidate(candidates, getResolvedEducationValue(record, fieldType));
    addUniqueCandidate(candidates, operation.original_answer);
  } else {
    addUniqueCandidate(candidates, getResolvedEducationValue(record, fieldType));
    if (fieldType === "discipline") {
      addUniqueCandidate(candidates, record?.rawDegree);
      addUniqueCandidate(candidates, record?.Study);
    } else if (fieldType === "degree") {
      addUniqueCandidate(candidates, record?.rawDegree);
      addUniqueCandidate(candidates, record?.Degree);
    } else {
      addUniqueCandidate(candidates, record?.rawSchool);
      addUniqueCandidate(candidates, record?.School);
    }
  }
  return candidates;
}
function getCommittedValue(snapshotRecord, fieldType) {
  return snapshotRecord ? fieldType === "discipline" ? getFirstString(snapshotRecord?.["Field of Study"]) || getFirstString(snapshotRecord?.Study) : fieldType === "degree" ? getFirstString(snapshotRecord?.Degree) : getFirstString(snapshotRecord?.["School or University"]) || getFirstString(snapshotRecord?.School) : "";
}
function buildFieldValidationResult({
  record,
  snapshotRecord,
  fieldType
}) {
  const operation = findEducationOperation(record ?? {}, fieldType);
  const attemptedCandidates = getAttemptedCandidates(record ?? {}, fieldType);
  const committedValue = getCommittedValue(snapshotRecord, fieldType);
  const committedKey = normalizeCompareKey(committedValue);
  const isMatched = !!committedKey && attemptedCandidates.some(candidate => normalizeCompareKey(candidate) === committedKey);
  return {
    status: attemptedCandidates.length ? committedKey ? isMatched ? "matched" : "mismatched" : "empty" : "not_checked",
    sourceValue: operation?.original_answer ?? attemptedCandidates[0] ?? "",
    resolveValue: operation ? getResolvedEducationValue(record ?? {}, fieldType) : "",
    committedValue,
    attemptedCandidates
  };
}
function findRetryState(retryStates, fieldType, index) {
  return retryStates?.find(retryState => retryState.fieldType === fieldType && retryState.index === index);
}
function getResetStatus(initialStatus) {
  return initialStatus === "empty" ? "reset_after_empty" : initialStatus === "not_checked" ? "reset_after_not_checked" : "reset_after_mismatch";
}
function applyRetryState(validation, retryState) {
  return validation && retryState ? {
    ...validation,
    status: retryState.resetApplied ? getResetStatus(retryState.initialStatus) : validation.status === "matched" ? "retry_matched" : validation.status,
    initialStatus: retryState.initialStatus,
    initialCommittedValue: retryState.initialCommittedValue,
    retryCount: retryState.retryCount,
    resetApplied: retryState.resetApplied === true
  } : validation;
}
function shouldValidateSchool({
  record,
  rule
}) {
  return !!ruleHasEducationField(rule, "school") && (!!findEducationOperation(record ?? {}, "school") || (rule?.children ?? []).some(child => getEducationFieldType(child.label) === "school" && isResolvableEducationRule(child)));
}
function ruleHasEducationField(rule, fieldType) {
  return !rule || (rule.children ?? []).some(child => getEducationFieldType(child.label) === fieldType);
}
export function shouldResolveWorkdayEducationLabel(label) {
  const fieldType = getEducationFieldType(label);
  return fieldType === "discipline";
}
export function getWorkdayEducationOriginalAnswerFromRecord(record, label) {
  const fieldType = getEducationFieldType(label);
  if (fieldType === "school") {
    const rawSchool = getFirstString(record?.rawSchool);
    if (rawSchool) return rawSchool;
    const schoolOrUniversity = getFirstString(record?.["School or University"]);
    return schoolOrUniversity || getFirstString(record?.School);
  }
  if (fieldType === "degree") {
    const rawDegree = getFirstString(record?.rawDegree);
    return rawDegree || getFirstString(record?.Degree);
  }
  const fieldOfStudy = getFirstString(record?.["Field of Study"]);
  if (fieldOfStudy && !isNumericIdValue(fieldOfStudy)) return fieldOfStudy;
  const study = getFirstString(record?.Study);
  if (study && !isNumericIdValue(study)) return study;
  const fallbackRawDegree = getFirstString(record?.rawDegree);
  return fallbackRawDegree || "";
}
export function buildWorkdayEducationOperation({
  apiBase,
  label,
  originalAnswer
}) {
  const fieldType = getEducationFieldType(label);
  if (!apiBase || !apiBase.trim()) throw Error(`Unable to build workday education operation for ${label}: apiBase is empty`);
  if (!fieldType) throw Error(`Unable to build workday education operation for ${label}: unsupported label`);
  const operationConfigs = {
    school: {
      question: "What school did you attend?",
      description: "Search and select your school.",
      searchRequestUrl: `${apiBase}${workdayApi.schoolSearchPath()}`,
      searchParamDescription: "Search term for the school dropdown."
    },
    discipline: {
      question: "What was your field of study?",
      description: "Search and select your field of study.",
      searchRequestUrl: `${apiBase}${workdayApi.fieldOfStudySearchPath()}`,
      searchParamDescription: "Search term for the field of study dropdown."
    },
    degree: {
      question: "What degree did you earn?",
      description: "Search and select your degree.",
      searchRequestUrl: `${apiBase}${workdayApi.degreeOptionsPath()}`,
      searchParamDescription: "Search term for the degree dropdown."
    }
  };
  const {
    question,
    description,
    searchRequestUrl,
    searchParamDescription
  } = operationConfigs[fieldType];
  return {
    field_type: fieldType,
    question,
    description,
    original_answer: originalAnswer,
    search_request_schema: {
      url: searchRequestUrl,
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json"
      },
      params: [{
        name: workdayApi.searchParamName(),
        location: "query",
        description: searchParamDescription,
        default_value: "",
        isSearchParam: true
      }]
    }
  };
}
export function mergeWorkdayEducationOperationIntoRecord(record, label, operation) {
  const operations = Array.isArray(record.operation) ? [...record.operation] : [];
  const mergedRecord = {
    ...record,
    operation: operations
  };
  const fieldType = getEducationFieldType(label) ?? (getOperationFieldType(operation) === "school" ? "school" : getOperationFieldType(operation) === "degree" ? "degree" : "discipline");
  const existingIndex = operations.findIndex(existingOperation => isOperationForFieldType(existingOperation ?? {}, fieldType));
  if (existingIndex >= 0) operations.splice(existingIndex, 1, operation);else operations.push(operation);
  return mergedRecord;
}
export function applyWorkdayEducationResolveResult({
  record,
  label,
  operation,
  result
}) {
  if (result.action !== "SELECT_OPTIONS") return record;
  const selectedValue = getFirstSelectedValue(result);
  return selectedValue ? {
    ...mergeWorkdayEducationOperationIntoRecord(record, label, operation),
    [getEducationRecordKey(label)]: selectedValue
  } : record;
}
export function buildWorkdayEducationResolveTrackingData(records) {
  return Array.isArray(records) && records.length !== 0 ? {
    resolve: {
      education: Array.from({
        length: records.length
      }, (_value, index) => {
        const record = records[index];
        const schoolOperation = findEducationOperation(record ?? {}, "school");
        const disciplineOperation = findEducationOperation(record ?? {}, "discipline");
        const degreeOperation = findEducationOperation(record ?? {}, "degree");
        return {
          school: schoolOperation ? getResolvedEducationValue(record ?? {}, "school") : "",
          discipline: disciplineOperation ? getResolvedEducationValue(record ?? {}, "discipline") : "",
          degree: degreeOperation ? getResolvedEducationValue(record ?? {}, "degree") : ""
        };
      })
    },
    resolvePayload: {
      educationCommon: buildEducationCommonPayload(records),
      education: Array.from({
        length: records.length
      }, (_value, index) => {
        const record = records[index];
        return {
          school: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "school")),
          discipline: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "discipline")),
          degree: toOriginalAnswerPayload(findEducationOperation(record ?? {}, "degree"))
        };
      })
    },
    resolveTrace: {
      education: buildEducationResolveTrace(records)
    }
  } : {};
}
function scoreSnapshotMatch(record, snapshotRecord) {
  return snapshotRecord ? ["school", "discipline", "degree"].map(fieldType => {
    const committedKey = normalizeCompareKey(getCommittedValue(snapshotRecord, fieldType));
    return committedKey && getAttemptedCandidates(record, fieldType).some(candidate => normalizeCompareKey(candidate) === committedKey) ? 1 : 0;
  }).reduce((total, score) => total + score, 0) : 0;
}
function matchSnapshotRecords(records, snapshotRecords) {
  const usedIndexes = new Set();
  return records.map((record, index) => {
    let bestIndex = -1;
    let bestScore = 0;
    for (let snapshotIndex = 0; snapshotIndex < snapshotRecords.length; snapshotIndex++) {
      if (usedIndexes.has(snapshotIndex)) continue;
      const score = scoreSnapshotMatch(record ?? {}, snapshotRecords[snapshotIndex]);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = snapshotIndex;
      }
    }
    return bestIndex !== -1 ? (usedIndexes.add(bestIndex), snapshotRecords[bestIndex]) : usedIndexes.has(index) ? undefined : (usedIndexes.add(index), snapshotRecords[index]);
  });
}
export function buildWorkdayEducationRuntimeValidationTrackingData(records, snapshotRecords = [], rules = [], retryStates = []) {
  if (!Array.isArray(records) || records.length === 0) return {};
  const matchedSnapshots = matchSnapshotRecords(records, snapshotRecords);
  return {
    validation: {
      education: Array.from({
        length: records.length
      }, (_value, index) => {
        const record = records[index] ?? {};
        const snapshotRecord = matchedSnapshots[index];
        const rule = rules[index];
        return {
          school: shouldValidateSchool({
            record,
            rule
          }) ? applyRetryState(buildFieldValidationResult({
            record,
            snapshotRecord,
            fieldType: "school"
          }), findRetryState(retryStates, "school", index)) : null,
          discipline: ruleHasEducationField(rule, "discipline") ? applyRetryState(buildFieldValidationResult({
            record,
            snapshotRecord,
            fieldType: "discipline"
          }), findRetryState(retryStates, "discipline", index)) : null,
          degree: ruleHasEducationField(rule, "degree") ? applyRetryState(buildFieldValidationResult({
            record,
            snapshotRecord,
            fieldType: "degree"
          }), findRetryState(retryStates, "degree", index)) : null
        };
      })
    }
  };
}
export function getWorkdayEducationRuntimeValidationLogEntries(trackingData) {
  const educationValidations = trackingData?.validation?.education;
  return Array.isArray(educationValidations) ? educationValidations.flatMap((validation, index) => ["school", "discipline", "degree"].map(fieldType => {
    const fieldValidation = validation?.[fieldType];
    return fieldValidation?.status ? {
      index,
      fieldType,
      fieldLabel: EDUCATION_FIELD_LABELS[fieldType],
      level: fieldValidation.status === "matched" || fieldValidation.status === "retry_matched" ? "info" : "warn",
      status: fieldValidation.status,
      committedValue: fieldValidation.committedValue ?? "",
      attemptedCandidates: Array.isArray(fieldValidation.attemptedCandidates) ? fieldValidation.attemptedCandidates : []
    } : null;
  }).filter(entry => entry !== null)) : [];
}
export function getUnresolvedWorkdayEducationRuntimeValidationLogEntries(trackingData) {
  return getWorkdayEducationRuntimeValidationLogEntries(trackingData).filter(entry => entry.level === "warn" && entry.attemptedCandidates.length > 0);
}
export async function resolveWorkdayEducationRecord({
  apiBase,
  rule,
  record,
  resolveOperation
}) {
  if (!isResolvableEducationRule(rule)) return record;
  const originalAnswer = getWorkdayEducationOriginalAnswerFromRecord(record, rule.label);
  if (!originalAnswer) return record;
  const operation = buildWorkdayEducationOperation({
    apiBase,
    label: rule.label,
    originalAnswer
  });
  const resolved = await resolveOperation(operation);
  return resolved ? applyWorkdayEducationResolveResult({
    record,
    label: rule.label,
    operation: resolved.operation,
    result: resolved.result
  }) : record;
}
export async function resolveWorkdayEducationRecordsInParallel({
  apiBase,
  rules,
  records,
  resolveOperation
}) {
  const resolvedRecords = await Promise.all(records.map(async (record, index) => {
    if (!record) return record;
    const children = rules[index]?.children ?? [];
    const resolvableRules = children.filter(child => isResolvableEducationRule(child));
    if (resolvableRules.length === 0) return record;
    const resolveResults = await Promise.all(resolvableRules.map(async childRule => {
      const originalAnswer = getWorkdayEducationOriginalAnswerFromRecord(record, childRule.label);
      if (!originalAnswer) return null;
      const operation = buildWorkdayEducationOperation({
        apiBase,
        label: childRule.label,
        originalAnswer
      });
      const resolved = await resolveOperation(operation);
      return resolved ? {
        label: childRule.label,
        operation: resolved.operation,
        result: resolved.result
      } : null;
    }));
    return resolveResults.reduce((currentRecord, resolveResult) => resolveResult ? applyWorkdayEducationResolveResult({
      record: currentRecord,
      label: resolveResult.label,
      operation: resolveResult.operation,
      result: resolveResult.result
    }) : currentRecord, record);
  }));
  resolvedRecords.forEach((resolvedRecord, index) => {
    if (resolvedRecord) records[index] = resolvedRecord;
  });
  return records;
}
