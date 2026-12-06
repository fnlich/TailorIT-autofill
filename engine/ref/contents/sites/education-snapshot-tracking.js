var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeEducationSnapshotTrackingData",
    () => normalizeEducationSnapshotTrackingData
  );
var _educationItemTrace = require("./education-item-trace");
function isRecord(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function getSnapshotIndex(record, snapshotIndexKey) {
  if (!isRecord(record)) return null;
  let rawIndex = record[snapshotIndexKey];
  return "number" == typeof rawIndex && Number.isInteger(rawIndex) && rawIndex >= 0
    ? rawIndex
    : "string" == typeof rawIndex && /^\d+$/.test(rawIndex.trim()) ? Number(rawIndex.trim()) : null
}
function omitKey(record, key) {
  if (!isRecord(record)) return record;
  let{ [key]: _omitted, ...rest } = record;
  return rest
}
function stripSnapshotIndexes(additionalData, snapshotIndexKey) {
  if (!additionalData) return {};
  let cleanedData = { ...additionalData };
  return Array.isArray(cleanedData.education)
    && (cleanedData.education = cleanedData.education.map(educationItem => omitKey(educationItem, snapshotIndexKey))),
    cleanedData
}
function omitUndefined(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => undefined !== value))
}
function findTraceRunId(records) {
  for (let record of records) {
    let trace = (0, _educationItemTrace.getEducationTraceFromRecord)(record);
    if (trace?.runId) return trace.runId
  }
  return null
}
function ensureSubmitTrace(record, submitIndex, runId) {
  if (!isRecord(record)) return record;
  let existingTrace = (0, _educationItemTrace.getEducationTraceFromRecord)(record);
  return existingTrace || !runId
    ? record
    : {
      ...record,
      [_educationItemTrace.EDUCATION_TRACE_KEY]: (0, _educationItemTrace.buildSubmitOnlyEducationTrace)({ runId: runId, submitIndex: submitIndex })
    }
}
function buildTraceBySourceIndex(records) {
  let traceBySourceIndex = new Map;
  return records.forEach((record, index) => {
    let trace = (0, _educationItemTrace.getEducationTraceFromRecord)(record),
      sourceIndex = trace?.sourceIndex ?? index;
    trace && traceBySourceIndex.set(sourceIndex, trace)
  }),
    traceBySourceIndex
}
function getRecordIndex(entry, fallbackIndex) {
  return isRecord(entry) && "number" == typeof entry.recordIndex && Number.isInteger(entry.recordIndex) && entry.recordIndex >= 0
    ? entry.recordIndex
    : fallbackIndex
}
function attachTracesToEntries(entries, traceBySourceIndex) {
  return Array.isArray(entries) && 0 !== traceBySourceIndex.size
    ? entries.map((entry, index) => {
      if (!isRecord(entry)) return entry;
      let recordIndex = getRecordIndex(entry, index),
        trace = traceBySourceIndex.get(recordIndex);
      return trace ? { ...entry, [_educationItemTrace.EDUCATION_TRACE_KEY]: trace } : entry
    })
    : entries
}
function attachTracesToExtraData(extraData, traceBySourceIndex) {
  let nextExtraData = { ...extraData ?? {} };
  return Array.isArray(nextExtraData.resolveTrace?.education)
    && (nextExtraData.resolveTrace = {
      ...nextExtraData.resolveTrace,
      education: attachTracesToEntries(nextExtraData.resolveTrace.education, traceBySourceIndex)
    }),
    Array.isArray(nextExtraData.validation?.education)
      && (nextExtraData.validation = {
        ...nextExtraData.validation,
        education: attachTracesToEntries(nextExtraData.validation.education, traceBySourceIndex)
      }),
    nextExtraData
}
function findDuplicateTraceIds(records, section, idKey) {
  let indexesById = new Map;
  return records.forEach((record, index) => {
    let trace = (0, _educationItemTrace.getEducationTraceFromRecord)(record),
      traceId = trace?.[idKey];
    if (!traceId) return;
    let indexes = indexesById.get(traceId) ?? [];
    indexes.push(index), indexesById.set(traceId, indexes)
  }),
    Array
      .from(indexesById.entries())
      .filter(([, indexes]) => indexes.length > 1)
      .map(([traceId, indexes]) => ({
        issueType: "traceItemId" === idKey ? "duplicate_trace_item_id" : "duplicate_trace_row_id",
        [idKey]: traceId,
        indexes: indexes,
        section: section
      }))
}
function buildEducationTraceSummary({
  autofillEducation: autofillEducation,
  extraData: extraData,
  runId: runId,
  submitEducation: submitEducation
}) {
  if (!runId) return null;
  let itemLinksById = new Map,
    markerIssues = [],
    getOrCreateItemLink = (trace, section) => {
      let linkId = trace.traceItemId ?? trace.traceRowId,
        existingLink = itemLinksById.get(linkId);
      if (existingLink) return existingLink.presentIn.includes(section) || existingLink.presentIn.push(section),
        existingLink;
      let itemLink = omitUndefined({
        traceItemId: trace.traceItemId,
        traceRowId: trace.traceRowId,
        sourceIndex: trace.sourceIndex,
        origin: trace.origin,
        presentIn: [section],
        markerStatus: trace.markerStatus
      });
      return itemLinksById.set(linkId, itemLink), itemLink
    },
    linkRecords = (records, section, indexKey) => {
      records.forEach((record, index) => {
        let trace = (0, _educationItemTrace.getEducationTraceFromRecord)(record);
        if (!trace) return;
        trace.runId !== runId
          && markerIssues.push({
            issueType: "run_id_mismatch",
            section: section,
            index: index,
            expectedRunId: runId,
            actualRunId: trace.runId
          });
        let itemLink = getOrCreateItemLink(trace, section);
        undefined === itemLink[indexKey] && (itemLink[indexKey] = index)
      })
    };
  return linkRecords(autofillEducation, "autofill", "autofillIndex"),
    linkRecords(submitEducation, "submit", "submitIndex"),
    linkRecords(
      Array.isArray(extraData.resolveTrace?.education) ? extraData.resolveTrace.education : [],
      "resolveTrace",
      "resolveIndex"
    ),
    linkRecords(
      Array.isArray(extraData.validation?.education) ? extraData.validation.education : [],
      "validation",
      "validationIndex"
    ),
    markerIssues.push(
      ...findDuplicateTraceIds(autofillEducation, "autofill", "traceItemId"),
      ...findDuplicateTraceIds(autofillEducation, "autofill", "traceRowId"),
      ...findDuplicateTraceIds(submitEducation, "submit", "traceItemId"),
      ...findDuplicateTraceIds(submitEducation, "submit", "traceRowId")
    ),
    submitEducation.forEach((record, submitIndex) => {
      let trace = (0, _educationItemTrace.getEducationTraceFromRecord)(record);
      trace?.markerStatus === "missing_submit_marker"
        && markerIssues.push({ issueType: "missing_submit_marker", submitIndex: submitIndex })
    }),
    {
      schemaVersion: _educationItemTrace.EDUCATION_TRACE_SCHEMA_VERSION,
      runId: runId,
      itemLinks: Array.from(itemLinksById.values()),
      markerIssues: markerIssues
    }
}
function hasDuplicateNumbers(values) {
  let numbers = values.filter(value => "number" == typeof value);
  return new Set(numbers).size !== numbers.length
}
function analyzeEducationStructure({
  autofillCount: autofillCount,
  submitCount: submitCount,
  submitSnapshotIndexes: submitSnapshotIndexes
}) {
  let hasInvalidIndexes = submitSnapshotIndexes.some(snapshotIndex => null === snapshotIndex || snapshotIndex >= autofillCount),
    hasDuplicateIndexes = hasDuplicateNumbers(submitSnapshotIndexes),
    hasAddedRows = submitCount > autofillCount,
    hasDeletedRows = submitCount < autofillCount,
    isReordered = !hasInvalidIndexes
      && !hasDuplicateIndexes
      && submitCount === autofillCount
      && submitSnapshotIndexes.some((snapshotIndex, position) => snapshotIndex !== position),
    changeTypes = [
      hasAddedRows ? "added_rows" : null,
      hasDeletedRows ? "deleted_rows" : null,
      hasInvalidIndexes ? "invalid_snapshot_indexes" : null,
      hasDuplicateIndexes ? "duplicate_snapshot_indexes" : null,
      isReordered ? "reordered_or_replaced_rows" : null
    ].filter(changeType => !!changeType),
    structureChanged = changeTypes.length > 0;
  return {
    autofillCount: autofillCount,
    submitCount: submitCount,
    submitSnapshotIndexes: submitSnapshotIndexes,
    structureChanged: structureChanged,
    analysisSkipped: structureChanged,
    changeTypes: changeTypes
  }
}
function normalizeEducationSnapshotTrackingData({ trackingData: trackingData, snapshotIndexKey: snapshotIndexKey }) {
  let autofillData = stripSnapshotIndexes(trackingData.additionalAutofillData, snapshotIndexKey),
    submitData = stripSnapshotIndexes(trackingData.additionalSubmitData, snapshotIndexKey),
    rawAutofillEducation = trackingData.additionalAutofillData?.education,
    rawSubmitEducation = trackingData.additionalSubmitData?.education;
  if (!Array.isArray(rawAutofillEducation) && !Array.isArray(rawSubmitEducation))
    return {
      ...trackingData,
      additionalAutofillData: autofillData,
      additionalSubmitData: submitData
    };
  let autofillEducation = Array.isArray(rawAutofillEducation) ? rawAutofillEducation : [],
    submitEducation = Array.isArray(rawSubmitEducation) ? rawSubmitEducation : [],
    runId = findTraceRunId(autofillEducation) ?? findTraceRunId(submitEducation),
    tracedSubmitEducation = submitEducation.map((record, index) => ensureSubmitTrace(record, index, runId));
  Array.isArray(rawSubmitEducation)
    && (submitData.education = (Array.isArray(submitData.education) ? submitData.education : []).map((submitItem, submitIndex) => ensureSubmitTrace(submitItem, submitIndex, runId)));
  let traceBySourceIndex = buildTraceBySourceIndex(autofillEducation),
    extraData = attachTracesToExtraData(trackingData.extraData, traceBySourceIndex),
    educationSnapshot = analyzeEducationStructure({
      autofillCount: autofillEducation.length,
      submitCount: tracedSubmitEducation.length,
      submitSnapshotIndexes: tracedSubmitEducation.map(record => getSnapshotIndex(record, snapshotIndexKey))
    }),
    educationTrace = buildEducationTraceSummary({
      autofillEducation: autofillEducation,
      extraData: extraData,
      runId: runId,
      submitEducation: tracedSubmitEducation
    });
  return {
    ...trackingData,
    additionalAutofillData: autofillData,
    additionalSubmitData: Array.isArray(rawSubmitEducation) ? submitData : { ...submitData, education: [] },
    extraData: {
      ...extraData,
      educationSnapshot: educationSnapshot,
      ...educationTrace ? { educationTrace: educationTrace } : {}
    }
  }
}
