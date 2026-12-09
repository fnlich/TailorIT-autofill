import { formatFieldLabelForDisplay } from "../utils/field-label";
import { AUTOFILL_OPTION_FILTER_CONFIG_KEY, AUTOFILL_OPTION_FILTER_STORAGE_KEY, DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG } from "../constants/core";
export { AUTOFILL_OPTION_FILTER_CONFIG_KEY };
export { AUTOFILL_OPTION_FILTER_STORAGE_KEY };
export { DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG };
function normalizeOptionValue(value) {
  return value.normalize("NFKC").trim().replace(/^[\s\-\u2013\u2014.]+|[\s\-\u2013\u2014.]+$/g, "").replace(/\s+/g, " ").toLowerCase();
}
export function normalizeAutofillOptionFilterConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const candidate = config;
  return candidate.schemaVersion === 1 && typeof candidate.enabled === "boolean" && Array.isArray(candidate.excludedValues) && !(candidate.excludedValues.length > 500) && candidate.excludedValues.every(excludedValue => typeof excludedValue === "string" && excludedValue.length <= 256) ? {
    schemaVersion: 1,
    enabled: candidate.enabled,
    excludedValues: [...new Set(candidate.excludedValues.map(normalizeOptionValue))]
  } : null;
}
export function readAutofillOptionFilterFromConfig(config) {
  const rawFilterConfig = config instanceof Map ? config.get(AUTOFILL_OPTION_FILTER_CONFIG_KEY) : config && typeof config === "object" && !Array.isArray(config) ? config[AUTOFILL_OPTION_FILTER_CONFIG_KEY] : undefined;
  return normalizeAutofillOptionFilterConfig(rawFilterConfig);
}
export function isAutofillPlaceholderOption(option) {
  const normalizedOption = normalizeOptionValue(option);
  return normalizedOption !== "yesno" && DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG.excludedValues.includes(normalizedOption);
}
export function isAutofillInvalidOption(option, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  return createInvalidOptionMatcher(filterConfig)(option);
}
function createInvalidOptionMatcher(filterConfig) {
  const excludedValues = new Set(filterConfig.excludedValues.map(normalizeOptionValue));
  return option => filterConfig.enabled && excludedValues.has(normalizeOptionValue(option));
}
export function withCheckboxTitleOption(field) {
  if (!field || typeof field !== "object" || Array.isArray(field)) return field;
  const checkboxField = field;
  if (checkboxField.type !== "checkbox" || typeof checkboxField.label !== "string") return field;
  const formattedLabel = formatFieldLabelForDisplay(checkboxField.label);
  const options = checkboxField.options;
  return formattedLabel && (options == null || Array.isArray(options) && options.every(option => typeof option === "string" && !option.trim())) ? {
    ...checkboxField,
    options: [formattedLabel]
  } : field;
}
function sanitizeFieldOptions(field, isInvalidOption) {
  if (!field || typeof field !== "object" || Array.isArray(field)) return field;
  const fieldWithOptions = field;
  return Array.isArray(fieldWithOptions.options) ? withCheckboxTitleOption({
    ...fieldWithOptions,
    options: fieldWithOptions.options.filter(option => typeof option !== "string" || !isInvalidOption(option)).map(childOption => sanitizeFieldOptions(childOption, isInvalidOption))
  }) : withCheckboxTitleOption(field);
}
export function sanitizeAutofillFieldOptions(field, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  return sanitizeFieldOptions(field, createInvalidOptionMatcher(filterConfig));
}
export function sanitizeAutofillRequestOptions(request, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  const isInvalidOption = createInvalidOptionMatcher(filterConfig);
  return {
    ...request,
    elements: request.elements.map(element => sanitizeFieldOptions(element, isInvalidOption))
  };
}
