import { getEducationTraceFromRecord, EDUCATION_TRACE_KEY, buildSubmitOnlyEducationTrace, EDUCATION_TRACE_SCHEMA_VERSION } from "./education-item-trace";
function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function getSnapshotIndex(record, snapshotIndexKey) {
  if (!isRecord(record)) return null;
  const rawIndex = record[snapshotIndexKey];
  return typeof rawIndex === "number" && Number.isInteger(rawIndex) && rawIndex >= 0 ? rawIndex : typeof rawIndex === "string" && /^\d+$/.test(rawIndex.trim()) ? Number(rawIndex.trim()) : null;
}
function omitKey(record, key) {
  if (!isRecord(record)) return record;
  const {
    [key]: _omitted,
    ...rest
  } = record;
  return rest;
}
function stripSnapshotIndexes(additionalData, snapshotIndexKey) {
  if (!additionalData) return {};
  const cleanedData = {
    ...additionalData
  };
  if (Array.isArray(cleanedData.education)) cleanedData.education = cleanedData.education.map(educationItem => omitKey(educationItem, snapshotIndexKey));
  return cleanedData;
}
function omitUndefined(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}
function findTraceRunId(records) {
  for (const record of records) {
    const trace = getEducationTraceFromRecord(record);
    if (trace?.runId) return trace.runId;
  }
  return null;
}
function ensureSubmitTrace(record, submitIndex, runId) {
  if (!isRecord(record)) return record;
  const existingTrace = getEducationTraceFromRecord(record);
  return existingTrace || !runId ? record : {
    ...record,
    [EDUCATION_TRACE_KEY]: buildSubmitOnlyEducationTrace({
      runId,
      submitIndex
    })
  };
}
function buildTraceBySourceIndex(records) {
  const traceBySourceIndex = new Map();
  records.forEach((record, index) => {
    const trace = getEducationTraceFromRecord(record);
    const sourceIndex = trace?.sourceIndex ?? index;
    if (trace) traceBySourceIndex.set(sourceIndex, trace);
  });
  return traceBySourceIndex;
}
function getRecordIndex(entry, fallbackIndex) {
  return isRecord(entry) && typeof entry.recordIndex === "number" && Number.isInteger(entry.recordIndex) && entry.recordIndex >= 0 ? entry.recordIndex : fallbackIndex;
}
function attachTracesToEntries(entries, traceBySourceIndex) {
  return Array.isArray(entries) && traceBySourceIndex.size !== 0 ? entries.map((entry, index) => {
    if (!isRecord(entry)) return entry;
    const recordIndex = getRecordIndex(entry, index);
    const trace = traceBySourceIndex.get(recordIndex);
    return trace ? {
      ...entry,
      [EDUCATION_TRACE_KEY]: trace
    } : entry;
  }) : entries;
}
function attachTracesToExtraData(extraData, traceBySourceIndex) {
  const nextExtraData = {
    ...(extraData ?? {})
  };
  if (Array.isArray(nextExtraData.resolveTrace?.education)) nextExtraData.resolveTrace = {
    ...nextExtraData.resolveTrace,
    education: attachTracesToEntries(nextExtraData.resolveTrace.education, traceBySourceIndex)
  };
  if (Array.isArray(nextExtraData.validation?.education)) nextExtraData.validation = {
    ...nextExtraData.validation,
    education: attachTracesToEntries(nextExtraData.validation.education, traceBySourceIndex)
  };
  return nextExtraData;
}
function findDuplicateTraceIds(records, section, idKey) {
  const indexesById = new Map();
  records.forEach((record, index) => {
    const trace = getEducationTraceFromRecord(record);
    const traceId = trace?.[idKey];
    if (!traceId) return;
    const indexes = indexesById.get(traceId) ?? [];
    indexes.push(index);
    indexesById.set(traceId, indexes);
  });
  return Array.from(indexesById.entries()).filter(([, indexes]) => indexes.length > 1).map(([traceId, indexes]) => ({
    issueType: idKey === "traceItemId" ? "duplicate_trace_item_id" : "duplicate_trace_row_id",
    [idKey]: traceId,
    indexes,
    section
  }));
}
function buildEducationTraceSummary({
  autofillEducation,
  extraData,
  runId,
  submitEducation
}) {
  if (!runId) return null;
  const itemLinksById = new Map();
  const markerIssues = [];
  const getOrCreateItemLink = (trace, section) => {
    const linkId = trace.traceItemId ?? trace.traceRowId;
    const existingLink = itemLinksById.get(linkId);
    if (existingLink) {
      if (!existingLink.presentIn.includes(section)) existingLink.presentIn.push(section);
      return existingLink;
    }
    const itemLink = omitUndefined({
      traceItemId: trace.traceItemId,
      traceRowId: trace.traceRowId,
      sourceIndex: trace.sourceIndex,
      origin: trace.origin,
      presentIn: [section],
      markerStatus: trace.markerStatus
    });
    itemLinksById.set(linkId, itemLink);
    return itemLink;
  };
  const linkRecords = (records, section, indexKey) => {
    records.forEach((record, index) => {
      const trace = getEducationTraceFromRecord(record);
      if (!trace) return;
      if (trace.runId !== runId) markerIssues.push({
        issueType: "run_id_mismatch",
        section,
        index,
        expectedRunId: runId,
        actualRunId: trace.runId
      });
      const itemLink = getOrCreateItemLink(trace, section);
      if (itemLink[indexKey] === undefined) itemLink[indexKey] = index;
    });
  };
  linkRecords(autofillEducation, "autofill", "autofillIndex");
  linkRecords(submitEducation, "submit", "submitIndex");
  linkRecords(Array.isArray(extraData.resolveTrace?.education) ? extraData.resolveTrace.education : [], "resolveTrace", "resolveIndex");
  linkRecords(Array.isArray(extraData.validation?.education) ? extraData.validation.education : [], "validation", "validationIndex");
  markerIssues.push(...findDuplicateTraceIds(autofillEducation, "autofill", "traceItemId"), ...findDuplicateTraceIds(autofillEducation, "autofill", "traceRowId"), ...findDuplicateTraceIds(submitEducation, "submit", "traceItemId"), ...findDuplicateTraceIds(submitEducation, "submit", "traceRowId"));
  submitEducation.forEach((record, submitIndex) => {
    const trace = getEducationTraceFromRecord(record);
    if (trace?.markerStatus === "missing_submit_marker") markerIssues.push({
      issueType: "missing_submit_marker",
      submitIndex
    });
  });
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId,
    itemLinks: Array.from(itemLinksById.values()),
    markerIssues
  };
}
function hasDuplicateNumbers(values) {
  const numbers = values.filter(value => typeof value === "number");
  return new Set(numbers).size !== numbers.length;
}
function analyzeEducationStructure({
  autofillCount,
  submitCount,
  submitSnapshotIndexes
}) {
  const hasInvalidIndexes = submitSnapshotIndexes.some(snapshotIndex => snapshotIndex === null || snapshotIndex >= autofillCount);
  const hasDuplicateIndexes = hasDuplicateNumbers(submitSnapshotIndexes);
  const hasAddedRows = submitCount > autofillCount;
  const hasDeletedRows = submitCount < autofillCount;
  const isReordered = !hasInvalidIndexes && !hasDuplicateIndexes && submitCount === autofillCount && submitSnapshotIndexes.some((snapshotIndex, position) => snapshotIndex !== position);
  const changeTypes = [hasAddedRows ? "added_rows" : null, hasDeletedRows ? "deleted_rows" : null, hasInvalidIndexes ? "invalid_snapshot_indexes" : null, hasDuplicateIndexes ? "duplicate_snapshot_indexes" : null, isReordered ? "reordered_or_replaced_rows" : null].filter(changeType => !!changeType);
  const structureChanged = changeTypes.length > 0;
  return {
    autofillCount,
    submitCount,
    submitSnapshotIndexes,
    structureChanged,
    analysisSkipped: structureChanged,
    changeTypes
  };
}
export function normalizeEducationSnapshotTrackingData({
  trackingData,
  snapshotIndexKey
}) {
  const autofillData = stripSnapshotIndexes(trackingData.additionalAutofillData, snapshotIndexKey);
  const submitData = stripSnapshotIndexes(trackingData.additionalSubmitData, snapshotIndexKey);
  const rawAutofillEducation = trackingData.additionalAutofillData?.education;
  const rawSubmitEducation = trackingData.additionalSubmitData?.education;
  if (!Array.isArray(rawAutofillEducation) && !Array.isArray(rawSubmitEducation)) return {
    ...trackingData,
    additionalAutofillData: autofillData,
    additionalSubmitData: submitData
  };
  const autofillEducation = Array.isArray(rawAutofillEducation) ? rawAutofillEducation : [];
  const submitEducation = Array.isArray(rawSubmitEducation) ? rawSubmitEducation : [];
  const runId = findTraceRunId(autofillEducation) ?? findTraceRunId(submitEducation);
  const tracedSubmitEducation = submitEducation.map((record, index) => ensureSubmitTrace(record, index, runId));
  if (Array.isArray(rawSubmitEducation)) submitData.education = (Array.isArray(submitData.education) ? submitData.education : []).map((submitItem, submitIndex) => ensureSubmitTrace(submitItem, submitIndex, runId));
  const traceBySourceIndex = buildTraceBySourceIndex(autofillEducation);
  const extraData = attachTracesToExtraData(trackingData.extraData, traceBySourceIndex);
  const educationSnapshot = analyzeEducationStructure({
    autofillCount: autofillEducation.length,
    submitCount: tracedSubmitEducation.length,
    submitSnapshotIndexes: tracedSubmitEducation.map(record => getSnapshotIndex(record, snapshotIndexKey))
  });
  const educationTrace = buildEducationTraceSummary({
    autofillEducation,
    extraData,
    runId,
    submitEducation: tracedSubmitEducation
  });
  return {
    ...trackingData,
    additionalAutofillData: autofillData,
    additionalSubmitData: Array.isArray(rawSubmitEducation) ? submitData : {
      ...submitData,
      education: []
    },
    extraData: {
      ...extraData,
      educationSnapshot,
      ...(educationTrace ? {
        educationTrace
      } : {})
    }
  };
}
