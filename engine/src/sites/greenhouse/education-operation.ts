import { urls, education } from "./rules-contract";
const getRequestHeaders = urls.requestHeaders;
function normalizeLabel(label) {
  return String(label ?? "").trim().toLowerCase();
}
function resolveEducationFieldType(label) {
  const normalizedLabel = normalizeLabel(label);
  return education.labelKeys().includes(normalizedLabel) ? normalizedLabel : null;
}
function getOperationFieldType(operation) {
  return typeof operation?.field_type === "string" && operation.field_type.trim() ? normalizeLabel(operation.field_type) : "";
}
function getEducationRecordLabel(label) {
  return education.recordLabels()[normalizeLabel(label)] ?? null;
}
function getEducationSearchType(label) {
  return education.searchTypes()[normalizeLabel(label)] ?? null;
}
export function shouldResolveEducationLabel(label) {
  return education.resolvableLabels().includes(normalizeLabel(label));
}
function extractBoardToken(currentUrl) {
  const url = new URL(currentUrl);
  const boardToken = url.searchParams.get(urls.boardTokenQueryParam());
  if (boardToken) return boardToken;
  for (const pathRegExp of urls.boardTokenPathRegExps()) {
    const match = url.pathname.match(pathRegExp);
    if (match?.[1]) return match[1];
  }
  return "";
}
export function extractEducationSearchTerm(rawAnswer) {
  const searchTerm = String(rawAnswer ?? "").trim().replace(education.searchTermStripPrefixRegExp(), "").replace(/[^\p{L}\p{N}'\s-]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return searchTerm || "";
}
function getResolveQuestion(label) {
  return education.resolveQuestions()[normalizeLabel(label)] ?? label;
}
function getResolveDescription(label) {
  const normalizedLabel = normalizeLabel(label);
  return education.resolveDescriptions()[normalizedLabel] ?? education.resolveDescFallback(normalizedLabel);
}
function getDefaultSearchTerm() {
  return "";
}
export function buildGreenhouseEducationOperation({
  currentUrl,
  label,
  originalAnswer
}) {
  const boardToken = extractBoardToken(currentUrl);
  const searchType = getEducationSearchType(label);
  const fieldType = resolveEducationFieldType(label);
  if (!boardToken || !searchType || !fieldType) throw Error(`Unable to build greenhouse education operation for ${label}`);
  return {
    field_type: fieldType,
    question: getResolveQuestion(label),
    description: getResolveDescription(label),
    original_answer: originalAnswer,
    search_request_schema: {
      url: urls.educationSearchApi(boardToken, searchType),
      allowed_methods: ["GET"],
      headers: getRequestHeaders(),
      params: [{
        name: "term",
        location: "query",
        description: education.termParamDesc(normalizeLabel(label)),
        default_value: getDefaultSearchTerm(),
        isSearchParam: true
      }, {
        name: "page",
        location: "query",
        description: education.pageParamDesc(),
        default_value: education.pageDefault(),
        isMetaParam: true
      }]
    }
  };
}
export function mergeEducationOperationIntoRecord(record, label, operation) {
  const fieldType = resolveEducationFieldType(label) ?? normalizeLabel(label);
  const operations = Array.isArray(record.operation) ? [...record.operation] : [];
  const mergedRecord = {
    ...record,
    operation: operations
  };
  const existingIndex = operations.findIndex(existingOperation => getOperationFieldType(existingOperation ?? {}) === fieldType);
  if (existingIndex >= 0) operations.splice(existingIndex, 1, operation);else operations.push(operation);
  return mergedRecord;
}
function getFirstSelectedValue(result) {
  return result.selected_values.find(selectedValue => typeof selectedValue === "string" && selectedValue.trim()) ?? "";
}
function getFirstNonEmptyString(value) {
  return typeof value === "string" ? value.trim() : Array.isArray(value) ? value.find(item => typeof item === "string" && item.trim()) ?? "" : "";
}
function getRawEducationAnswer(record, label) {
  const normalizedLabel = normalizeLabel(label);
  return normalizedLabel === "school" ? getFirstNonEmptyString(record?.rawSchool) : normalizedLabel === "degree" ? getFirstNonEmptyString(record?.rawDegree) : normalizedLabel === "discipline" ? getFirstNonEmptyString(record?.rawMajor) || getFirstNonEmptyString(record?.rawDegree) : "";
}
export function getEducationOriginalAnswerFromRecord(record, label) {
  const rawAnswer = getRawEducationAnswer(record, label);
  if (rawAnswer) return rawAnswer;
  const recordLabel = getEducationRecordLabel(label) ?? label;
  const originalAnswerKey = `${recordLabel} original answer`;
  const storedOriginalAnswer = record?.[originalAnswerKey];
  if (typeof storedOriginalAnswer === "string" && storedOriginalAnswer.trim()) return storedOriginalAnswer.trim();
  const recordValue = record?.[recordLabel];
  return typeof recordValue === "string" ? recordValue.trim() : Array.isArray(recordValue) ? recordValue.find(item => typeof item === "string" && item.trim() && !education.skipOptionTexts().includes(item.trim().toLowerCase())) ?? "" : "";
}
export function applyEducationResolveResultToRecord({
  record,
  label,
  operation,
  result
}) {
  if (result.action !== "SELECT_OPTIONS") return record;
  const selectedValue = getFirstSelectedValue(result);
  if (!selectedValue) return record;
  const recordLabel = getEducationRecordLabel(label) ?? label;
  return {
    ...mergeEducationOperationIntoRecord(record, label, operation),
    [recordLabel]: selectedValue
  };
}
export async function resolveEducationRecordForRule({
  currentUrl,
  rule,
  record,
  resolveOperation
}) {
  if (!getEducationSearchType(rule.label) || !shouldResolveEducationLabel(rule.label)) return record;
  const originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
  if (!originalAnswer) return record;
  const operation = buildGreenhouseEducationOperation({
    currentUrl,
    label: rule.label,
    originalAnswer
  });
  const resolution = await resolveOperation(operation);
  return resolution ? applyEducationResolveResultToRecord({
    record,
    label: rule.label,
    operation: resolution.operation,
    result: resolution.result
  }) : record;
}
async function resolveEducationRecord({
  currentUrl,
  rules,
  record,
  resolveOperation
}) {
  const resolvableRules = rules.filter(rule => !!getEducationSearchType(rule.label) && shouldResolveEducationLabel(rule.label));
  if (resolvableRules.length === 0) return record;
  const resolutions = await Promise.all(resolvableRules.map(async rule => {
    const originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
    if (!originalAnswer) return null;
    const operation = buildGreenhouseEducationOperation({
      currentUrl,
      label: rule.label,
      originalAnswer
    });
    const resolution = await resolveOperation(operation);
    return resolution ? {
      label: rule.label,
      operation: resolution.operation,
      result: resolution.result
    } : null;
  }));
  return resolutions.reduce((resolvedRecord, resolution) => resolution ? applyEducationResolveResultToRecord({
    record: resolvedRecord,
    label: resolution.label,
    operation: resolution.operation,
    result: resolution.result
  }) : resolvedRecord, record);
}
export function createEducationRecordResolutionTaskMap({
  currentUrl,
  rules,
  records,
  resolveOperation
}) {
  const resolvableRules = rules.filter(rule => !!getEducationSearchType(rule.label) && shouldResolveEducationLabel(rule.label));
  return records.map(record => {
    const taskMap = {};
    if (record && resolvableRules.length !== 0) resolvableRules.forEach(rule => {
      const originalAnswer = getEducationOriginalAnswerFromRecord(record, rule.label);
      if (!originalAnswer) return;
      const operation = buildGreenhouseEducationOperation({
        currentUrl,
        label: rule.label,
        originalAnswer
      });
      taskMap[rule.label] = (async () => {
        try {
          const resolution = await resolveOperation(operation);
          if (!resolution) return null;
          return {
            label: rule.label,
            operation: resolution.operation,
            result: resolution.result
          };
        } catch (error) {
          console.warn(`[Greenhouse][Education] Failed to resolve prefetched field "${rule.label}":`, error);
          return null;
        }
      })();
    });
    return taskMap;
  });
}
export async function applyPrefetchedEducationResolutionForLabel({
  record,
  label,
  prefetchedResolution
}) {
  if (!prefetchedResolution) return record;
  const resolution = await prefetchedResolution;
  return resolution ? applyEducationResolveResultToRecord({
    record,
    label: resolution.label || label,
    operation: resolution.operation,
    result: resolution.result
  }) : record;
}
export async function resolveEducationRecordsInParallel({
  currentUrl,
  rules,
  records,
  resolveOperation
}) {
  const resolvedRecords = await Promise.all(records.map(async (record, index) => {
    if (!record) return record;
    const childRules = rules[index]?.children ?? [];
    return resolveEducationRecord({
      currentUrl,
      rules: childRules,
      record,
      resolveOperation
    });
  }));
  resolvedRecords.forEach((resolvedRecord, index) => {
    if (resolvedRecord) records[index] = resolvedRecord;
  });
  return records;
}
export async function resolveEducationRecordsByKeysInParallel({
  currentUrl,
  records,
  rules,
  resolveOperation
}) {
  const effectiveRules = rules && rules.length > 0 ? rules : education.defaultResolveLabels().map(label => ({
    label
  }));
  const resolvedRecords = await Promise.all(records.map(async record => record ? resolveEducationRecord({
    currentUrl,
    rules: effectiveRules,
    record,
    resolveOperation
  }) : record));
  resolvedRecords.forEach((resolvedRecord, index) => {
    if (resolvedRecord) records[index] = resolvedRecord;
  });
  return records;
}
