import { EDUCATION_TRACE_KEY, EDUCATION_TRACE_SCHEMA_VERSION } from "../constants/sites/shared";
export { EDUCATION_TRACE_KEY };
export { EDUCATION_TRACE_SCHEMA_VERSION };
function parseIndexAttribute(attributeValue) {
  return typeof attributeValue === "string" && /^\d+$/.test(attributeValue.trim()) ? Number(attributeValue.trim()) : null;
}
function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function createEducationTraceRunId() {
  try {
    const uuid = globalThis.crypto?.randomUUID?.();
    if (uuid) return `ti-edu-${uuid}`;
  } catch {}
  return `ti-edu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
export function buildProfileEducationTrace({
  runId,
  sourceIndex,
  snapshotIndex
}) {
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId,
    traceItemId: `${runId}:item:${sourceIndex}`,
    traceRowId: `${runId}:row:${sourceIndex}`,
    sourceIndex,
    snapshotIndex,
    origin: "profile",
    markerStatus: "ok"
  };
}
export function buildSubmitOnlyEducationTrace({
  runId,
  submitIndex
}) {
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId,
    traceItemId: null,
    traceRowId: `${runId}:submit-only-row:${submitIndex}`,
    sourceIndex: null,
    snapshotIndex: submitIndex,
    origin: "submit_only",
    markerStatus: "missing_submit_marker"
  };
}
export function getEducationTraceFromRecord(record) {
  if (!isRecord(record)) return null;
  const rawTrace = record[EDUCATION_TRACE_KEY];
  if (!isRecord(rawTrace)) return null;
  const runId = typeof rawTrace.runId === "string" ? rawTrace.runId : "";
  const traceRowId = typeof rawTrace.traceRowId === "string" ? rawTrace.traceRowId : "";
  const snapshotIndex = typeof rawTrace.snapshotIndex === "number" && Number.isInteger(rawTrace.snapshotIndex) && rawTrace.snapshotIndex >= 0 ? rawTrace.snapshotIndex : null;
  if (!runId || !traceRowId || snapshotIndex === null) return null;
  const sourceIndex = typeof rawTrace.sourceIndex === "number" && Number.isInteger(rawTrace.sourceIndex) && rawTrace.sourceIndex >= 0 ? rawTrace.sourceIndex : null;
  const traceItemId = typeof rawTrace.traceItemId === "string" && rawTrace.traceItemId ? rawTrace.traceItemId : null;
  return {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId,
    traceItemId,
    traceRowId,
    sourceIndex,
    snapshotIndex,
    origin: rawTrace.origin === "submit_only" ? "submit_only" : "profile",
    markerStatus: rawTrace.markerStatus === "missing_submit_marker" ? "missing_submit_marker" : "ok"
  };
}
export function getEducationTraceRunIdFromRecords(records) {
  if (!Array.isArray(records)) return null;
  for (const record of records) {
    const trace = getEducationTraceFromRecord(record);
    if (trace?.runId) return trace.runId;
  }
  return null;
}
function writeEducationTraceAttributes(row, attributes, trace) {
  row.setAttribute(attributes.runId, trace.runId);
  row.setAttribute(attributes.traceRowId, trace.traceRowId);
  row.setAttribute(attributes.origin, trace.origin);
  if (trace.traceItemId) row.setAttribute(attributes.traceItemId, trace.traceItemId);else row.removeAttribute?.(attributes.traceItemId);
  if (typeof trace.sourceIndex === "number") row.setAttribute(attributes.sourceIndex, String(trace.sourceIndex));else row.removeAttribute?.(attributes.sourceIndex);
}
function readEducationTraceFromRow(row, attributes, snapshotIndex) {
  const runId = row.getAttribute(attributes.runId);
  const traceItemId = row.getAttribute(attributes.traceItemId);
  const traceRowId = row.getAttribute(attributes.traceRowId);
  const sourceIndex = parseIndexAttribute(row.getAttribute(attributes.sourceIndex));
  return runId && traceItemId && traceRowId && sourceIndex !== null ? {
    schemaVersion: EDUCATION_TRACE_SCHEMA_VERSION,
    runId,
    traceItemId,
    traceRowId,
    sourceIndex,
    snapshotIndex,
    origin: "profile",
    markerStatus: "ok"
  } : null;
}
export function getEducationTraceForRow(row, options) {
  if (!options.includeEducationTrace && !options.markEducationRows) return null;
  if (options.markEducationRows) {
    if (!options.runId) return null;
    const profileTrace = buildProfileEducationTrace({
      runId: options.runId,
      sourceIndex: options.snapshotIndex,
      snapshotIndex: options.snapshotIndex
    });
    writeEducationTraceAttributes(row, options.attributes, profileTrace);
    return options.includeEducationTrace ? profileTrace : null;
  }
  const existingTrace = readEducationTraceFromRow(row, options.attributes, options.snapshotIndex);
  return existingTrace || !options.runId ? existingTrace : buildSubmitOnlyEducationTrace({
    runId: options.runId,
    submitIndex: options.snapshotIndex
  });
}
