import dayjs from "dayjs";
import { STATE_MAP, SOURCE_VALUES } from "../../constants/general";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isEmptyValue } from "../../utils/lang";
import { toNameTitleCase } from "../../utils/string";
import { fieldLabels, answerFormatting, placeholders } from "./rules-contract";
import { MOBILE_PHONE_TYPES, PREFERRED_NAME_KEYS } from "../../constants/sites/myworkday";
const getSelfIdentifyLabel = () => fieldLabels.selfIdentifyLabel();
function toCompactKey(text) {
  return text.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeLabelText(value) {
  return normalizeWhitespace(value).replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function matchesTruncatedLabel(label, truncatedKey) {
  const truncatedText = normalizeWhitespace(truncatedKey);
  if (!/(?:\.{3}|\u2026)/.test(truncatedText)) return false;
  const normalizedLabel = normalizeLabelText(label);
  const fragments = truncatedText.split(/\.{3}|\u2026/).map(normalizeLabelText).filter(Boolean);
  if (!normalizedLabel || fragments.length < 2) return false;
  let searchFrom = 0;
  for (const fragment of fragments) {
    const fragmentIndex = normalizedLabel.indexOf(fragment, searchFrom);
    if (fragmentIndex === -1) return false;
    searchFrom = fragmentIndex + fragment.length;
  }
  return fragments.join("").length >= 20;
}
function resolveTruncatedAnswerKeys(answer, rules = []) {
  const regularAnswers = answer.regular || {};
  const truncatedEntries = Object.entries(regularAnswers).filter(([entryKey]) => /(?:\.{3}|\u2026)/.test(entryKey));
  if (truncatedEntries.length !== 0 && rules.length !== 0) for (const rule of rules) {
    const label = rule?.label;
    if (!label || label in regularAnswers) continue;
    const matchingEntries = truncatedEntries.filter(([truncatedKey]) => matchesTruncatedLabel(label, truncatedKey));
    if (matchingEntries.length === 1) {
      const matchingLabels = new Set(rules.map(otherRule => otherRule?.label).filter(otherLabel => otherLabel && matchesTruncatedLabel(otherLabel, matchingEntries[0][0])));
      if (matchingLabels.size === 1) regularAnswers[label] = matchingEntries[0][1];
    }
  }
}
function normalizeFieldName(fieldName) {
  return toCompactKey(fieldName);
}
function isStateFieldName(fieldName) {
  return answerFormatting.stateFieldNameKeys(normalizeFieldName).has(normalizeFieldName(fieldName));
}
function isPhoneDeviceTypeField(fieldName) {
  const compactName = toCompactKey(fieldName);
  return answerFormatting.phoneDeviceTypeFieldNames().includes(compactName) || answerFormatting.phoneDeviceTypeFieldWordGroups().some(wordGroup => wordGroup.every(word => compactName.includes(word)));
}
function isEmployeeIdField(fieldName) {
  const compactName = toCompactKey(fieldName);
  return compactName.includes("employee") && compactName.includes("id");
}
function isAddressLine2Field(fieldName) {
  const compactName = toCompactKey(fieldName);
  return compactName === "addressline2" || compactName === "address2" || compactName === "streetaddress2";
}
function isAddressLine1Field(fieldName) {
  const compactName = toCompactKey(fieldName);
  return compactName === "addressline1" || compactName === "address1" || compactName === "streetaddress1" || compactName === "streetaddress";
}
function isFacebookField(fieldName) {
  return toCompactKey(fieldName).includes("facebook");
}
function firstNonEmptyValue(candidates) {
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      const firstItem = candidate.find(item => !isEmptyValue(item));
      if (firstItem !== undefined) return firstItem;
      continue;
    }
    if (!isEmptyValue(candidate)) return candidate;
  }
  return null;
}
export function applyWorkdaySelfIdentifyAnswers(answer, context: Record<string, any> = {}) {
  answer.regular = {
    ...(answer.regular || {})
  };
  const selfIdentifyLabel = getSelfIdentifyLabel();
  const disabilityValue = firstNonEmptyValue([answer.regular[selfIdentifyLabel], ...answerFormatting.disabilityAliasKeys().map(aliasKey => answer.regular[aliasKey]), context.autofillInfo?.employmentInfo?.disability, context.autofillInfo?.disability]);
  const disabilityAnswer = disabilityValue == null ? null : String(disabilityValue).trim();
  if (disabilityAnswer) answer.regular[selfIdentifyLabel] = disabilityAnswer;
  return answer;
}
export function normalizeStateValue(value) {
  const rawValue = Array.isArray(value) ? value.find(item => !isEmptyValue(item)) : value;
  if (rawValue == null) return null;
  const text = String(rawValue).trim();
  if (!text) return null;
  const abbreviation = text.replace(/\./g, "").toUpperCase();
  if (STATE_MAP[abbreviation]) return STATE_MAP[abbreviation];
  const lowerText = text.toLowerCase();
  return Object.values(STATE_MAP).find(stateName => stateName.toLowerCase() === lowerText) ?? null;
}
function toTrimmedString(value) {
  const firstValue = Array.isArray(value) ? value.find(item => !isEmptyValue(item)) : value;
  return isEmptyValue(firstValue) ? null : String(firstValue).trim();
}
function isDefaultSelectValue(value) {
  if (isEmptyValue(value)) return true;
  const lowerValue = toTrimmedString(value)?.toLowerCase();
  return !lowerValue || answerFormatting.defaultSelectValues().has(lowerValue);
}
function firstNonEmptyString(...values) {
  for (const value of values) {
    const text = toTrimmedString(value);
    if (text) return text;
  }
  return null;
}
function isCountryPhoneCodeField(fieldName) {
  const lowerName = fieldName.trim().toLowerCase();
  const compactName = toCompactKey(fieldName);
  return answerFormatting.countryPhoneCodeFieldNames().includes(lowerName) || fieldLabels.countryPhoneCodeCompactLabels().some(compactLabel => compactName.includes(compactLabel)) || fieldLabels.countryPhoneCodeCompactWordGroups().some(wordGroup => wordGroup.every(word => compactName.includes(word)));
}
function isCountryField(fieldName) {
  if (isCountryPhoneCodeField(fieldName)) return false;
  const lowerName = fieldName.trim().toLowerCase();
  const compactName = toCompactKey(fieldName);
  return answerFormatting.countryFieldNames().includes(lowerName) || answerFormatting.countryCompactFieldNames().includes(compactName);
}
function normalizeCountryKey(value) {
  const countryKey = toTrimmedString(value)?.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return countryKey || null;
}
function getCountryValueCandidates(value) {
  const countryKey = normalizeCountryKey(value);
  return countryKey ? answerFormatting.countryValueCandidates()[countryKey] ?? null : null;
}
export function getWorkdayCountryFillValue(value) {
  return getCountryValueCandidates(value)?.[0] ?? toTrimmedString(value);
}
function hasSelectedCountryPhoneCode(value) {
  const lowerValue = toTrimmedString(value)?.toLowerCase();
  return !!(lowerValue && lowerValue !== placeholders.selectOneText());
}
function looksLikeDialCode(value) {
  const text = toTrimmedString(value);
  return !!text && (/(?:^|\s)\+\d{1,4}\b/.test(text) || /^\s*\d{1,4}\s*$/.test(text));
}
function hasCountryPhoneCodeAnswer(answer) {
  return Object.entries(answer.regular || {}).some(([fieldName, value]) => isCountryPhoneCodeField(fieldName) && hasSelectedCountryPhoneCode(value) || answerFormatting.countryCodeFieldNames().includes(toCompactKey(fieldName)) && looksLikeDialCode(value));
}
function formatPrefixedPhoneNumber(phone) {
  const match = phone.match(/^\s*\(\s*(\+\d{1,4})\s*\)\s*(.+)$/);
  if (!match) return null;
  const digits = match[2].replace(/\D/g, "");
  return digits ? `(${match[1]})${digits}` : null;
}
function formatPhoneNumber(phone, answer, context = {}) {
  const phoneText = String(phone ?? "");
  const prefixedPhone = formatPrefixedPhoneNumber(phoneText);
  if (prefixedPhone && !hasCountryPhoneCodeAnswer(answer)) return prefixedPhone;
  const digits = phoneText.replace(/\D/g, "");
  return digits && /^\s*\+1/.test(phoneText) && digits.startsWith("1") ? digits.slice(1) : digits;
}
function normalizePhoneDeviceTypes(answer, context) {
  const fieldNames = new Set([...Object.keys(answer.regular).filter(isPhoneDeviceTypeField), ...(context.rules ?? []).map(rule => rule.label).filter(label => !!label && isPhoneDeviceTypeField(label))]);
  for (const fieldName of fieldNames) {
    const currentValue = answer.regular[fieldName];
    const sourceValue = isDefaultSelectValue(currentValue) ? context.autofillInfo?.phoneType : currentValue;
    const sourceValues = Array.isArray(sourceValue) ? sourceValue : [sourceValue];
    const normalizedValues = sourceValues.map(value => typeof value === "string" ? value.trim().toLowerCase() : "").filter(Boolean);
    const uniqueValues = [...new Set(normalizedValues)];
    if (uniqueValues.length > 1) {
      answer.regular[fieldName] = "";
      continue;
    }
    if (uniqueValues.length !== 1 || !MOBILE_PHONE_TYPES.has(uniqueValues[0])) continue;
    const matchingRules = (context.rules ?? []).filter(candidateRule => candidateRule.label === fieldName);
    if (matchingRules.length !== 1 || !Array.isArray(matchingRules[0].options) || !matchingRules[0].options.length) continue;
    const stringOptions = matchingRules[0].options.filter(option => typeof option === "string");
    const mobileOptions = stringOptions.filter(option => option.trim().toLowerCase() === "mobile");
    const mobileLikeOptions = stringOptions.filter(option => MOBILE_PHONE_TYPES.has(option.trim().toLowerCase()));
    const chosenOptions = mobileOptions.length ? mobileOptions : mobileLikeOptions;
    answer.regular[fieldName] = chosenOptions.length === 1 ? [chosenOptions[0]] : "";
  }
}
function normalizeCountryAnswers(answer, context: Record<string, any> = {}) {
  const regularAnswers = answer.regular || {};
  const countryFieldValue = Object.entries(regularAnswers).find(([fieldName]) => isCountryField(fieldName))?.[1];
  const country = firstNonEmptyString(context.country, answer.country, context.autofillInfo?.location?.country, countryFieldValue) ?? countryFieldValue;
  const countryCandidates = getCountryValueCandidates(country);
  if (countryCandidates) for (const countryFieldName of Object.keys(regularAnswers).filter(isCountryField)) if (isDefaultSelectValue(regularAnswers[countryFieldName])) regularAnswers[countryFieldName] = countryCandidates;else {
    const candidates = getCountryValueCandidates(regularAnswers[countryFieldName]);
    if (candidates) regularAnswers[countryFieldName] = candidates;
  }
}
function getHttpHostname(url) {
  try {
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return "";
    return parsedUrl.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}
function clearInvalidFacebookAnswers(answer) {
  for (const fieldName of Object.keys(answer.regular).filter(isFacebookField)) {
    const value = toTrimmedString(answer.regular[fieldName]);
    if (!value) continue;
    const hostname = getHttpHostname(value);
    if (!(hostname && ["facebook.com", "fb.com"].some(domain => hostname === domain || hostname.endsWith(`.${domain}`)))) answer.regular[fieldName] = "";
  }
}
function toLetterKey(value) {
  return toTrimmedString(value)?.replace(/[^a-zA-Z]/g, "").toLowerCase() ?? "";
}
function clearEmployeeIdMatchingName(answer) {
  const firstName = firstNonEmptyString(answer.regular["First Name"], answer.regular["Given Name"]);
  const lastName = firstNonEmptyString(answer.regular["Last Name"], answer.regular["Family Name"]);
  const fullNameKey = toLetterKey([firstName, lastName].filter(Boolean).join(" "));
  if (fullNameKey) for (const fieldName of Object.keys(answer.regular).filter(isEmployeeIdField)) if (toLetterKey(answer.regular[fieldName]) === fullNameKey) answer.regular[fieldName] = "";
}
function looksLikeStreetAddress(value) {
  const text = toTrimmedString(value);
  return !(!text || /\b(apt|apartment|suite|ste|unit|floor|fl|room|rm|#)\b/i.test(text)) && /^\d+\s+\S+/.test(text) && /\b(st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|way|pkwy|parkway)\b\.?$/i.test(text);
}
function normalizeAddressText(value) {
  return toTrimmedString(value)?.replace(/[.,]/g, "").replace(/\s+/g, " ").trim().toLowerCase() ?? "";
}
function clearDuplicateAddressLine2(answer) {
  const addressLine1Values = Object.entries(answer.regular).filter(([fieldName]) => isAddressLine1Field(fieldName)).map(([, value]) => normalizeAddressText(value)).filter(Boolean);
  if (addressLine1Values.length !== 0) for (const line2FieldName of Object.keys(answer.regular).filter(isAddressLine2Field)) {
    const addressLine2Value = normalizeAddressText(answer.regular[line2FieldName]);
    if (looksLikeStreetAddress(answer.regular[line2FieldName]) && addressLine1Values.includes(addressLine2Value)) answer.regular[line2FieldName] = "";
  }
}
function normalizeStateAnswers(answer, stateOverride?) {
  const state = stateOverride ?? normalizeStateValue(answer.state);
  const stateFieldNames = Object.keys(answer.regular).filter(isStateFieldName);
  if (stateFieldNames.length > 0) {
    for (const fieldName of stateFieldNames) {
      const currentValue = answer.regular[fieldName];
      const normalizedState = normalizeStateValue(currentValue);
      if (normalizedState) answer.regular[fieldName] = normalizedState;else if (isEmptyValue(currentValue) && state) answer.regular[fieldName] = state;
    }
    return;
  }
  if (state) for (const stateFieldName of answerFormatting.stateFieldNames()) answer.regular[stateFieldName] = state;
}
function applyPreferredNameCheckbox(answer, context) {
  const preferredCheckRules = (context.rules ?? []).filter(rule => {
    if (rule.type !== FIELD_TYPE.CHECKBOX || rule.$checkboxs?.length !== 1) return false;
    const checkbox = rule.$checkboxs[0];
    return checkbox?.type === "checkbox" && checkbox.name === "preferredCheck" && !!checkbox.closest?.('[data-automation-id="formField-preferredCheck"]');
  });
  if (preferredCheckRules.length !== 1 || !preferredCheckRules[0].label) return;
  const label = preferredCheckRules[0].label;
  const currentValue = answer.regular[label];
  const currentValues = Array.isArray(currentValue) ? currentValue : [currentValue];
  if (currentValues.some(value => value != null && (typeof value !== "string" || value.trim() !== ""))) return;
  const personalInfo = context.autofillInfo?.personalInfo;
  if (!personalInfo || typeof personalInfo !== "object" || Array.isArray(personalInfo)) return;
  const hasPreferredName = PREFERRED_NAME_KEYS.some(key => Object.prototype.hasOwnProperty.call(personalInfo, key) && typeof personalInfo[key] === "string" && personalInfo[key].trim() !== "");
  const hasEmptyPreferredNames = PREFERRED_NAME_KEYS.every(key => Object.prototype.hasOwnProperty.call(personalInfo, key) && typeof personalInfo[key] === "string" && personalInfo[key].trim() === "");
  if (hasPreferredName || hasEmptyPreferredNames) answer.regular[label] = [String(hasPreferredName)];
}
export function formatAnswer(answer, context: Record<string, any> = {}) {
  answer.regular = {
    ...(answer.regular || {})
  };
  context.autofillInfo;
  if (answer.regular) {
    resolveTruncatedAnswerKeys(answer, context.rules);
    applyPreferredNameCheckbox(answer, context);
    const country = firstNonEmptyString(context.country, context.autofillInfo?.location?.country, answer.country, ...Object.entries(answer.regular).filter(([fieldName]) => isCountryField(fieldName)).map(([, countryValue]) => countryValue));
    if (/^(canada|ca)$/i.test(country ?? "")) for (const [label, answerValue] of Object.entries(answer.regular)) {
      if (!/^(postal\s*code|zip\s*code|zip(?:\s*code)?\s*\/\s*postal\s*code)$/i.test(label.trim())) continue;
      const formatPostalCode = postalCode => {
        if (typeof postalCode !== "string") return postalCode;
        const compactPostalCode = postalCode.replace(/\s/g, "").toUpperCase();
        return /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(compactPostalCode) ? `${compactPostalCode.slice(0, 3)} ${compactPostalCode.slice(3)}` : postalCode;
      };
      answer.regular[label] = Array.isArray(answerValue) ? answerValue.map(formatPostalCode) : formatPostalCode(answerValue);
    }
    for (const rule of context.rules ?? []) if (rule.type === FIELD_TYPE.CHECKBOX && rule.$checkboxs?.length === 1 && /^yes, i have read and consent to the terms and conditions[.!]?\s*\*?$/i.test(String(rule.label ?? "").replace(/\s+/g, " ").trim())) answer.regular[rule.label] = ["true"];
    const nameLabelPattern = answerFormatting.nameLabelPattern();
    for (const label of Object.keys(answer.regular)) if (nameLabelPattern.test(label) && typeof answer.regular[label] === "string") answer.regular[label] = toNameTitleCase(answer.regular[label]);
    for (const sourceLabel of answerFormatting.sourceQuestionLabels()) {
      const currentValue = answer.regular[sourceLabel];
      const currentValues = Array.isArray(currentValue) ? currentValue : [currentValue];
      const seenValues = new Set();
      answer.regular[sourceLabel] = [...currentValues, ...SOURCE_VALUES].filter(value => typeof value === "string").map(value => value.trim()).filter(value => {
        const lowerValue = value.toLowerCase();
        return !(!lowerValue || seenValues.has(lowerValue)) && (seenValues.add(lowerValue), true);
      });
    }
    if (typeof answer.regular?.["Phone Number"] === "string" && answer.regular["Phone Number"]) answer.regular["Phone Number"] = formatPhoneNumber(answer.regular["Phone Number"], answer, context);
    if (answer.regular?.["Available to work"] === "" || answer.regular?.["Available to work"]) answer.regular["Available to work"] = dayjs().format("MM/DD/YYYY");
    normalizeStateAnswers(answer);
    normalizePhoneDeviceTypes(answer, context);
    normalizeCountryAnswers(answer, context);
    clearInvalidFacebookAnswers(answer);
    clearEmployeeIdMatchingName(answer);
    clearDuplicateAddressLine2(answer);
    applyWorkdaySelfIdentifyAnswers(answer, context);
    answer.regular.Date = dayjs().format("MM/DD/YYYY");
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (experience?.Start) experience.From = experience.Start;
    if (experience?.End) experience.To = experience.End;
    if (experience && "isCurrent" in experience) experience["I currently work here"] = experience.isCurrent;
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    if (education?.Start) education.From = education.Start;
    if (education?.End) education.To = education.End;
    if (education?.School) education["School or University"] = education.School;
    if (education?.Study) education["Field of Study"] = education.Study;
  }
  return answer;
}
