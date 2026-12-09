import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { isEmptyValue } from "../../utils/lang";
import { MONTH_NAME_TO_NUMBER } from "../../constants/sites/shared";
import { COUNTRY_FIELD_LABELS, POSTAL_CODE_FIELD_LABEL, POSTAL_CODE_FIELD_LABELS, PERSONAL_WEBSITE_KEYS, SECTION_KEYS } from "../../constants/sites/smartrecruiters";
function matchesSocialKey(key, platform) {
  return [platform, `${platform}url`, `${platform}profile`, `${platform}profileurl`, `${platform}link`, `${platform}profilelink`].includes(key);
}
const SOCIAL_PROFILE_FIELDS = [{
  hosts: ["facebook.com", "fb.com"],
  matches: key => matchesSocialKey(key, "facebook")
}, {
  hosts: ["linkedin.com"],
  matches: key => matchesSocialKey(key, "linkedin")
}, {
  hosts: ["github.com"],
  matches: key => matchesSocialKey(key, "github")
}, {
  hosts: ["twitter.com", "x.com"],
  matches: key => matchesSocialKey(key, "twitter") || matchesSocialKey(key, "x") || key === "xfkatwitter"
}];
export function formatAnswer(answer, rules = []) {
  const dateKeys = ["From", "To", "Start", "End"];
  for (const sectionKey of SECTION_KEYS) {
    const entries = answer[sectionKey];
    if (entries && Array.isArray(entries)) for (const entry of entries) {
      for (const dateKey of (applyCurrentFlag(entry, sectionKey), dateKeys)) if (entry[dateKey]) entry[dateKey] = normalizeSmartRecruitersDate(entry[dateKey]);
      if (entry.Description) entry.Description = normalizeDescriptionSeparators(entry.Description);
    }
  }
  fillCountryAnswers(answer);
  fillPostalCodeAnswers(answer);
  sanitizeSocialUrlAnswers(answer);
  applyPrivacyNoticeConsent(answer, rules);
  return answer;
}
function isPrivacyNoticeConsentRule(rule) {
  return rule.type === FIELD_TYPE.CHECKBOX && rule.required === true && rule.$checkboxs?.length === 1 && /privacy\s+notice/i.test(rule.label);
}
function applyPrivacyNoticeConsent(answer, rules) {
  const consentRules = rules.filter(isPrivacyNoticeConsentRule);
  if (consentRules.length !== 0) {
    answer.regular = {
      ...(answer.regular || {}),
      ...Object.fromEntries(consentRules.map(rule => [rule.label, ["Yes"]]))
    };
    console.info("[SmartRecruiters][Consent] auto-selected-policy-notice", {
      policyNoticeCount: consentRules.length
    });
  }
}
export function normalizeSmartRecruitersDate(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "present") return "";
  const monthYearMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthYearMatch) {
    const monthNumber = MONTH_NAME_TO_NUMBER[monthYearMatch[1].toLowerCase()];
    return monthNumber ? `${monthYearMatch[2]}-${monthNumber}-01` : trimmed;
  }
  const yearMonthMatch = trimmed.match(/^(\d{4})[-/\s]+([A-Za-z]+)$/);
  if (yearMonthMatch) {
    const yearFirstMonthNumber = MONTH_NAME_TO_NUMBER[yearMonthMatch[2].toLowerCase()];
    return yearFirstMonthNumber ? `${yearMonthMatch[1]}-${yearFirstMonthNumber}-01` : trimmed;
  }
  const normalized = trimmed.replace(/\//g, "-").replace(/\./g, "-");
  const parts = normalized.split("-");
  if (parts.length === 1 && /^\d{4}$/.test(parts[0])) return `${parts[0]}-01-01`;
  if (parts.length === 2 && /^\d{4}$/.test(parts[0])) return `${parts[0]}-${parts[1].padStart(2, "0")}-01`;
  if (parts.length === 3 && /^\d{4}$/.test(parts[0])) {
    const month = parts[1].padStart(2, "0");
    const day = parts[2].padStart(2, "0");
    return `${parts[0]}-${month}-${day}`;
  }
  return trimmed;
}
export function normalizeSmartRecruitersDateRecordForRule(record, fieldKey) {
  if (fieldKey !== "From" && fieldKey !== "To") return record;
  const fallbackKey = fieldKey === "From" ? "Start" : "End";
  const rawDate = record[fieldKey] || record[fallbackKey];
  const normalizedDate = normalizeSmartRecruitersDate(rawDate);
  return normalizedDate ? {
    ...record,
    [fieldKey]: normalizedDate
  } : record;
}
function applyCurrentFlag(entry, sectionKey) {
  const currentKey = sectionKey === "workExperience" ? "I currently work here" : "I currently attend";
  const isCurrent = entry.isCurrent === true || String(entry[currentKey] || "").toLowerCase() === "yes" || String(entry.To || entry.End || "").toLowerCase() === "present";
  if (isCurrent) {
    entry[currentKey] = "Yes";
    if (String(entry.To || "").toLowerCase() === "present") entry.To = "";
    if (String(entry.End || "").toLowerCase() === "present") entry.End = "";
  }
}
function fillCountryAnswers(answer) {
  answer.regular = answer.regular || {};
  const country = getProfileCountry(answer);
  if (!country) return;
  let hasCountryField = false;
  for (const label of Object.keys(answer.regular)) if (isCountryLabel(label)) {
    hasCountryField = true;
    if (isEmptyValue(answer.regular[label])) answer.regular[label] = country;
  }
  if (!hasCountryField && isEmptyValue(answer.regular.Country)) answer.regular.Country = country;
}
function getProfileCountry(answer) {
  for (const country of [answer.profileData?.country, answer.profile_data?.country, answer.country]) if (typeof country === "string" && country.trim()) return country.trim();
  return "";
}
function isCountryLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label);
  return COUNTRY_FIELD_LABELS.some(countryLabel => normalizeFieldLabel(countryLabel) === normalizedLabel);
}
function fillPostalCodeAnswers(answer) {
  answer.regular = answer.regular || {};
  const postalCode = getPostalCode(answer);
  if (postalCode) {
    for (const label of Object.keys(answer.regular)) if (isPostalCodeLabel(label) && isEmptyValue(answer.regular[label])) answer.regular[label] = postalCode;
    if (isEmptyValue(answer.regular[POSTAL_CODE_FIELD_LABEL])) answer.regular[POSTAL_CODE_FIELD_LABEL] = postalCode;
  }
}
function getPostalCode(answer) {
  const regularPostalCode = findValueByLabels(answer.regular, POSTAL_CODE_FIELD_LABELS);
  return regularPostalCode || getProfilePostalCode(answer);
}
function getProfilePostalCode(answer) {
  const profileData = answer.profileData || {};
  const profileDataSnake = answer.profile_data || {};
  const sources = [profileData, profileDataSnake, profileData.location, profileDataSnake.location, profileData.personalInfo, profileDataSnake.personalInfo, profileData.personalInfo?.location, profileDataSnake.personalInfo?.location, answer];
  for (const source of sources) {
    const postalCode = findValueByLabels(source, POSTAL_CODE_FIELD_LABELS);
    if (postalCode) return postalCode;
  }
  return "";
}
function findValueByLabels(record, labels) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return "";
  const normalizedLabels = new Set(labels.map(label => normalizeFieldLabel(label)));
  for (const [key, value] of Object.entries(record)) if (!(!normalizedLabels.has(normalizeFieldLabel(key)) || isEmptyValue(value))) {
    if (Array.isArray(value)) {
      const firstValue = value.find(item => !isEmptyValue(item));
      return String(firstValue ?? "").trim();
    }
    return String(value).trim();
  }
  return "";
}
function getFirstStringValue(value) {
  if (Array.isArray(value)) {
    const firstValue = value.find(item => !isEmptyValue(item));
    return firstValue === undefined ? "" : String(firstValue).trim();
  }
  return isEmptyValue(value) ? "" : String(value).trim();
}
function compactLabelKey(label) {
  return normalizeFieldLabel(label, {
    loose: true
  }).replace(/\s/g, "");
}
function getUrlHostname(url) {
  const trimmed = url.trim();
  if (!trimmed) return "";
  const absoluteUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : trimmed.includes(".") ? `https://${trimmed}` : "";
  if (!absoluteUrl) return "";
  try {
    const parsedUrl = new URL(absoluteUrl);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") return "";
    const hostname = parsedUrl.hostname.replace(/^www\./, "").toLowerCase();
    return hostname.includes(".") || hostname === "localhost" ? hostname : "";
  } catch {
    return "";
  }
}
function isHostOrSubdomain(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}
function isPersonalWebsiteKey(key) {
  return PERSONAL_WEBSITE_KEYS.includes(key);
}
function sanitizeSocialUrlAnswer(label, value) {
  const labelKey = compactLabelKey(label);
  const url = getFirstStringValue(value);
  if (!url) return value;
  const socialField = SOCIAL_PROFILE_FIELDS.find(field => field.matches(labelKey));
  if (!socialField && !isPersonalWebsiteKey(labelKey)) return value;
  const hostname = getUrlHostname(url);
  return hostname && (!socialField || socialField.hosts.some(host => isHostOrSubdomain(hostname, host))) ? url : "";
}
function sanitizeSocialUrlAnswers(answer) {
  for (const label of (answer.regular = answer.regular || {}, Object.keys(answer.regular))) answer.regular[label] = sanitizeSocialUrlAnswer(label, answer.regular[label]);
}
function isPostalCodeLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label);
  return POSTAL_CODE_FIELD_LABELS.some(postalLabel => normalizeFieldLabel(postalLabel) === normalizedLabel);
}
const normalizeDescriptionSeparators = text => text.replace(/\uff1b/g, ",").replace(/;/g, ","); // \uff1b = full-width ;
