import { checkboxOptions } from "./rules-contract";
import { isCompleteWorkdayDateSnapshot } from "./date-parts";
import { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY } from "./snapshot-alignment";
function normalizeLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findSnapshotValue(snapshotRow, label) {
  if (Object.prototype.hasOwnProperty.call(snapshotRow, label)) return {
    found: true,
    value: snapshotRow[label]
  };
  const normalizedLabel = normalizeLabel(label);
  for (const [key, value] of Object.entries(snapshotRow)) if (normalizeLabel(key) === normalizedLabel) return {
    found: true,
    value
  };
  return {
    found: false,
    value: undefined
  };
}
function normalizeSnapshotValue(value) {
  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (!trimmedValue || /^(select one|\[\]|\/+)$/.test(trimmedValue.toLowerCase())) return;
    return trimmedValue;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
}
function resolveFieldValue(label, rawValue) {
  const normalizedValue = normalizeSnapshotValue(rawValue);
  if (!(normalizedValue && ["from", "to", "to (actual or expected)"].includes(normalizeLabel(label))) || isCompleteWorkdayDateSnapshot(normalizedValue) !== false) return normalizedValue;
}
function summarizeRowStatus(fields) {
  return fields.some(field => field.status === "skipped") ? "skipped" : fields.some(field => field.status === "missed") ? "missed" : fields.length && fields.every(field => field.status === "filled") ? "filled" : "pending";
}
function isCurrentJobChecked(value) {
  if (value === true || value === "true") return true;
  if (typeof value !== "string") return false;
  try {
    const parsedValue = JSON.parse(value);
    return Array.isArray(parsedValue) && parsedValue.some(item => typeof item === "string" && normalizeLabel(item) === checkboxOptions.currentJobLabel());
  } catch {
    return false;
  }
}
export function syncMyWorkdaySectionResult(sectionResult, snapshot) {
  if (!Array.isArray(snapshot)) return sectionResult;
  const snapshotRowsByIndex = new Map();
  for (const [position, entry] of snapshot.entries()) {
    if (!entry || typeof entry !== "object") continue;
    const snapshotRow = entry;
    const snapshotIndex = snapshotRow[MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY];
    const rowIndex = typeof snapshotIndex === "number" && Number.isInteger(snapshotIndex) && snapshotIndex >= 0 ? snapshotIndex : sectionResult.type === "employment" ? position : undefined;
    if (rowIndex !== undefined) snapshotRowsByIndex.set(rowIndex, snapshotRow);
  }
  let hasChanged = false;
  const updatedRows = sectionResult.rows.map(row => {
    const rowSnapshot = snapshotRowsByIndex.get(row.index);
    if (!rowSnapshot) return row;
    const currentJobEntry = findSnapshotValue(rowSnapshot, "I currently work here");
    const keptFields = row.fields.filter(field => {
      const shouldDropEndDate = sectionResult.type === "employment" && normalizeLabel(field.label) === checkboxOptions.employmentEndDateLabel() && isCurrentJobChecked(currentJobEntry.value) && (!findSnapshotValue(rowSnapshot, field.label).found || /^\s*\/\s*$/.test(String(findSnapshotValue(rowSnapshot, field.label).value ?? "")));
      if (shouldDropEndDate) hasChanged = true;
      return !shouldDropEndDate;
    });
    const updatedFields = keptFields.map(field => {
      const snapshotEntry = findSnapshotValue(rowSnapshot, field.label);
      if (!snapshotEntry.found) return field;
      const isUncheckedCurrentJob = sectionResult.type === "employment" && normalizeLabel(field.label) === checkboxOptions.currentJobLabel() && snapshotEntry.value === "[]";
      const nextValue = isUncheckedCurrentJob ? "false" : resolveFieldValue(field.label, snapshotEntry.value);
      const nextStatus = field.status === "skipped" ? "skipped" : nextValue ? "filled" : "missed";
      return nextValue === field.value && nextStatus === field.status ? field : (hasChanged = true, {
        ...field,
        value: nextValue,
        status: nextStatus
      });
    });
    const rowStatus = summarizeRowStatus(updatedFields);
    if (rowStatus !== row.status) hasChanged = true;
    return {
      ...row,
      fields: updatedFields,
      status: rowStatus
    };
  });
  return hasChanged ? {
    ...sectionResult,
    rows: updatedRows
  } : sectionResult;
}
