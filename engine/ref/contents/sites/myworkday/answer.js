var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "applyWorkdaySelfIdentifyAnswers",
    () => applyWorkdaySelfIdentifyAnswers
  ),
  parcelHelpers.export(exports, "normalizeStateValue", () => normalizeStateValue),
  parcelHelpers.export(exports, "getWorkdayCountryFillValue", () => getWorkdayCountryFillValue),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _constants = require("~constants"),
  _enums = require("~core/enums"),
  _lang = require("~utils/lang"),
  _string = require("~utils/string"),
  _rulesContract = require("./rules-contract");
let MOBILE_PHONE_TYPES = new Set(["mobile", "personal mobile", "pers mobile", "home cellular", "cell", "cellular"]),
  getSelfIdentifyLabel = () => (0, _rulesContract.fieldLabels).selfIdentifyLabel();
function toCompactKey(text) {
  return text.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim()
}
function normalizeLabelText(value) {
  return normalizeWhitespace(value).replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function matchesTruncatedLabel(label, truncatedKey) {
  let truncatedText = normalizeWhitespace(truncatedKey);
  if (!/(?:\.{3}|\u2026)/.test(truncatedText)) return false;
  let normalizedLabel = normalizeLabelText(label),
    fragments = truncatedText.split(/\.{3}|\u2026/).map(normalizeLabelText).filter(Boolean);
  if (!normalizedLabel || fragments.length < 2) return false;
  let searchFrom = 0;
  for (let fragment of fragments) {
    let fragmentIndex = normalizedLabel.indexOf(fragment, searchFrom);
    if (-1 === fragmentIndex) return false;
    searchFrom = fragmentIndex + fragment.length
  }
  return fragments.join("").length >= 20
}
function resolveTruncatedAnswerKeys(answer, rules = []) {
  let regularAnswers = answer.regular || {},
    truncatedEntries = Object.entries(regularAnswers).filter(([entryKey]) => /(?:\.{3}|\u2026)/.test(entryKey));
  if (0 !== truncatedEntries.length && 0 !== rules.length)
    for (let rule of rules) {
      let label = rule?.label;
      if (!label || label in regularAnswers) continue;
      let matchingEntries = truncatedEntries.filter(([truncatedKey]) => matchesTruncatedLabel(label, truncatedKey));
      if (1 === matchingEntries.length) {
        let matchingLabels = new Set(rules.map(otherRule => otherRule?.label)
          .filter(otherLabel => otherLabel && matchesTruncatedLabel(otherLabel, matchingEntries[0][0])));
        1 === matchingLabels.size && (regularAnswers[label] = matchingEntries[0][1])
      }
    }
}
function normalizeFieldName(fieldName) {
  return toCompactKey(fieldName)
}
function isStateFieldName(fieldName) {
  return (0, _rulesContract.answerFormatting).stateFieldNameKeys(normalizeFieldName)
    .has(normalizeFieldName(fieldName))
}
function isPhoneDeviceTypeField(fieldName) {
  let compactName = toCompactKey(fieldName);
  return (0, _rulesContract.answerFormatting).phoneDeviceTypeFieldNames().includes(compactName)
    || (0, _rulesContract.answerFormatting).phoneDeviceTypeFieldWordGroups()
      .some(wordGroup => wordGroup.every(word => compactName.includes(word)))
}
function isEmployeeIdField(fieldName) {
  let compactName = toCompactKey(fieldName);
  return compactName.includes("employee") && compactName.includes("id")
}
function isAddressLine2Field(fieldName) {
  let compactName = toCompactKey(fieldName);
  return "addressline2" === compactName || "address2" === compactName || "streetaddress2" === compactName
}
function isAddressLine1Field(fieldName) {
  let compactName = toCompactKey(fieldName);
  return "addressline1" === compactName
    || "address1" === compactName
    || "streetaddress1" === compactName
    || "streetaddress" === compactName
}
function isFacebookField(fieldName) {
  return toCompactKey(fieldName).includes("facebook")
}
function firstNonEmptyValue(candidates) {
  for (let candidate of candidates) {
    if (Array.isArray(candidate)) {
      let firstItem = candidate.find(item => !(0, _lang.isEmptyValue)(item));
      if (undefined !== firstItem) return firstItem;
      continue
    }
    if (!(0, _lang.isEmptyValue)(candidate)) return candidate
  }
  return null
}
function applyWorkdaySelfIdentifyAnswers(answer, context = {}) {
  answer.regular = { ...answer.regular || {} };
  let selfIdentifyLabel = getSelfIdentifyLabel(),
    disabilityValue = firstNonEmptyValue([
      answer.regular[selfIdentifyLabel],
      ...(0, _rulesContract.answerFormatting).disabilityAliasKeys().map(aliasKey => answer.regular[aliasKey]),
      context.autofillInfo?.employmentInfo?.disability,
      context.autofillInfo?.disability
    ]),
    disabilityAnswer = null == disabilityValue ? null : String(disabilityValue).trim();
  return disabilityAnswer && (answer.regular[selfIdentifyLabel] = disabilityAnswer),
    answer
}
function normalizeStateValue(value) {
  let rawValue = Array.isArray(value) ? value.find(item => !(0, _lang.isEmptyValue)(item)) : value;
  if (null == rawValue) return null;
  let text = String(rawValue).trim();
  if (!text) return null;
  let abbreviation = text.replace(/\./g, "").toUpperCase();
  if (_constants.STATE_MAP[abbreviation]) return _constants.STATE_MAP[abbreviation];
  let lowerText = text.toLowerCase();
  return Object.values(_constants.STATE_MAP).find(stateName => stateName.toLowerCase() === lowerText) ?? null
}
function toTrimmedString(value) {
  let firstValue = Array.isArray(value) ? value.find(item => !(0, _lang.isEmptyValue)(item)) : value;
  return (0, _lang.isEmptyValue)(firstValue) ? null : String(firstValue).trim()
}
function isDefaultSelectValue(value) {
  if ((0, _lang.isEmptyValue)(value)) return true;
  let lowerValue = toTrimmedString(value)?.toLowerCase();
  return !lowerValue || (0, _rulesContract.answerFormatting).defaultSelectValues().has(lowerValue)
}
function firstNonEmptyString(...values) {
  for (let value of values) {
    let text = toTrimmedString(value);
    if (text) return text
  }
  return null
}
function isCountryPhoneCodeField(fieldName) {
  let lowerName = fieldName.trim().toLowerCase(),
    compactName = toCompactKey(fieldName);
  return (0, _rulesContract.answerFormatting).countryPhoneCodeFieldNames().includes(lowerName)
    || (0, _rulesContract.fieldLabels).countryPhoneCodeCompactLabels()
      .some(compactLabel => compactName.includes(compactLabel))
    || (0, _rulesContract.fieldLabels).countryPhoneCodeCompactWordGroups()
      .some(wordGroup => wordGroup.every(word => compactName.includes(word)))
}
function isCountryField(fieldName) {
  if (isCountryPhoneCodeField(fieldName)) return false;
  let lowerName = fieldName.trim().toLowerCase(),
    compactName = toCompactKey(fieldName);
  return (0, _rulesContract.answerFormatting).countryFieldNames().includes(lowerName)
    || (0, _rulesContract.answerFormatting).countryCompactFieldNames().includes(compactName)
}
function normalizeCountryKey(value) {
  let countryKey = toTrimmedString(value)?.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return countryKey || null
}
function getCountryValueCandidates(value) {
  let countryKey = normalizeCountryKey(value);
  return countryKey ? (0, _rulesContract.answerFormatting).countryValueCandidates()[countryKey] ?? null : null
}
function getWorkdayCountryFillValue(value) {
  return getCountryValueCandidates(value)?.[0] ?? toTrimmedString(value)
}
function hasSelectedCountryPhoneCode(value) {
  let lowerValue = toTrimmedString(value)?.toLowerCase();
  return !!(lowerValue && lowerValue !== (0, _rulesContract.placeholders).selectOneText())
}
function looksLikeDialCode(value) {
  let text = toTrimmedString(value);
  return !!text && (/(?:^|\s)\+\d{1,4}\b/.test(text) || /^\s*\d{1,4}\s*$/.test(text))
}
function hasCountryPhoneCodeAnswer(answer) {
  return Object.entries(answer.regular || {})
    .some(([fieldName, value]) => isCountryPhoneCodeField(fieldName) && hasSelectedCountryPhoneCode(value)
      || (0, _rulesContract.answerFormatting).countryCodeFieldNames().includes(toCompactKey(fieldName))
        && looksLikeDialCode(value))
}
function formatPrefixedPhoneNumber(phone) {
  let match = phone.match(/^\s*\(\s*(\+\d{1,4})\s*\)\s*(.+)$/);
  if (!match) return null;
  let digits = match[2].replace(/\D/g, "");
  return digits ? `(${match[1]})${digits}` : null
}
function formatPhoneNumber(phone, answer, context = {}) {
  let phoneText = String(phone ?? ""),
    prefixedPhone = formatPrefixedPhoneNumber(phoneText);
  if (prefixedPhone && !hasCountryPhoneCodeAnswer(answer)) return prefixedPhone;
  let digits = phoneText.replace(/\D/g, "");
  return digits && /^\s*\+1/.test(phoneText) && digits.startsWith("1") ? digits.slice(1) : digits
}
function normalizePhoneDeviceTypes(answer, context) {
  let fieldNames = new Set([
    ...Object.keys(answer.regular).filter(isPhoneDeviceTypeField),
    ...(context.rules ?? []).map(rule => rule.label).filter(label => !!label && isPhoneDeviceTypeField(label))
  ]);
  for (let fieldName of fieldNames) {
    let currentValue = answer.regular[fieldName],
      sourceValue = isDefaultSelectValue(currentValue) ? context.autofillInfo?.phoneType : currentValue,
      sourceValues = Array.isArray(sourceValue) ? sourceValue : [sourceValue],
      normalizedValues = sourceValues.map(value => "string" == typeof value ? value.trim().toLowerCase() : "").filter(Boolean),
      uniqueValues = [...new Set(normalizedValues)];
    if (uniqueValues.length > 1) {
      answer.regular[fieldName] = "";
      continue
    }
    if (1 !== uniqueValues.length || !MOBILE_PHONE_TYPES.has(uniqueValues[0])) continue;
    let matchingRules = (context.rules ?? []).filter(candidateRule => candidateRule.label === fieldName);
    if (1 !== matchingRules.length || !Array.isArray(matchingRules[0].options) || !matchingRules[0].options.length) continue;
    let stringOptions = matchingRules[0].options.filter(option => "string" == typeof option),
      mobileOptions = stringOptions.filter(option => "mobile" === option.trim().toLowerCase()),
      mobileLikeOptions = stringOptions.filter(option => MOBILE_PHONE_TYPES.has(option.trim().toLowerCase())),
      chosenOptions = mobileOptions.length ? mobileOptions : mobileLikeOptions;
    answer.regular[fieldName] = 1 === chosenOptions.length ? [chosenOptions[0]] : ""
  }
}
function normalizeCountryAnswers(answer, context = {}) {
  let regularAnswers = answer.regular || {},
    countryFieldValue = Object.entries(regularAnswers).find(([fieldName]) => isCountryField(fieldName))?.[1],
    country = firstNonEmptyString(
        context.country,
        answer.country,
        context.autofillInfo?.location?.country,
        countryFieldValue
      )
      ?? countryFieldValue,
    countryCandidates = getCountryValueCandidates(country);
  if (countryCandidates)
    for (let countryFieldName of Object.keys(regularAnswers).filter(isCountryField))
      if (isDefaultSelectValue(regularAnswers[countryFieldName])) regularAnswers[countryFieldName] = countryCandidates;
      else {
        let candidates = getCountryValueCandidates(regularAnswers[countryFieldName]);
        candidates && (regularAnswers[countryFieldName] = candidates)
      }
}
function getHttpHostname(url) {
  try {
    let parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return "";
    return parsedUrl.hostname.replace(/^www\./, "").toLowerCase()
  } catch {
    return ""
  }
}
function clearInvalidFacebookAnswers(answer) {
  for (let fieldName of Object.keys(answer.regular).filter(isFacebookField)) {
    let value = toTrimmedString(answer.regular[fieldName]);
    if (!value) continue;
    let hostname = getHttpHostname(value);
    hostname && ["facebook.com", "fb.com"].some(domain => hostname === domain || hostname.endsWith(`.${domain}`))
      || (answer.regular[fieldName] = "")
  }
}
function toLetterKey(value) {
  return toTrimmedString(value)?.replace(/[^a-zA-Z]/g, "").toLowerCase() ?? ""
}
function clearEmployeeIdMatchingName(answer) {
  let firstName = firstNonEmptyString(answer.regular["First Name"], answer.regular["Given Name"]),
    lastName = firstNonEmptyString(answer.regular["Last Name"], answer.regular["Family Name"]),
    fullNameKey = toLetterKey([firstName, lastName].filter(Boolean).join(" "));
  if (fullNameKey) for (let fieldName of Object.keys(answer.regular).filter(isEmployeeIdField))
    toLetterKey(answer.regular[fieldName]) === fullNameKey && (answer.regular[fieldName] = "")
}
function looksLikeStreetAddress(value) {
  let text = toTrimmedString(value);
  return !(!text || /\b(apt|apartment|suite|ste|unit|floor|fl|room|rm|#)\b/i.test(text))
    && /^\d+\s+\S+/.test(text)
    && /\b(st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|way|pkwy|parkway)\b\.?$/i.test(text)
}
function normalizeAddressText(value) {
  return toTrimmedString(value)?.replace(/[.,]/g, "").replace(/\s+/g, " ").trim().toLowerCase() ?? ""
}
function clearDuplicateAddressLine2(answer) {
  let addressLine1Values = Object
    .entries(answer.regular)
    .filter(([fieldName]) => isAddressLine1Field(fieldName))
    .map(([, value]) => normalizeAddressText(value))
    .filter(Boolean);
  if (0 !== addressLine1Values.length)
    for (let line2FieldName of Object.keys(answer.regular).filter(isAddressLine2Field)) {
      let addressLine2Value = normalizeAddressText(answer.regular[line2FieldName]);
      looksLikeStreetAddress(answer.regular[line2FieldName])
        && addressLine1Values.includes(addressLine2Value)
        && (answer.regular[line2FieldName] = "")
    }
}
function normalizeStateAnswers(answer, stateOverride) {
  let state = stateOverride ?? normalizeStateValue(answer.state),
    stateFieldNames = Object.keys(answer.regular).filter(isStateFieldName);
  if (stateFieldNames.length > 0) {
    for (let fieldName of stateFieldNames) {
      let currentValue = answer.regular[fieldName],
        normalizedState = normalizeStateValue(currentValue);
      normalizedState
        ? answer.regular[fieldName] = normalizedState
        : (0, _lang.isEmptyValue)(currentValue) && state && (answer.regular[fieldName] = state)
    }
    return
  }
  if (state) for (let stateFieldName of (0, _rulesContract.answerFormatting).stateFieldNames())
    answer.regular[stateFieldName] = state
}
function applyPreferredNameCheckbox(answer, context) {
  let preferredCheckRules = (context.rules ?? []).filter(rule => {
    if (rule.type !== _enums.FIELD_TYPE.CHECKBOX || rule.$checkboxs?.length !== 1) return false;
    let checkbox = rule.$checkboxs[0];
    return checkbox?.type === "checkbox"
      && "preferredCheck" === checkbox.name
      && !!checkbox.closest?.('[data-automation-id="formField-preferredCheck"]')
  });
  if (1 !== preferredCheckRules.length || !preferredCheckRules[0].label) return;
  let label = preferredCheckRules[0].label,
    currentValue = answer.regular[label],
    currentValues = Array.isArray(currentValue) ? currentValue : [currentValue];
  if (currentValues.some(value => null != value && ("string" != typeof value || "" !== value.trim()))) return;
  let personalInfo = context.autofillInfo?.personalInfo;
  if (!personalInfo || "object" != typeof personalInfo || Array.isArray(personalInfo)) return;
  let preferredNameKeys = ["preferredFirstName", "preferredMiddleName", "preferredLastName"],
    hasPreferredName = preferredNameKeys.some(key => Object.prototype.hasOwnProperty.call(personalInfo, key)
      && "string" == typeof personalInfo[key]
      && "" !== personalInfo[key].trim()),
    hasEmptyPreferredNames = preferredNameKeys.every(key => Object.prototype.hasOwnProperty.call(personalInfo, key)
      && "string" == typeof personalInfo[key]
      && "" === personalInfo[key].trim());
  (hasPreferredName || hasEmptyPreferredNames) && (answer.regular[label] = [String(hasPreferredName)])
}
function formatAnswer(answer, context = {}) {
  if (answer.regular = { ...answer.regular || {} },
    context.autofillInfo,
    answer.regular) {
    resolveTruncatedAnswerKeys(answer, context.rules),
      applyPreferredNameCheckbox(answer, context);
    let country = firstNonEmptyString(
      context.country,
      context.autofillInfo?.location?.country,
      answer.country,
      ...Object
        .entries(answer.regular)
        .filter(([fieldName]) => isCountryField(fieldName))
        .map(([, countryValue]) => countryValue)
    );
    if (/^(canada|ca)$/i.test(country ?? ""))
      for (let[label, answerValue]of Object.entries(answer.regular)) {
        if (!/^(postal\s*code|zip\s*code|zip(?:\s*code)?\s*\/\s*postal\s*code)$/i.test(label.trim()))
          continue;
        let formatPostalCode = postalCode => {
          if ("string" != typeof postalCode) return postalCode;
          let compactPostalCode = postalCode.replace(/\s/g, "").toUpperCase();
          return /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(compactPostalCode)
            ? `${compactPostalCode.slice(0, 3)} ${compactPostalCode.slice(3)}`
            : postalCode
        };
        answer.regular[label] = Array.isArray(answerValue) ? answerValue.map(formatPostalCode) : formatPostalCode(answerValue)
      }
    for (let rule of context.rules ?? [])
      rule.type === _enums.FIELD_TYPE.CHECKBOX
        && rule.$checkboxs?.length === 1
        && /^yes, i have read and consent to the terms and conditions[.!]?\s*\*?$/i.test(String(rule.label ?? "").replace(/\s+/g, " ").trim())
        && (answer.regular[rule.label] = ["true"]);
    let nameLabelPattern = (0, _rulesContract.answerFormatting).nameLabelPattern();
    for (let label of Object.keys(answer.regular))
      nameLabelPattern.test(label)
        && "string" == typeof answer.regular[label]
        && (answer.regular[label] = (0, _string.toNameTitleCase)(answer.regular[label]));
    for (let sourceLabel of (0, _rulesContract.answerFormatting).sourceQuestionLabels()) {
      let currentValue = answer.regular[sourceLabel],
        currentValues = Array.isArray(currentValue) ? currentValue : [currentValue],
        seenValues = new Set;
      answer.regular[sourceLabel] = [...currentValues, ...(0, _constants.SOURCE_VALUES)]
        .filter(value => "string" == typeof value)
        .map(value => value.trim())
        .filter(value => {
          let lowerValue = value.toLowerCase();
          return !(!lowerValue || seenValues.has(lowerValue)) && (seenValues.add(lowerValue), true)
        })
    }
    "string" == typeof answer.regular?.["Phone Number"]
      && answer.regular["Phone Number"]
      && (answer.regular["Phone Number"] = formatPhoneNumber(answer.regular["Phone Number"], answer, context)),
      (answer.regular?.["Available to work"] === "" || answer.regular?.["Available to work"])
        && (answer.regular["Available to work"] = (0, _dayjsDefault.default)().format("MM/DD/YYYY")),
      normalizeStateAnswers(answer),
      normalizePhoneDeviceTypes(answer, context),
      normalizeCountryAnswers(answer, context),
      clearInvalidFacebookAnswers(answer),
      clearEmployeeIdMatchingName(answer),
      clearDuplicateAddressLine2(answer),
      applyWorkdaySelfIdentifyAnswers(answer, context),
      answer.regular.Date = (0, _dayjsDefault.default)().format("MM/DD/YYYY")
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience)
      experience?.Start && (experience.From = experience.Start),
        experience?.End && (experience.To = experience.End),
        experience && "isCurrent" in experience && (experience["I currently work here"] = experience.isCurrent);
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education)
      education?.Start && (education.From = education.Start),
        education?.End && (education.To = education.End),
        education?.School && (education["School or University"] = education.School),
        education?.Study && (education["Field of Study"] = education.Study);
  return answer
}
