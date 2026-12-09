import { omit } from "lodash-es";
import { isMatched, requestAutofillResults, ResumeMissingCodeError, HTTPError } from "../../fill/methods/answer";
import { updateCurrentField, withSkip, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { applyCoverLetterTextToAnswer, formatCoverLetterMarkdownAsText } from "../../fill/methods/cover-letter";
import { FIELD_TYPE } from "../../constants/core-enums";
import { COUNTRY_OPTIONS } from "../../constants/country";
import { removeEndStrings } from "../../core/utils";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { GOOGLE_SKILLS_LABEL } from "./skills-operation";
import { RULE_INTERNAL_KEYS, GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION, LABEL_ALIASES, PREFERRED_WORK_LOCATION_LABELS, US_STATE_CODES, CA_PROVINCE_CODES, STATE_PROVINCE_NAME_TO_CODE, DEGREE_STATUS_OPTIONS, DEGREE_KEYWORDS, PHONE_COUNTRY_PREFIXES, PHONE_FIELD_KEYS, SCHOOL_KEYS, EMPLOYER_KEYS, ADDITIONAL_LOCATION_KEYS } from "../../constants/sites/google";
import { MONTH_NAMES } from "../../constants/sites/shared";
export { GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION };
function normalizeWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function isGoogleFormsPage() {
  return window.location.hostname === "docs.google.com" && window.location.pathname.startsWith("/forms/");
}
export function getGoogleFieldDescription(label) {
  const normalizedLabel = normalizeWhitespace(label).toLowerCase();
  if (normalizedLabel === "preferred location" || normalizedLabel === "preferred locations") return GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION;
}
export function serializeRulesForApi(rules) {
  return rules.map(rule => {
    const serializedRule = omit(rule, ...RULE_INTERNAL_KEYS);
    if ((rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) && Array.isArray(rule.children) && rule.children.length > 0) serializedRule.options = rule.children.map(child => omit(child, ...RULE_INTERNAL_KEYS));
    if (rule.label === "State / province" && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) serializedRule.label = "State";
    return serializedRule;
  });
}
export function getRawValueInRecord(label, record) {
  for (const key in record) if (isMatched(label, key)) return {
    found: true,
    value: record[key]
  };
  const aliasLabel = LABEL_ALIASES[label];
  return aliasLabel && record[aliasLabel] !== undefined ? {
    found: true,
    value: record[aliasLabel]
  } : {
    found: false
  };
}
function isEmptyAnswerValue(value) {
  return !!(value === "" || value == null || typeof value === "string" && value.trim() === "" || Array.isArray(value) && (value.length === 0 || value.every(item => item == null || String(item).trim() === "")));
}
function cleanStringItems(items) {
  return items.filter(item => typeof item === "string").map(item => item.trim()).filter(Boolean);
}
export function normalizeGoogleSkillsItems(skills) {
  return Array.isArray(skills) ? cleanStringItems(skills) : typeof skills === "string" ? cleanStringItems(skills.split(",")) : [];
}
function normalizeItemKey(item) {
  return item.trim().toLowerCase();
}
function isFieldItemProgressResult(result) {
  if (!result || typeof result !== "object" || Array.isArray(result)) return false;
  const itemProgress = result;
  if (itemProgress.status !== "filled" && itemProgress.status !== "partial" && itemProgress.status !== "missing") return false;
  const itemLists = [itemProgress.requestedItems, itemProgress.succeededItems, itemProgress.failedItems];
  if (!itemLists.every(list => Array.isArray(list) && list.every(item => typeof item === "string"))) return false;
  const [requestedItems, succeededItems, failedItems] = itemLists;
  const requestedKeys = requestedItems.map(normalizeItemKey);
  if (requestedKeys.some(key => !key) || new Set(requestedKeys).size !== requestedKeys.length) return false;
  const requestedSet = new Set(requestedKeys);
  const succeededKeys = succeededItems.map(normalizeItemKey);
  const failedKeys = failedItems.map(normalizeItemKey);
  const succeededSet = new Set(succeededKeys);
  const failedSet = new Set(failedKeys);
  if (succeededSet.size !== succeededKeys.length || failedSet.size !== failedKeys.length) return false;
  const isSubsetOfRequested = keySet => [...keySet].every(key => requestedSet.has(key));
  if (!isSubsetOfRequested(succeededSet) || !isSubsetOfRequested(failedSet) || [...succeededSet].some(key => failedSet.has(key))) return false;
  const settledSet = new Set([...succeededSet, ...failedSet]);
  return !!(settledSet.size === requestedSet.size && [...requestedSet].every(key => settledSet.has(key))) && (itemProgress.status === "filled" ? requestedSet.size > 0 && failedSet.size === 0 && succeededSet.size === requestedSet.size : itemProgress.status === "partial" ? succeededSet.size > 0 && failedSet.size > 0 : succeededSet.size === 0);
}
export function isPreferredWorkLocationLabel(label) {
  const normalizedLabel = String(label ?? "").trim().toLowerCase();
  return PREFERRED_WORK_LOCATION_LABELS.some(candidateLabel => candidateLabel.trim().toLowerCase() === normalizedLabel);
}
function normalizeLocationText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function buildLocationCandidates(location) {
  const normalizedLocation = normalizeLocationText(location);
  if (!normalizedLocation) return [];
  const parts = normalizedLocation.split(",").map(part => part.trim()).filter(Boolean);
  const candidates = [normalizedLocation];
  if (parts.length >= 2) candidates.push(parts.slice(0, 2).join(", "));
  if (parts.length >= 1) candidates.push(parts[0]);
  return Array.from(new Set(candidates.filter(Boolean)));
}
export function findPreferredWorkLocationOptionIndex(optionLabels, targetLocation) {
  const normalizedTarget = normalizeLocationText(targetLocation);
  for (let i = 0; i < optionLabels.length; i++) {
    const optionText = normalizeLocationText(optionLabels[i] ?? "");
    if (optionText && optionText === normalizedTarget) return {
      index: i,
      matchMode: "exact"
    };
  }
  const candidates = buildLocationCandidates(targetLocation);
  for (const candidate of candidates) for (let i = 0; i < optionLabels.length; i++) {
    const optionText = normalizeLocationText(optionLabels[i] ?? "");
    if (optionText && (optionText.startsWith(candidate) || candidate.startsWith(optionText))) return {
      index: i,
      matchMode: "prefix"
    };
  }
  for (const candidate of candidates) for (let i = 0; i < optionLabels.length; i++) {
    const optionText = normalizeLocationText(optionLabels[i] ?? "");
    if (optionText && (optionText.includes(candidate) || candidate.includes(optionText))) return {
      index: i,
      matchMode: "partial"
    };
  }
  return {
    index: -1,
    matchMode: "none"
  };
}
export function attachGoogleEmploymentRuleContext(rules, employmentRecords) {
  const isEmploymentRule = rule => rule.type === FIELD_TYPE.EMPLOYMENT && Array.isArray(rule.children);
  const withDebugWorkCountry = (childRule, workCountryContext) => {
    const clonedRule = {
      ...childRule
    };
    clonedRule.__debugWorkCountry = workCountryContext;
    return clonedRule;
  };
  return rules.map((rule, rowIndex) => {
    if (!isEmploymentRule(rule)) return rule;
    const employmentRecord = employmentRecords[rowIndex];
    if (!employmentRecord) return rule;
    const children = rule.children.map(child => {
      const childLabel = String(child.label ?? "").trim().toLowerCase();
      const isCountryField = childLabel === "country / region" || childLabel === "country" || childLabel === "country/region";
      return isCountryField ? withDebugWorkCountry(child, {
        rowIndex,
        employer: String(employmentRecord["Employer name"] ?? employmentRecord.Company ?? "").trim(),
        country: String(employmentRecord["Country / Region"] ?? employmentRecord.Country ?? employmentRecord.country ?? "").trim(),
        state: String(employmentRecord.State ?? employmentRecord["State / province"] ?? "").trim()
      }) : child;
    });
    return {
      ...rule,
      children
    };
  });
}
function shortenLocationToCityState(value) {
  const locationText = String(Array.isArray(value) ? value[0] ?? "" : value ?? "").replace(/\s+/g, " ").trim();
  if (!locationText) return "";
  const parts = locationText.split(/[\uff0c,]/).map(part => part.replace(/\s+/g, " ").trim()).filter(Boolean); // \uff0c = full-width ,
  return parts.length >= 3 ? parts.slice(0, 2).join(", ") : locationText;
}
function normalizePreferredWorkLocationValue(label, value) {
  if (!isPreferredWorkLocationLabel(label)) return value;
  if (Array.isArray(value)) {
    const firstLocation = shortenLocationToCityState(value[0]);
    return firstLocation ? [firstLocation] : value;
  }
  const shortenedLocation = shortenLocationToCityState(value);
  return shortenedLocation || value;
}
function normalizeCountryKey(text) {
  return (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function isCountryRegionKey(key) {
  const compactKey = String(key ?? "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  return compactKey === "country" || compactKey === "countryregion";
}
const COUNTRY_BY_CODE = new Map();
const COUNTRY_BY_NORMALIZED_NAME = new Map();
for (const countryOption of COUNTRY_OPTIONS) {
  const code = String(countryOption.code ?? "").trim().toUpperCase();
  const label = String(countryOption.label ?? countryOption.value ?? "").trim();
  if (!code || !label) continue;
  const countryEntry = {
    code,
    label
  };
  for (const name of (COUNTRY_BY_CODE.set(code, countryEntry), [label, countryOption.value])) {
    const normalizedName = normalizeCountryKey(String(name ?? ""));
    if (!(!normalizedName || COUNTRY_BY_NORMALIZED_NAME.has(normalizedName))) COUNTRY_BY_NORMALIZED_NAME.set(normalizedName, countryEntry);
  }
}
const COUNTRY_ALIAS_TO_CODE = {
  [normalizeCountryKey("United States of America")]: "US",
  [normalizeCountryKey("US")]: "US",
  [normalizeCountryKey("USA")]: "US",
  [normalizeCountryKey("Canada")]: "CA",
  [normalizeCountryKey("CA")]: "CA",
  [normalizeCountryKey("CAN")]: "CA",
  [normalizeCountryKey("United Kingdom")]: "GB",
  [normalizeCountryKey("UK")]: "GB",
  [normalizeCountryKey("Great Britain")]: "GB"
};
export function resolveCountryDataValue(country) {
  const trimmedCountry = (country || "").trim();
  if (!trimmedCountry) return "";
  const countryByCode = COUNTRY_BY_CODE.get(trimmedCountry.toUpperCase());
  if (countryByCode) return countryByCode.code;
  const normalizedCountry = normalizeCountryKey(trimmedCountry);
  const aliasCode = COUNTRY_ALIAS_TO_CODE[normalizedCountry];
  return aliasCode || (COUNTRY_BY_NORMALIZED_NAME.get(normalizedCountry)?.code ?? "");
}
export function getGoogleOperationConfigOverrides(options) {
  const {
    handlers,
    progressTracker,
    createOperationHandler
  } = options;
  const overrides = {};
  const runWithProgress = async (rule, value, shouldTrackProgress, operation) => {
    if (shouldTrackProgress) updateCurrentField(rule.label);
    try {
      const result = await withSkip(operation);
      if (shouldTrackProgress) if (rule.label === GOOGLE_SKILLS_LABEL) {
        if (isFieldItemProgressResult(result)) progressTracker.updateFieldItemProgress(rule.label, result);else progressTracker.updateMissedProgress(rule.label);
      } else if (isFieldItemProgressResult(result)) progressTracker.updateFieldItemProgress(rule.label, result);else if (isEmptyAnswerValue(value) || result === false) progressTracker.updateMissedProgress(rule.label);else progressTracker.updateFilledProgress(rule.label);
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      if (error instanceof SkippedError) {
        if (shouldTrackProgress) {
          progressTracker.updateMissedProgress(rule.label);
          return;
        }
        throw error;
      }
      if (shouldTrackProgress) progressTracker.updateMissedProgress(rule.label);
    }
  };
  const textHandlerConfig = handlers[FIELD_TYPE.TEXT];
  const textHandler = typeof textHandlerConfig === "function" ? textHandlerConfig : textHandlerConfig?.handler;
  const textExpectsArray = typeof textHandlerConfig === "object" && textHandlerConfig.options?.expectArray !== false;
  overrides[FIELD_TYPE.TEXT] = async (rule, record, shouldTrackProgress = true) => {
    const rawMatch = getRawValueInRecord(rule.label, record);
    if (rawMatch.found) {
      const shouldPreferStateSelect = String(rule?.label ?? "").trim().toLowerCase() === "state" && resolveCountryDataValue(String(record?.["Country / Region"] ?? record?.Country ?? record?.country ?? "").trim()) !== "";
      const ruleForHandler = shouldPreferStateSelect ? {
        ...rule,
        __preferStateSelect: true
      } : rule;
      const textValue = rule.label === GOOGLE_SKILLS_LABEL && Array.isArray(rawMatch.value) ? rawMatch.value : textExpectsArray ? Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value] : Array.isArray(rawMatch.value) ? rawMatch.value[0] : rawMatch.value;
      const normalizedValue = normalizePreferredWorkLocationValue(rule.label, textValue);
      await runWithProgress(rule, normalizedValue, shouldTrackProgress, async () => textHandler(ruleForHandler, normalizedValue));
      return;
    }
    await createOperationHandler(textHandler, {
      expectArray: textExpectsArray
    })(rule, record, shouldTrackProgress);
  };
  const selectHandler = handlers[FIELD_TYPE.SELECT];
  overrides[FIELD_TYPE.SELECT] = async (rule, record, shouldTrackProgress = true) => {
    const rawMatch = getRawValueInRecord(rule.label, record);
    if (rawMatch.found) {
      const selectValue = Array.isArray(rawMatch.value) ? rawMatch.value[0] : rawMatch.value;
      await runWithProgress(rule, selectValue, shouldTrackProgress, async () => selectHandler(rule, selectValue));
      return;
    }
    await createOperationHandler(selectHandler, {
      expectArray: true
    })(rule, record, shouldTrackProgress);
  };
  if (isGoogleFormsPage()) {
    const checkboxHandler = handlers[FIELD_TYPE.CHECKBOX];
    overrides[FIELD_TYPE.CHECKBOX] = async (rule, record, shouldTrackProgress = true) => {
      const rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        const checkboxValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(rule, checkboxValues, shouldTrackProgress, async () => checkboxHandler(rule, checkboxValues));
        return;
      }
      await createOperationHandler(checkboxHandler, {
        expectArray: true
      })(rule, record, shouldTrackProgress);
    };
    const radioGroupHandler = handlers[FIELD_TYPE.RADIOGROUP];
    overrides[FIELD_TYPE.RADIOGROUP] = async (rule, record, shouldTrackProgress = true) => {
      const rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        const radioValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(rule, radioValues, shouldTrackProgress, async () => radioGroupHandler(rule, radioValues));
        return;
      }
      await createOperationHandler(radioGroupHandler, {
        expectArray: true
      })(rule, record, shouldTrackProgress);
    };
  }
  if (!isGoogleFormsPage()) {
    const radioGroupHandler = handlers[FIELD_TYPE.RADIOGROUP];
    overrides[FIELD_TYPE.RADIOGROUP] = async (rule, record, shouldTrackProgress = true) => {
      const rawMatch = getRawValueInRecord(rule.label, record);
      if (rawMatch.found) {
        const radioValues = Array.isArray(rawMatch.value) ? rawMatch.value : [rawMatch.value];
        await runWithProgress(rule, radioValues, shouldTrackProgress, async () => radioGroupHandler(rule, radioValues));
        return;
      }
      await createOperationHandler(radioGroupHandler, {
        expectArray: true
      })(rule, record, shouldTrackProgress);
    };
  }
  return overrides;
}
export async function requestGoogleFormAnswers(params) {
  const {
    elements,
    token,
    getSiteName,
    fromAgent,
    resumeId,
    tailorId
  } = params;
  const jobId = resolveCurrentJobId();
  const response = await requestAutofillResults({
    elements,
    token,
    ...(jobId && {
      jobId
    }),
    url: removeEndStrings(typeof window !== "undefined" ? window.location.href : ""),
    parser: "internal",
    source: getSiteName,
    fromAgent: !!fromAgent,
    ...(resumeId && {
      resumeId
    }),
    ...(tailorId && {
      tailorId
    })
  });
  if (response?.data?.data === CUSTOM_ERROR_CODES.RESUME_MISSING_KEY) throw new ResumeMissingCodeError(CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
  if (response?.data?.HTTP_STATUS) throw new HTTPError(response?.data?.HTTP_STATUS);
  return response;
}
function isPostalCodeLike(value) {
  const trimmedValue = value.trim();
  return !!trimmedValue && !!(/^\d+$/.test(trimmedValue) || /^\d{5}-\d{4}$/.test(trimmedValue) || /^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(trimmedValue) || /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/.test(trimmedValue));
}
function pickFirstValue(record, keys) {
  for (const key of keys) {
    const value = record?.[key];
    if (value != null) {
      if (Array.isArray(value)) {
        const firstNonEmpty = value.find(item => String(item ?? "").trim() !== "");
        if (firstNonEmpty != null) return firstNonEmpty;
        continue;
      }
      if (String(value).trim() !== "") return value;
    }
  }
  return "";
}
export { STATE_PROVINCE_NAME_TO_CODE };
function inferCountryFromState(state) {
  const normalizedState = state.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalizedState) return "";
  const stateCode = normalizedState.length === 2 ? normalizedState : STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
  return stateCode ? US_STATE_CODES.has(stateCode) ? "United States" : CA_PROVINCE_CODES.has(stateCode) ? "Canada" : "" : "";
}
function extractStateFromLocation(location) {
  if (!location || !location.trim()) return "";
  const parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const lastPart = parts[parts.length - 1].toLowerCase();
    const isUnitedStates = lastPart === "usa" || lastPart === "us" || lastPart === "united states";
    const isCanada = lastPart === "canada" || lastPart === "ca";
    if (isUnitedStates || isCanada) {
      const statePart = parts.length >= 3 ? parts[parts.length - 2] : parts[0];
      const normalizedState = statePart.trim().toLowerCase().replace(/\s+/g, " ");
      if (!normalizedState) return "";
      const stateCode = normalizedState.length === 2 ? normalizedState : STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
      if (stateCode && (US_STATE_CODES.has(stateCode) || CA_PROVINCE_CODES.has(stateCode))) return statePart.trim();
    }
  }
  return "";
}
function resolveCountryLabel(country) {
  if (!country || !country.trim()) return country;
  const trimmedCountry = country.trim();
  const countryByCode = COUNTRY_BY_CODE.get(trimmedCountry.toUpperCase());
  if (countryByCode) return countryByCode.label;
  const normalizedCountry = normalizeCountryKey(trimmedCountry);
  const aliasCode = COUNTRY_ALIAS_TO_CODE[normalizedCountry];
  if (aliasCode) return COUNTRY_BY_CODE.get(aliasCode)?.label ?? trimmedCountry;
  const countryByName = COUNTRY_BY_NORMALIZED_NAME.get(normalizedCountry);
  return countryByName ? countryByName.label : trimmedCountry;
}
export function mapEducationRecordToRegular(educationRecord) {
  const rawCountry = String(pickFirstValue(educationRecord, ["Country / Region", "Country", "country", "CountryRegion", "country_region"]) ?? "").trim();
  const countryLabel = /^\d+$/.test(rawCountry) ? "" : rawCountry ? resolveCountryLabel(rawCountry) : "";
  return {
    "School name": String(pickFirstValue(educationRecord, ["School name", "School", "school", "schoolName"]) ?? "").trim(),
    Degree: String(pickFirstValue(educationRecord, ["Degree", "degree"]) ?? "").trim(),
    "Degree Status": String(pickFirstValue(educationRecord, ["Degree Status", "DegreeStatus", "degreeStatus", "status", "Status"]) ?? "").trim(),
    "Major / area of study": String(pickFirstValue(educationRecord, ["Major / area of study", "Major", "major", "fieldOfStudy"]) ?? "").trim(),
    "Country / Region": countryLabel
  };
}
function countAdditionalEmails(regular) {
  const emails = regular?.Email;
  if (Array.isArray(emails)) return Math.max(0, emails.length - 1);
  let additionalCount = 0;
  for (const index of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) if ((regular?.[`Additional email address ${index}`] ?? "").toString().trim() !== "") additionalCount++;
  return additionalCount;
}
export function normalizeEmailsForContactDetails(regular, primaryEmail) {
  const emails = Array.isArray(regular.Email) ? regular.Email.map(email => String(email ?? "").trim()).filter(Boolean) : [];
  const emailAddress = String(regular["Email address"] ?? "").trim();
  if (emailAddress && !emails.length) emails.push(emailAddress);
  const seenEmails = new Set(emails.map(email => email.toLowerCase()));
  for (let i = 1; i <= 20; i++) {
    const additionalEmail = String(regular[`Additional email address ${i}`] ?? "").trim();
    if (additionalEmail && !seenEmails.has(additionalEmail.toLowerCase())) {
      emails.push(additionalEmail);
      seenEmails.add(additionalEmail.toLowerCase());
    }
  }
  const normalizedPrimaryEmail = primaryEmail.trim().toLowerCase();
  const normalizedEmailAddress = emailAddress.toLowerCase();
  const additionalEmails = [];
  const seenAdditionalEmails = new Set();
  for (const email of emails) {
    if (primaryEmail && email.toLowerCase() === normalizedPrimaryEmail || !primaryEmail && emailAddress && email.toLowerCase() === normalizedEmailAddress) continue;
    const emailKey = email.toLowerCase();
    if (!seenAdditionalEmails.has(emailKey)) {
      seenAdditionalEmails.add(emailKey);
      additionalEmails.push(email);
    }
  }
  if (additionalEmails.length === 0) return {
    regular,
    additionalEmailCount: countAdditionalEmails(regular)
  };
  const firstEmail = primaryEmail || emailAddress || "";
  const orderedEmails = [firstEmail, ...additionalEmails];
  const additionalEmailCount = Math.max(0, orderedEmails.length - 1);
  const isAllowedKey = key => {
    const match = key.match(/^Additional email address (\d+)$/);
    return !match || parseInt(match[1], 10) <= additionalEmailCount;
  };
  const normalizedRegular: Record<string, any> = {};
  Object.keys(regular).filter(isAllowedKey).forEach(key => {
    normalizedRegular[key] = regular[key];
  });
  normalizedRegular.Email = orderedEmails.length ? orderedEmails : regular.Email;
  normalizedRegular["Email address"] = orderedEmails[0] ?? regular["Email address"] ?? "";
  for (let i = 1; i <= additionalEmailCount; i++) normalizedRegular[`Additional email address ${i}`] = orderedEmails[i];
  return {
    regular: normalizedRegular,
    additionalEmailCount
  };
}
function parseYearMonth(dateValue) {
  const dateText = String(dateValue ?? "").trim();
  if (!dateText) return null;
  const match = dateText.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?/);
  if (!match) return null;
  const year = match[1];
  const monthNumber = parseInt(match[2], 10);
  if (monthNumber < 1 || monthNumber > 12) return null;
  const monthName = MONTH_NAMES[monthNumber - 1] ?? String(monthNumber);
  return {
    month: monthName,
    year
  };
}
function normalizeMonthName(monthValue) {
  const monthText = String(monthValue ?? "").trim();
  if (!monthText) return "";
  if (MONTH_NAMES.some(monthName => monthName.toLowerCase() === monthText.toLowerCase())) return monthText;
  const monthNumber = parseInt(monthText, 10);
  return isNaN(monthNumber) ? monthText : monthNumber === 0 ? "" : monthNumber >= 1 && monthNumber <= 12 ? MONTH_NAMES[monthNumber - 1] : monthText;
}
function normalizeEducationRecord(education) {
  const school = pickFirstValue(education, ["School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University", "College"]);
  const degree = pickFirstValue(education, ["Degree", "degree"]);
  const major = pickFirstValue(education, ["Major", "major", "Major / area of study", "Field Of Study", "fieldOfStudy", "Study", "study"]);
  const countryValue = pickFirstValue(education, ["Country / Region", "Country", "country", "CountryRegion", "country_region"]);
  const countryText = String(countryValue ?? "").trim();
  const stateValue = pickFirstValue(education, ["State", "state", "State / province"]);
  const stateText = String(stateValue ?? "").trim();
  education.School = String(school ?? "").trim();
  education.Degree = String(degree ?? "").trim();
  education.Major = String(major ?? "").trim();
  let country = /^\d+$/.test(countryText) ? "" : countryText;
  if (!country && stateText) {
    const inferredCountry = inferCountryFromState(stateText);
    if (inferredCountry) country = inferredCountry;
  }
  education["Country / Region"] = country ? resolveCountryLabel(country) : "";
}
function normalizeWorkExperienceRecord(workExperience) {
  const company = pickFirstValue(workExperience, ["Company", "company", "companyName", "Employer", "Employer name"]);
  const position = pickFirstValue(workExperience, ["Position", "position", "title", "Title", "Job title"]);
  workExperience.Company = String(company ?? "").trim();
  workExperience.Position = String(position ?? "").trim();
  workExperience["Employer name"] = workExperience.Company;
  workExperience["Job title"] = workExperience.Position;
  const startDate = pickFirstValue(workExperience, ["Start", "start", "startDate"]);
  const parsedStart = parseYearMonth(String(startDate ?? "").trim());
  const startMonth = pickFirstValue(workExperience, ["Start Date - Month", "Start Month", "StartDateMonth", "Month", "month", "startMonth"]);
  const startYear = pickFirstValue(workExperience, ["Start Date - Year", "Start Year", "StartDateYear", "Year", "year", "startYear"]);
  if (parsedStart) {
    workExperience["Start Month"] = parsedStart.month;
    workExperience["Start Year"] = parsedStart.year;
  } else {
    workExperience["Start Month"] = normalizeMonthName(startMonth);
    workExperience["Start Year"] = String(workExperience["Start Year"] ?? startYear ?? "").trim();
  }
  const isCurrentValue = workExperience.isCurrent ?? workExperience.is_current;
  const hasIsCurrent = isCurrentValue != null && String(isCurrentValue).trim() !== "";
  const isCurrentFlag = isCurrentValue === true || String(isCurrentValue ?? "").toLowerCase() === "yes" || String(isCurrentValue ?? "").toLowerCase() === "true";
  const currentJobValue = pickFirstValue(workExperience, ["This is your current job", "currentJob", "current_job"]);
  const isCurrentJobTrue = currentJobValue === true || String(currentJobValue ?? "").toLowerCase() === "yes" || String(currentJobValue ?? "").toLowerCase() === "true";
  const isCurrentJobFalse = String(currentJobValue ?? "") === "0" || String(currentJobValue ?? "").toLowerCase() === "false";
  const isCurrentJob = hasIsCurrent ? isCurrentFlag : !isCurrentJobFalse && isCurrentJobTrue;
  workExperience["This is your current job"] = isCurrentJob;
  workExperience.isCurrent = isCurrentJob;
  workExperience.is_current = isCurrentJob;
  workExperience.currentJob = isCurrentJob;
  workExperience.current_job = isCurrentJob;
  if (isCurrentJob) {
    workExperience["End Month"] = "";
    workExperience["End Year"] = "";
  } else {
    const endDate = pickFirstValue(workExperience, ["End", "end", "endDate"]);
    const parsedEnd = parseYearMonth(String(endDate ?? "").trim());
    const endMonth = pickFirstValue(workExperience, ["End Date - Month", "End Month", "EndDateMonth", "endMonth"]);
    const endYear = pickFirstValue(workExperience, ["End Date - Year", "End Year", "EndDateYear", "endYear"]);
    if (parsedEnd) {
      workExperience["End Month"] = parsedEnd.month;
      workExperience["End Year"] = parsedEnd.year;
    } else {
      workExperience["End Month"] = normalizeMonthName(endMonth);
      workExperience["End Year"] = String(endYear ?? "").trim();
    }
  }
  const countryValue = pickFirstValue(workExperience, ["Country / Region", "Country", "country", "CountryRegion", "country_region"]);
  const city = pickFirstValue(workExperience, ["City", "city"]);
  const stateValue = pickFirstValue(workExperience, ["State", "state", "State / province"]);
  const countryText = String(countryValue ?? "").trim();
  const stateText = String(stateValue ?? "").trim();
  let country = /^\d+$/.test(countryText) ? "" : countryText;
  if (!country && stateText) {
    const inferredCountry = inferCountryFromState(stateText);
    if (inferredCountry) country = inferredCountry;
  }
  workExperience["Country / Region"] = country ? resolveCountryLabel(country) : "";
  workExperience.City = String(city ?? "").trim();
  workExperience.State = stateText;
  workExperience["State / province"] = stateText;
}
function normalizeEducationAndWorkRecords(answer) {
  if (Array.isArray(answer.education)) answer.education.forEach(education => {
    if (education && typeof education === "object") normalizeEducationRecord(education);
  });
  if (Array.isArray(answer.workExperience)) answer.workExperience.forEach(workExperience => {
    if (workExperience && typeof workExperience === "object") normalizeWorkExperienceRecord(workExperience);
  });
}
function isSameAsPersonName(value, firstName, lastName) {
  if (!value || !value.trim()) return false;
  const trimmedValue = value.trim();
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const reversedFullName = [lastName, firstName].filter(Boolean).join(" ");
  return trimmedValue === firstName || trimmedValue === lastName || trimmedValue === fullName || trimmedValue === reversedFullName;
}
function pickSchoolName(education, firstName, lastName) {
  for (const key of SCHOOL_KEYS) {
    const rawValue = education?.[key];
    if (rawValue == null) continue;
    const firstValue = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    const schoolName = String(firstValue ?? "").trim();
    if (schoolName && !isSameAsPersonName(schoolName, firstName, lastName)) return schoolName;
  }
  return "";
}
function pickEmployerName(workExperience, firstName, lastName) {
  for (const key of EMPLOYER_KEYS) {
    const rawValue = workExperience?.[key];
    if (rawValue == null) continue;
    const firstValue = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    const employerName = String(firstValue ?? "").trim();
    if (employerName && !isSameAsPersonName(employerName, firstName, lastName)) return employerName;
  }
  return "";
}
function toTrimmedString(value) {
  return value == null ? "" : Array.isArray(value) ? String(value[0] ?? "").trim() : String(value).trim();
}
function looksLikeDegree(text) {
  if (!text || !text.trim()) return false;
  const normalizedText = text.trim().toLowerCase();
  return DEGREE_KEYWORDS.some(keyword => normalizedText === keyword || normalizedText.startsWith(keyword + " ") || normalizedText.includes(" " + keyword));
}
function normalizeDegreeStatus(regular, answer) {
  const degreeStatus = toTrimmedString(regular["Degree Status"]);
  const isValidDegreeStatus = DEGREE_STATUS_OPTIONS.some(option => option.toLowerCase() === degreeStatus.toLowerCase());
  if (!isValidDegreeStatus) {
    if (Array.isArray(answer.education) && answer.education.length > 0) {
      const firstEducation = answer.education[0];
      const educationStatus = toTrimmedString(firstEducation?.DegreeStatus ?? firstEducation?.["Degree Status"] ?? firstEducation?.status ?? firstEducation?.Status);
      if (DEGREE_STATUS_OPTIONS.some(option => option.toLowerCase() === educationStatus.toLowerCase())) {
        regular["Degree Status"] = educationStatus;
        return;
      }
    }
    if (degreeStatus && looksLikeDegree(degreeStatus)) {
      const degree = toTrimmedString(regular.Degree);
      if (!degree) regular.Degree = degreeStatus.trim();
      regular["Degree Status"] = "";
      return;
    }
    regular["Degree Status"] = "";
  }
}
function normalizeRegularAnswers(answer, autofillCountry) {
  let regular = answer?.regular;
  if (!regular || typeof regular !== "object") return;
  const firstName = String(toTrimmedString(regular["First name"])).trim();
  const lastName = String(toTrimmedString(regular["Last name"])).trim();
  const middleNameValue = pickFirstValue(regular, ["Middle name", "Middle Name", "Middle", "Middle initial", "middleName", "middle_name", "middleInitial", "middle_initial"]);
  const middleName = String(middleNameValue ?? "").trim();
  regular["Middle name"] = middleName && isSameAsPersonName(middleName, firstName, lastName) ? "" : middleName;
  const suffix = pickFirstValue(regular, ["Suffix", "suffix", "Name suffix", "nameSuffix", "name_suffix"]);
  regular.Suffix = String(suffix ?? "").trim();
  const addressValue = pickFirstValue(regular, ["Address", "address", "street", "streetAddress", "street_address", "Address Line 1", "addressLine1"]);
  const zipValue = pickFirstValue(regular, ["Zip/postal code", "Zip", "zip", "postalCode", "postal_code", "Zip code"]);
  const zipCode = String(zipValue ?? "").trim();
  regular["Zip/postal code"] = zipCode;
  let address = String(addressValue ?? "").trim();
  if (address && zipCode && address === zipCode) address = "";
  if (address && isPostalCodeLike(address)) address = "";
  regular.Address = address;
  const countryText = String(autofillCountry ?? "").trim();
  const countryLabel = countryText ? resolveCountryLabel(countryText) : "";
  for (const key of (regular["Country / Region"] = countryLabel, Object.keys(regular))) if (isCountryRegionKey(key)) regular[key] = countryLabel;
  const city = pickFirstValue(regular, ["City", "city"]);
  regular.City = String(city ?? "").trim();
  const stateValue = pickFirstValue(regular, ["State / province", "State", "state", "stateProvince", "state_province"]);
  let state = String(stateValue ?? "").trim();
  if (!state && (regular["Country / Region"] === "United States" || regular["Country / Region"] === "Canada")) {
    const preferredLocations = String(pickFirstValue(regular, ["Which locations(s) do you prefer working out of?", "Which location(s) do you prefer working out of?", "locations", "Locations", "preferred_locations", "preferredLocations"]) ?? "").trim();
    const stateFromLocation = extractStateFromLocation(preferredLocations);
    if (stateFromLocation) state = stateFromLocation;
  }
  regular["State / province"] = state;
  regular.State = state;
  if (Array.isArray(answer.education) && answer.education.length > 0) {
    const firstEducation = answer.education[0];
    const schoolName = pickSchoolName(firstEducation, firstName, lastName);
    if (schoolName) regular["School name"] = schoolName;
    if (firstEducation?.Degree) regular.Degree = firstEducation.Degree;
    if (firstEducation?.Major) regular["Major / area of study"] = firstEducation.Major;
  }
  if (Array.isArray(answer.workExperience) && answer.workExperience.length > 0) {
    const firstWorkExperience = answer.workExperience[0];
    const employerName = pickEmployerName(firstWorkExperience, firstName, lastName);
    if (employerName) regular["Employer name"] = employerName;
    if (firstWorkExperience?.Position) regular["Job title"] = firstWorkExperience.Position;
  }
  normalizeDegreeStatus(regular, answer);
  const alphabetExperienceValue = pickFirstValue(regular, ["Have you worked at Alphabet before?", "Alphabet experience", "alphabetExperience", "alphabet_experience", "workedAtAlphabet"]);
  const alphabetExperienceText = String(alphabetExperienceValue ?? "").trim().toLowerCase();
  const alphabetExperience = alphabetExperienceText === "yes" || alphabetExperienceText === "true" || alphabetExperienceText === "1" || alphabetExperienceText === "y" ? "yes" : "no";
  regular["Have you worked at Alphabet before?"] = alphabetExperience;
  if (!toTrimmedString(regular.Month) && Array.isArray(answer.education) && answer.education.length > 0) {
    const educationRecord = answer.education[0];
    const educationMonth = pickFirstValue(educationRecord, ["Month", "month", "Start Date - Month", "StartDateMonth"]);
    if (educationMonth) regular.Month = educationMonth;
  }
  const currentSchoolName = toTrimmedString(regular["School name"]);
  if (currentSchoolName && isSameAsPersonName(currentSchoolName, firstName, lastName)) regular["School name"] = "";
  const currentEmployerName = toTrimmedString(regular["Employer name"]);
  if (currentEmployerName && isSameAsPersonName(currentEmployerName, firstName, lastName)) regular["Employer name"] = "";
  let workExperiences = [];
  if (Array.isArray(answer.workExperience) && answer.workExperience.length > 0) workExperiences = answer.workExperience.filter(entry => entry && typeof entry === "object").map(entry => {
    const workExperience = {
      ...entry
    };
    const resolvedEmployerName = pickEmployerName(workExperience, firstName, lastName);
    if (resolvedEmployerName) workExperience["Employer name"] = resolvedEmployerName;
    return workExperience;
  });
  regular["Work experience"] = workExperiences;
  regular["Applying for your first job?"] = (workExperiences.length, "no");
  for (let i = 1; i <= workExperiences.length; i++) {
    const experience = workExperiences[i - 1];
    if (experience) {
      regular[`Work experience ${i} - Employer name`] = toTrimmedString(experience["Employer name"]) ?? "";
      regular[`Work experience ${i} - Job title`] = toTrimmedString(experience["Job title"]) ?? "";
    }
  }
  const skillsLabel = GOOGLE_SKILLS_LABEL;
  const skills = Array.isArray(answer.skills) ? cleanStringItems(answer.skills) : [];
  if (skills.length > 0) regular[skillsLabel] = skills;else {
    const existingSkills = regular[skillsLabel];
    if (Array.isArray(existingSkills)) regular[skillsLabel] = cleanStringItems(existingSkills);else if (typeof existingSkills === "string" && existingSkills.trim()) regular[skillsLabel] = existingSkills.trim();
  }
  const locationsValue = pickFirstValue(regular, ["locations", "Locations", "preferred_locations", "preferredLocations", ...PREFERRED_WORK_LOCATION_LABELS]);
  if (locationsValue != null && locationsValue !== "") {
    const locationsText = Array.isArray(locationsValue) ? locationsValue.map(location => String(location ?? "").trim()).filter(Boolean).join(", ") : String(locationsValue).trim();
    if (locationsText) for (const locationLabel of PREFERRED_WORK_LOCATION_LABELS) regular[locationLabel] = locationsText;
  }
  const preferredLocation = pickFirstValue(regular, ["Preferred Location", "preferredLocation", "Preferred location", "preferred_location"]);
  if (preferredLocation) regular["Preferred Location"] = String(preferredLocation).trim();
  let additionalLocations = regular["Additional location(s)"];
  if (additionalLocations == null || additionalLocations === "") {
    for (const locationKey of ADDITIONAL_LOCATION_KEYS) {
      const candidate = regular?.[locationKey];
      if (candidate != null) {
        if (Array.isArray(candidate) && candidate.length > 0) {
          additionalLocations = candidate;
          break;
        }
        if (typeof candidate === "string" && candidate.trim() !== "") {
          additionalLocations = candidate.trim();
          break;
        }
      }
    }
    if (additionalLocations != null && additionalLocations !== "") regular["Additional location(s)"] = additionalLocations;
  }
  const gender = pickFirstValue(regular, ["Gender", "gender", "genderIdentity"]);
  if (gender) regular.Gender = String(gender).trim();
  const veteranStatus = pickFirstValue(regular, ["Veteran status", "veteranStatus", "veteran_status"]);
  if (veteranStatus) regular["Veteran status"] = String(veteranStatus).trim();
  const disability = pickFirstValue(regular, ["Disability", "disability", "disabilityStatus"]);
  if (disability) regular.Disability = String(disability).trim();
  const raceEthnicGroup = regular["Race / ethnic group"];
  if (raceEthnicGroup == null || raceEthnicGroup === "") {
    const raceValue = pickFirstValue(regular, ["Race / ethnic group", "raceEthnicGroup", "race_ethnic_group", "race"]);
    if (raceValue !== "") regular["Race / ethnic group"] = Array.isArray(raceValue) ? raceValue : String(raceValue).trim();
  }
  const privacyConsent = pickFirstValue(regular, ["Privacy policy consent", "privacyPolicyConsent", "consent", "privacy_consent"]);
  if (privacyConsent !== "") regular["Privacy policy consent"] = privacyConsent;
  if (regular["Consent terms"] === undefined || regular["Consent terms"] === null || String(regular["Consent terms"] ?? "").trim() === "") regular["Consent terms"] = "true";
  let emails = [];
  if (Array.isArray(regular.Email) && regular.Email.length > 0) emails = regular.Email.map(email => String(email ?? "").trim()).filter(email => email !== "");else {
    const primaryEmail = String(pickFirstValue(regular, ["Email address", "email", "primaryEmail", "primary_email"]) ?? "").trim();
    const additionalEmailValue = pickFirstValue(regular, ["Additional email", "additional_emails", "additionalEmails", "Additional emails"]);
    let additionalEmails = [];
    if (Array.isArray(additionalEmailValue) && additionalEmailValue.length > 0) additionalEmails = additionalEmailValue.map(email => String(email ?? "").trim()).filter(email => email !== "");else if (typeof additionalEmailValue === "string" && additionalEmailValue.trim()) additionalEmails = [additionalEmailValue.trim()];else for (let i = 1; i <= 20; i++) {
      const additionalEmail = String(regular[`Additional email address ${i}`] ?? "").trim();
      if (additionalEmail !== "") additionalEmails.push(additionalEmail);
    }
    const seenEmails = new Set();
    const primaryEmailKey = primaryEmail.toLowerCase();
    for (const extraEmail of (primaryEmailKey && (emails.push(primaryEmail), seenEmails.add(primaryEmailKey)), additionalEmails)) {
      const extraEmailKey = extraEmail.toLowerCase();
      if (!seenEmails.has(extraEmailKey)) {
        seenEmails.add(extraEmailKey);
        emails.push(extraEmail);
      }
    }
  }
  const additionalEmailCount = Math.max(0, emails.length - 1);
  const isAllowedEmailKey = key => {
    const match = key.match(/^Additional email address (\d+)$/);
    return !match || parseInt(match[1], 10) <= additionalEmailCount;
  };
  const regularWithEmails: Record<string, any> = {};
  Object.keys(regular).filter(isAllowedEmailKey).forEach(key => {
    regularWithEmails[key] = regular[key];
  });
  regularWithEmails.Email = emails;
  regularWithEmails["Email address"] = emails[0] ?? "";
  for (let i = 1; i <= additionalEmailCount; i++) regularWithEmails[`Additional email address ${i}`] = emails[i];
  answer.regular = regularWithEmails;
  const phones = [];
  if (Array.isArray((regular = answer.regular).Phone) && regular.Phone.length > 0) {
    const seenPhones = new Set();
    for (const phone of regular.Phone) {
      const normalizedPhone = normalizePhoneNumber(phone) ?? (typeof phone === "string" ? phone.trim() : "");
      if (!(!normalizedPhone || seenPhones.has(normalizedPhone))) {
        seenPhones.add(normalizedPhone);
        phones.push(normalizedPhone);
      }
    }
  } else {
    const primaryPhoneValue = pickFirstValue(regular, ["Phone number", "Primary phone", "Mobile phone number", "Phone", "phone number", "Primary phone number", "phone", "primary_phone", "mobile"]);
    const additionalPhoneValue = pickFirstValue(regular, ["Additional phone", "additional_phones", "additionalPhones", "Additional phones"]);
    let additionalPhones = [];
    if (Array.isArray(additionalPhoneValue) && additionalPhoneValue.length > 0) additionalPhones = additionalPhoneValue.map(phone => String(phone ?? "").trim()).filter(phone => phone !== "");else if (typeof additionalPhoneValue === "string" && additionalPhoneValue.trim()) additionalPhones = [additionalPhoneValue.trim()];else for (let i = 1; i <= 20; i++) {
      const additionalPhone = String(regular[`Additional phone number ${i}`] ?? "").trim();
      if (additionalPhone !== "") additionalPhones.push(additionalPhone);
    }
    const normalizedPrimaryPhone = normalizePhoneNumber(primaryPhoneValue);
    if (normalizedPrimaryPhone) phones.push(normalizedPrimaryPhone);
    const seenPhoneNumbers = new Set();
    for (const extraPhone of (normalizedPrimaryPhone && seenPhoneNumbers.add(normalizedPrimaryPhone), additionalPhones)) {
      const normalizedExtraPhone = normalizePhoneNumber(extraPhone);
      if (!(!normalizedExtraPhone || seenPhoneNumbers.has(normalizedExtraPhone))) {
        seenPhoneNumbers.add(normalizedExtraPhone);
        phones.push(normalizedExtraPhone);
      }
    }
  }
  const primaryPhone = phones[0] ?? "";
  const additionalPhoneCount = Math.max(0, phones.length - 1);
  const isAllowedPhoneKey = key => {
    const match = key.match(/^Additional phone number (\d+)$/);
    return !match || parseInt(match[1], 10) <= additionalPhoneCount;
  };
  const regularWithPhones: Record<string, any> = {};
  Object.keys(regular).filter(isAllowedPhoneKey).forEach(key => {
    regularWithPhones[key] = regular[key];
  });
  regularWithPhones.Phone = phones;
  regularWithPhones["Primary phone"] = primaryPhone;
  regularWithPhones["Phone number"] = primaryPhone;
  for (let i = 1; i <= additionalPhoneCount; i++) regularWithPhones[`Additional phone number ${i}`] = phones[i];
  answer.regular = regularWithPhones;
}
function normalizePhoneNumber(phone) {
  let phoneText;
  if (phone == null) return null;
  if (Array.isArray(phone) && phone.length > 0) phoneText = String(phone[0] ?? "").trim();else {
    if (typeof phone !== "string") return null;
    phoneText = phone.trim();
  }
  if (!phoneText) return null;
  const digits = phoneText.replace(/\D/g, "");
  if (!digits.length) return null;
  const hasPlusPrefix = phoneText.includes("+");
  if (hasPlusPrefix) {
    const sortedPrefixes = [...PHONE_COUNTRY_PREFIXES].sort((left, right) => right.prefix.length - left.prefix.length);
    for (const {
      prefix,
      minTotal
    } of sortedPrefixes) if (digits.length >= minTotal && digits.startsWith(prefix)) {
      const nationalNumber = digits.slice(prefix.length);
      if (nationalNumber.length >= 6 && nationalNumber.length <= 15) return nationalNumber;
    }
  }
  return digits;
}
export function formatAnswer(answer, options = {}) {
  if (!answer) return answer;
  try {
    const {
      coverLetter,
      autofillCountry
    } = (options as any);
    const answerWithCoverLetter = applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover letter", "Cover Letter"]);
    const coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
    if (!((answer = answerWithCoverLetter).regular && typeof answer.regular === "object")) answer.regular = {};
    const regular = {
      ...answer.regular
    };
    for (const key of (!coverLetterText || regular["Cover letter"] || regular["Cover Letter"] || (regular["Cover letter"] = coverLetterText), Object.keys(regular))) {
      const value = regular[key];
      if (value != null && typeof value === "string") regular[key] = value.trim();
    }
    for (const phoneKey of PHONE_FIELD_KEYS) {
      const phoneValue = regular[phoneKey];
      const normalizedPhone = normalizePhoneNumber(phoneValue);
      if (normalizedPhone !== null) {
        regular[phoneKey] = normalizedPhone;
        break;
      }
    }
    normalizeEducationAndWorkRecords(answer);
    answer.regular = regular;
    normalizeRegularAnswers(answer, autofillCountry);
    return answer;
  } catch (error) {
    return answer;
  }
}
