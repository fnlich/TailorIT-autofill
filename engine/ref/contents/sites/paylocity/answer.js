// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _date = require("./date"),
  _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code");
let CANADIAN_PROVINCE_CODES = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "ON", "PE", "QC", "SK", "NT", "NU", "YT"]),
  CANADIAN_PROVINCE_BY_NAME = Object.fromEntries(Object
    .entries(_constants.STATE_MAP)
    .filter(([code]) => CANADIAN_PROVINCE_CODES.has(code))
    .map(([code, provinceName]) => [normalizeName(provinceName), code]));
function normalizeName(text) {
  return text.replace(/[^a-zA-Z0-9]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function isCanadaCountry(country) {
  if ("string" != typeof country) return false;
  let normalizedCountry = country.trim().toLowerCase();
  return "ca" === normalizedCountry || normalizedCountry.includes("canada")
}
function getAnswerCountry(answer) {
  let regular = answer.regular || {},
    candidates = [
      answer.profileData?.location?.country,
      answer.profile_data?.location?.country,
      answer.profileData?.country,
      answer.profile_data?.country,
      answer.country,
      regular.Country,
      regular["Country / Territory"],
      regular["Country/Territory"],
      regular["Country / Region"],
      regular["Country or Region"]
    ];
  return String(candidates.find(candidate => "string" == typeof candidate && candidate.trim()) || "")
}
function toCanadianProvinceCode(value) {
  if ("string" != typeof value) return value;
  let trimmedValue = value.trim();
  if (!trimmedValue) return value;
  let upperValue = trimmedValue.toUpperCase();
  return CANADIAN_PROVINCE_CODES.has(upperValue)
    ? upperValue
    : CANADIAN_PROVINCE_BY_NAME[normalizeName(trimmedValue)] || value
}
CANADIAN_PROVINCE_BY_NAME[normalizeName("British Colombia")] = "BC";
let HOW_DID_YOU_HEAR_PATTERN = /how\s+did\s+you\s+hear/i;
function getDegreeVariants(degree) {
  if ("string" != typeof degree) return [];
  let trimmedDegree = degree.trim();
  if (!trimmedDegree) return [];
  let simplifiedDegree = trimmedDegree.replace(/['\u2019]s\b/g, "").replace(/\s*degree\s*$/i, "").trim();
  return simplifiedDegree && simplifiedDegree.toLowerCase() !== trimmedDegree.toLowerCase()
    ? [trimmedDegree, simplifiedDegree]
    : [trimmedDegree]
}
function hasValue(record, key) {
  let value = record[key];
  return null != value && "" !== value
}
function isNonEmptyAnswer(value) {
  return "string" == typeof value
    ? "" !== value.trim()
    : !!Array.isArray(value) && value.some(item => "string" == typeof item && "" !== item.trim())
}
let PHONE_COUNTRY_CODE_LABELS = new Set((0, _phoneCountryCode.PHONE_COUNTRY_CODE_ANSWER_LABELS).map(_phoneCountryCode.normalizePhoneCountryText));
function isPhoneCountryCodeLabel(label) {
  return PHONE_COUNTRY_CODE_LABELS.has((0, _phoneCountryCode.normalizePhoneCountryText)(label))
}
function isPhoneLabel(label) {
  let normalizedLabel = label.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[^a-z]+/gi, " ").trim().toLowerCase();
  return /^(?:(?:home|work|business|office|contact|primary|secondary|alternate|employer|company|school|emergency contact) )?(?:phone|telephone|mobile|cell)(?: phone)?(?: number)?$/.test(normalizedLabel)
}
function isNationalPhoneLabel(label) {
  let normalizedLabel = label.replace(/([a-z])([A-Z])/g, "$1 $2").trim().replace(/\s+/g, " ").toLowerCase();
  return "mobile number" === normalizedLabel || "home phone number" === normalizedLabel
}
function stripUsCountryCode(value) {
  if ("string" == typeof value) {
    let withoutParens = value.replace(/[()\uff08\uff09]/g, ""),  // \uff08 = full-width (, \uff09 = full-width )
      hasParenthesizedCode = /^\s*[(\uff08]\s*\+1\d+\s*[)\uff09]/.test(value),  // \uff08 = full-width (, \uff09 = full-width )
      match = withoutParens.match(/^(\s*)\+1[\s.-]*([2-9][\d\s.-]*)$/);
    return !hasParenthesizedCode && match && 10 === match[2].replace(/\D/g, "").length ? match[1] + match[2] : withoutParens
  }
  return Array.isArray(value) ? value.map(stripUsCountryCode) : value
}
function resolvePhoneValue(value, countryCode, country) {
  return "string" == typeof value
    ? (0, _phoneCountryCode.resolvePhoneFieldValue)(value, countryCode, country)
    : Array.isArray(value)
      ? value.map(item => "string" == typeof item ? (0, _phoneCountryCode.resolvePhoneFieldValue)(item, countryCode, country) : item)
      : value
}
function formatDateValue(value, format = "MM/DD/YYYY") {
  if (!value) return null;
  if ("string" == typeof value) {
    let trimmedValue = value.trim(),
      nonDatePattern = /^(immediately|asap|now|flexible|negotiable|tbd|to be determined|n\/a|na|not applicable)$/i;
    if (nonDatePattern.test(trimmedValue))
      return console.warn(`[formatAnswer] date field contains a non-date value: "${trimmedValue}", skipping` /*zh*/),
        null;
    if (trimmedValue.length < 6 || trimmedValue.length > 30)
      return console.warn(`[formatAnswer] abnormal date string length: "${trimmedValue}", skipping` /*zh*/),
        null
  }
  let isoDate = (0, _date.formatPaylocityDateValue)(value, "YYYY-MM-DD"),
    date = isoDate ? (0, _dayjsDefault.default)(isoDate) : null;
  if (!date?.isValid())
    return console.warn(`[formatAnswer] invalid date value: "${value}", skipping` /*zh*/),
      null;
  let year = date.year();
  return year < 1900 || year > 2100
    ? (console.warn(`[formatAnswer] date year out of range (${year}): "${value}", skipping` /*zh*/),
      null)
    : date.format(format)
}
function formatAnswer(answer) {
  if (answer.regular) {
    let isCanada = isCanadaCountry(getAnswerCountry(answer)),
      hasSourceAnswer = Object.entries(answer.regular)
        .some(([key, value]) => HOW_DID_YOU_HEAR_PATTERN.test(key) && isNonEmptyAnswer(value));
    for (let key of (hasSourceAnswer
      || (answer.regular["How Did You Hear About Us?"] = _constants.SOURCE_VALUES,
        answer.regular["How did you hear about us?"] = _constants.SOURCE_VALUES),
      Object.keys(answer.regular)))
      /skill/i.test(key) && delete answer.regular[key];
    if (isCanada)
      for (let key of Object.keys(answer.regular))
        /^administrative\s+area$/i.test(key.trim()) && (answer.regular[key] = toCanadianProvinceCode(answer.regular[key]));
    let phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer),
      country = getAnswerCountry(answer);
    for (let[label, value]of Object.entries(answer.regular))
      if (isPhoneLabel(label) && !isPhoneCountryCodeLabel(label)) {
        if (isNationalPhoneLabel(label)) {
          answer.regular[label] = stripUsCountryCode(value);
          continue
        }
        answer.regular[label] = resolvePhoneValue(value, phoneCountryCode, country)
      }
    let availableToStartKeys = ["Available to Start", "available to start", "Date Available to Start", "dateAvailableToStart"];
    for (let key of availableToStartKeys)
      if (answer.regular[key]) {
        let formattedDate = formatDateValue(answer.regular[key]);
        formattedDate
          ? answer.regular[key] = formattedDate
          : (console.warn(`[formatAnswer] "${key}" value is invalid, removed: ${answer.regular[key]}` /*zh*/),
            delete answer.regular[key])
      }
  }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      let experienceCountry = "string" == typeof experience?.Country ? experience.Country : undefined;
      for (let[key, value]of Object.entries(experience ?? {}))
        isPhoneLabel(key) && (experience[key] = resolvePhoneValue(value, undefined, experienceCountry));
      if (experience?.Start && (experience.From = experience.Start,
        !hasValue(experience, "Start Date"))) {
        let startDate = formatDateValue(experience.Start);
        startDate && (experience["Start Date"] = startDate)
      }
      if (experience?.End && (experience.To = experience.End,
        !hasValue(experience, "End Date"))) {
        let endDate = formatDateValue(experience.End);
        endDate && (experience["End Date"] = endDate)
      }
      experience?.Company && !hasValue(experience, "Company Name") && (experience["Company Name"] = experience.Company),
        experience?.Title && !hasValue(experience, "Position") && (experience.Position = experience.Title),
        experience && "isCurrent" in experience && (experience["I currently work here"] = experience.isCurrent),
        experience?.jobDescriptions && (experience.Responsibilities = experience.jobDescriptions)
    }
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education) {
      let educationCountry = "string" == typeof education?.Country ? education.Country : undefined;
      for (let[key, value]of Object.entries(education ?? {}))
        isPhoneLabel(key) && (education[key] = resolvePhoneValue(value, undefined, educationCountry));
      if (education?.Start && (education.From = education.Start),
        education?.End && (education.To = education.End),
        education?.School
          && (education["School or University"] = education.School,
            hasValue(education, "School Name") || (education["School Name"] = education.School)),
        education?.Study
          && (education["Field of Study"] = education.Study,
            hasValue(education, "Area of Study") || (education["Area of Study"] = education.Study)),
        education) {
        let degreeVariants = getDegreeVariants(education.Degree);
        degreeVariants.length > 0
          && !hasValue(education, "Degree Obtained")
          && (education["Degree Obtained"] = degreeVariants.length > 1 ? degreeVariants : degreeVariants[0]);
        let hasGraduateAnswer = Object.keys(education).some(key => /graduate/i.test(key) && hasValue(education, key));
        if (!hasGraduateAnswer
          && (true === education.isCurrent
            ? education["Did you Graduate?"] = "No"
            : false === education.isCurrent && degreeVariants.length > 0 && (education["Did you Graduate?"] = "Yes")),
          education.End && !hasValue(education, "Graduation Date")) {
          let graduationDate = formatDateValue(education.End);
          graduationDate && (education["Graduation Date"] = graduationDate)
        }
      }
    }
  return answer
}
