var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeOracleProfileLinkUrl",
    () => normalizeOracleProfileLinkUrl
  ),
  parcelHelpers.export(exports, "getOracleProfileLinkValues", () => getOracleProfileLinkValues),
  parcelHelpers.export(
    exports,
    "applyOracleProfileLinkAnswers",
    () => applyOracleProfileLinkAnswers
  ),
  parcelHelpers.export(exports, "normalizeOracleCounty", () => normalizeOracleCounty),
  parcelHelpers.export(exports, "isOracleSalarySelectField", () => isOracleSalarySelectField),
  parcelHelpers.export(exports, "isOracleNationalityField", () => isOracleNationalityField),
  parcelHelpers.export(
    exports,
    "isOraclePhoneCountryCodeField",
    () => isOraclePhoneCountryCodeField
  ),
  parcelHelpers.export(exports, "getOracleLinkRuleIndex", () => getOracleLinkRuleIndex),
  parcelHelpers.export(exports, "isOracleLinkRule", () => isOracleLinkRule),
  parcelHelpers.export(exports, "orderOracleRegularRules", () => orderOracleRegularRules),
  parcelHelpers.export(
    exports,
    "shouldSkipOracleAddressDependentFill",
    () => shouldSkipOracleAddressDependentFill
  ),
  parcelHelpers.export(
    exports,
    "isOraclePostalCodeDependentRule",
    () => isOraclePostalCodeDependentRule
  ),
  parcelHelpers.export(exports, "isOracleCityDependentRule", () => isOracleCityDependentRule),
  parcelHelpers.export(
    exports,
    "isOracleAddressDependentRule",
    () => isOracleAddressDependentRule
  ),
  parcelHelpers.export(exports, "getOracleStateSearchCode", () => getOracleStateSearchCode),
  parcelHelpers.export(exports, "hasOracleCityStateConflict", () => hasOracleCityStateConflict),
  parcelHelpers.export(exports, "isOracleAddressSelectField", () => isOracleAddressSelectField),
  parcelHelpers.export(
    exports,
    "matchesOracleResolvedAddress",
    () => matchesOracleResolvedAddress
  ),
  parcelHelpers.export(
    exports,
    "findOracleSelectOptionIndex",
    () => findOracleSelectOptionIndex
  ),
  parcelHelpers.export(exports, "canFillOracleSelectRule", () => canFillOracleSelectRule),
  parcelHelpers.export(exports, "resolveOracleCountryValue", () => resolveOracleCountryValue),
  parcelHelpers.export(exports, "isOracleProfileCountryRule", () => isOracleProfileCountryRule),
  parcelHelpers.export(
    exports,
    "excludeOracleProfileCountryRules",
    () => excludeOracleProfileCountryRules
  ),
  parcelHelpers.export(
    exports,
    "shouldSkipOraclePrefilledCountryFill",
    () => shouldSkipOraclePrefilledCountryFill
  ),
  parcelHelpers.export(
    exports,
    "getOracleProfileCountryRule",
    () => getOracleProfileCountryRule
  ),
  parcelHelpers.export(
    exports,
    "applyOracleAutofillLocationFallbacks",
    () => applyOracleAutofillLocationFallbacks
  ),
  parcelHelpers.export(
    exports,
    "isOracleRecruitmentSourceDetail",
    () => isOracleRecruitmentSourceDetail
  ),
  parcelHelpers.export(
    exports,
    "isOracleRecruitmentSourceDetailContext",
    () => isOracleRecruitmentSourceDetailContext
  ),
  parcelHelpers.export(
    exports,
    "needsOracleRecruitmentSourceFallback",
    () => needsOracleRecruitmentSourceFallback
  ),
  parcelHelpers.export(
    exports,
    "resolveOracleRecruitmentPostingUrl",
    () => resolveOracleRecruitmentPostingUrl
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _constants = require("~constants"),
  _phoneCountryCode = require("~constants/phone-country-code"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _gpa = require("~utils/gpa");
let ADDRESS_SELECT_FIELD_NAMES = new Set(["country", "address1", "addressLine1", "city", "region2", "postalCode", "region1"]),
  ADDRESS_FIELD_ORDER = new Map([
    ["country", 0],
    ["address1", 1],
    ["addressline1", 1],
    ["address2", 2],
    ["addressline2", 2],
    ["address3", 3],
    ["addressline3", 3],
    ["state", 4],
    ["stateprovince", 4],
    ["province", 4],
    ["region2", 4],
    ["region3", 4],
    ["city", 5],
    ["townorcity", 5],
    ["postalcode", 6],
    ["postcode", 6],
    ["zipcode", 6],
    ["zip", 6],
    ["county", 7],
    ["region1", 7]
  ]);
function formatYearMonth(value) {
  if ("string" != typeof value) return;
  let trimmedValue = value.trim();
  if (!trimmedValue) return;
  if (/^\d{4}-\d{2}$/.test(trimmedValue)) return trimmedValue;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedValue)) return trimmedValue.slice(0, 7);
  let parsedDate = (0, _dayjsDefault.default)(trimmedValue);
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM") : trimmedValue
}
function isTruthyFlag(value) {
  if (true === value || 1 === value) return true;
  if ("string" == typeof value) {
    let normalizedValue = value.trim().toLowerCase();
    return "true" === normalizedValue || "1" === normalizedValue || "yes" === normalizedValue
  }
  return false
}
function getTrimmedText(value) {
  let firstValue = Array.isArray(value) ? value[0] : value;
  return "string" == typeof firstValue ? firstValue.trim() : ""
}
function findFirstValueByKeys(record, keys) {
  for (let key of keys) {
    let value = record?.[key], text = getTrimmedText(value);
    if (text) return text;
    if (null != value && "object" != typeof value && String(value).trim()) return String(value).trim()
  }
}
function findFirstValueInSources(sources, keys) {
  for (let source of sources) {
    if (!source) continue;
    let value = findFirstValueByKeys(source, keys),
      text = getTrimmedText(value);
    if (text) return text
  }
  return ""
}
function pushUniqueValue(list, value) {
  let text = getTrimmedText(value);
  !text || list.includes(text) || list.push(text)
}
function normalizeOracleProfileLinkUrl(url) {
  let trimmedUrl = getTrimmedText(url);
  if (!trimmedUrl || /\s/.test(trimmedUrl)) return "";
  let hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmedUrl),
    normalizedUrl = trimmedUrl.startsWith("//") ? `https:${trimmedUrl}` : hasScheme ? trimmedUrl : `https://${trimmedUrl}`;
  try {
    let parsedUrl = new URL(normalizedUrl);
    if ("http:" !== parsedUrl.protocol && "https:" !== parsedUrl.protocol || !parsedUrl.hostname.includes(".")) return "";
    return normalizedUrl
  } catch {
    return ""
  }
}
function addProfileLink(links, url) {
  pushUniqueValue(links, normalizeOracleProfileLinkUrl(url))
}
function getOracleProfileLinkValues(answer, autofillInfo) {
  let regularAnswers = answer?.regular ?? {},
    profileData = answer?.profileData ?? {},
    snakeProfileData = answer?.profile_data ?? {},
    personalInfo = autofillInfo?.personalInfo ?? {},
    sources = [personalInfo, autofillInfo, profileData, snakeProfileData, regularAnswers],
    links = [];
  return addProfileLink(
    links,
    findFirstValueInSources(
      sources,
      ["linkedin_link", "linkedin_url", "linkedinUrl", "linkedin", "LinkedIn URL", "LinkedIn"]
    )
  ),
    addProfileLink(
      links,
      findFirstValueInSources(
        sources,
        ["github_link", "github_url", "githubUrl", "github", "GitHub URL", "Github URL", "GitHub", "Github"]
      )
    ),
    addProfileLink(
      links,
      findFirstValueInSources(sources, [
        "personal_site_link", "personal_site", "personalSite", "websiteUrl", "website_url", "website",
        "portfolioUrl", "portfolio_url", "Portfolio URL", "Website URL", "Personal Website", "Website"
      ])
    ),
    links
}
function applyOracleProfileLinkAnswers(answer, autofillInfo) {
  answer.regular || (answer.regular = {});
  let links = getOracleProfileLinkValues(answer, autofillInfo);
  return links.forEach((link, index) => {
    answer.regular[`Link ${index + 1}`] = link
  }),
    links
}
function fillMissingFieldFromAliases(record, targetKey, aliasKeys) {
  if (getTrimmedText(record[targetKey])) return;
  let aliasValue = findFirstValueByKeys(record, aliasKeys);
  undefined !== aliasValue && (record[targetKey] = aliasValue)
}
function extractMajorFromDegree(degree) {
  let degreeText = getTrimmedText(degree);
  if (!degreeText) return;
  let match = degreeText.match(/\b(?:associate|bachelor|master|doctor(?:ate)?|ph\.?\s*d\.?|juris\s+doctor|j\.?\s*d\.?)\b[\s\S]*?\bin\s+(.+)$/i),
    major = match?.[1]?.replace(/\s*\([^)]*\)\s*$/g, "").replace(/\s+/g, " ").trim();
  return major || undefined
}
function normalizeText(value) {
  return getTrimmedText(value)
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .replace(
      /\s*,\s*/g,
      ", "
    )
    .trim()
    .toLowerCase()
}
function normalizeOracleCounty(county) {
  return normalizeText(county).replace(/ county$/, "")
}
function toCompactKey(value) {
  return getTrimmedText(value).replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
let SALARY_SELECT_FIELD_KEYS = new Set([
  "Salary Expectation in Local Currency",
  "Please select your total compensation expectations (including base and bonus).",
  "Please select your minimum annual base salary requirement."
].map(toCompactKey));
function isOracleSalarySelectField(label) {
  return SALARY_SELECT_FIELD_KEYS.has(toCompactKey(label))
}
function isAddressLine1Field(name) {
  let key = toCompactKey(name);
  return "address1" === key || "addressline1" === key
}
function isCountryField(name) {
  return "country" === toCompactKey(name)
}
function isOracleNationalityField(name) {
  return [
    "nationality", "primarynationality", "secondarynationality", "countryofnationality",
    "nationalitycode", "nationalityid"
  ].includes(toCompactKey(name))
}
let NATIONALITY_ALIASES = [
  ["united states", "united states of america", "us", "usa", "u s", "u s a", "american"],
  ["united kingdom", "great britain", "uk", "gb", "u k", "g b", "british"],
  ["canada", "canadian"],
  ["china", "chinese"],
  ["india", "indian"],
  ["uzbekistan", "uzbekistani", "uzbek"],
  ["australia", "australian"],
  ["france", "french"],
  ["germany", "german"]
];
function normalizeNationality(value) {
  let normalizedValue = normalizeLooseText(value);
  return NATIONALITY_ALIASES.find(aliases => aliases.includes(normalizedValue))?.[0] ?? normalizedValue
}
function isOraclePhoneCountryCodeField(name) {
  return ["countrycodesdropdownphonenumber", "phonecountrycode", "countryphonecode"].includes(toCompactKey(name))
}
function getOracleLinkRuleIndex(label) {
  let match = getTrimmedText(label).match(/^link\s+(\d+)$/i);
  if (!match) return null;
  let linkIndex = Number(match[1]);
  return Number.isInteger(linkIndex) && linkIndex > 0 ? linkIndex : null
}
function isOracleLinkRule(rule) {
  return null !== getOracleLinkRuleIndex(rule.label)
}
function looksLikeFullAddress(value) {
  let normalizedValue = normalizeText(value),
    partCount = normalizedValue.split(",").map(part => part.trim()).filter(Boolean).length;
  if (partCount >= 3) return true;
  let tokens = normalizedValue.split(/[^a-z0-9]+/).filter(Boolean),
    hasState = tokens.some(token => !!getStateCode(token)),
    hasZipCode = tokens.some(token => /^\d{5}(?:\d{4})?$/.test(token));
  return hasState && hasZipCode
}
function isCountryNamePart(part) {
  return ["canada", "united states", "united states of america", "us", "usa", "u.s.", "u.s.a."].includes(part)
}
let STREET_SUFFIX_ABBREVIATIONS = new Map([
    ["aly", "alley"],
    ["ave", "avenue"],
    ["av", "avenue"],
    ["blvd", "boulevard"],
    ["cir", "circle"],
    ["ct", "court"],
    ["dr", "drive"],
    ["hwy", "highway"],
    ["ln", "lane"],
    ["pkwy", "parkway"],
    ["pl", "place"],
    ["rd", "road"],
    ["sq", "square"],
    ["st", "street"],
    ["ter", "terrace"]
  ]),
  STREET_SUFFIXES = new Set([
    "alley", "avenue", "boulevard", "circle", "court", "drive", "highway", "lane", "parkway", "place",
    "road", "square", "street", "terrace"
  ]),
  HISPANIC_OR_LATINO_OPTION = "I am Hispanic or Latino.",
  IGNORED_ADDRESS_TOKENS = new Set(["canada", "us", "usa", "united", "states", "america"]);
function isSameCountry(left, right) {
  let leftCountry = resolveOracleCountryValue(left),
    rightCountry = resolveOracleCountryValue(right);
  if (!leftCountry || !rightCountry) return false;
  let leftKey = normalizeLooseText(leftCountry),
    rightKey = normalizeLooseText(rightCountry);
  return !!leftKey && !!rightKey && leftKey === rightKey
}
function normalizeLooseText(value) {
  return getTrimmedText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[^\p{L}\p{N}]+/gu,
      " "
    )
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase()
}
function extractDialCode(value) {
  return getTrimmedText(value).match(/\+(\d{1,4})\b/)?.[1] ?? ""
}
function normalizePhoneCountryName(value) {
  let normalizedValue = normalizeText(value)
    .replace(/\+\d{1,4}\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(
      /\s+/g,
      " "
    );
  return ["us", "usa", "u s", "u s a", "united states of america"].includes(normalizedValue)
    ? "united states"
    : "ca" === normalizedValue ? "canada" : normalizedValue
}
function getCountryNameByDialCode(dialCode) {
  if (!dialCode) return "";
  let countryCodeOption = (0, _phoneCountryCode.PHONE_COUNTRY_CODE_OPTIONS).find(option => option.value === `+${dialCode}`),
    countryName = countryCodeOption?.label.replace(countryCodeOption.value, "").split("/")[0].trim();
  return normalizePhoneCountryName(countryName)
}
function findPhoneCountryCodeOptionIndex(answer, options) {
  let dialCode = extractDialCode(answer),
    country = normalizePhoneCountryName(answer),
    candidates = options.map((option, index) => ({
        option: option,
        index: index,
        dialCode: extractDialCode(option),
        country: normalizePhoneCountryName(option)
      }))
      .filter(candidate => country
        ? candidate.country === country && (!dialCode || candidate.dialCode === dialCode)
        : !!dialCode && candidate.dialCode === dialCode);
  if (0 === candidates.length) return -1;
  if (1 === candidates.length) return candidates[0].index;
  if (!country) {
    let dialCodeCountry = getCountryNameByDialCode(dialCode);
    if (!dialCodeCountry) return -1;
    let countryMatches = candidates.filter(candidate => candidate.country === dialCodeCountry);
    return 1 === countryMatches.length ? countryMatches[0].index : -1
  }
  let closestIndex = (0, _utils.findClosestStringId)(
    getTrimmedText(answer),
    candidates.map(({ option: option }) => option)
  );
  return candidates[closestIndex]?.index ?? candidates[0].index
}
function getRuleInputNameKey(rule) {
  let input = rule.$input;
  return toCompactKey(input?.getAttribute?.("name"))
}
function getAddressFieldOrder(rule) {
  let nameOrder = ADDRESS_FIELD_ORDER.get(getRuleInputNameKey(rule));
  if (undefined !== nameOrder) return nameOrder;
  let labelOrder = ADDRESS_FIELD_ORDER.get(toCompactKey(rule.label));
  return labelOrder ?? null
}
function orderOracleRegularRules(rules) {
  let orderedEntries = [], unorderedRules = [];
  rules.forEach((rule, index) => {
    let order = getAddressFieldOrder(rule);
    if (null === order) {
      unorderedRules.push(rule);
      return
    }
    orderedEntries.push({ rule: rule, order: order, index: index })
  }),
    orderedEntries.sort((left, right) => left.order - right.order || left.index - right.index);
  let phoneCountryCodeRules = unorderedRules.filter(rule => {
      let input = rule.$input;
      return "phonecountrycode" === toCompactKey(rule.label)
        || isOraclePhoneCountryCodeField(input?.id || input?.getAttribute?.("id") || undefined)
    }),
    remainingRules = unorderedRules.filter(rule => !phoneCountryCodeRules.includes(rule));
  for (let phoneCodeRule of phoneCountryCodeRules) {
    let phoneNumberIndex = remainingRules.findLastIndex(rule => "phonenumber" === toCompactKey(rule.label));
    remainingRules.splice(phoneNumberIndex + 1, 0, phoneCodeRule)
  }
  return [...orderedEntries.map(({ rule: rule }) => rule), ...remainingRules]
}
let SECONDARY_ADDRESS_LINE_KEYS = new Set(["address2", "addressline2", "address3", "addressline3"]);
function isSecondaryAddressLineRule(rule) {
  return SECONDARY_ADDRESS_LINE_KEYS.has(getRuleInputNameKey(rule))
    || SECONDARY_ADDRESS_LINE_KEYS.has(toCompactKey(rule.label))
}
function shouldSkipOracleAddressDependentFill(rule) {
  return isSecondaryAddressLineRule(rule)
}
let ADDRESS_DEPENDENT_KEYS = new Set([
    "city", "townorcity", "state", "stateprovince", "province", "region2", "region3", "postalcode",
    "postcode", "zipcode", "zip", "county", "region1"
  ]),
  POSTAL_CODE_KEYS = new Set(["postalcode", "postcode", "zipcode", "zip"]),
  CITY_KEYS = new Set(["city", "townorcity"]);
function isOraclePostalCodeDependentRule(rule) {
  return POSTAL_CODE_KEYS.has(getRuleInputNameKey(rule)) || POSTAL_CODE_KEYS.has(toCompactKey(rule.label))
}
function isOracleCityDependentRule(rule) {
  return CITY_KEYS.has(getRuleInputNameKey(rule)) || CITY_KEYS.has(toCompactKey(rule.label))
}
function isOracleAddressDependentRule(rule) {
  return ADDRESS_DEPENDENT_KEYS.has(getRuleInputNameKey(rule))
    || ADDRESS_DEPENDENT_KEYS.has(toCompactKey(rule.label))
    || isSecondaryAddressLineRule(rule)
}
function getStateCode(value) {
  let lowerValue = value.trim().toLowerCase(),
    upperValue = value.trim().toUpperCase();
  if (_constants.STATE_MAP[upperValue]) return upperValue;
  let stateEntry = Object.entries(_constants.STATE_MAP).find(([, stateName]) => stateName.toLowerCase() === lowerValue);
  return stateEntry?.[0] ?? ""
}
function getOracleStateSearchCode(fieldName, value) {
  return "region2" === fieldName ? getStateCode(getTrimmedText(value)) : ""
}
function parseCityState(value) {
  let text = getTrimmedText(value);
  if (!text.includes(",")) return {};
  let[city, state] = text.split(",").map(part => part.trim());
  if (!city || !state) return {};
  let stateCode = getStateCode(state);
  return stateCode ? { city: city, state: stateCode } : {}
}
function isOracleCityComboboxRule(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.SELECT
    && input?.getAttribute?.("name") === "city"
    && (input.getAttribute?.("role") === "combobox"
      || String(input.className ?? "").includes("cx-select-input")
      || String(input.className ?? "").includes("oj-searchselect-input"))
}
function hasOracleCityStateConflict(rule, answer, regularAnswers = {}) {
  if (!isOracleCityComboboxRule(rule)) return false;
  let answerState = parseCityState(answer).state,
    regularState = getTrimmedText(regularAnswers.State);
  return !!answerState && !!regularState && getStateCode(regularState) !== answerState
}
function findCityOptionIndex(answer, options) {
  let normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) return -1;
  let answerParts = normalizedAnswer.split(",").map(part => part.trim());
  if (answerParts.some(part => !part)) return -1;
  let isUsLocation = parts => 2 === parts.length
      || ["united states", "united states of america", "us", "usa", "u.s.", "u.s.a."].includes(parts[parts.length - 1]),
    getComparablePart = (parts, partIndex) => 1 === partIndex && isUsLocation(parts) && getStateCode(parts[partIndex]) || parts[partIndex],
    matchingIndexes = options.flatMap((option, optionIndex) => {
      let optionParts = normalizeText(option).split(",").map(part => part.trim());
      return optionParts.length >= answerParts.length
        && optionParts[0] === answerParts[0]
        && answerParts.slice(1)
          .every((_answerPart, partIndex) => getComparablePart(answerParts, partIndex + 1) === getComparablePart(optionParts, partIndex + 1))
        ? [optionIndex]
        : []
    });
  return 1 === matchingIndexes.length ? matchingIndexes[0] : -1
}
function getAddressSearchCandidates(value, fieldName) {
  let text = getTrimmedText(value);
  if (!text) return [];
  let candidates = [text];
  if (isAddressLine1Field(fieldName)) {
    let streetLine = text.split(",")[0]?.trim();
    streetLine && candidates.push(streetLine)
  }
  if ("city" === fieldName) {
    let city = parseCityState(text).city;
    city && candidates.push(city)
  }
  if ("region2" === fieldName) {
    let stateCode = getStateCode(text);
    stateCode && candidates.push(stateCode, _constants.STATE_MAP[stateCode])
  }
  if ("postalCode" === fieldName) {
    let zipCode = text.match(/^\d{5}(?=-\d{4}$)/)?.[0];
    zipCode && candidates.push(zipCode)
  }
  return [...new Set(candidates.map(candidate => candidate.trim()).filter(Boolean))]
}
function isOracleAddressSelectField(fieldName) {
  return !!fieldName && (ADDRESS_SELECT_FIELD_NAMES.has(fieldName) || isAddressLine1Field(fieldName))
}
function matchesAddressOption(candidate, option, fieldName) {
  let normalizedCandidate = normalizeText(candidate),
    normalizedOption = normalizeText(option);
  if (!normalizedCandidate || !normalizedOption) return false;
  if (normalizedCandidate === normalizedOption) return true;
  if (isCountryField(fieldName)) return isSameCountry(normalizedCandidate, normalizedOption);
  if ("city" === fieldName) return normalizedOption.startsWith(`${normalizedCandidate},`);
  if ("postalCode" === fieldName) return normalizedOption.split(",")[0].trim() === normalizedCandidate;
  if (isAddressLine1Field(fieldName)) {
    let candidateParts = normalizedCandidate.split(",").map(part => part.trim()).filter(Boolean);
    if (candidateParts.length >= 3) {
      let[streetPart, ...restParts] = candidateParts,
        locationParts = restParts.filter(part => !isCountryNamePart(part));
      return (normalizedOption.startsWith(`${streetPart},`) || normalizedOption.startsWith(`${streetPart} `))
        && locationParts.every(part => normalizedOption.includes(part))
    }
    return normalizedOption.startsWith(`${normalizedCandidate},`) || normalizedOption.startsWith(`${normalizedCandidate} `)
  }
  return false
}
function normalizeAddressToken(token) {
  let lowerToken = token.toLowerCase(),
    stateCode = getStateCode(lowerToken);
  return stateCode
    ? (0, _constants.STATE_MAP)[stateCode].toLowerCase()
    : STREET_SUFFIX_ABBREVIATIONS.get(lowerToken) ?? lowerToken
}
function tokenizeAddress(address) {
  return getTrimmedText(address)
    .replace(/\bu\.?\s*s\.?\s*a\.?\b/gi, " usa ")
    .replace(
      /\bu\.?\s*s\.?\b/gi,
      " us "
    )
    .split(/[^a-zA-Z0-9]+/)
    .map(token => token.trim())
    .filter(Boolean)
    .map(normalizeAddressToken)
    .filter(token => !IGNORED_ADDRESS_TOKENS.has(token))
}
function matchesOracleResolvedAddress(answer, option) {
  if (!looksLikeFullAddress(answer)) return false;
  let getStreetNumber = value => normalizeText(value).match(/^\d+[a-z]?(?:[-/]\d+[a-z]?)?(?=\s)/)?.[0],
    streetNumber = getStreetNumber(answer);
  return !!streetNumber
    && streetNumber === getStreetNumber(option)
    && tokenizeAddress(answer).join(" ") === tokenizeAddress(option).join(" ")
}
function countSharedTokens(sourceTokens, targetTokens) {
  let targetCounts = new Map;
  for (let token of targetTokens) targetCounts.set(token, (targetCounts.get(token) ?? 0) + 1);
  let sharedCount = 0;
  for (let token of sourceTokens) {
    let remaining = targetCounts.get(token) ?? 0;
    0 !== remaining && (sharedCount += 1, targetCounts.set(token, remaining - 1))
  }
  return sharedCount
}
function findStreetNumber(tokens) {
  return tokens.find(token => /^\d+[a-z]?$/.test(token)) ?? ""
}
function findBestAddressOptionIndex(answer, options) {
  let answerTokens = tokenizeAddress(answer);
  if (answerTokens.length < 3) return -1;
  let streetNumber = findStreetNumber(answerTokens);
  if (!streetNumber) return -1;
  let streetSuffixes = answerTokens.filter(token => STREET_SUFFIXES.has(token)),
    minScore = answerTokens.length <= 3 ? 1 : .75,
    bestIndex = -1,
    bestScore = 0,
    bestSharedCount = 0;
  for (let i = 0; i < options.length; i++) {
    let optionTokens = tokenizeAddress(options[i]);
    if (!optionTokens.includes(streetNumber)
      || streetSuffixes.length > 0 && !streetSuffixes.some(suffix => optionTokens.includes(suffix))) continue;
    let sharedCount = countSharedTokens(answerTokens, optionTokens);
    if (sharedCount < Math.min(3, answerTokens.length)) continue;
    let score = sharedCount / answerTokens.length;
    (score > bestScore || score === bestScore && sharedCount > bestSharedCount)
      && (bestIndex = i, bestScore = score, bestSharedCount = sharedCount)
  }
  return bestScore >= minScore ? bestIndex : -1
}
function findOracleSelectOptionIndex(answer, options, fieldName) {
  let optionTexts = options.map(getTrimmedText);
  if (!optionTexts.length) return -1;
  if (isOracleSalarySelectField(fieldName)) {
    let normalizeSalaryRange = value => normalizeText(value).replace(/\s*[-\u2212]\s*/g, "-"),
      normalizedAnswer = normalizeSalaryRange(answer);
    if (!normalizedAnswer) return -1;
    let salaryMatches = optionTexts.flatMap((option, index) => normalizeSalaryRange(option) === normalizedAnswer ? [index] : []);
    return 1 === salaryMatches.length ? salaryMatches[0] : -1
  }
  if (isOraclePhoneCountryCodeField(fieldName)) return findPhoneCountryCodeOptionIndex(answer, optionTexts);
  if (isOracleNationalityField(fieldName)) {
    let nationality = normalizeNationality(answer);
    if (!nationality) return -1;
    let nationalityMatches = optionTexts.flatMap((option, index) => normalizeNationality(option) === nationality ? [index] : []);
    return 1 === nationalityMatches.length ? nationalityMatches[0] : -1
  }
  if ("educationlevel" === toCompactKey(fieldName)) {
    let normalizedLevel = normalizeText(answer);
    if (!normalizedLevel) return -1;
    let levelMatches = optionTexts.flatMap((option, index) => normalizeText(option) === normalizedLevel ? [index] : []);
    return 1 === levelMatches.length ? levelMatches[0] : -1
  }
  if ("major" === toCompactKey(fieldName)) {
    let normalizedMajor = normalizeText(answer);
    return normalizedMajor ? optionTexts.findIndex(option => normalizeText(option) === normalizedMajor) : -1
  }
  if (isCountryField(fieldName)) {
    let country = resolveOracleCountryValue(answer);
    if (!country) return -1;
    let countryMatches = optionTexts.map((option, index) => ({ option: option, index: index }))
      .filter(({ option: option }) => isSameCountry(country, option));
    return 1 === countryMatches.length ? countryMatches[0].index : -1
  }
  if ("city" === fieldName) return findCityOptionIndex(answer, optionTexts);
  if (!isOracleAddressSelectField(fieldName)) return (0, _utils.findClosestStringId)(getTrimmedText(answer), optionTexts);
  if (isAddressLine1Field(fieldName) && 1 === optionTexts.length && optionTexts[0] && looksLikeFullAddress(answer)) return 0;
  if (isAddressLine1Field(fieldName) && optionTexts.length > 1 && !looksLikeFullAddress(answer)) return -1;
  let searchCandidates = getAddressSearchCandidates(answer, fieldName);
  if ("postalCode" === fieldName || "region2" === fieldName || "region1" === fieldName) {
    let regionMatches = optionTexts.flatMap((option, index) => searchCandidates.some(candidate => "region1" === fieldName
      ? !!normalizeOracleCounty(candidate) && normalizeOracleCounty(candidate) === normalizeOracleCounty(option)
      : matchesAddressOption(candidate, option, fieldName))
      ? [index]
      : []);
    return 1 === regionMatches.length ? regionMatches[0] : -1
  }
  for (let candidate of searchCandidates) {
    let optionIndex = optionTexts.findIndex(option => matchesAddressOption(candidate, option, fieldName));
    if (optionIndex >= 0) return optionIndex
  }
  if (isAddressLine1Field(fieldName)) {
    let addressIndex = findBestAddressOptionIndex(answer, optionTexts);
    if (addressIndex >= 0) return addressIndex
  }
  return -1
}
function canFillOracleSelectRule(rule, answer) {
  let input = rule.$input,
    fieldKey = isOraclePhoneCountryCodeField(rule.label) || isOracleNationalityField(rule.label)
      ? rule.label
      : input?.getAttribute?.("name") || input?.id || input?.getAttribute?.("id") || rule.label,
    options = Array.isArray(rule.options) ? rule.options : [];
  return isOracleSalarySelectField(rule.label)
    ? findOracleSelectOptionIndex(answer, options, rule.label) >= 0
    : isOracleNationalityField(fieldKey)
      ? !!getTrimmedText(answer) && (!options.length || findOracleSelectOptionIndex(answer, options, fieldKey) >= 0)
      : !isOraclePhoneCountryCodeField(fieldKey)
        || options.length > 0 && findOracleSelectOptionIndex(answer, options, fieldKey) >= 0
}
function resolveOracleCountryValue(value) {
  let text = getTrimmedText(value);
  if (!text) return null;
  let normalizedValue = normalizeLooseText(text);
  return ["canada", "ca"].includes(normalizedValue)
    ? "Canada"
    : ["united states", "united states of america", "us", "usa", "u s", "u s a"].includes(normalizedValue)
      ? "United States"
      : ["united kingdom", "great britain", "uk", "gb", "u k", "g b"].includes(normalizedValue) ? "United Kingdom" : text
}
function isOracleProfileCountryRule(rule) {
  if (rule.label?.replace(/\*/g, "").trim().toLowerCase() !== "country") return false;
  let inputName = rule.$input?.getAttribute?.("name"),
    inputId = rule.$input?.id || rule.$input?.getAttribute?.("id");
  return "country" === inputName || "country-12" === inputId
}
function excludeOracleProfileCountryRules(rules) {
  return rules.filter(rule => !isOracleProfileCountryRule(rule))
}
function shouldSkipOraclePrefilledCountryFill(rule, currentValue) {
  return isOracleProfileCountryRule(rule) && !!getTrimmedText(currentValue)
}
function getOracleProfileCountryRule(rules) {
  return rules.find(isOracleProfileCountryRule) ?? null
}
function getEarliestAvailableDate(answer) {
  let dateKeys = [
    "Earliest Available Date", "earliestAvailableDate", "earliest_available_date", "Available Date",
    "availableDate", "available_date", "Desired Start Date", "desiredStartDate", "desired_start_date",
    "Hiring Date", "hiringDate", "hiring_date", "Start Date", "startDate", "start_date"
  ];
  return findFirstValueByKeys(answer.regular ?? {}, dateKeys)
    ?? findFirstValueByKeys(answer.profileData ?? {}, dateKeys)
    ?? findFirstValueByKeys(answer.profile_data ?? {}, dateKeys)
}
function isHispanicAnswer(value) {
  if (Array.isArray(value)) return value.some(isHispanicAnswer);
  let normalizedValue = getTrimmedText(value).replace(/[^a-z0-9\s]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return !!normalizedValue
    && [
      "yes", "true", "1", "hispanic", "latino", "hispanic or latino", "hispanic latino",
      "i am hispanic or latino", "yes i am hispanic or latino", "hispanic or latino of any race"
    ].includes(normalizedValue)
}
function getHispanicEthnicityAnswer(answer) {
  let hispanicKeys = ["Hispanic", "hispanic", "Hispanic or Latino", "hispanicOrLatino", "hispanic_or_latino"],
    ethnicityKeys = ["Ethnicity", "ethnicity", "race", "Race"],
    ethnicityValue = findFirstValueByKeys(answer.regular ?? {}, hispanicKeys)
      ?? findFirstValueByKeys(answer.profileData ?? {}, hispanicKeys)
      ?? findFirstValueByKeys(answer.profile_data ?? {}, hispanicKeys)
      ?? findFirstValueByKeys(answer.regular ?? {}, ethnicityKeys)
      ?? findFirstValueByKeys(answer.profileData ?? {}, ethnicityKeys)
      ?? findFirstValueByKeys(answer.profile_data ?? {}, ethnicityKeys);
  return isHispanicAnswer(ethnicityValue) ? [HISPANIC_OR_LATINO_OPTION] : undefined
}
function applyOracleAutofillLocationFallbacks(answer, autofillInfo) {
  let location = autofillInfo?.location;
  if (!location || "object" != typeof location) return [];
  answer.regular = answer.regular || {};
  let regularAnswers = answer.regular,
    fallbackFields = [
      {
        regularKey: "City",
        existingKeys: ["City", "city", "Town or City", "townOrCity"],
        locationKeys: ["city"]
      },
      {
        regularKey: "Postal Code",
        existingKeys: ["Postal Code", "Post Code", "postalCode", "postCode", "ZIP Code", "Zip Code", "zipCode", "zipcode", "zip"],
        locationKeys: ["postCode", "postalCode", "postal_code", "zipCode", "zipcode", "zip"]
      }
    ],
    appliedKeys = [];
  for (let field of fallbackFields) {
    if (findFirstValueByKeys(regularAnswers, field.existingKeys)) continue;
    let locationValue = findFirstValueByKeys(location, field.locationKeys);
    getTrimmedText(locationValue)
      && (regularAnswers[field.regularKey] = locationValue,
        appliedKeys.push(field.regularKey))
  }
  return appliedKeys
}
function isOracleRecruitmentSourceDetail(rule) {
  return !!("select" === rule.type
      && rule.label?.trim() === "Please select one of the below options"
      && rule.options?.length
      && rule.options.every(option => "string" == typeof option))
    && isOracleRecruitmentSourceDetailContext(rule.$input)
}
function isOracleRecruitmentSourceDetailContext(input) {
  if (!input
    || "INPUT" !== input.tagName
    || true !== input.isConnected
    || input.disabled
    || "combobox" !== input.getAttribute("role")
    || "true" === input.getAttribute("aria-disabled")
    || input.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false
    || !/^\d+$/.test(input.name)
    || !input.id.startsWith(`${input.name}-`)
    || /auto-suggest|oj-searchselect/.test(input.className || ""))
    return false;
  let inputRow = input.closest(".input-row"),
    previousRow = inputRow?.previousElementSibling;
  if (!inputRow
    || !previousRow?.matches(".input-row")
    || inputRow.parentElement?.tagName !== "FORM-BUILDER"
    || previousRow.parentElement !== inputRow.parentElement
    || !inputRow.closest("apply-flow-block")
    || previousRow.closest("apply-flow-block") !== inputRow.closest("apply-flow-block")
    || 1 !== inputRow.querySelectorAll("input").length)
    return false;
  let labels = inputRow.querySelectorAll(".input-row__label");
  if (1 !== labels.length
    || labels[0].textContent?.replace(/\s+/g, " ").trim() !== "Please select one of the below options")
    return false;
  let previousLabels = previousRow.querySelectorAll(".input-row__label"),
    selectedPills = previousRow.querySelectorAll("button.cx-select-pill-section--selected");
  return 1 === previousLabels.length
    && previousLabels[0].textContent?.replace(/\s+/g, " ").trim() === "How did you hear about us?"
    && 1 === selectedPills.length
    && selectedPills[0].textContent?.trim() === "Advertisement/Job Posting Website"
}
function hasAnswerValue(value) {
  return Array.isArray(value)
    ? value.some(item => "string" == typeof item && !!item.trim())
    : "string" == typeof value ? !!value.trim() : null != value
}
function needsOracleRecruitmentSourceFallback(answer, rules) {
  return rules.some(rule => isOracleRecruitmentSourceDetail(rule) && !hasAnswerValue(answer.regular?.[rule.label]))
}
function resolveOracleRecruitmentPostingUrl(pageUrl, jobDetail) {
  try {
    let url = new URL(pageUrl),
      jobResult = jobDetail?.jobResult,
      jobId = url.searchParams.get("ti_id"),
      requisitionId = url.pathname.match(/\/(?:job|preview)\/([^/]+)\/apply\/section\//)?.[1];
    if (!jobId
      || !/^[a-f\d]{24}$/i.test(jobId)
      || !requisitionId
      || jobResult?.jobId !== jobId
      || !jobResult.applyLink
      || !jobResult.originalUrl
      || "https:" !== url.protocol
      || !url.hostname.endsWith(".oraclecloud.com"))
      return;
    let applyUrl = new URL(jobResult.applyLink),
      originalUrl = new URL(jobResult.originalUrl);
    if (applyUrl.origin !== url.origin
      || applyUrl.pathname.match(/\/(?:job|preview)\/([^/]+)(?:\/|$)/)?.[1] !== requisitionId
      || "https:" !== originalUrl.protocol)
      return;
    return originalUrl.href
  } catch {
    return
  }
}
function applyRecruitmentSourceFallback(answer, rules, postingUrl) {
  let sourceDetailRules = rules.filter(rule => isOracleRecruitmentSourceDetail(rule) && !hasAnswerValue(answer.regular?.[rule.label]));
  if (1 !== sourceDetailRules.length) return;
  let sourceDetailRule = sourceDetailRules[0],
    options = sourceDetailRule.options,
    genericSourceNames = new Set(["tailorit", "external", "other", "job boards", "job board", "website", "not listed"]),
    candidateSources = (0, _constants.SOURCE_VALUES).filter(sourceValue => genericSourceNames.has(sourceValue.toLowerCase()));
  try {
    let hostname = new URL(postingUrl || "").hostname.toLowerCase(),
      jobBoardSource = [
        ["indeed.com", "Indeed"],
        ["linkedin.com", "LinkedIn"],
        ["glassdoor.com", "Glassdoor"],
        ["monster.com", "Monster"],
        ["twitter.com", "Twitter"]
      ].find(([domain]) => hostname === domain || hostname.endsWith(`.${domain}`))?.[1];
    jobBoardSource && candidateSources.push(jobBoardSource)
  } catch {}
  for (let source of candidateSources) {
    let matchingOptions = options.filter(option => option.trim().toLowerCase() === source.toLowerCase());
    if (1 === matchingOptions.length) {
      answer.regular[sourceDetailRule.label] = matchingOptions[0];
      return
    }
  }
}
function formatAnswer(answer, rules = [], postingUrl) {
  if (answer.regular || (answer.regular = {}),
    applyRecruitmentSourceFallback(answer, rules, postingUrl),
    !getTrimmedText(answer.regular["Earliest Available Date"])) {
    let earliestDate = getEarliestAvailableDate(answer);
    undefined !== earliestDate && (answer.regular["Earliest Available Date"] = earliestDate)
  }
  if (!getTrimmedText(answer.regular.Ethnicity)) {
    let ethnicity = getHispanicEthnicityAnswer(answer);
    ethnicity && (answer.regular.Ethnicity = ethnicity)
  }
  if (answer.regular) {
    let cityState = parseCityState(answer.regular.City),
      hasCityCombobox = rules.some(isOracleCityComboboxRule);
    cityState.city && !hasCityCombobox && (answer.regular.City = cityState.city),
      cityState.state && !getTrimmedText(answer.regular.State) && (answer.regular.State = cityState.state)
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      if (!experience) continue;
      experience["Employer Name"]
        || (experience["Employer Name"] = experience.Employer
          ?? experience.Company
          ?? experience["Company Name"]
          ?? experience.Organization
          ?? experience.organization),
        experience["Job Title"]
          || (experience["Job Title"] = experience.Title
            ?? experience["Your Last Position Title"]
            ?? experience.Position
            ?? experience.Role
            ?? experience.job_title
            ?? experience.jobTitle);
      let experienceDates = experience.dates ?? experience.Dates,
        isCurrent = isTruthyFlag(experience.isCurrent ?? experience["Current Job"] ?? experienceDates?.is_current ?? experienceDates?.isCurrent);
      isCurrent && (experience["Current Job"] = ["true"]);
      let jobStartDate = formatYearMonth(experience.Start
        ?? experience["Start Date"]
        ?? experience.start_date
        ?? experience.startDate
        ?? experienceDates?.start_date
        ?? experienceDates?.startDate);
      if (jobStartDate && (experience["Start Date"] = jobStartDate),
        isCurrent) delete experience.End, delete experience["End Date"];
      else {
        let jobEndDate = formatYearMonth(experience.End
          ?? experience["End Date"]
          ?? experience.completion_date
          ?? experience.completionDate
          ?? experienceDates?.completion_date
          ?? experienceDates?.completionDate);
        jobEndDate && (experience["End Date"] = jobEndDate)
      }
    }
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education) {
      if (!education) continue;
      let educationDates = education.dates ?? education.Dates;
      if (fillMissingFieldFromAliases(education, "School", [
        "School", "School Name", "School or University", "University", "University Name", "Institution",
        "College", "organization"
      ]),
        fillMissingFieldFromAliases(
          education,
          "School or University",
          ["School", "School Name", "University", "University Name", "Institution", "College", "organization"]
        ),
        fillMissingFieldFromAliases(
          education,
          "Educator",
          ["Educator", "rawSchool", "School", "School or University", "organization"]
        ),
        fillMissingFieldFromAliases(
          education,
          "Degree",
          ["Degree", "Degree Type", "Education Level", "Highest Degree", "Accreditation", "accreditation"]
        ),
        fillMissingFieldFromAliases(
          education,
          "Major",
          ["Major", "Major or Area of Concentration", "Field of Study", "Study", "Discipline", "rawMajor"]
        ),
        !getTrimmedText(education.Major)) {
        let major = extractMajorFromDegree(findFirstValueByKeys(education, ["accreditation", "Accreditation", "Degree", "Degree Type"]));
        major && (education.Major = major)
      }
      if (fillMissingFieldFromAliases(education, "GPA", ["GPA", "gpa"]),
        getTrimmedText(education.GPA)) {
        let gpa = getTrimmedText(education.GPA);
        gpa.includes("/") && (education.rawGpa = gpa),
          education.GPA = (0, _gpa.normalizeGpaValue)(education.GPA)
      }
      education?.Start && (education.From = education.Start),
        education?.End && (education.To = education.End),
        education?.School && (education["School or University"] = education.School),
        education?.Study && (education["Field of Study"] = education.Study),
        education.From
          || (education.From = education["Start Date"]
            ?? education.start_date
            ?? education.startDate
            ?? educationDates?.start_date
            ?? educationDates?.startDate),
        education.To
          || (education.To = education["End Date"]
            ?? education.completion_date
            ?? education.completionDate
            ?? educationDates?.completion_date
            ?? educationDates?.completionDate);
      {
        let rawStartDate = findFirstValueByKeys(education, ["Start Date", "From", "Start", "start_date", "startDate"]),
          educationStartDate = formatYearMonth(rawStartDate ?? educationDates?.start_date ?? educationDates?.startDate);
        educationStartDate && (education["Start Date"] = educationStartDate)
      }
      {
        let rawEndDate = findFirstValueByKeys(education, ["End Date", "To", "End", "completion_date", "completionDate"]),
          educationEndDate = formatYearMonth(rawEndDate ?? educationDates?.completion_date ?? educationDates?.completionDate);
        educationEndDate && (education["End Date"] = educationEndDate)
      }
    }
  return answer
}
