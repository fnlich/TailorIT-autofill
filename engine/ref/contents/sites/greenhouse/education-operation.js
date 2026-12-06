var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldResolveEducationLabel",
    () => shouldResolveEducationLabel
  ),
  parcelHelpers.export(exports, "extractEducationSearchTerm", () => extractEducationSearchTerm),
  parcelHelpers.export(
    exports,
    "buildGreenhouseEducationOperation",
    () => buildGreenhouseEducationOperation
  ),
  parcelHelpers.export(
    exports,
    "mergeEducationOperationIntoRecord",
    () => mergeEducationOperationIntoRecord
  ),
  parcelHelpers.export(
    exports,
    "getEducationOriginalAnswerFromRecord",
    () => getEducationOriginalAnswerFromRecord
  ),
  parcelHelpers.export(
    exports,
    "applyEducationResolveResultToRecord",
    () => applyEducationResolveResultToRecord
  ),
  parcelHelpers.export(
    exports,
    "resolveEducationRecordForRule",
    () => resolveEducationRecordForRule
  ),
  parcelHelpers.export(
    exports,
    "createEducationRecordResolutionTaskMap",
    () => createEducationRecordResolutionTaskMap
  ),
  parcelHelpers.export(
    exports,
    "applyPrefetchedEducationResolutionForLabel",
    () => applyPrefetchedEducationResolutionForLabel
  ),
  parcelHelpers.export(
    exports,
    "resolveEducationRecordsInParallel",
    () => resolveEducationRecordsInParallel
  ),
  parcelHelpers.export(
    exports,
    "resolveEducationRecordsByKeysInParallel",
    () => resolveEducationRecordsByKeysInParallel
  );
var _rulesContract = require("./rules-contract");
let getRequestHeaders = _rulesContract.urls.requestHeaders;
function normalizeLabel(label) {
  return String(label ?? "").trim().toLowerCase()
}
function resolveEducationFieldType(label) {
  let normalizedLabel = normalizeLabel(label);
  return (0, _rulesContract.education).labelKeys().includes(normalizedLabel) ? normalizedLabel : null
}
function getOperationFieldType(operation) {
  return "string" == typeof operation?.field_type && operation.field_type.trim() ? normalizeLabel(operation.field_type) : ""
}
function getEducationRecordLabel(label) {
  return (0, _rulesContract.education).recordLabels()[normalizeLabel(label)] ?? null
}
function getEducationSearchType(label) {
  return (0, _rulesContract.education).searchTypes()[normalizeLabel(label)] ?? null
}
function shouldResolveEducationLabel(label) {
  return (0, _rulesContract.education).resolvableLabels().includes(normalizeLabel(label))
}
function extractBoardToken(currentUrl) {
  let url = new URL(currentUrl),
    boardToken = url.searchParams.get((0, _rulesContract.urls).boardTokenQueryParam());
  if (boardToken) return boardToken;
  for (let pathRegExp of (0, _rulesContract.urls).boardTokenPathRegExps()) {
    let match = url.pathname.match(pathRegExp);
    if (match?.[1]) return match[1]
  }
  return ""
}
function extractEducationSearchTerm(rawAnswer) {
  let searchTerm = String(rawAnswer ?? "")
    .trim()
    .replace(
      (0, _rulesContract.education).searchTermStripPrefixRegExp(),
      ""
    )
    .replace(
      /[^\p{L}\p{N}'\s-]+/gu,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase();
  return searchTerm || ""
}
function getResolveQuestion(label) {
  return (0, _rulesContract.education).resolveQuestions()[normalizeLabel(label)] ?? label
}
function getResolveDescription(label) {
  let normalizedLabel = normalizeLabel(label);
  return (0, _rulesContract.education).resolveDescriptions()[normalizedLabel]
    ?? (0, _rulesContract.education).resolveDescFallback(normalizedLabel)
}
function getDefaultSearchTerm() {
  return ""
}
function buildGreenhouseEducationOperation({ currentUrl: currentUrl, label: label, originalAnswer: originalAnswer }) {
  let boardToken = extractBoardToken(currentUrl),
    searchType = getEducationSearchType(label),
    fieldType = resolveEducationFieldType(label);
  if (!boardToken || !searchType || !fieldType) throw Error(`Unable to build greenhouse education operation for ${label}`);
  return {
    field_type: fieldType,
    question: getResolveQuestion(label),
    description: getResolveDescription(label),
    original_answer: originalAnswer,
    search_request_schema: {
      url: (0, _rulesContract.urls).educationSearchApi(boardToken, searchType),
      allowed_methods: ["GET"],
      headers: getRequestHeaders(),
      params: [
        {
          name: "term",
          location: "query",
          description: (0, _rulesContract.education).termParamDesc(normalizeLabel(label)),
          default_value: getDefaultSearchTerm(),
          isSearchParam: true
        },
        {
          name: "page",
          location: "query",
          description: (0, _rulesContract.education).pageParamDesc(),
          default_value: (0, _rulesContract.education).pageDefault(),
          isMetaParam: true
        }
      ]
    }
  }
}
function mergeEducationOperationIntoRecord(record, label, operation) {
  let fieldType = resolveEducationFieldType(label) ?? normalizeLabel(label),
    operations = Array.isArray(record.operation) ? [...record.operation] : [],
    mergedRecord = { ...record, operation: operations },
    existingIndex = operations.findIndex(existingOperation => getOperationFieldType(existingOperation ?? {}) === fieldType);
  return existingIndex >= 0 ? operations.splice(existingIndex, 1, operation) : operations.push(operation),
    mergedRecord
}
function getFirstSelectedValue(result) {
  return result.selected_values.find(selectedValue => "string" == typeof selectedValue && selectedValue.trim()) ?? ""
}
function getFirstNonEmptyString(value) {
  return "string" == typeof value
    ? value.trim()
    : Array.isArray(value) ? value.find(item => "string" == typeof item && item.trim()) ?? "" : ""
}
function getRawEducationAnswer(record, label) {
  let normalizedLabel = normalizeLabel(label);
  return "school" === normalizedLabel
    ? getFirstNonEmptyString(record?.rawSchool)
    : "degree" === normalizedLabel
      ? getFirstNonEmptyString(record?.rawDegree)
      : "discipline" === normalizedLabel
        ? getFirstNonEmptyString(record?.rawMajor) || getFirstNonEmptyString(record?.rawDegree)
        : ""
}
function getEducationOriginalAnswerFromRecord(record, label) {
  let rawAnswer = getRawEducationAnswer(record, label);
  if (rawAnswer) return rawAnswer;
  let recordLabel = getEducationRecordLabel(label) ?? label,
    originalAnswerKey = `${recordLabel} original answer`,
    storedOriginalAnswer = record?.[originalAnswerKey];
  if ("string" == typeof storedOriginalAnswer && storedOriginalAnswer.trim()) return storedOriginalAnswer.trim();
  let recordValue = record?.[recordLabel];
  return "string" == typeof recordValue
    ? recordValue.trim()
    : Array.isArray(recordValue)
      ? recordValue.find(item => "string" == typeof item
          && item.trim()
          && !(0, _rulesContract.education).skipOptionTexts().includes(item.trim().toLowerCase()))
        ?? ""
      : ""
}
function applyEducationResolveResultToRecord({ record: record, label: label, operation: operation, result: result }) {
  if ("SELECT_OPTIONS" !== result.action) return record;
  let selectedValue = getFirstSelectedValue(result);
  if (!selectedValue) return record;
  let recordLabel = getEducationRecordLabel(label) ?? label;
  return {
    ...mergeEducationOperationIntoRecord(record, label, operation),
    [recordLabel]: selectedValue
  }
}
async function resolveEducationRecordForRule({ currentUrl: currentUrl, rule: rule, record: record, resolveOperation: resolveOperation }) {
  if (!getEducationSearchType(rule.label) || !shouldResolveEducationLabel(rule.label)) return record;
  let originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
  if (!originalAnswer) return record;
  let operation = buildGreenhouseEducationOperation({ currentUrl: currentUrl, label: rule.label, originalAnswer: originalAnswer }),
    resolution = await resolveOperation(operation);
  return resolution
    ? applyEducationResolveResultToRecord({
      record: record,
      label: rule.label,
      operation: resolution.operation,
      result: resolution.result
    })
    : record
}
async function resolveEducationRecord({ currentUrl: currentUrl, rules: rules, record: record, resolveOperation: resolveOperation }) {
  let resolvableRules = rules.filter(rule => !!getEducationSearchType(rule.label) && shouldResolveEducationLabel(rule.label));
  if (0 === resolvableRules.length) return record;
  let resolutions = await Promise.all(resolvableRules.map(async rule => {
    let originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
    if (!originalAnswer) return null;
    let operation = buildGreenhouseEducationOperation({ currentUrl: currentUrl, label: rule.label, originalAnswer: originalAnswer }),
      resolution = await resolveOperation(operation);
    return resolution ? {
      label: rule.label,
      operation: resolution.operation,
      result: resolution.result
    } : null
  }));
  return resolutions.reduce(
    (resolvedRecord, resolution) => resolution
      ? applyEducationResolveResultToRecord({
        record: resolvedRecord,
        label: resolution.label,
        operation: resolution.operation,
        result: resolution.result
      })
      : resolvedRecord,
    record
  )
}
function createEducationRecordResolutionTaskMap({ currentUrl: currentUrl, rules: rules, records: records, resolveOperation: resolveOperation }) {
  let resolvableRules = rules.filter(rule => !!getEducationSearchType(rule.label) && shouldResolveEducationLabel(rule.label));
  return records.map(record => {
    let taskMap = {};
    return record
      && 0 !== resolvableRules.length
      && resolvableRules.forEach(rule => {
        let originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
        if (!originalAnswer) return;
        let operation = buildGreenhouseEducationOperation({ currentUrl: currentUrl, label: rule.label, originalAnswer: originalAnswer });
        taskMap[rule.label] = (async() => {
          try {
            let resolution = await resolveOperation(operation);
            if (!resolution) return null;
            return {
              label: rule.label,
              operation: resolution.operation,
              result: resolution.result
            }
          } catch (error) {
            return console.warn(
              `[Greenhouse][Education] Failed to resolve prefetched field "${rule.label}":`,
              error
            ),
              null
          }
        })()
      }),
      taskMap
  })
}
async function applyPrefetchedEducationResolutionForLabel({ record: record, label: label, prefetchedResolution: prefetchedResolution }) {
  if (!prefetchedResolution) return record;
  let resolution = await prefetchedResolution;
  return resolution
    ? applyEducationResolveResultToRecord({
      record: record,
      label: resolution.label || label,
      operation: resolution.operation,
      result: resolution.result
    })
    : record
}
async function resolveEducationRecordsInParallel({ currentUrl: currentUrl, rules: rules, records: records, resolveOperation: resolveOperation }) {
  let resolvedRecords = await Promise.all(records.map(async(record, index) => {
    if (!record) return record;
    let childRules = rules[index]?.children ?? [];
    return resolveEducationRecord({
      currentUrl: currentUrl,
      rules: childRules,
      record: record,
      resolveOperation: resolveOperation
    })
  }));
  return resolvedRecords.forEach((resolvedRecord, index) => {
    resolvedRecord && (records[index] = resolvedRecord)
  }),
    records
}
async function resolveEducationRecordsByKeysInParallel({ currentUrl: currentUrl, records: records, rules: rules, resolveOperation: resolveOperation }) {
  let effectiveRules = rules && rules.length > 0 ? rules : (0, _rulesContract.education).defaultResolveLabels().map(label => ({ label: label })),
    resolvedRecords = await Promise.all(records.map(async record => record
      ? resolveEducationRecord({
        currentUrl: currentUrl,
        rules: effectiveRules,
        record: record,
        resolveOperation: resolveOperation
      })
      : record));
  return resolvedRecords.forEach((resolvedRecord, index) => {
    resolvedRecord && (records[index] = resolvedRecord)
  }),
    records
}
