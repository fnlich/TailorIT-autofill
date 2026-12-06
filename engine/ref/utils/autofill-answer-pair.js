var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "filterAutofillAnswerPairNormalSnapshot",
    () => filterAutofillAnswerPairNormalSnapshot
  ),
  parcelHelpers.export(
    exports,
    "sanitizeAutofillAnswerPairPayload",
    () => sanitizeAutofillAnswerPairPayload
  );
var _autofillFieldReporting = require("./autofill-field-reporting");
let ARRAY_SECTION_KEYS = new Set(["education", "employment", "experience"]);
function isPlainObject(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function omitUndefinedValues(record) {
  return Object.fromEntries(Object.entries(record).filter(([, entryValue]) => undefined !== entryValue))
}
function sanitizeNestedValue(value, fieldFilter) {
  return Array.isArray(value)
    ? value.map(item => sanitizeNestedValue(item, fieldFilter))
    : isPlainObject(value)
      ? Object.fromEntries(Object.entries(omitUndefinedValues(value))
        .map(([key, nestedValue]) => [
          key,
          "normal" === key
            ? filterAutofillAnswerPairNormalSnapshot(nestedValue, fieldFilter)
            : sanitizeNestedValue(nestedValue, fieldFilter)
        ]))
      : value
}
function normalizeStringValue(value, fallback = "") {
  return "string" == typeof value
    ? value.trim()
    : "number" == typeof value || "boolean" == typeof value || "bigint" == typeof value ? String(value) : fallback
}
function normalizeSource(source) {
  return normalizeStringValue(source, "unknown") || "unknown"
}
function filterAutofillAnswerPairNormalSnapshot(normalSnapshot, fieldFilter = (0, _autofillFieldReporting.createAutofillFieldReportingFilter)()) {
  return isPlainObject(normalSnapshot)
    ? Object.fromEntries(Object.entries(normalSnapshot).filter(([label, answer]) => "string" == typeof answer && fieldFilter(label)))
    : {}
}
function sanitizeSectionEntries(entries) {
  return Array.isArray(entries) ? entries.filter(isPlainObject).map(omitUndefinedValues) : []
}
function sanitizeAnswerSnapshot(snapshot, fieldFilter) {
  let snapshotObject = isPlainObject(snapshot) ? snapshot : {},
    { normal: normal, ...rest } = snapshotObject,
    sanitizedRest = Object.fromEntries(Object.entries(omitUndefinedValues(rest))
      .map(([key, sectionValue]) => [key, ARRAY_SECTION_KEYS.has(key) ? sanitizeSectionEntries(sectionValue) : sectionValue]));
  return {
    normal: filterAutofillAnswerPairNormalSnapshot(normal, fieldFilter),
    ...sanitizedRest
  }
}
function sanitizeAutofillAnswerPairPayload(payload, fieldRules = []) {
  let payloadObject = isPlainObject(payload) ? payload : {},
    { formUrl: formUrl, autofill: autofill, submit: submit, source: source, ...rest } = payloadObject,
    normalizedFormUrl = normalizeStringValue(formUrl),
    normalizedSource = normalizeSource(source),
    fieldFilter = (0, _autofillFieldReporting.createAutofillFieldReportingFilter)(fieldRules);
  return {
    ...sanitizeNestedValue(rest, fieldFilter),
    formUrl: normalizedFormUrl,
    autofill: sanitizeAnswerSnapshot(autofill, fieldFilter),
    submit: sanitizeAnswerSnapshot(submit, fieldFilter),
    source: normalizedSource
  }
}
