var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeAvatureCountry", () => normalizeAvatureCountry),
  parcelHelpers.export(exports, "getAvatureCountryAliases", () => getAvatureCountryAliases),
  parcelHelpers.export(
    exports,
    "isAvatureGeographicCountryLabel",
    () => isAvatureGeographicCountryLabel
  ),
  parcelHelpers.export(
    exports,
    "isAvatureBuiltInGeographicCountryControl",
    () => isAvatureBuiltInGeographicCountryControl
  ),
  parcelHelpers.export(
    exports,
    "isAvatureGeographicCountryRule",
    () => isAvatureGeographicCountryRule
  ),
  parcelHelpers.export(
    exports,
    "partitionAvatureCountryRules",
    () => partitionAvatureCountryRules
  ),
  parcelHelpers.export(
    exports,
    "reconcileAvatureCountryProgress",
    () => reconcileAvatureCountryProgress
  ),
  parcelHelpers.export(exports, "runAvatureCountryPrefill", () => runAvatureCountryPrefill),
  parcelHelpers.export(
    exports,
    "getAvatureGeographicCountrySelects",
    () => getAvatureGeographicCountrySelects
  );
var _autofillCountry = require("~contents/shared/autofill-country"),
  _enums = require("~core/enums");
let COUNTRY_ALIAS_GROUPS = [
  ["us", "usa", "u s", "u s a", "united states", "united states of america"],
  ["ca", "canada"],
  ["uk", "gb", "great britain", "united kingdom", "united kingdom of great britain and northern ireland"]
];
function normalizeAvatureCountry(country) {
  return String(country ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[^\p{L}\p{N}]+/gu,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function getAvatureCountryAliases(country) {
  let trimmedCountry = String(country ?? "").trim(),
    normalizedCountry = normalizeAvatureCountry(trimmedCountry);
  if (!normalizedCountry) return [];
  let aliasGroup = COUNTRY_ALIAS_GROUPS.find(group => group.includes(normalizedCountry));
  return aliasGroup
    ? [trimmedCountry, ...aliasGroup.filter(alias => normalizeAvatureCountry(alias) !== normalizedCountry)]
    : [trimmedCountry]
}
function normalizeCountryLabel(label) {
  return String(label ?? "").trim().replace(/[\*\uff0a]+\s*$/, "").trim().toLowerCase().replace(  // \uff0a = full-width *
    /\s+/g,
    " "
  )
}
function isAvatureGeographicCountryLabel(label) {
  return "country" === normalizeCountryLabel(label)
}
function hasClassName(element, className) {
  return !!element.classList?.contains?.(className) || String(element.className ?? "").split(/\s+/).includes(className)
}
function isAvatureBuiltInGeographicCountryControl(control) {
  if (!control || "select" !== String(control.tagName ?? "").toLowerCase()) return false;
  let fieldContainer = control.closest?.(".fieldSpec, [id*='fieldSpecContainer'], .fieldSpecContainer, fieldset"),
    identifierText = [
        control.id,
        control.name,
        control.className,
        fieldContainer?.id,
        fieldContainer?.name,
        fieldContainer?.className
      ].map(identifier => String(identifier ?? "").toLowerCase())
      .join(" ");
  if (/(?:phone|dial|country\s*[/_-]?\s*territory\s*code)/.test(identifierText)
    || /(?:question|answer|custom)/.test(identifierText))
    return false;
  let isAutoCompleteSelect = hasClassName(control, "AutoCompleteField") && hasClassName(control, "AutocompleteSelectFieldChildHtmlElement"),
    isCountryFieldSelect = hasClassName(control, "countryFieldSelect"),
    controlName = String(control.name ?? control.getAttribute?.("name") ?? "").trim().toLowerCase(),
    controlId = String(control.id ?? control.getAttribute?.("id") ?? "").trim().toLowerCase(),
    hasCountryIdentifier = "country" === controlName || /(?:^|[_-])country(?:[_-](?:input|select|field|dropdown))?$/.test(controlId);
  return isCountryFieldSelect || isAutoCompleteSelect || hasCountryIdentifier
}
function isAvatureGeographicCountryRule(rule) {
  return !!(rule?.type === _enums.FIELD_TYPE.SELECT && isAvatureGeographicCountryLabel(rule?.label))
    && isAvatureBuiltInGeographicCountryControl(rule?.$input)
}
function partitionAvatureCountryRules(rules) {
  let geographicCountryRules = [], regularRules = [];
  for (let rule of rules)
    isAvatureGeographicCountryRule(rule) ? geographicCountryRules.push(rule) : regularRules.push(rule);
  return {
    geographicCountryRules: geographicCountryRules,
    regularRules: regularRules
  }
}
function reconcileAvatureCountryProgress(rules, isFilled, progressTracker) {
  let{ geographicCountryRules: geographicCountryRules } = partitionAvatureCountryRules(rules);
  for (let rule of geographicCountryRules)
    isFilled ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label)
}
async function runAvatureCountryPrefill(handlers) {
  await handlers.preFillForm();
  let country = null;
  try {
    let autofillInfo = await handlers.fetchAutofillInfo();
    country = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country);
    let isCommitted = await handlers.fillCountry(country);
    if (!isCommitted) return { country: country, committed: false, dependentSettled: false };
    let dependentSettled = false;
    try {
      dependentSettled = await handlers.waitForDependentFields()
    } catch {
      dependentSettled = false
    }
    return { country: country, committed: true, dependentSettled: dependentSettled }
  } catch {
    return { country: country, committed: false, dependentSettled: false }
  }
}
function getFieldContainerLabelText(fieldContainer) {
  if (!fieldContainer) return "";
  let labelElement = fieldContainer.querySelector("label, legend, .tc_formLabel, .labelText, .datasetlabelText, .tc_formTitle");
  if (!labelElement) return "";
  let labelClone = labelElement.cloneNode(true);
  return labelClone.querySelectorAll('.labelRequiredIcon, .screenReaderVisibility, [aria-hidden="true"], span[class*="required"]')
    .forEach(node => node.remove()),
    labelClone.textContent?.trim() || ""
}
function getAvatureGeographicCountrySelects() {
  return "undefined" == typeof document || "function" != typeof document.querySelectorAll
    ? []
    : Array.from(document.querySelectorAll("select"))
      .filter(select => {
        let fieldContainer = select.closest(".fieldSpec, [id*='fieldSpecContainer'], .fieldSpecContainer, fieldset");
        return isAvatureGeographicCountryRule({
          type: _enums.FIELD_TYPE.SELECT,
          label: getFieldContainerLabelText(fieldContainer),
          $input: select
        })
      })
}
