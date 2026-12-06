var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "EDUCATION_TRACE_KEY", () => EDUCATION_TRACE_KEY),
  parcelHelpers.export(
    exports,
    "EDUCATION_TRACE_SCHEMA_VERSION",
    () => EDUCATION_TRACE_SCHEMA_VERSION
  ),
  parcelHelpers.export(exports, "createEducationTraceRunId", () => createEducationTraceRunId),
  parcelHelpers.export(exports, "buildProfileEducationTrace", () => buildProfileEducationTrace),
  parcelHelpers.export(
    exports,
    "buildSubmitOnlyEducationTrace",
    () => buildSubmitOnlyEducationTrace
  ),
  parcelHelpers.export(
    exports,
    "getEducationTraceFromRecord",
    () => getEducationTraceFromRecord
  ),
  parcelHelpers.export(
    exports,
    "getEducationTraceRunIdFromRecords",
    () => getEducationTraceRunIdFromRecords
  ),
  parcelHelpers.export(exports, "getEducationTraceForRow", () => getEducationTraceForRow);
let EDUCATION_TRACE_KEY = "__jrEducationTrace",
  EDUCATION_TRACE_SCHEMA_VERSION = 1;
function parseIndexAttribute(attributeValue) {
  return "string" == typeof attributeValue && /^\d+$/.test(attributeValue.trim()) ? Number(attributeValue.trim()) : null
}
function isRecord(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function createEducationTraceRunId() {
  try {
    let uuid = globalThis.crypto?.randomUUID?.();
    if (uuid) return`ti-edu-${uuid}`
  } catch {}
  return`ti-edu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
function buildProfileEducationTrace({ runId: runId, sourceIndex: sourceIndex, snapshotIndex: snapshotIndex }) {
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId: runId,
    traceItemId: `${runId}:item:${sourceIndex}`,
    traceRowId: `${runId}:row:${sourceIndex}`,
    sourceIndex: sourceIndex,
    snapshotIndex: snapshotIndex,
    origin: "profile",
    markerStatus: "ok"
  }
}
function buildSubmitOnlyEducationTrace({ runId: runId, submitIndex: submitIndex }) {
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId: runId,
    traceItemId: null,
    traceRowId: `${runId}:submit-only-row:${submitIndex}`,
    sourceIndex: null,
    snapshotIndex: submitIndex,
    origin: "submit_only",
    markerStatus: "missing_submit_marker"
  }
}
function getEducationTraceFromRecord(record) {
  if (!isRecord(record)) return null;
  let rawTrace = record[EDUCATION_TRACE_KEY];
  if (!isRecord(rawTrace)) return null;
  let runId = "string" == typeof rawTrace.runId ? rawTrace.runId : "",
    traceRowId = "string" == typeof rawTrace.traceRowId ? rawTrace.traceRowId : "",
    snapshotIndex = "number" == typeof rawTrace.snapshotIndex && Number.isInteger(rawTrace.snapshotIndex) && rawTrace.snapshotIndex >= 0
      ? rawTrace.snapshotIndex
      : null;
  if (!runId || !traceRowId || null === snapshotIndex) return null;
  let sourceIndex = "number" == typeof rawTrace.sourceIndex && Number.isInteger(rawTrace.sourceIndex) && rawTrace.sourceIndex >= 0
      ? rawTrace.sourceIndex
      : null,
    traceItemId = "string" == typeof rawTrace.traceItemId && rawTrace.traceItemId ? rawTrace.traceItemId : null;
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId: runId,
    traceItemId: traceItemId,
    traceRowId: traceRowId,
    sourceIndex: sourceIndex,
    snapshotIndex: snapshotIndex,
    origin: "submit_only" === rawTrace.origin ? "submit_only" : "profile",
    markerStatus: "missing_submit_marker" === rawTrace.markerStatus ? "missing_submit_marker" : "ok"
  }
}
function getEducationTraceRunIdFromRecords(records) {
  if (!Array.isArray(records)) return null;
  for (let record of records) {
    let trace = getEducationTraceFromRecord(record);
    if (trace?.runId) return trace.runId
  }
  return null
}
function writeEducationTraceAttributes(row, attributes, trace) {
  row.setAttribute(attributes.runId, trace.runId),
    row.setAttribute(attributes.traceRowId, trace.traceRowId),
    row.setAttribute(attributes.origin, trace.origin),
    trace.traceItemId
      ? row.setAttribute(attributes.traceItemId, trace.traceItemId)
      : row.removeAttribute?.(attributes.traceItemId),
    "number" == typeof trace.sourceIndex
      ? row.setAttribute(attributes.sourceIndex, String(trace.sourceIndex))
      : row.removeAttribute?.(attributes.sourceIndex)
}
function readEducationTraceFromRow(row, attributes, snapshotIndex) {
  let runId = row.getAttribute(attributes.runId),
    traceItemId = row.getAttribute(attributes.traceItemId),
    traceRowId = row.getAttribute(attributes.traceRowId),
    sourceIndex = parseIndexAttribute(row.getAttribute(attributes.sourceIndex));
  return runId && traceItemId && traceRowId && null !== sourceIndex
    ? {
      schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
      runId: runId,
      traceItemId: traceItemId,
      traceRowId: traceRowId,
      sourceIndex: sourceIndex,
      snapshotIndex: snapshotIndex,
      origin: "profile",
      markerStatus: "ok"
    }
    : null
}
function getEducationTraceForRow(row, options) {
  if (!options.includeEducationTrace && !options.markEducationRows) return null;
  if (options.markEducationRows) {
    if (!options.runId) return null;
    let profileTrace = buildProfileEducationTrace({
      runId: options.runId,
      sourceIndex: options.snapshotIndex,
      snapshotIndex: options.snapshotIndex
    });
    return writeEducationTraceAttributes(row, options.attributes, profileTrace),
      options.includeEducationTrace ? profileTrace : null
  }
  let existingTrace = readEducationTraceFromRow(row, options.attributes, options.snapshotIndex);
  return existingTrace || !options.runId
    ? existingTrace
    : buildSubmitOnlyEducationTrace({ runId: options.runId, submitIndex: options.snapshotIndex })
}
