var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "AUTOFILL_OPTION_FILTER_CONFIG_KEY",
    () => AUTOFILL_OPTION_FILTER_CONFIG_KEY
  ),
  parcelHelpers.export(
    exports,
    "AUTOFILL_OPTION_FILTER_STORAGE_KEY",
    () => AUTOFILL_OPTION_FILTER_STORAGE_KEY
  ),
  parcelHelpers.export(
    exports,
    "DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG",
    () => DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG
  ),
  parcelHelpers.export(
    exports,
    "normalizeAutofillOptionFilterConfig",
    () => normalizeAutofillOptionFilterConfig
  ),
  parcelHelpers.export(
    exports,
    "readAutofillOptionFilterFromConfig",
    () => readAutofillOptionFilterFromConfig
  ),
  parcelHelpers.export(
    exports,
    "isAutofillPlaceholderOption",
    () => isAutofillPlaceholderOption
  ),
  parcelHelpers.export(exports, "isAutofillInvalidOption", () => isAutofillInvalidOption),
  parcelHelpers.export(exports, "withCheckboxTitleOption", () => withCheckboxTitleOption),
  parcelHelpers.export(
    exports,
    "sanitizeAutofillFieldOptions",
    () => sanitizeAutofillFieldOptions
  ),
  parcelHelpers.export(
    exports,
    "sanitizeAutofillRequestOptions",
    () => sanitizeAutofillRequestOptions
  );
var _fieldLabel = require("../utils/fieldLabel");
let AUTOFILL_OPTION_FILTER_CONFIG_KEY = "autofillOptionFilter",
  AUTOFILL_OPTION_FILTER_STORAGE_KEY = "autofillOptionFilterConfigV1",
  DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG = {
    schemaVersion: 1,
    enabled: true,
    excludedValues: [
      "", "select", "select one", "select option", "select an option", "select a option",
      "please select", "please select one", "please select option", "please select an option",
      "please select a option", "choose", "choose one", "choose option", "choose an option",
      "choose a option", "please choose", "please choose one", "please choose option",
      "please choose an option", "please choose a option", "yesno"
    ]
  };
function normalizeOptionValue(value) {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/^[\s\-\u2013\u2014.]+|[\s\-\u2013\u2014.]+$/g, "")
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase()
}
function normalizeAutofillOptionFilterConfig(config) {
  if (!config || "object" != typeof config || Array.isArray(config)) return null;
  let candidate = config;
  return 1 === candidate.schemaVersion
    && "boolean" == typeof candidate.enabled
    && Array.isArray(candidate.excludedValues)
    && !(candidate.excludedValues.length > 500)
    && candidate.excludedValues.every(excludedValue => "string" == typeof excludedValue && excludedValue.length <= 256)
    ? {
      schemaVersion: 1,
      enabled: candidate.enabled,
      excludedValues: [...new Set(candidate.excludedValues.map(normalizeOptionValue))]
    }
    : null
}
function readAutofillOptionFilterFromConfig(config) {
  let rawFilterConfig = config instanceof Map
    ? config.get(AUTOFILL_OPTION_FILTER_CONFIG_KEY)
    : config && "object" == typeof config && !Array.isArray(config) ? config[AUTOFILL_OPTION_FILTER_CONFIG_KEY] : undefined;
  return normalizeAutofillOptionFilterConfig(rawFilterConfig)
}
function isAutofillPlaceholderOption(option) {
  let normalizedOption = normalizeOptionValue(option);
  return "yesno" !== normalizedOption && DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG.excludedValues.includes(normalizedOption)
}
function isAutofillInvalidOption(option, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  return createInvalidOptionMatcher(filterConfig)(option)
}
function createInvalidOptionMatcher(filterConfig) {
  let excludedValues = new Set(filterConfig.excludedValues.map(normalizeOptionValue));
  return option => filterConfig.enabled && excludedValues.has(normalizeOptionValue(option))
}
function withCheckboxTitleOption(field) {
  if (!field || "object" != typeof field || Array.isArray(field)) return field;
  let checkboxField = field;
  if ("checkbox" !== checkboxField.type || "string" != typeof checkboxField.label) return field;
  let formattedLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(checkboxField.label),
    options = checkboxField.options;
  return formattedLabel
    && (null == options || Array.isArray(options) && options.every(option => "string" == typeof option && !option.trim()))
    ? { ...checkboxField, options: [formattedLabel] }
    : field
}
function sanitizeFieldOptions(field, isInvalidOption) {
  if (!field || "object" != typeof field || Array.isArray(field)) return field;
  let fieldWithOptions = field;
  return Array.isArray(fieldWithOptions.options)
    ? withCheckboxTitleOption({
      ...fieldWithOptions,
      options: fieldWithOptions.options.filter(option => "string" != typeof option || !isInvalidOption(option))
        .map(childOption => sanitizeFieldOptions(childOption, isInvalidOption))
    })
    : withCheckboxTitleOption(field)
}
function sanitizeAutofillFieldOptions(field, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  return sanitizeFieldOptions(field, createInvalidOptionMatcher(filterConfig))
}
function sanitizeAutofillRequestOptions(request, filterConfig = DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG) {
  let isInvalidOption = createInvalidOptionMatcher(filterConfig);
  return {
    ...request,
    elements: request.elements.map(element => sanitizeFieldOptions(element, isInvalidOption))
  }
}
