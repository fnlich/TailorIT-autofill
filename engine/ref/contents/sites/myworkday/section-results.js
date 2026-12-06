var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "syncMyWorkdaySectionResult", () => syncMyWorkdaySectionResult);
var _rulesContract = require("./rules-contract"),
  _dateParts = require("./date-parts"),
  _snapshotAlignment = require("./snapshot-alignment");
function normalizeLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findSnapshotValue(snapshotRow, label) {
  if (Object.prototype.hasOwnProperty.call(snapshotRow, label)) return { found: true, value: snapshotRow[label] };
  let normalizedLabel = normalizeLabel(label);
  for (let[key, value]of Object.entries(snapshotRow))
    if (normalizeLabel(key) === normalizedLabel) return { found: true, value: value };
  return { found: false, value: undefined }
}
function normalizeSnapshotValue(value) {
  if ("string" == typeof value) {
    let trimmedValue = value.trim();
    if (!trimmedValue || /^(select one|\[\]|\/+)$/.test(trimmedValue.toLowerCase())) return;
    return trimmedValue
  }
  if ("number" == typeof value || "boolean" == typeof value) return String(value)
}
function resolveFieldValue(label, rawValue) {
  let normalizedValue = normalizeSnapshotValue(rawValue);
  if (!(normalizedValue && ["from", "to", "to (actual or expected)"].includes(normalizeLabel(label)))
    || false !== (0, _dateParts.isCompleteWorkdayDateSnapshot)(normalizedValue))
    return normalizedValue
}
function summarizeRowStatus(fields) {
  return fields.some(field => "skipped" === field.status)
    ? "skipped"
    : fields.some(field => "missed" === field.status)
      ? "missed"
      : fields.length && fields.every(field => "filled" === field.status) ? "filled" : "pending"
}
function isCurrentJobChecked(value) {
  if (true === value || "true" === value) return true;
  if ("string" != typeof value) return false;
  try {
    let parsedValue = JSON.parse(value);
    return Array.isArray(parsedValue)
      && parsedValue.some(item => "string" == typeof item && normalizeLabel(item) === (0, _rulesContract.checkboxOptions).currentJobLabel())
  } catch {
    return false
  }
}
function syncMyWorkdaySectionResult(sectionResult, snapshot) {
  if (!Array.isArray(snapshot)) return sectionResult;
  let snapshotRowsByIndex = new Map;
  for (let[position, entry]of snapshot.entries()) {
    if (!entry || "object" != typeof entry) continue;
    let snapshotRow = entry,
      snapshotIndex = snapshotRow[_snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY],
      rowIndex = "number" == typeof snapshotIndex && Number.isInteger(snapshotIndex) && snapshotIndex >= 0
        ? snapshotIndex
        : "employment" === sectionResult.type ? position : undefined;
    undefined !== rowIndex && snapshotRowsByIndex.set(rowIndex, snapshotRow)
  }
  let hasChanged = false,
    updatedRows = sectionResult.rows.map(row => {
      let rowSnapshot = snapshotRowsByIndex.get(row.index);
      if (!rowSnapshot) return row;
      let currentJobEntry = findSnapshotValue(rowSnapshot, "I currently work here"),
        keptFields = row.fields.filter(field => {
          let shouldDropEndDate = "employment" === sectionResult.type
            && normalizeLabel(field.label) === (0, _rulesContract.checkboxOptions).employmentEndDateLabel()
            && isCurrentJobChecked(currentJobEntry.value)
            && (!findSnapshotValue(rowSnapshot, field.label).found
              || /^\s*\/\s*$/.test(String(findSnapshotValue(rowSnapshot, field.label).value ?? "")));
          return shouldDropEndDate && (hasChanged = true), !shouldDropEndDate
        }),
        updatedFields = keptFields.map(field => {
          let snapshotEntry = findSnapshotValue(rowSnapshot, field.label);
          if (!snapshotEntry.found) return field;
          let isUncheckedCurrentJob = "employment" === sectionResult.type
              && normalizeLabel(field.label) === (0, _rulesContract.checkboxOptions).currentJobLabel()
              && "[]" === snapshotEntry.value,
            nextValue = isUncheckedCurrentJob ? "false" : resolveFieldValue(field.label, snapshotEntry.value),
            nextStatus = "skipped" === field.status ? "skipped" : nextValue ? "filled" : "missed";
          return nextValue === field.value && nextStatus === field.status
            ? field
            : (hasChanged = true, { ...field, value: nextValue, status: nextStatus })
        }),
        rowStatus = summarizeRowStatus(updatedFields);
      return rowStatus !== row.status && (hasChanged = true),
        { ...row, fields: updatedFields, status: rowStatus }
    });
  return hasChanged ? { ...sectionResult, rows: updatedRows } : sectionResult
}
