import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { FIELD_TYPE } from "../../constants/core-enums";
import { COUNTRY_ALIAS_GROUPS } from "../../constants/sites/avature";
export function normalizeAvatureCountry(country) {
  return String(country ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
export function getAvatureCountryAliases(country) {
  const trimmedCountry = String(country ?? "").trim();
  const normalizedCountry = normalizeAvatureCountry(trimmedCountry);
  if (!normalizedCountry) return [];
  const aliasGroup = COUNTRY_ALIAS_GROUPS.find(group => group.includes(normalizedCountry));
  return aliasGroup ? [trimmedCountry, ...aliasGroup.filter(alias => normalizeAvatureCountry(alias) !== normalizedCountry)] : [trimmedCountry];
}
function normalizeCountryLabel(label) {
  return String(label ?? "").trim().replace(/[\*\uff0a]+\s*$/, "").trim().toLowerCase().replace(
  // \uff0a = full-width *
  /\s+/g, " ");
}
export function isAvatureGeographicCountryLabel(label) {
  return normalizeCountryLabel(label) === "country";
}
function hasClassName(element, className) {
  return !!element.classList?.contains?.(className) || String(element.className ?? "").split(/\s+/).includes(className);
}
export function isAvatureBuiltInGeographicCountryControl(control) {
  if (!control || String(control.tagName ?? "").toLowerCase() !== "select") return false;
  const fieldContainer = control.closest?.(".fieldSpec, [id*='fieldSpecContainer'], .fieldSpecContainer, fieldset");
  const identifierText = [control.id, control.name, control.className, fieldContainer?.id, fieldContainer?.name, fieldContainer?.className].map(identifier => String(identifier ?? "").toLowerCase()).join(" ");
  if (/(?:phone|dial|country\s*[/_-]?\s*territory\s*code)/.test(identifierText) || /(?:question|answer|custom)/.test(identifierText)) return false;
  const isAutoCompleteSelect = hasClassName(control, "AutoCompleteField") && hasClassName(control, "AutocompleteSelectFieldChildHtmlElement");
  const isCountryFieldSelect = hasClassName(control, "countryFieldSelect");
  const controlName = String(control.name ?? control.getAttribute?.("name") ?? "").trim().toLowerCase();
  const controlId = String(control.id ?? control.getAttribute?.("id") ?? "").trim().toLowerCase();
  const hasCountryIdentifier = controlName === "country" || /(?:^|[_-])country(?:[_-](?:input|select|field|dropdown))?$/.test(controlId);
  return isCountryFieldSelect || isAutoCompleteSelect || hasCountryIdentifier;
}
export function isAvatureGeographicCountryRule(rule) {
  return !!(rule?.type === FIELD_TYPE.SELECT && isAvatureGeographicCountryLabel(rule?.label)) && isAvatureBuiltInGeographicCountryControl(rule?.$input);
}
export function partitionAvatureCountryRules(rules) {
  const geographicCountryRules = [];
  const regularRules = [];
  for (const rule of rules) if (isAvatureGeographicCountryRule(rule)) geographicCountryRules.push(rule);else regularRules.push(rule);
  return {
    geographicCountryRules,
    regularRules
  };
}
export function reconcileAvatureCountryProgress(rules, isFilled, progressTracker) {
  const {
    geographicCountryRules
  } = partitionAvatureCountryRules(rules);
  for (const rule of geographicCountryRules) if (isFilled) progressTracker.updateFilledProgress(rule.label);else progressTracker.updateMissedProgress(rule.label);
}
export async function runAvatureCountryPrefill(handlers) {
  await handlers.preFillForm();
  let country = null;
  try {
    const autofillInfo = await handlers.fetchAutofillInfo();
    country = resolveAutofillCountry(autofillInfo?.location?.country);
    const isCommitted = await handlers.fillCountry(country);
    if (!isCommitted) return {
      country,
      committed: false,
      dependentSettled: false
    };
    let dependentSettled = false;
    try {
      dependentSettled = await handlers.waitForDependentFields();
    } catch {
      dependentSettled = false;
    }
    return {
      country,
      committed: true,
      dependentSettled
    };
  } catch {
    return {
      country,
      committed: false,
      dependentSettled: false
    };
  }
}
function getFieldContainerLabelText(fieldContainer) {
  if (!fieldContainer) return "";
  const labelElement = fieldContainer.querySelector("label, legend, .tc_formLabel, .labelText, .datasetlabelText, .tc_formTitle");
  if (!labelElement) return "";
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll('.labelRequiredIcon, .screenReaderVisibility, [aria-hidden="true"], span[class*="required"]').forEach(node => node.remove());
  return labelClone.textContent?.trim() || "";
}
export function getAvatureGeographicCountrySelects() {
  return typeof document === "undefined" || typeof document.querySelectorAll !== "function" ? [] : Array.from(document.querySelectorAll("select")).filter(select => {
    const fieldContainer = select.closest(".fieldSpec, [id*='fieldSpecContainer'], .fieldSpecContainer, fieldset");
    return isAvatureGeographicCountryRule({
      type: FIELD_TYPE.SELECT,
      label: getFieldContainerLabelText(fieldContainer),
      $input: select
    });
  });
}
