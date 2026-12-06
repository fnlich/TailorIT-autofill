var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "normalizeSmartRecruitersDate",
    () => normalizeSmartRecruitersDate
  ),
  parcelHelpers.export(
    exports,
    "normalizeSmartRecruitersDateRecordForRule",
    () => normalizeSmartRecruitersDateRecordForRule
  );
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _lang = require("~utils/lang");
let COUNTRY_FIELD_LABELS = ["Country", "Country/Region", "Country or Region", "Country of residence", "Residence Country"],
  POSTAL_CODE_FIELD_LABEL = "Postal code / zip code",
  POSTAL_CODE_FIELD_LABELS = [
    POSTAL_CODE_FIELD_LABEL, "Postal Code", "Postal code", "Zip Code", "ZIP Code", "Zip code", "Zip",
    "ZIP", "Zip/Postal Code", "Zip/postal code", "Postal / Zip Code", "postalCode", "postal_code",
    "zipCode", "zip_code", "zipcode"
  ];
function matchesSocialKey(key, platform) {
  return [
    platform,
    `${platform}url`,
    `${platform}profile`,
    `${platform}profileurl`,
    `${platform}link`,
    `${platform}profilelink`
  ].includes(key)
}
let SOCIAL_PROFILE_FIELDS = [
    {
      hosts: ["facebook.com", "fb.com"],
      matches: key => matchesSocialKey(key, "facebook")
    },
    { hosts: ["linkedin.com"], matches: key => matchesSocialKey(key, "linkedin") },
    { hosts: ["github.com"], matches: key => matchesSocialKey(key, "github") },
    {
      hosts: ["twitter.com", "x.com"],
      matches: key => matchesSocialKey(key, "twitter") || matchesSocialKey(key, "x") || "xfkatwitter" === key
    }
  ],
  PERSONAL_WEBSITE_KEYS = [
    "website", "websiteurl", "personalwebsite", "personalwebsiteurl", "personalsite",
    "personalsiteurl", "portfolio", "portfoliourl"
  ],
  MONTH_NUMBERS = {
    jan: "01",
    january: "01",
    feb: "02",
    february: "02",
    mar: "03",
    march: "03",
    apr: "04",
    april: "04",
    may: "05",
    jun: "06",
    june: "06",
    jul: "07",
    july: "07",
    aug: "08",
    august: "08",
    sep: "09",
    sept: "09",
    september: "09",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12"
  };
function formatAnswer(answer, rules = []) {
  let dateKeys = ["From", "To", "Start", "End"],
    sectionKeys = ["workExperience", "education"];
  for (let sectionKey of sectionKeys) {
    let entries = answer[sectionKey];
    if (entries && Array.isArray(entries))
      for (let entry of entries) {
        for (let dateKey of (applyCurrentFlag(entry, sectionKey), dateKeys))
          entry[dateKey] && (entry[dateKey] = normalizeSmartRecruitersDate(entry[dateKey]));
        entry.Description && (entry.Description = normalizeDescriptionSeparators(entry.Description))
      }
  }
  return fillCountryAnswers(answer),
    fillPostalCodeAnswers(answer),
    sanitizeSocialUrlAnswers(answer),
    applyPrivacyNoticeConsent(answer, rules),
    answer
}
function isPrivacyNoticeConsentRule(rule) {
  return rule.type === _enums.FIELD_TYPE.CHECKBOX
    && true === rule.required
    && rule.$checkboxs?.length === 1
    && /privacy\s+notice/i.test(rule.label)
}
function applyPrivacyNoticeConsent(answer, rules) {
  let consentRules = rules.filter(isPrivacyNoticeConsentRule);
  0 !== consentRules.length
    && (answer.regular = {
      ...answer.regular || {},
      ...Object.fromEntries(consentRules.map(rule => [rule.label, ["Yes"]]))
    },
      console.info(
        "[SmartRecruiters][Consent] auto-selected-policy-notice",
        { policyNoticeCount: consentRules.length }
      ))
}
function normalizeSmartRecruitersDate(value) {
  if ("string" != typeof value) return "";
  let trimmed = value.trim();
  if (!trimmed || "present" === trimmed.toLowerCase()) return "";
  let monthYearMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthYearMatch) {
    let monthNumber = MONTH_NUMBERS[monthYearMatch[1].toLowerCase()];
    return monthNumber ? `${monthYearMatch[2]}-${monthNumber}-01` : trimmed
  }
  let yearMonthMatch = trimmed.match(/^(\d{4})[-/\s]+([A-Za-z]+)$/);
  if (yearMonthMatch) {
    let yearFirstMonthNumber = MONTH_NUMBERS[yearMonthMatch[2].toLowerCase()];
    return yearFirstMonthNumber ? `${yearMonthMatch[1]}-${yearFirstMonthNumber}-01` : trimmed
  }
  let normalized = trimmed.replace(/\//g, "-").replace(/\./g, "-"),
    parts = normalized.split("-");
  if (1 === parts.length && /^\d{4}$/.test(parts[0])) return`${parts[0]}-01-01`;
  if (2 === parts.length && /^\d{4}$/.test(parts[0])) return`${parts[0]}-${parts[1].padStart(2, "0")}-01`;
  if (3 === parts.length && /^\d{4}$/.test(parts[0])) {
    let month = parts[1].padStart(2, "0"),
      day = parts[2].padStart(2, "0");
    return`${parts[0]}-${month}-${day}`
  }
  return trimmed
}
function normalizeSmartRecruitersDateRecordForRule(record, fieldKey) {
  if ("From" !== fieldKey && "To" !== fieldKey) return record;
  let fallbackKey = "From" === fieldKey ? "Start" : "End",
    rawDate = record[fieldKey] || record[fallbackKey],
    normalizedDate = normalizeSmartRecruitersDate(rawDate);
  return normalizedDate ? { ...record, [fieldKey]: normalizedDate } : record
}
function applyCurrentFlag(entry, sectionKey) {
  let currentKey = "workExperience" === sectionKey ? "I currently work here" : "I currently attend",
    isCurrent = true === entry.isCurrent
      || "yes" === String(entry[currentKey] || "").toLowerCase()
      || "present" === String(entry.To || entry.End || "").toLowerCase();
  isCurrent
    && (entry[currentKey] = "Yes",
      "present" === String(entry.To || "").toLowerCase() && (entry.To = ""),
      "present" === String(entry.End || "").toLowerCase() && (entry.End = ""))
}
function fillCountryAnswers(answer) {
  answer.regular = answer.regular || {};
  let country = getProfileCountry(answer);
  if (!country) return;
  let hasCountryField = false;
  for (let label of Object.keys(answer.regular))
    isCountryLabel(label)
      && (hasCountryField = true,
        (0, _lang.isEmptyValue)(answer.regular[label]) && (answer.regular[label] = country));
  !hasCountryField && (0, _lang.isEmptyValue)(answer.regular.Country) && (answer.regular.Country = country)
}
function getProfileCountry(answer) {
  for (let country of [answer.profileData?.country, answer.profile_data?.country, answer.country])
    if ("string" == typeof country && country.trim()) return country.trim();
  return ""
}
function isCountryLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  return COUNTRY_FIELD_LABELS.some(countryLabel => (0, _fieldLabel.normalizeFieldLabel)(countryLabel) === normalizedLabel)
}
function fillPostalCodeAnswers(answer) {
  answer.regular = answer.regular || {};
  let postalCode = getPostalCode(answer);
  if (postalCode) {
    for (let label of Object.keys(answer.regular))
      isPostalCodeLabel(label) && (0, _lang.isEmptyValue)(answer.regular[label]) && (answer.regular[label] = postalCode);
    (0, _lang.isEmptyValue)(answer.regular[POSTAL_CODE_FIELD_LABEL])
      && (answer.regular[POSTAL_CODE_FIELD_LABEL] = postalCode)
  }
}
function getPostalCode(answer) {
  let regularPostalCode = findValueByLabels(answer.regular, POSTAL_CODE_FIELD_LABELS);
  return regularPostalCode || getProfilePostalCode(answer)
}
function getProfilePostalCode(answer) {
  let profileData = answer.profileData || {},
    profileDataSnake = answer.profile_data || {},
    sources = [
      profileData,
      profileDataSnake,
      profileData.location,
      profileDataSnake.location,
      profileData.personalInfo,
      profileDataSnake.personalInfo,
      profileData.personalInfo?.location,
      profileDataSnake.personalInfo?.location,
      answer
    ];
  for (let source of sources) {
    let postalCode = findValueByLabels(source, POSTAL_CODE_FIELD_LABELS);
    if (postalCode) return postalCode
  }
  return ""
}
function findValueByLabels(record, labels) {
  if (!record || "object" != typeof record || Array.isArray(record)) return "";
  let normalizedLabels = new Set(labels.map(label => (0, _fieldLabel.normalizeFieldLabel)(label)));
  for (let[key, value]of Object.entries(record))
    if (!(!normalizedLabels.has((0, _fieldLabel.normalizeFieldLabel)(key)) || (0, _lang.isEmptyValue)(value))) {
      if (Array.isArray(value)) {
        let firstValue = value.find(item => !(0, _lang.isEmptyValue)(item));
        return String(firstValue ?? "").trim()
      }
      return String(value).trim()
    }
  return ""
}
function getFirstStringValue(value) {
  if (Array.isArray(value)) {
    let firstValue = value.find(item => !(0, _lang.isEmptyValue)(item));
    return undefined === firstValue ? "" : String(firstValue).trim()
  }
  return (0, _lang.isEmptyValue)(value) ? "" : String(value).trim()
}
function compactLabelKey(label) {
  return (0, _fieldLabel.normalizeFieldLabel)(label, { loose: true }).replace(/\s/g, "")
}
function getUrlHostname(url) {
  let trimmed = url.trim();
  if (!trimmed) return "";
  let absoluteUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : trimmed.includes(".") ? `https://${trimmed}` : "";
  if (!absoluteUrl) return "";
  try {
    let parsedUrl = new URL(absoluteUrl);
    if ("http:" !== parsedUrl.protocol && "https:" !== parsedUrl.protocol) return "";
    let hostname = parsedUrl.hostname.replace(/^www\./, "").toLowerCase();
    return hostname.includes(".") || "localhost" === hostname ? hostname : ""
  } catch {
    return ""
  }
}
function isHostOrSubdomain(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`)
}
function isPersonalWebsiteKey(key) {
  return PERSONAL_WEBSITE_KEYS.includes(key)
}
function sanitizeSocialUrlAnswer(label, value) {
  let labelKey = compactLabelKey(label),
    url = getFirstStringValue(value);
  if (!url) return value;
  let socialField = SOCIAL_PROFILE_FIELDS.find(field => field.matches(labelKey));
  if (!socialField && !isPersonalWebsiteKey(labelKey)) return value;
  let hostname = getUrlHostname(url);
  return hostname && (!socialField || socialField.hosts.some(host => isHostOrSubdomain(hostname, host))) ? url : ""
}
function sanitizeSocialUrlAnswers(answer) {
  for (let label of (answer.regular = answer.regular || {},
    Object.keys(answer.regular)))
    answer.regular[label] = sanitizeSocialUrlAnswer(label, answer.regular[label])
}
function isPostalCodeLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  return POSTAL_CODE_FIELD_LABELS.some(postalLabel => (0, _fieldLabel.normalizeFieldLabel)(postalLabel) === normalizedLabel)
}
let normalizeDescriptionSeparators = text => text.replace(/\uff1b/g, ",").replace(/;/g, ",")  // \uff1b = full-width ;
