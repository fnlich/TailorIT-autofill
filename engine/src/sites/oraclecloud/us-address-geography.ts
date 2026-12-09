import { getOracleStateSearchCode, resolveOracleCountryValue, normalizeOracleCounty } from "./answer";
import { CANADIAN_PROVINCE_CODES } from "../../constants/sites/shared";
const normalizeText = value => Array.isArray(value) && value.length === 1 ? normalizeText(value[0]) : typeof value === "string" ? value.normalize("NFKC").replace(/\s+/g, " ").trim() : "";
const normalizeKey = value => normalizeText(value).toLowerCase();
const REGULAR_ADDRESS_LOCATION = Symbol("oracleRegularAddressLocation");
export function withOracleRegularAddressLocation(source, location) {
  return {
    ...source,
    [REGULAR_ADDRESS_LOCATION]: location
  };
}
export function getOracleRegularAddressLocation(source) {
  return source?.[REGULAR_ADDRESS_LOCATION];
}
function getUsStateCode(stateValue) {
  const stateCode = getOracleStateSearchCode("region2", normalizeText(stateValue));
  return /^[A-Z]{2}$/.test(stateCode) && !CANADIAN_PROVINCE_CODES.has(stateCode) ? stateCode : "";
}
function extractCityName(cityValue, stateCode) {
  const parts = normalizeText(cityValue).split(",").map(part => part.trim());
  return parts.length === 1 || parts.length === 2 && getUsStateCode(parts[1]) === stateCode ? parts[0] : "";
}
export function buildOracleUsAddressFacts(country, formValues, ...sources) {
  const facts = inspectOracleUsAddressFacts(country, formValues, sources);
  return facts?.country && facts.state && facts.city && facts.county ? facts : undefined;
}
export function inspectOracleUsAddressFacts(country, formValues, sources, requireSourceValues = false) {
  if (resolveOracleCountryValue(country) !== "United States") return;
  const isAllUnitedStates = !sources.some(source => normalizeText(source?.country) && resolveOracleCountryValue(source?.country) !== "United States");
  const resolveAgreedValue = (formValue, sourceValues, normalize) => {
    const normalizeAll = values => values.filter(value => value != null && value !== "").map(normalize);
    const normalizedSourceValues = normalizeAll(sourceValues);
    if (requireSourceValues && !normalizedSourceValues.some(Boolean)) return "";
    const distinctValues = new Set([...normalizeAll([formValue]), ...normalizedSourceValues]);
    return distinctValues.size === 1 ? [...distinctValues][0] : "";
  };
  const stateCode = resolveAgreedValue(formValues.region2, sources.map(source => source?.state), getUsStateCode);
  const cityKey = resolveAgreedValue(formValues.city, sources.map(source => source?.city), city => normalizeKey(extractCityName(city, stateCode)));
  const county = resolveAgreedValue(formValues.region1, sources.map(source => source?.county), county => normalizeCountyForState(county, stateCode));
  const postCodes = sources.map(source => source?.postCode || source?.postalCode || source?.postal_code || source?.zipCode || source?.zip);
  const postCode = resolveAgreedValue(formValues.postalCode, postCodes, postCode => /^\d{5}(?:-\d{4})?$/.test(normalizeText(postCode)) ? normalizeText(postCode) : "");
  return {
    country: isAllUnitedStates ? "United States" : "",
    city: cityKey ? extractCityName(formValues.city || sources.find(source => source?.city)?.city, stateCode) : "",
    county,
    state: stateCode,
    postCode
  };
}
function normalizeCountyForState(countyValue, stateCode) {
  return normalizeOracleCounty(extractCityName(countyValue, stateCode));
}
function parseGeographyOption(fieldName, optionText) {
  const parts = optionText.split(",").map(part => part.trim());
  const expectedPartCount = fieldName === "postalCode" ? 4 : fieldName === "city" ? 3 : 0;
  return parts.length === expectedPartCount && parts.every(Boolean) && getUsStateCode(parts.at(-1)) ? parts : null;
}
export function hasOracleUsAddressGeographyOptions(fieldName, options) {
  return options.some(option => !!parseGeographyOption(fieldName, option));
}
export function findOracleUsAddressGeographyOption(fieldName, facts, options, isRegularAddress = false) {
  if (resolveOracleCountryValue(facts.country) !== "United States" || !isRegularAddress && !/ County$/i.test(normalizeText(facts.county))) return -1;
  const expectedParts = [normalizeKey(facts.city), normalizeOracleCounty(facts.county), getUsStateCode(facts.state)];
  if (fieldName === "postalCode") expectedParts.unshift(normalizeText(facts.postCode));
  if (expectedParts.some(part => !normalizeText(part) || normalizeText(part).includes(","))) return -1;
  const matchingIndexes = options.flatMap((option, index) => {
    const optionParts = parseGeographyOption(fieldName, option);
    if (!optionParts) return [];
    const [optionCity, optionCounty, optionState] = optionParts.slice(-3);
    const actualParts = [normalizeKey(optionCity), normalizeOracleCounty(optionCounty), getUsStateCode(optionState)];
    if (fieldName === "postalCode") actualParts.unshift(optionParts[0]);
    return actualParts.every((part, partIndex) => part === expectedParts[partIndex]) ? [index] : [];
  });
  return matchingIndexes.length === 1 ? matchingIndexes[0] : -1;
}
export function matchesOracleUsAddressGeographyValue(fieldName, value, facts) {
  switch (fieldName) {
    case "region2":
      return !!facts.state && getUsStateCode(value) === facts.state;
    case "region1":
      return !!facts.county && normalizeCountyForState(value, facts.state) === facts.county;
    case "postalCode":
      if (!facts.postCode) return false;
      if (!value.includes(",")) return normalizeText(value) === facts.postCode;
      const postalParts = parseGeographyOption(fieldName, value);
      return !!postalParts && postalParts[0] === facts.postCode && (!facts.city || normalizeKey(postalParts[1]) === normalizeKey(facts.city)) && (!facts.county || normalizeOracleCounty(postalParts[2]) === facts.county) && (!facts.state || getUsStateCode(postalParts[3]) === facts.state);
    case "city":
      if (!facts.city) return false;
      const cityParts = parseGeographyOption(fieldName, value);
      if (cityParts) return normalizeKey(cityParts[0]) === normalizeKey(facts.city) && (!facts.county || normalizeOracleCounty(cityParts[1]) === facts.county) && (!facts.state || getUsStateCode(cityParts[2]) === facts.state);
      return normalizeKey(extractCityName(value, facts.state)) === normalizeKey(facts.city);
    default:
      return false;
  }
}
export function isOracleNativeGeographyInput(input, addressForm) {
  return input.tagName === "INPUT" && input.getAttribute("role") === "combobox" && input.closest("form-builder.address-form")?.closest("address-form-v2") === addressForm && !!input.closest(".input-row.geo-hierarchy-form-element");
}
function isVisible(element) {
  if (!element.isConnected || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible') || element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== true) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
export function getOracleUsStateSearchContext(stateInput, stateValue) {
  const stateCode = getOracleStateSearchCode("region2", stateValue);
  const addressForm = stateInput.closest("address-form-v2");
  const stateParent = stateInput.parentElement;
  if (stateInput.name !== "region2" || stateInput.role !== "combobox" || !/^[A-Z]{2}$/.test(stateCode) || CANADIAN_PROVINCE_CODES.has(stateCode) || !addressForm) return;
  const countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisible);
  if (countryInputs.length !== 1) return;
  const countryInput = countryInputs[0];
  const countryParent = countryInput.parentElement;
  const isCurrent = () => isVisible(stateInput) && isVisible(addressForm) && stateInput.parentElement === stateParent && stateInput.closest("address-form-v2") === addressForm && !stateInput.disabled && !stateInput.readOnly && !stateInput.matches(":disabled") && !stateInput.closest('[aria-disabled="true"]') && Array.from(stateInput.ownerDocument.querySelectorAll("address-form-v2")).filter(isVisible).length === 1 && !Array.from(stateInput.ownerDocument.querySelectorAll(".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content")).some(isVisible) && addressForm.querySelectorAll('input[name="region2"]').length === 1 && addressForm.querySelector('input[name="region2"]') === stateInput && addressForm.querySelectorAll('input[name="country"]').length === 1 && addressForm.querySelector('input[name="country"]') === countryInput && countryInput.parentElement === countryParent && isVisible(countryInput) && !countryInput.disabled && !countryInput.readOnly && countryInput.getAttribute("aria-expanded") === "false" && countryInput.getAttribute("aria-invalid") !== "true" && !countryInput.closest(".input-row--invalid") && countryInput.checkValidity() && resolveOracleCountryValue(countryInput.value) === "United States";
  return isCurrent() ? {
    country: countryInput,
    current: isCurrent,
    code: stateCode,
    matchesCurrentValue: () => getOracleStateSearchCode("region2", stateInput.value) === stateCode
  } : undefined;
}
export function getOracleUsAddressGeographyContext(input, value, facts, isRegularAddress = false) {
  const fieldName = input.name;
  const stateCode = getUsStateCode(facts.state);
  const isExactCountyField = fieldName === "region1" && isRegularAddress && facts.requireExactCounty === true;
  const searchValue = normalizeText(isExactCountyField ? facts.county : fieldName === "city" ? facts.city : facts.postCode);
  const matchesExpectedValue = () => isExactCountyField ? normalizeCountyForState(value, stateCode) === facts.county : fieldName === "city" ? normalizeKey(extractCityName(value, stateCode)) === normalizeKey(facts.city) : normalizeText(value) === searchValue;
  if (!isExactCountyField && !["city", "postalCode"].includes(fieldName) || input.role !== "combobox" || input.type !== "text" || resolveOracleCountryValue(facts.country) !== "United States" || !stateCode || !(isRegularAddress ? normalizeOracleCounty(facts.county) : / County$/i.test(normalizeText(facts.county))) || !searchValue || !matchesExpectedValue()) return;
  const addressForm = input.closest("address-form-v2");
  const inputRow = input.closest(".input-row.geo-hierarchy-form-element");
  const formBuilder = input.closest("form-builder.address-form");
  const labels = inputRow?.querySelectorAll(".input-row__label");
  const labelText = normalizeKey(labels?.[0]?.textContent?.replace(/\*/g, ""));
  if (!addressForm || !inputRow || !formBuilder || !addressForm.contains(formBuilder) || labels?.length !== 1 || !(isExactCountyField ? labelText === "county" : fieldName === "city" ? labelText === "city" : labelText === "zip code" || isRegularAddress && labelText === "postal code")) return;
  const findSingleVisibleInput = inputName => {
    const inputs = Array.from(addressForm.querySelectorAll(`input[name="${inputName}"]`)).filter(isVisible);
    return inputs.length === 1 ? inputs[0] : undefined;
  };
  const countryInput = findSingleVisibleInput("country");
  const stateInput = findSingleVisibleInput("region2");
  const cityInput = findSingleVisibleInput("city");
  const postalCodeInput = findSingleVisibleInput("postalCode");
  const countyInput = findSingleVisibleInput("region1");
  if (!countryInput || !stateInput || !cityInput || !postalCodeInput || !countyInput || findSingleVisibleInput(fieldName) !== input || !normalizeText(facts.city) || !isRegularAddress && !normalizeText(facts.postCode)) return;
  const inputParent = input.parentElement;
  const countryParent = countryInput.parentElement;
  const stateParent = stateInput.parentElement;
  const geographyInputs = [countryInput, stateInput, cityInput, postalCodeInput, countyInput];
  const parentByInput = new Map(geographyInputs.map(geographyInput => [geographyInput, geographyInput.parentElement]));
  const isCurrent = () => !(facts.canWrite?.() === false || !isVisible(input) || !isVisible(addressForm) || input.parentElement !== inputParent || input.closest("address-form-v2") !== addressForm || countryInput.parentElement !== countryParent || stateInput.parentElement !== stateParent || input.role !== "combobox" || Array.from(input.ownerDocument.querySelectorAll("address-form-v2")).filter(isVisible).length !== 1 || Array.from(input.ownerDocument.querySelectorAll(".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content")).some(isVisible) || !isVisible(countryInput) || !isVisible(stateInput) || findSingleVisibleInput("country") !== countryInput || findSingleVisibleInput("region2") !== stateInput || (isRegularAddress ? [countryInput, stateInput, input] : geographyInputs).some(geographyInput => findSingleVisibleInput(geographyInput.name) !== geographyInput || geographyInput.parentElement !== parentByInput.get(geographyInput) || geographyInput.closest("address-form-v2") !== addressForm || !isVisible(geographyInput)) || findSingleVisibleInput(fieldName) !== input || input.disabled || input.readOnly || input.matches(":disabled") || input.closest('[aria-disabled="true"]') || [countryInput, stateInput].some(selectInput => selectInput.getAttribute("aria-expanded") !== "false" || selectInput.getAttribute("aria-invalid") === "true" || selectInput.closest(".input-row--invalid") || !selectInput.checkValidity())) && resolveOracleCountryValue(countryInput.value) === "United States" && getOracleStateSearchCode("region2", stateInput.value) === stateCode && (isRegularAddress || [[cityInput, facts.city], [postalCodeInput, facts.postCode], [countyInput, normalizeText(facts.county).replace(/ County$/i, "")]].every(([fieldInput, expectedValue]) => fieldInput === input || !fieldInput.value.trim() || normalizeKey(fieldInput.value) === normalizeKey(expectedValue) || fieldInput === countyInput && normalizeKey(fieldInput.value) === normalizeKey(facts.county)));
  if (!isCurrent()) return;
  const matchOption = options => {
    if (!isExactCountyField) return findOracleUsAddressGeographyOption(fieldName, facts, options, isRegularAddress);
    const matchingIndexes = options.flatMap((option, index) => normalizeCountyForState(option, stateCode) === facts.county ? [index] : []);
    return matchingIndexes.length === 1 ? matchingIndexes[0] : -1;
  };
  return {
    country: countryInput,
    state: stateInput,
    current: isCurrent,
    searchValue,
    matchesCurrentValue: () => isExactCountyField ? matchOption([input.value]) === 0 : normalizeKey(input.value) === normalizeKey(searchValue) || matchOption([input.value]) === 0,
    match: matchOption
  };
}
