import { createAutofillFieldReportingFilter } from "./autofill-field-reporting";
import { ARRAY_SECTION_KEYS } from "../constants/utils";
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function omitUndefinedValues(record) {
  return Object.fromEntries(Object.entries(record).filter(([, entryValue]) => entryValue !== undefined));
}
function sanitizeNestedValue(value, fieldFilter) {
  return Array.isArray(value) ? value.map(item => sanitizeNestedValue(item, fieldFilter)) : isPlainObject(value) ? Object.fromEntries(Object.entries(omitUndefinedValues(value)).map(([key, nestedValue]) => [key, key === "normal" ? filterAutofillAnswerPairNormalSnapshot(nestedValue, fieldFilter) : sanitizeNestedValue(nestedValue, fieldFilter)])) : value;
}
function normalizeStringValue(value, fallback = "") {
  return typeof value === "string" ? value.trim() : typeof value === "number" || typeof value === "boolean" || typeof value === "bigint" ? String(value) : fallback;
}
function normalizeSource(source) {
  return normalizeStringValue(source, "unknown") || "unknown";
}
export function filterAutofillAnswerPairNormalSnapshot(normalSnapshot, fieldFilter = createAutofillFieldReportingFilter()) {
  return isPlainObject(normalSnapshot) ? Object.fromEntries(Object.entries(normalSnapshot).filter(([label, answer]) => typeof answer === "string" && fieldFilter(label))) : {};
}
function sanitizeSectionEntries(entries) {
  return Array.isArray(entries) ? entries.filter(isPlainObject).map(omitUndefinedValues) : [];
}
function sanitizeAnswerSnapshot(snapshot, fieldFilter) {
  const snapshotObject = isPlainObject(snapshot) ? snapshot : {};
  const {
    normal,
    ...rest
  } = snapshotObject;
  const sanitizedRest = Object.fromEntries(Object.entries(omitUndefinedValues(rest)).map(([key, sectionValue]) => [key, ARRAY_SECTION_KEYS.has(key) ? sanitizeSectionEntries(sectionValue) : sectionValue]));
  return {
    normal: filterAutofillAnswerPairNormalSnapshot(normal, fieldFilter),
    ...sanitizedRest
  };
}
export function sanitizeAutofillAnswerPairPayload(payload, fieldRules = []) {
  const payloadObject = isPlainObject(payload) ? payload : {};
  const {
    formUrl,
    autofill,
    submit,
    source,
    ...rest
  } = payloadObject;
  const normalizedFormUrl = normalizeStringValue(formUrl);
  const normalizedSource = normalizeSource(source);
  const fieldFilter = createAutofillFieldReportingFilter(fieldRules);
  return {
    ...sanitizeNestedValue(rest, fieldFilter),
    formUrl: normalizedFormUrl,
    autofill: sanitizeAnswerSnapshot(autofill, fieldFilter),
    submit: sanitizeAnswerSnapshot(submit, fieldFilter),
    source: normalizedSource
  };
}
