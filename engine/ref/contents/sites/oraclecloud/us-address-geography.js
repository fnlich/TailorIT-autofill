var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "withOracleRegularAddressLocation",
    () => withOracleRegularAddressLocation
  ),
  parcelHelpers.export(
    exports,
    "getOracleRegularAddressLocation",
    () => getOracleRegularAddressLocation
  ),
  parcelHelpers.export(exports, "buildOracleUsAddressFacts", () => buildOracleUsAddressFacts),
  parcelHelpers.export(
    exports,
    "inspectOracleUsAddressFacts",
    () => inspectOracleUsAddressFacts
  ),
  parcelHelpers.export(
    exports,
    "hasOracleUsAddressGeographyOptions",
    () => hasOracleUsAddressGeographyOptions
  ),
  parcelHelpers.export(
    exports,
    "findOracleUsAddressGeographyOption",
    () => findOracleUsAddressGeographyOption
  ),
  parcelHelpers.export(
    exports,
    "matchesOracleUsAddressGeographyValue",
    () => matchesOracleUsAddressGeographyValue
  ),
  parcelHelpers.export(
    exports,
    "isOracleNativeGeographyInput",
    () => isOracleNativeGeographyInput
  ),
  parcelHelpers.export(
    exports,
    "getOracleUsStateSearchContext",
    () => getOracleUsStateSearchContext
  ),
  parcelHelpers.export(
    exports,
    "getOracleUsAddressGeographyContext",
    () => getOracleUsAddressGeographyContext
  );
var _answer = require("./answer");
let normalizeText = value => Array.isArray(value) && 1 === value.length
    ? normalizeText(value[0])
    : "string" == typeof value ? value.normalize("NFKC").replace(/\s+/g, " ").trim() : "",
  normalizeKey = value => normalizeText(value).toLowerCase(),
  CANADIAN_PROVINCE_CODES = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]),
  REGULAR_ADDRESS_LOCATION = Symbol("oracleRegularAddressLocation");
function withOracleRegularAddressLocation(source, location) {
  return { ...source, [REGULAR_ADDRESS_LOCATION]: location }
}
function getOracleRegularAddressLocation(source) {
  return source?.[REGULAR_ADDRESS_LOCATION]
}
function getUsStateCode(stateValue) {
  let stateCode = (0, _answer.getOracleStateSearchCode)("region2", normalizeText(stateValue));
  return /^[A-Z]{2}$/.test(stateCode) && !CANADIAN_PROVINCE_CODES.has(stateCode) ? stateCode : ""
}
function extractCityName(cityValue, stateCode) {
  let parts = normalizeText(cityValue).split(",").map(part => part.trim());
  return 1 === parts.length || 2 === parts.length && getUsStateCode(parts[1]) === stateCode ? parts[0] : ""
}
function buildOracleUsAddressFacts(country, formValues, ...sources) {
  let facts = inspectOracleUsAddressFacts(country, formValues, sources);
  return facts?.country && facts.state && facts.city && facts.county ? facts : undefined
}
function inspectOracleUsAddressFacts(country, formValues, sources, requireSourceValues = false) {
  if ("United States" !== (0, _answer.resolveOracleCountryValue)(country)) return;
  let isAllUnitedStates = !sources.some(source => normalizeText(source?.country) && "United States" !== (0, _answer.resolveOracleCountryValue)(source?.country)),
    resolveAgreedValue = (formValue, sourceValues, normalize) => {
      let normalizeAll = values => values.filter(value => null != value && "" !== value).map(normalize),
        normalizedSourceValues = normalizeAll(sourceValues);
      if (requireSourceValues && !normalizedSourceValues.some(Boolean)) return "";
      let distinctValues = new Set([...normalizeAll([formValue]), ...normalizedSourceValues]);
      return 1 === distinctValues.size ? [...distinctValues][0] : ""
    },
    stateCode = resolveAgreedValue(formValues.region2, sources.map(source => source?.state), getUsStateCode),
    cityKey = resolveAgreedValue(
      formValues.city,
      sources.map(source => source?.city),
      city => normalizeKey(extractCityName(city, stateCode))
    ),
    county = resolveAgreedValue(
      formValues.region1,
      sources.map(source => source?.county),
      county => normalizeCountyForState(county, stateCode)
    ),
    postCodes = sources.map(source => source?.postCode || source?.postalCode || source?.postal_code || source?.zipCode || source?.zip),
    postCode = resolveAgreedValue(
      formValues.postalCode,
      postCodes,
      postCode => /^\d{5}(?:-\d{4})?$/.test(normalizeText(postCode)) ? normalizeText(postCode) : ""
    );
  return {
    country: isAllUnitedStates ? "United States" : "",
    city: cityKey ? extractCityName(formValues.city || sources.find(source => source?.city)?.city, stateCode) : "",
    county: county,
    state: stateCode,
    postCode: postCode
  }
}
function normalizeCountyForState(countyValue, stateCode) {
  return (0, _answer.normalizeOracleCounty)(extractCityName(countyValue, stateCode))
}
function parseGeographyOption(fieldName, optionText) {
  let parts = optionText.split(",").map(part => part.trim()),
    expectedPartCount = "postalCode" === fieldName ? 4 : "city" === fieldName ? 3 : 0;
  return parts.length === expectedPartCount && parts.every(Boolean) && getUsStateCode(parts.at(-1)) ? parts : null
}
function hasOracleUsAddressGeographyOptions(fieldName, options) {
  return options.some(option => !!parseGeographyOption(fieldName, option))
}
function findOracleUsAddressGeographyOption(fieldName, facts, options, isRegularAddress = false) {
  if ("United States" !== (0, _answer.resolveOracleCountryValue)(facts.country)
    || !isRegularAddress && !/ County$/i.test(normalizeText(facts.county)))
    return -1;
  let expectedParts = [
    normalizeKey(facts.city),
    (0, _answer.normalizeOracleCounty)(facts.county),
    getUsStateCode(facts.state)
  ];
  if ("postalCode" === fieldName && expectedParts.unshift(normalizeText(facts.postCode)),
    expectedParts.some(part => !normalizeText(part) || normalizeText(part).includes(",")))
    return -1;
  let matchingIndexes = options.flatMap((option, index) => {
    let optionParts = parseGeographyOption(fieldName, option);
    if (!optionParts) return [];
    let[optionCity, optionCounty, optionState] = optionParts.slice(-3),
      actualParts = [
        normalizeKey(optionCity),
        (0, _answer.normalizeOracleCounty)(optionCounty),
        getUsStateCode(optionState)
      ];
    return "postalCode" === fieldName && actualParts.unshift(optionParts[0]),
      actualParts.every((part, partIndex) => part === expectedParts[partIndex]) ? [index] : []
  });
  return 1 === matchingIndexes.length ? matchingIndexes[0] : -1
}
function matchesOracleUsAddressGeographyValue(fieldName, value, facts) {
  switch (fieldName) {
    case "region2":
      return !!facts.state && getUsStateCode(value) === facts.state;
    case "region1":
      return !!facts.county && normalizeCountyForState(value, facts.state) === facts.county;
    case "postalCode":
      if (!facts.postCode) return false;
      if (!value.includes(",")) return normalizeText(value) === facts.postCode;
      let postalParts = parseGeographyOption(fieldName, value);
      return !!postalParts
        && postalParts[0] === facts.postCode
        && (!facts.city || normalizeKey(postalParts[1]) === normalizeKey(facts.city))
        && (!facts.county || (0, _answer.normalizeOracleCounty)(postalParts[2]) === facts.county)
        && (!facts.state || getUsStateCode(postalParts[3]) === facts.state);
    case "city":
      if (!facts.city) return false;
      let cityParts = parseGeographyOption(fieldName, value);
      if (cityParts)
        return normalizeKey(cityParts[0]) === normalizeKey(facts.city)
          && (!facts.county || (0, _answer.normalizeOracleCounty)(cityParts[1]) === facts.county)
          && (!facts.state || getUsStateCode(cityParts[2]) === facts.state);
      return normalizeKey(extractCityName(value, facts.state)) === normalizeKey(facts.city);
    default:
      return false
  }
}
function isOracleNativeGeographyInput(input, addressForm) {
  return "INPUT" === input.tagName
    && "combobox" === input.getAttribute("role")
    && input.closest("form-builder.address-form")?.closest("address-form-v2") === addressForm
    && !!input.closest(".input-row.geo-hierarchy-form-element")
}
function isVisible(element) {
  if (!element.isConnected
    || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible')
    || element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true)
    return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function getOracleUsStateSearchContext(stateInput, stateValue) {
  let stateCode = (0, _answer.getOracleStateSearchCode)("region2", stateValue),
    addressForm = stateInput.closest("address-form-v2"),
    stateParent = stateInput.parentElement;
  if ("region2" !== stateInput.name
    || "combobox" !== stateInput.role
    || !/^[A-Z]{2}$/.test(stateCode)
    || CANADIAN_PROVINCE_CODES.has(stateCode)
    || !addressForm) return;
  let countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisible);
  if (1 !== countryInputs.length) return;
  let countryInput = countryInputs[0],
    countryParent = countryInput.parentElement,
    isCurrent = () => isVisible(stateInput)
      && isVisible(addressForm)
      && stateInput.parentElement === stateParent
      && stateInput.closest("address-form-v2") === addressForm
      && !stateInput.disabled
      && !stateInput.readOnly
      && !stateInput.matches(":disabled")
      && !stateInput.closest('[aria-disabled="true"]')
      && 1 === Array.from(stateInput.ownerDocument.querySelectorAll("address-form-v2")).filter(isVisible).length
      && !Array.from(stateInput.ownerDocument.querySelectorAll(".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content"))
        .some(isVisible)
      && 1 === addressForm.querySelectorAll('input[name="region2"]').length
      && addressForm.querySelector('input[name="region2"]') === stateInput
      && 1 === addressForm.querySelectorAll('input[name="country"]').length
      && addressForm.querySelector('input[name="country"]') === countryInput
      && countryInput.parentElement === countryParent
      && isVisible(countryInput)
      && !countryInput.disabled
      && !countryInput.readOnly
      && "false" === countryInput.getAttribute("aria-expanded")
      && "true" !== countryInput.getAttribute("aria-invalid")
      && !countryInput.closest(".input-row--invalid")
      && countryInput.checkValidity()
      && "United States" === (0, _answer.resolveOracleCountryValue)(countryInput.value);
  return isCurrent()
    ? {
      country: countryInput,
      current: isCurrent,
      code: stateCode,
      matchesCurrentValue: () => (0, _answer.getOracleStateSearchCode)("region2", stateInput.value) === stateCode
    }
    : undefined
}
function getOracleUsAddressGeographyContext(input, value, facts, isRegularAddress = false) {
  let fieldName = input.name,
    stateCode = getUsStateCode(facts.state),
    isExactCountyField = "region1" === fieldName && isRegularAddress && true === facts.requireExactCounty,
    searchValue = normalizeText(isExactCountyField ? facts.county : "city" === fieldName ? facts.city : facts.postCode),
    matchesExpectedValue = () => isExactCountyField
      ? normalizeCountyForState(value, stateCode) === facts.county
      : "city" === fieldName
        ? normalizeKey(extractCityName(value, stateCode)) === normalizeKey(facts.city)
        : normalizeText(value) === searchValue;
  if (!isExactCountyField && !["city", "postalCode"].includes(fieldName)
    || "combobox" !== input.role
    || "text" !== input.type
    || "United States" !== (0, _answer.resolveOracleCountryValue)(facts.country)
    || !stateCode
    || !(isRegularAddress ? (0, _answer.normalizeOracleCounty)(facts.county) : / County$/i.test(normalizeText(facts.county)))
    || !searchValue
    || !matchesExpectedValue())
    return;
  let addressForm = input.closest("address-form-v2"),
    inputRow = input.closest(".input-row.geo-hierarchy-form-element"),
    formBuilder = input.closest("form-builder.address-form"),
    labels = inputRow?.querySelectorAll(".input-row__label"),
    labelText = normalizeKey(labels?.[0]?.textContent?.replace(/\*/g, ""));
  if (!addressForm
    || !inputRow
    || !formBuilder
    || !addressForm.contains(formBuilder)
    || labels?.length !== 1
    || !(isExactCountyField
      ? "county" === labelText
      : "city" === fieldName ? "city" === labelText : "zip code" === labelText || isRegularAddress && "postal code" === labelText))
    return;
  let findSingleVisibleInput = inputName => {
      let inputs = Array.from(addressForm.querySelectorAll(`input[name="${inputName}"]`)).filter(isVisible);
      return 1 === inputs.length ? inputs[0] : undefined
    },
    countryInput = findSingleVisibleInput("country"),
    stateInput = findSingleVisibleInput("region2"),
    cityInput = findSingleVisibleInput("city"),
    postalCodeInput = findSingleVisibleInput("postalCode"),
    countyInput = findSingleVisibleInput("region1");
  if (!countryInput
    || !stateInput
    || !cityInput
    || !postalCodeInput
    || !countyInput
    || findSingleVisibleInput(fieldName) !== input
    || !normalizeText(facts.city)
    || !isRegularAddress && !normalizeText(facts.postCode)) return;
  let inputParent = input.parentElement,
    countryParent = countryInput.parentElement,
    stateParent = stateInput.parentElement,
    geographyInputs = [countryInput, stateInput, cityInput, postalCodeInput, countyInput],
    parentByInput = new Map(geographyInputs.map(geographyInput => [geographyInput, geographyInput.parentElement])),
    isCurrent = () => !(facts.canWrite?.() === false
        || !isVisible(input)
        || !isVisible(addressForm)
        || input.parentElement !== inputParent
        || input.closest("address-form-v2") !== addressForm
        || countryInput.parentElement !== countryParent
        || stateInput.parentElement !== stateParent
        || "combobox" !== input.role
        || 1 !== Array.from(input.ownerDocument.querySelectorAll("address-form-v2")).filter(isVisible).length
        || Array.from(input.ownerDocument.querySelectorAll(".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content"))
          .some(isVisible)
        || !isVisible(countryInput)
        || !isVisible(stateInput)
        || findSingleVisibleInput("country") !== countryInput
        || findSingleVisibleInput("region2") !== stateInput
        || (isRegularAddress ? [countryInput, stateInput, input] : geographyInputs).some(geographyInput => findSingleVisibleInput(geographyInput.name) !== geographyInput
          || geographyInput.parentElement !== parentByInput.get(geographyInput)
          || geographyInput.closest("address-form-v2") !== addressForm
          || !isVisible(geographyInput))
        || findSingleVisibleInput(fieldName) !== input
        || input.disabled
        || input.readOnly
        || input.matches(":disabled")
        || input.closest('[aria-disabled="true"]')
        || [countryInput, stateInput].some(selectInput => "false" !== selectInput.getAttribute("aria-expanded")
          || "true" === selectInput.getAttribute("aria-invalid")
          || selectInput.closest(".input-row--invalid")
          || !selectInput.checkValidity()))
      && "United States" === (0, _answer.resolveOracleCountryValue)(countryInput.value)
      && (0, _answer.getOracleStateSearchCode)("region2", stateInput.value) === stateCode
      && (isRegularAddress
        || [
          [cityInput, facts.city],
          [postalCodeInput, facts.postCode],
          [countyInput, normalizeText(facts.county).replace(/ County$/i, "")]
        ].every(([fieldInput, expectedValue]) => fieldInput === input
          || !fieldInput.value.trim()
          || normalizeKey(fieldInput.value) === normalizeKey(expectedValue)
          || fieldInput === countyInput && normalizeKey(fieldInput.value) === normalizeKey(facts.county)));
  if (!isCurrent()) return;
  let matchOption = options => {
    if (!isExactCountyField) return findOracleUsAddressGeographyOption(fieldName, facts, options, isRegularAddress);
    let matchingIndexes = options.flatMap((option, index) => normalizeCountyForState(option, stateCode) === facts.county ? [index] : []);
    return 1 === matchingIndexes.length ? matchingIndexes[0] : -1
  };
  return {
    country: countryInput,
    state: stateInput,
    current: isCurrent,
    searchValue: searchValue,
    matchesCurrentValue: () => isExactCountyField
      ? 0 === matchOption([input.value])
      : normalizeKey(input.value) === normalizeKey(searchValue) || 0 === matchOption([input.value]),
    match: matchOption
  }
}
