import dayjs from "dayjs";
import { STATE_MAP, SOURCE_VALUES } from "../../constants/general";
import { PHONE_COUNTRY_CODE_OPTIONS } from "../../constants/phone-country-code";
import { FIELD_TYPE } from "../../constants/core-enums";
import { findClosestStringId } from "../../core/utils";
import { normalizeGpaValue } from "../../utils/gpa";
import { CITY_KEYS, ADDRESS_SELECT_FIELD_NAMES, ADDRESS_FIELD_ORDER, NATIONALITY_ALIASES, ANSWER_STREET_SUFFIX_ABBREVIATIONS, STREET_SUFFIXES, HISPANIC_OR_LATINO_OPTION, IGNORED_ADDRESS_TOKENS, SECONDARY_ADDRESS_LINE_KEYS, ADDRESS_DEPENDENT_KEYS, POSTAL_CODE_KEYS, GENERIC_SOURCE_NAMES } from "../../constants/sites/oraclecloud";
function formatYearMonth(value) {
  if (typeof value !== "string") return;
  const trimmedValue = value.trim();
  if (!trimmedValue) return;
  if (/^\d{4}-\d{2}$/.test(trimmedValue)) return trimmedValue;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedValue)) return trimmedValue.slice(0, 7);
  const parsedDate = dayjs(trimmedValue);
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM") : trimmedValue;
}
function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    const normalizedValue = value.trim().toLowerCase();
    return normalizedValue === "true" || normalizedValue === "1" || normalizedValue === "yes";
  }
  return false;
}
function getTrimmedText(value) {
  const firstValue = Array.isArray(value) ? value[0] : value;
  return typeof firstValue === "string" ? firstValue.trim() : "";
}
function findFirstValueByKeys(record, keys) {
  for (const key of keys) {
    const value = record?.[key];
    const text = getTrimmedText(value);
    if (text) return text;
    if (value != null && typeof value !== "object" && String(value).trim()) return String(value).trim();
  }
}
function findFirstValueInSources(sources, keys) {
  for (const source of sources) {
    if (!source) continue;
    const value = findFirstValueByKeys(source, keys);
    const text = getTrimmedText(value);
    if (text) return text;
  }
  return "";
}
function pushUniqueValue(list, value) {
  const text = getTrimmedText(value);
  if (!(!text || list.includes(text))) list.push(text);
}
export function normalizeOracleProfileLinkUrl(url) {
  const trimmedUrl = getTrimmedText(url);
  if (!trimmedUrl || /\s/.test(trimmedUrl)) return "";
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmedUrl);
  const normalizedUrl = trimmedUrl.startsWith("//") ? `https:${trimmedUrl}` : hasScheme ? trimmedUrl : `https://${trimmedUrl}`;
  try {
    const parsedUrl = new URL(normalizedUrl);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:" || !parsedUrl.hostname.includes(".")) return "";
    return normalizedUrl;
  } catch {
    return "";
  }
}
function addProfileLink(links, url) {
  pushUniqueValue(links, normalizeOracleProfileLinkUrl(url));
}
export function getOracleProfileLinkValues(answer, autofillInfo) {
  const regularAnswers = answer?.regular ?? {};
  const profileData = answer?.profileData ?? {};
  const snakeProfileData = answer?.profile_data ?? {};
  const personalInfo = autofillInfo?.personalInfo ?? {};
  const sources = [personalInfo, autofillInfo, profileData, snakeProfileData, regularAnswers];
  const links = [];
  addProfileLink(links, findFirstValueInSources(sources, ["linkedin_link", "linkedin_url", "linkedinUrl", "linkedin", "LinkedIn URL", "LinkedIn"]));
  addProfileLink(links, findFirstValueInSources(sources, ["github_link", "github_url", "githubUrl", "github", "GitHub URL", "Github URL", "GitHub", "Github"]));
  addProfileLink(links, findFirstValueInSources(sources, ["personal_site_link", "personal_site", "personalSite", "websiteUrl", "website_url", "website", "portfolioUrl", "portfolio_url", "Portfolio URL", "Website URL", "Personal Website", "Website"]));
  return links;
}
export function applyOracleProfileLinkAnswers(answer, autofillInfo) {
  if (!answer.regular) answer.regular = {};
  const links = getOracleProfileLinkValues(answer, autofillInfo);
  links.forEach((link, index) => {
    answer.regular[`Link ${index + 1}`] = link;
  });
  return links;
}
function fillMissingFieldFromAliases(record, targetKey, aliasKeys) {
  if (getTrimmedText(record[targetKey])) return;
  const aliasValue = findFirstValueByKeys(record, aliasKeys);
  if (aliasValue !== undefined) record[targetKey] = aliasValue;
}
function extractMajorFromDegree(degree) {
  const degreeText = getTrimmedText(degree);
  if (!degreeText) return;
  const match = degreeText.match(/\b(?:associate|bachelor|master|doctor(?:ate)?|ph\.?\s*d\.?|juris\s+doctor|j\.?\s*d\.?)\b[\s\S]*?\bin\s+(.+)$/i);
  const major = match?.[1]?.replace(/\s*\([^)]*\)\s*$/g, "").replace(/\s+/g, " ").trim();
  return major || undefined;
}
function normalizeText(value) {
  return getTrimmedText(value).replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim().toLowerCase();
}
export function normalizeOracleCounty(county) {
  return normalizeText(county).replace(/ county$/, "");
}
function toCompactKey(value) {
  return getTrimmedText(value).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
const SALARY_SELECT_FIELD_KEYS = new Set(["Salary Expectation in Local Currency", "Please select your total compensation expectations (including base and bonus).", "Please select your minimum annual base salary requirement."].map(toCompactKey));
export function isOracleSalarySelectField(label) {
  return SALARY_SELECT_FIELD_KEYS.has(toCompactKey(label));
}
function isAddressLine1Field(name) {
  const key = toCompactKey(name);
  return key === "address1" || key === "addressline1";
}
function isCountryField(name) {
  return toCompactKey(name) === "country";
}
export function isOracleNationalityField(name) {
  return ["nationality", "primarynationality", "secondarynationality", "countryofnationality", "nationalitycode", "nationalityid"].includes(toCompactKey(name));
}
function normalizeNationality(value) {
  const normalizedValue = normalizeLooseText(value);
  return NATIONALITY_ALIASES.find(aliases => aliases.includes(normalizedValue))?.[0] ?? normalizedValue;
}
export function isOraclePhoneCountryCodeField(name) {
  return ["countrycodesdropdownphonenumber", "phonecountrycode", "countryphonecode"].includes(toCompactKey(name));
}
export function getOracleLinkRuleIndex(label) {
  const match = getTrimmedText(label).match(/^link\s+(\d+)$/i);
  if (!match) return null;
  const linkIndex = Number(match[1]);
  return Number.isInteger(linkIndex) && linkIndex > 0 ? linkIndex : null;
}
export function isOracleLinkRule(rule) {
  return getOracleLinkRuleIndex(rule.label) !== null;
}
function looksLikeFullAddress(value) {
  const normalizedValue = normalizeText(value);
  const partCount = normalizedValue.split(",").map(part => part.trim()).filter(Boolean).length;
  if (partCount >= 3) return true;
  const tokens = normalizedValue.split(/[^a-z0-9]+/).filter(Boolean);
  const hasState = tokens.some(token => !!getStateCode(token));
  const hasZipCode = tokens.some(token => /^\d{5}(?:\d{4})?$/.test(token));
  return hasState && hasZipCode;
}
function isCountryNamePart(part) {
  return ["canada", "united states", "united states of america", "us", "usa", "u.s.", "u.s.a."].includes(part);
}
function isSameCountry(left, right) {
  const leftCountry = resolveOracleCountryValue(left);
  const rightCountry = resolveOracleCountryValue(right);
  if (!leftCountry || !rightCountry) return false;
  const leftKey = normalizeLooseText(leftCountry);
  const rightKey = normalizeLooseText(rightCountry);
  return !!leftKey && !!rightKey && leftKey === rightKey;
}
function normalizeLooseText(value) {
  return getTrimmedText(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ").toLowerCase();
}
function extractDialCode(value) {
  return getTrimmedText(value).match(/\+(\d{1,4})\b/)?.[1] ?? "";
}
function normalizePhoneCountryName(value) {
  const normalizedValue = normalizeText(value).replace(/\+\d{1,4}\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  return ["us", "usa", "u s", "u s a", "united states of america"].includes(normalizedValue) ? "united states" : normalizedValue === "ca" ? "canada" : normalizedValue;
}
function getCountryNameByDialCode(dialCode) {
  if (!dialCode) return "";
  const countryCodeOption = PHONE_COUNTRY_CODE_OPTIONS.find(option => option.value === `+${dialCode}`);
  const countryName = countryCodeOption?.label.replace(countryCodeOption.value, "").split("/")[0].trim();
  return normalizePhoneCountryName(countryName);
}
function findPhoneCountryCodeOptionIndex(answer, options) {
  const dialCode = extractDialCode(answer);
  const country = normalizePhoneCountryName(answer);
  const candidates = options.map((option, index) => ({
    option,
    index,
    dialCode: extractDialCode(option),
    country: normalizePhoneCountryName(option)
  })).filter(candidate => country ? candidate.country === country && (!dialCode || candidate.dialCode === dialCode) : !!dialCode && candidate.dialCode === dialCode);
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0].index;
  if (!country) {
    const dialCodeCountry = getCountryNameByDialCode(dialCode);
    if (!dialCodeCountry) return -1;
    const countryMatches = candidates.filter(candidate => candidate.country === dialCodeCountry);
    return countryMatches.length === 1 ? countryMatches[0].index : -1;
  }
  const closestIndex = findClosestStringId(getTrimmedText(answer), candidates.map(({
    option
  }) => option));
  return candidates[closestIndex]?.index ?? candidates[0].index;
}
function getRuleInputNameKey(rule) {
  const input = rule.$input;
  return toCompactKey(input?.getAttribute?.("name"));
}
function getAddressFieldOrder(rule) {
  const nameOrder = ADDRESS_FIELD_ORDER.get(getRuleInputNameKey(rule));
  if (nameOrder !== undefined) return nameOrder;
  const labelOrder = ADDRESS_FIELD_ORDER.get(toCompactKey(rule.label));
  return labelOrder ?? null;
}
export function orderOracleRegularRules(rules) {
  const orderedEntries = [];
  const unorderedRules = [];
  rules.forEach((rule, index) => {
    const order = getAddressFieldOrder(rule);
    if (order === null) {
      unorderedRules.push(rule);
      return;
    }
    orderedEntries.push({
      rule,
      order,
      index
    });
  });
  orderedEntries.sort((left, right) => left.order - right.order || left.index - right.index);
  const phoneCountryCodeRules = unorderedRules.filter(rule => {
    const input = rule.$input;
    return toCompactKey(rule.label) === "phonecountrycode" || isOraclePhoneCountryCodeField(input?.id || input?.getAttribute?.("id") || undefined);
  });
  const remainingRules = unorderedRules.filter(rule => !phoneCountryCodeRules.includes(rule));
  for (const phoneCodeRule of phoneCountryCodeRules) {
    const phoneNumberIndex = remainingRules.findLastIndex(rule => toCompactKey(rule.label) === "phonenumber");
    remainingRules.splice(phoneNumberIndex + 1, 0, phoneCodeRule);
  }
  return [...orderedEntries.map(({
    rule
  }) => rule), ...remainingRules];
}
function isSecondaryAddressLineRule(rule) {
  return SECONDARY_ADDRESS_LINE_KEYS.has(getRuleInputNameKey(rule)) || SECONDARY_ADDRESS_LINE_KEYS.has(toCompactKey(rule.label));
}
export function shouldSkipOracleAddressDependentFill(rule) {
  return isSecondaryAddressLineRule(rule);
}
export function isOraclePostalCodeDependentRule(rule) {
  return POSTAL_CODE_KEYS.has(getRuleInputNameKey(rule)) || POSTAL_CODE_KEYS.has(toCompactKey(rule.label));
}
export function isOracleCityDependentRule(rule) {
  return CITY_KEYS.has(getRuleInputNameKey(rule)) || CITY_KEYS.has(toCompactKey(rule.label));
}
export function isOracleAddressDependentRule(rule) {
  return ADDRESS_DEPENDENT_KEYS.has(getRuleInputNameKey(rule)) || ADDRESS_DEPENDENT_KEYS.has(toCompactKey(rule.label)) || isSecondaryAddressLineRule(rule);
}
function getStateCode(value) {
  const lowerValue = value.trim().toLowerCase();
  const upperValue = value.trim().toUpperCase();
  if (STATE_MAP[upperValue]) return upperValue;
  const stateEntry = Object.entries(STATE_MAP).find(([, stateName]) => stateName.toLowerCase() === lowerValue);
  return stateEntry?.[0] ?? "";
}
export function getOracleStateSearchCode(fieldName, value) {
  return fieldName === "region2" ? getStateCode(getTrimmedText(value)) : "";
}
function parseCityState(value) {
  const text = getTrimmedText(value);
  if (!text.includes(",")) return {};
  const [city, state] = text.split(",").map(part => part.trim());
  if (!city || !state) return {};
  const stateCode = getStateCode(state);
  return stateCode ? {
    city,
    state: stateCode
  } : {};
}
function isOracleCityComboboxRule(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.SELECT && input?.getAttribute?.("name") === "city" && (input.getAttribute?.("role") === "combobox" || String(input.className ?? "").includes("cx-select-input") || String(input.className ?? "").includes("oj-searchselect-input"));
}
export function hasOracleCityStateConflict(rule, answer, regularAnswers: Record<string, any> = {}) {
  if (!isOracleCityComboboxRule(rule)) return false;
  const answerState = parseCityState(answer).state;
  const regularState = getTrimmedText(regularAnswers.State);
  return !!answerState && !!regularState && getStateCode(regularState) !== answerState;
}
function findCityOptionIndex(answer, options) {
  const normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) return -1;
  const answerParts = normalizedAnswer.split(",").map(part => part.trim());
  if (answerParts.some(part => !part)) return -1;
  const isUsLocation = parts => parts.length === 2 || ["united states", "united states of america", "us", "usa", "u.s.", "u.s.a."].includes(parts[parts.length - 1]);
  const getComparablePart = (parts, partIndex) => partIndex === 1 && isUsLocation(parts) && getStateCode(parts[partIndex]) || parts[partIndex];
  const matchingIndexes = options.flatMap((option, optionIndex) => {
    const optionParts = normalizeText(option).split(",").map(part => part.trim());
    return optionParts.length >= answerParts.length && optionParts[0] === answerParts[0] && answerParts.slice(1).every((_answerPart, partIndex) => getComparablePart(answerParts, partIndex + 1) === getComparablePart(optionParts, partIndex + 1)) ? [optionIndex] : [];
  });
  return matchingIndexes.length === 1 ? matchingIndexes[0] : -1;
}
function getAddressSearchCandidates(value, fieldName) {
  const text = getTrimmedText(value);
  if (!text) return [];
  const candidates = [text];
  if (isAddressLine1Field(fieldName)) {
    const streetLine = text.split(",")[0]?.trim();
    if (streetLine) candidates.push(streetLine);
  }
  if (fieldName === "city") {
    const city = parseCityState(text).city;
    if (city) candidates.push(city);
  }
  if (fieldName === "region2") {
    const stateCode = getStateCode(text);
    if (stateCode) candidates.push(stateCode, STATE_MAP[stateCode]);
  }
  if (fieldName === "postalCode") {
    const zipCode = text.match(/^\d{5}(?=-\d{4}$)/)?.[0];
    if (zipCode) candidates.push(zipCode);
  }
  return [...new Set(candidates.map(candidate => candidate.trim()).filter(Boolean))];
}
export function isOracleAddressSelectField(fieldName) {
  return !!fieldName && (ADDRESS_SELECT_FIELD_NAMES.has(fieldName) || isAddressLine1Field(fieldName));
}
function matchesAddressOption(candidate, option, fieldName) {
  const normalizedCandidate = normalizeText(candidate);
  const normalizedOption = normalizeText(option);
  if (!normalizedCandidate || !normalizedOption) return false;
  if (normalizedCandidate === normalizedOption) return true;
  if (isCountryField(fieldName)) return isSameCountry(normalizedCandidate, normalizedOption);
  if (fieldName === "city") return normalizedOption.startsWith(`${normalizedCandidate},`);
  if (fieldName === "postalCode") return normalizedOption.split(",")[0].trim() === normalizedCandidate;
  if (isAddressLine1Field(fieldName)) {
    const candidateParts = normalizedCandidate.split(",").map(part => part.trim()).filter(Boolean);
    if (candidateParts.length >= 3) {
      const [streetPart, ...restParts] = candidateParts;
      const locationParts = restParts.filter(part => !isCountryNamePart(part));
      return (normalizedOption.startsWith(`${streetPart},`) || normalizedOption.startsWith(`${streetPart} `)) && locationParts.every(part => normalizedOption.includes(part));
    }
    return normalizedOption.startsWith(`${normalizedCandidate},`) || normalizedOption.startsWith(`${normalizedCandidate} `);
  }
  return false;
}
function normalizeAddressToken(token) {
  const lowerToken = token.toLowerCase();
  const stateCode = getStateCode(lowerToken);
  return stateCode ? STATE_MAP[stateCode].toLowerCase() : ANSWER_STREET_SUFFIX_ABBREVIATIONS.get(lowerToken) ?? lowerToken;
}
function tokenizeAddress(address) {
  return getTrimmedText(address).replace(/\bu\.?\s*s\.?\s*a\.?\b/gi, " usa ").replace(/\bu\.?\s*s\.?\b/gi, " us ").split(/[^a-zA-Z0-9]+/).map(token => token.trim()).filter(Boolean).map(normalizeAddressToken).filter(token => !IGNORED_ADDRESS_TOKENS.has(token));
}
export function matchesOracleResolvedAddress(answer, option) {
  if (!looksLikeFullAddress(answer)) return false;
  const getStreetNumber = value => normalizeText(value).match(/^\d+[a-z]?(?:[-/]\d+[a-z]?)?(?=\s)/)?.[0];
  const streetNumber = getStreetNumber(answer);
  return !!streetNumber && streetNumber === getStreetNumber(option) && tokenizeAddress(answer).join(" ") === tokenizeAddress(option).join(" ");
}
function countSharedTokens(sourceTokens, targetTokens) {
  const targetCounts = new Map();
  for (const token of targetTokens) targetCounts.set(token, (targetCounts.get(token) ?? 0) + 1);
  let sharedCount = 0;
  for (const token of sourceTokens) {
    const remaining = targetCounts.get(token) ?? 0;
    if (remaining !== 0) {
      sharedCount += 1;
      targetCounts.set(token, remaining - 1);
    }
  }
  return sharedCount;
}
function findStreetNumber(tokens) {
  return tokens.find(token => /^\d+[a-z]?$/.test(token)) ?? "";
}
function findBestAddressOptionIndex(answer, options) {
  const answerTokens = tokenizeAddress(answer);
  if (answerTokens.length < 3) return -1;
  const streetNumber = findStreetNumber(answerTokens);
  if (!streetNumber) return -1;
  const streetSuffixes = answerTokens.filter(token => STREET_SUFFIXES.has(token));
  const minScore = answerTokens.length <= 3 ? 1 : 0.75;
  let bestIndex = -1;
  let bestScore = 0;
  let bestSharedCount = 0;
  for (let i = 0; i < options.length; i++) {
    const optionTokens = tokenizeAddress(options[i]);
    if (!optionTokens.includes(streetNumber) || streetSuffixes.length > 0 && !streetSuffixes.some(suffix => optionTokens.includes(suffix))) continue;
    const sharedCount = countSharedTokens(answerTokens, optionTokens);
    if (sharedCount < Math.min(3, answerTokens.length)) continue;
    const score = sharedCount / answerTokens.length;
    if (score > bestScore || score === bestScore && sharedCount > bestSharedCount) {
      bestIndex = i;
      bestScore = score;
      bestSharedCount = sharedCount;
    }
  }
  return bestScore >= minScore ? bestIndex : -1;
}
export function findOracleSelectOptionIndex(answer, options, fieldName) {
  const optionTexts = options.map(getTrimmedText);
  if (!optionTexts.length) return -1;
  if (isOracleSalarySelectField(fieldName)) {
    const normalizeSalaryRange = value => normalizeText(value).replace(/\s*[-\u2212]\s*/g, "-");
    const normalizedAnswer = normalizeSalaryRange(answer);
    if (!normalizedAnswer) return -1;
    const salaryMatches = optionTexts.flatMap((option, index) => normalizeSalaryRange(option) === normalizedAnswer ? [index] : []);
    return salaryMatches.length === 1 ? salaryMatches[0] : -1;
  }
  if (isOraclePhoneCountryCodeField(fieldName)) return findPhoneCountryCodeOptionIndex(answer, optionTexts);
  if (isOracleNationalityField(fieldName)) {
    const nationality = normalizeNationality(answer);
    if (!nationality) return -1;
    const nationalityMatches = optionTexts.flatMap((option, index) => normalizeNationality(option) === nationality ? [index] : []);
    return nationalityMatches.length === 1 ? nationalityMatches[0] : -1;
  }
  if (toCompactKey(fieldName) === "educationlevel") {
    const normalizedLevel = normalizeText(answer);
    if (!normalizedLevel) return -1;
    const levelMatches = optionTexts.flatMap((option, index) => normalizeText(option) === normalizedLevel ? [index] : []);
    return levelMatches.length === 1 ? levelMatches[0] : -1;
  }
  if (toCompactKey(fieldName) === "major") {
    const normalizedMajor = normalizeText(answer);
    return normalizedMajor ? optionTexts.findIndex(option => normalizeText(option) === normalizedMajor) : -1;
  }
  if (isCountryField(fieldName)) {
    const country = resolveOracleCountryValue(answer);
    if (!country) return -1;
    const countryMatches = optionTexts.map((option, index) => ({
      option,
      index
    })).filter(({
      option
    }) => isSameCountry(country, option));
    return countryMatches.length === 1 ? countryMatches[0].index : -1;
  }
  if (fieldName === "city") return findCityOptionIndex(answer, optionTexts);
  if (!isOracleAddressSelectField(fieldName)) return findClosestStringId(getTrimmedText(answer), optionTexts);
  if (isAddressLine1Field(fieldName) && optionTexts.length === 1 && optionTexts[0] && looksLikeFullAddress(answer)) return 0;
  if (isAddressLine1Field(fieldName) && optionTexts.length > 1 && !looksLikeFullAddress(answer)) return -1;
  const searchCandidates = getAddressSearchCandidates(answer, fieldName);
  if (fieldName === "postalCode" || fieldName === "region2" || fieldName === "region1") {
    const regionMatches = optionTexts.flatMap((option, index) => searchCandidates.some(candidate => fieldName === "region1" ? !!normalizeOracleCounty(candidate) && normalizeOracleCounty(candidate) === normalizeOracleCounty(option) : matchesAddressOption(candidate, option, fieldName)) ? [index] : []);
    return regionMatches.length === 1 ? regionMatches[0] : -1;
  }
  for (const candidate of searchCandidates) {
    const optionIndex = optionTexts.findIndex(option => matchesAddressOption(candidate, option, fieldName));
    if (optionIndex >= 0) return optionIndex;
  }
  if (isAddressLine1Field(fieldName)) {
    const addressIndex = findBestAddressOptionIndex(answer, optionTexts);
    if (addressIndex >= 0) return addressIndex;
  }
  return -1;
}
export function canFillOracleSelectRule(rule, answer) {
  const input = rule.$input;
  const fieldKey = isOraclePhoneCountryCodeField(rule.label) || isOracleNationalityField(rule.label) ? rule.label : input?.getAttribute?.("name") || input?.id || input?.getAttribute?.("id") || rule.label;
  const options = Array.isArray(rule.options) ? rule.options : [];
  return isOracleSalarySelectField(rule.label) ? findOracleSelectOptionIndex(answer, options, rule.label) >= 0 : isOracleNationalityField(fieldKey) ? !!getTrimmedText(answer) && (!options.length || findOracleSelectOptionIndex(answer, options, fieldKey) >= 0) : !isOraclePhoneCountryCodeField(fieldKey) || options.length > 0 && findOracleSelectOptionIndex(answer, options, fieldKey) >= 0;
}
export function resolveOracleCountryValue(value) {
  const text = getTrimmedText(value);
  if (!text) return null;
  const normalizedValue = normalizeLooseText(text);
  return ["canada", "ca"].includes(normalizedValue) ? "Canada" : ["united states", "united states of america", "us", "usa", "u s", "u s a"].includes(normalizedValue) ? "United States" : ["united kingdom", "great britain", "uk", "gb", "u k", "g b"].includes(normalizedValue) ? "United Kingdom" : text;
}
export function isOracleProfileCountryRule(rule) {
  if (rule.label?.replace(/\*/g, "").trim().toLowerCase() !== "country") return false;
  const inputName = rule.$input?.getAttribute?.("name");
  const inputId = rule.$input?.id || rule.$input?.getAttribute?.("id");
  return inputName === "country" || inputId === "country-12";
}
export function excludeOracleProfileCountryRules(rules) {
  return rules.filter(rule => !isOracleProfileCountryRule(rule));
}
export function shouldSkipOraclePrefilledCountryFill(rule, currentValue) {
  return isOracleProfileCountryRule(rule) && !!getTrimmedText(currentValue);
}
export function getOracleProfileCountryRule(rules) {
  return rules.find(isOracleProfileCountryRule) ?? null;
}
function getEarliestAvailableDate(answer) {
  const dateKeys = ["Earliest Available Date", "earliestAvailableDate", "earliest_available_date", "Available Date", "availableDate", "available_date", "Desired Start Date", "desiredStartDate", "desired_start_date", "Hiring Date", "hiringDate", "hiring_date", "Start Date", "startDate", "start_date"];
  return findFirstValueByKeys(answer.regular ?? {}, dateKeys) ?? findFirstValueByKeys(answer.profileData ?? {}, dateKeys) ?? findFirstValueByKeys(answer.profile_data ?? {}, dateKeys);
}
function isHispanicAnswer(value) {
  if (Array.isArray(value)) return value.some(isHispanicAnswer);
  const normalizedValue = getTrimmedText(value).replace(/[^a-z0-9\s]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return !!normalizedValue && ["yes", "true", "1", "hispanic", "latino", "hispanic or latino", "hispanic latino", "i am hispanic or latino", "yes i am hispanic or latino", "hispanic or latino of any race"].includes(normalizedValue);
}
function getHispanicEthnicityAnswer(answer) {
  const hispanicKeys = ["Hispanic", "hispanic", "Hispanic or Latino", "hispanicOrLatino", "hispanic_or_latino"];
  const ethnicityKeys = ["Ethnicity", "ethnicity", "race", "Race"];
  const ethnicityValue = findFirstValueByKeys(answer.regular ?? {}, hispanicKeys) ?? findFirstValueByKeys(answer.profileData ?? {}, hispanicKeys) ?? findFirstValueByKeys(answer.profile_data ?? {}, hispanicKeys) ?? findFirstValueByKeys(answer.regular ?? {}, ethnicityKeys) ?? findFirstValueByKeys(answer.profileData ?? {}, ethnicityKeys) ?? findFirstValueByKeys(answer.profile_data ?? {}, ethnicityKeys);
  return isHispanicAnswer(ethnicityValue) ? [HISPANIC_OR_LATINO_OPTION] : undefined;
}
export function applyOracleAutofillLocationFallbacks(answer, autofillInfo) {
  const location = autofillInfo?.location;
  if (!location || typeof location !== "object") return [];
  answer.regular = answer.regular || {};
  const regularAnswers = answer.regular;
  const fallbackFields = [{
    regularKey: "City",
    existingKeys: ["City", "city", "Town or City", "townOrCity"],
    locationKeys: ["city"]
  }, {
    regularKey: "Postal Code",
    existingKeys: ["Postal Code", "Post Code", "postalCode", "postCode", "ZIP Code", "Zip Code", "zipCode", "zipcode", "zip"],
    locationKeys: ["postCode", "postalCode", "postal_code", "zipCode", "zipcode", "zip"]
  }];
  const appliedKeys = [];
  for (const field of fallbackFields) {
    if (findFirstValueByKeys(regularAnswers, field.existingKeys)) continue;
    const locationValue = findFirstValueByKeys(location, field.locationKeys);
    if (getTrimmedText(locationValue)) {
      regularAnswers[field.regularKey] = locationValue;
      appliedKeys.push(field.regularKey);
    }
  }
  return appliedKeys;
}
export function isOracleRecruitmentSourceDetail(rule) {
  return !!(rule.type === "select" && rule.label?.trim() === "Please select one of the below options" && rule.options?.length && rule.options.every(option => typeof option === "string")) && isOracleRecruitmentSourceDetailContext(rule.$input);
}
export function isOracleRecruitmentSourceDetailContext(input) {
  if (!input || input.tagName !== "INPUT" || input.isConnected !== true || input.disabled || input.getAttribute("role") !== "combobox" || input.getAttribute("aria-disabled") === "true" || input.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) === false || !/^\d+$/.test(input.name) || !input.id.startsWith(`${input.name}-`) || /auto-suggest|oj-searchselect/.test(input.className || "")) return false;
  const inputRow = input.closest(".input-row");
  const previousRow = inputRow?.previousElementSibling;
  if (!inputRow || !previousRow?.matches(".input-row") || inputRow.parentElement?.tagName !== "FORM-BUILDER" || previousRow.parentElement !== inputRow.parentElement || !inputRow.closest("apply-flow-block") || previousRow.closest("apply-flow-block") !== inputRow.closest("apply-flow-block") || inputRow.querySelectorAll("input").length !== 1) return false;
  const labels = inputRow.querySelectorAll(".input-row__label");
  if (labels.length !== 1 || labels[0].textContent?.replace(/\s+/g, " ").trim() !== "Please select one of the below options") return false;
  const previousLabels = previousRow.querySelectorAll(".input-row__label");
  const selectedPills = previousRow.querySelectorAll("button.cx-select-pill-section--selected");
  return previousLabels.length === 1 && previousLabels[0].textContent?.replace(/\s+/g, " ").trim() === "How did you hear about us?" && selectedPills.length === 1 && selectedPills[0].textContent?.trim() === "Advertisement/Job Posting Website";
}
function hasAnswerValue(value) {
  return Array.isArray(value) ? value.some(item => typeof item === "string" && !!item.trim()) : typeof value === "string" ? !!value.trim() : value != null;
}
export function needsOracleRecruitmentSourceFallback(answer, rules) {
  return rules.some(rule => isOracleRecruitmentSourceDetail(rule) && !hasAnswerValue(answer.regular?.[rule.label]));
}
export function resolveOracleRecruitmentPostingUrl(pageUrl, jobDetail) {
  try {
    const url = new URL(pageUrl);
    const jobResult = jobDetail?.jobResult;
    const jobId = url.searchParams.get("ti_id");
    const requisitionId = url.pathname.match(/\/(?:job|preview)\/([^/]+)\/apply\/section\//)?.[1];
    if (!jobId || !/^[a-f\d]{24}$/i.test(jobId) || !requisitionId || jobResult?.jobId !== jobId || !jobResult.applyLink || !jobResult.originalUrl || url.protocol !== "https:" || !url.hostname.endsWith(".oraclecloud.com")) return;
    const applyUrl = new URL(jobResult.applyLink);
    const originalUrl = new URL(jobResult.originalUrl);
    if (applyUrl.origin !== url.origin || applyUrl.pathname.match(/\/(?:job|preview)\/([^/]+)(?:\/|$)/)?.[1] !== requisitionId || originalUrl.protocol !== "https:") return;
    return originalUrl.href;
  } catch {
    return;
  }
}
function applyRecruitmentSourceFallback(answer, rules, postingUrl) {
  const sourceDetailRules = rules.filter(rule => isOracleRecruitmentSourceDetail(rule) && !hasAnswerValue(answer.regular?.[rule.label]));
  if (sourceDetailRules.length !== 1) return;
  const sourceDetailRule = sourceDetailRules[0];
  const options = sourceDetailRule.options;
  const candidateSources = SOURCE_VALUES.filter(sourceValue => GENERIC_SOURCE_NAMES.has(sourceValue.toLowerCase()));
  try {
    const hostname = new URL(postingUrl || "").hostname.toLowerCase();
    const jobBoardSource = [["indeed.com", "Indeed"], ["linkedin.com", "LinkedIn"], ["glassdoor.com", "Glassdoor"], ["monster.com", "Monster"], ["twitter.com", "Twitter"]].find(([domain]) => hostname === domain || hostname.endsWith(`.${domain}`))?.[1];
    if (jobBoardSource) candidateSources.push(jobBoardSource);
  } catch {}
  for (const source of candidateSources) {
    const matchingOptions = options.filter(option => option.trim().toLowerCase() === source.toLowerCase());
    if (matchingOptions.length === 1) {
      answer.regular[sourceDetailRule.label] = matchingOptions[0];
      return;
    }
  }
}
export function formatAnswer(answer, rules = [], postingUrl) {
  if (!answer.regular) answer.regular = {};
  applyRecruitmentSourceFallback(answer, rules, postingUrl);
  if (!getTrimmedText(answer.regular["Earliest Available Date"])) {
    const earliestDate = getEarliestAvailableDate(answer);
    if (earliestDate !== undefined) answer.regular["Earliest Available Date"] = earliestDate;
  }
  if (!getTrimmedText(answer.regular.Ethnicity)) {
    const ethnicity = getHispanicEthnicityAnswer(answer);
    if (ethnicity) answer.regular.Ethnicity = ethnicity;
  }
  if (answer.regular) {
    const cityState = parseCityState(answer.regular.City);
    const hasCityCombobox = rules.some(isOracleCityComboboxRule);
    if (cityState.city && !hasCityCombobox) answer.regular.City = cityState.city;
    if (cityState.state && !getTrimmedText(answer.regular.State)) answer.regular.State = cityState.state;
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    if (!experience) continue;
    if (!experience["Employer Name"]) experience["Employer Name"] = experience.Employer ?? experience.Company ?? experience["Company Name"] ?? experience.Organization ?? experience.organization;
    if (!experience["Job Title"]) experience["Job Title"] = experience.Title ?? experience["Your Last Position Title"] ?? experience.Position ?? experience.Role ?? experience.job_title ?? experience.jobTitle;
    const experienceDates = experience.dates ?? experience.Dates;
    const isCurrent = isTruthyFlag(experience.isCurrent ?? experience["Current Job"] ?? experienceDates?.is_current ?? experienceDates?.isCurrent);
    if (isCurrent) experience["Current Job"] = ["true"];
    const jobStartDate = formatYearMonth(experience.Start ?? experience["Start Date"] ?? experience.start_date ?? experience.startDate ?? experienceDates?.start_date ?? experienceDates?.startDate);
    if (jobStartDate) experience["Start Date"] = jobStartDate;
    if (isCurrent) {
      delete experience.End;
      delete experience["End Date"];
    } else {
      const jobEndDate = formatYearMonth(experience.End ?? experience["End Date"] ?? experience.completion_date ?? experience.completionDate ?? experienceDates?.completion_date ?? experienceDates?.completionDate);
      if (jobEndDate) experience["End Date"] = jobEndDate;
    }
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    if (!education) continue;
    const educationDates = education.dates ?? education.Dates;
    fillMissingFieldFromAliases(education, "School", ["School", "School Name", "School or University", "University", "University Name", "Institution", "College", "organization"]);
    fillMissingFieldFromAliases(education, "School or University", ["School", "School Name", "University", "University Name", "Institution", "College", "organization"]);
    fillMissingFieldFromAliases(education, "Educator", ["Educator", "rawSchool", "School", "School or University", "organization"]);
    fillMissingFieldFromAliases(education, "Degree", ["Degree", "Degree Type", "Education Level", "Highest Degree", "Accreditation", "accreditation"]);
    fillMissingFieldFromAliases(education, "Major", ["Major", "Major or Area of Concentration", "Field of Study", "Study", "Discipline", "rawMajor"]);
    if (!getTrimmedText(education.Major)) {
      const major = extractMajorFromDegree(findFirstValueByKeys(education, ["accreditation", "Accreditation", "Degree", "Degree Type"]));
      if (major) education.Major = major;
    }
    fillMissingFieldFromAliases(education, "GPA", ["GPA", "gpa"]);
    if (getTrimmedText(education.GPA)) {
      const gpa = getTrimmedText(education.GPA);
      if (gpa.includes("/")) education.rawGpa = gpa;
      education.GPA = normalizeGpaValue(education.GPA);
    }
    if (education?.Start) education.From = education.Start;
    if (education?.End) education.To = education.End;
    if (education?.School) education["School or University"] = education.School;
    if (education?.Study) education["Field of Study"] = education.Study;
    if (!education.From) education.From = education["Start Date"] ?? education.start_date ?? education.startDate ?? educationDates?.start_date ?? educationDates?.startDate;
    if (!education.To) education.To = education["End Date"] ?? education.completion_date ?? education.completionDate ?? educationDates?.completion_date ?? educationDates?.completionDate;
    {
      const rawStartDate = findFirstValueByKeys(education, ["Start Date", "From", "Start", "start_date", "startDate"]);
      const educationStartDate = formatYearMonth(rawStartDate ?? educationDates?.start_date ?? educationDates?.startDate);
      if (educationStartDate) education["Start Date"] = educationStartDate;
    }
    {
      const rawEndDate = findFirstValueByKeys(education, ["End Date", "To", "End", "completion_date", "completionDate"]);
      const educationEndDate = formatYearMonth(rawEndDate ?? educationDates?.completion_date ?? educationDates?.completionDate);
      if (educationEndDate) education["End Date"] = educationEndDate;
    }
  }
  return answer;
}
