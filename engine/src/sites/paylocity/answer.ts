// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import dayjs from "dayjs";
import { formatPaylocityDateValue } from "./date";
import { STATE_MAP, SOURCE_VALUES } from "../../constants/general";
import { PHONE_COUNTRY_CODE_ANSWER_LABELS, normalizePhoneCountryText, resolvePhoneFieldValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { HOW_DID_YOU_HEAR_PATTERN, NON_DATE_PATTERN, AVAILABLE_TO_START_KEYS } from "../../constants/sites/paylocity";
import { CANADIAN_PROVINCE_CODES } from "../../constants/sites/shared";
const CANADIAN_PROVINCE_BY_NAME = Object.fromEntries(Object.entries(STATE_MAP).filter(([code]) => CANADIAN_PROVINCE_CODES.has(code)).map(([code, provinceName]) => [normalizeName(provinceName), code]));
function normalizeName(text) {
  return text.replace(/[^a-zA-Z0-9]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function isCanadaCountry(country) {
  if (typeof country !== "string") return false;
  const normalizedCountry = country.trim().toLowerCase();
  return normalizedCountry === "ca" || normalizedCountry.includes("canada");
}
function getAnswerCountry(answer) {
  const regular = answer.regular || {};
  const candidates = [answer.profileData?.location?.country, answer.profile_data?.location?.country, answer.profileData?.country, answer.profile_data?.country, answer.country, regular.Country, regular["Country / Territory"], regular["Country/Territory"], regular["Country / Region"], regular["Country or Region"]];
  return String(candidates.find(candidate => typeof candidate === "string" && candidate.trim()) || "");
}
function toCanadianProvinceCode(value) {
  if (typeof value !== "string") return value;
  const trimmedValue = value.trim();
  if (!trimmedValue) return value;
  const upperValue = trimmedValue.toUpperCase();
  return CANADIAN_PROVINCE_CODES.has(upperValue) ? upperValue : CANADIAN_PROVINCE_BY_NAME[normalizeName(trimmedValue)] || value;
}
CANADIAN_PROVINCE_BY_NAME[normalizeName("British Colombia")] = "BC";
function getDegreeVariants(degree) {
  if (typeof degree !== "string") return [];
  const trimmedDegree = degree.trim();
  if (!trimmedDegree) return [];
  const simplifiedDegree = trimmedDegree.replace(/['\u2019]s\b/g, "").replace(/\s*degree\s*$/i, "").trim();
  return simplifiedDegree && simplifiedDegree.toLowerCase() !== trimmedDegree.toLowerCase() ? [trimmedDegree, simplifiedDegree] : [trimmedDegree];
}
function hasValue(record, key) {
  const value = record[key];
  return value != null && value !== "";
}
function isNonEmptyAnswer(value) {
  return typeof value === "string" ? value.trim() !== "" : !!Array.isArray(value) && value.some(item => typeof item === "string" && item.trim() !== "");
}
const PHONE_COUNTRY_CODE_LABELS = new Set(PHONE_COUNTRY_CODE_ANSWER_LABELS.map(normalizePhoneCountryText));
function isPhoneCountryCodeLabel(label) {
  return PHONE_COUNTRY_CODE_LABELS.has(normalizePhoneCountryText(label));
}
function isPhoneLabel(label) {
  const normalizedLabel = label.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[^a-z]+/gi, " ").trim().toLowerCase();
  return /^(?:(?:home|work|business|office|contact|primary|secondary|alternate|employer|company|school|emergency contact) )?(?:phone|telephone|mobile|cell)(?: phone)?(?: number)?$/.test(normalizedLabel);
}
function isNationalPhoneLabel(label) {
  const normalizedLabel = label.replace(/([a-z])([A-Z])/g, "$1 $2").trim().replace(/\s+/g, " ").toLowerCase();
  return normalizedLabel === "mobile number" || normalizedLabel === "home phone number";
}
function stripUsCountryCode(value) {
  if (typeof value === "string") {
    const withoutParens = value.replace(/[()\uff08\uff09]/g, "");
    const
    // \uff08 = full-width (, \uff09 = full-width )
    hasParenthesizedCode = /^\s*[(\uff08]\s*\+1\d+\s*[)\uff09]/.test(value);
    const
    // \uff08 = full-width (, \uff09 = full-width )
    match = withoutParens.match(/^(\s*)\+1[\s.-]*([2-9][\d\s.-]*)$/);
    return !hasParenthesizedCode && match && match[2].replace(/\D/g, "").length === 10 ? match[1] + match[2] : withoutParens;
  }
  return Array.isArray(value) ? value.map(stripUsCountryCode) : value;
}
function resolvePhoneValue(value, countryCode, country) {
  return typeof value === "string" ? resolvePhoneFieldValue(value, countryCode, country) : Array.isArray(value) ? value.map(item => typeof item === "string" ? resolvePhoneFieldValue(item, countryCode, country) : item) : value;
}
function formatDateValue(value, format = "MM/DD/YYYY") {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (NON_DATE_PATTERN.test(trimmedValue)) {
      console.warn(`[formatAnswer] date field contains a non-date value: "${trimmedValue}", skipping` /*zh*/);
      return null;
    }
    if (trimmedValue.length < 6 || trimmedValue.length > 30) {
      console.warn(`[formatAnswer] abnormal date string length: "${trimmedValue}", skipping` /*zh*/);
      return null;
    }
  }
  const isoDate = formatPaylocityDateValue(value, "YYYY-MM-DD");
  const date = isoDate ? dayjs(isoDate) : null;
  if (!date?.isValid()) {
    console.warn(`[formatAnswer] invalid date value: "${value}", skipping` /*zh*/);
    return null;
  }
  const year = date.year();
  return year < 1900 || year > 2100 ? (console.warn(`[formatAnswer] date year out of range (${year}): "${value}", skipping` /*zh*/), null) : date.format(format);
}
export function formatAnswer(answer) {
  if (answer.regular) {
    const isCanada = isCanadaCountry(getAnswerCountry(answer));
    const hasSourceAnswer = Object.entries(answer.regular).some(([key, value]) => HOW_DID_YOU_HEAR_PATTERN.test(key) && isNonEmptyAnswer(value));
    for (const key of (hasSourceAnswer || (answer.regular["How Did You Hear About Us?"] = SOURCE_VALUES, answer.regular["How did you hear about us?"] = SOURCE_VALUES), Object.keys(answer.regular))) if (/skill/i.test(key)) delete answer.regular[key];
    if (isCanada) for (const key of Object.keys(answer.regular)) if (/^administrative\s+area$/i.test(key.trim())) answer.regular[key] = toCanadianProvinceCode(answer.regular[key]);
    const phoneCountryCode = resolvePhoneCountryCodeAnswer(answer);
    const country = getAnswerCountry(answer);
    for (const [label, value] of Object.entries(answer.regular)) if (isPhoneLabel(label) && !isPhoneCountryCodeLabel(label)) {
      if (isNationalPhoneLabel(label)) {
        answer.regular[label] = stripUsCountryCode(value);
        continue;
      }
      answer.regular[label] = resolvePhoneValue(value, phoneCountryCode, country);
    }
    for (const key of AVAILABLE_TO_START_KEYS) if (answer.regular[key]) {
      const formattedDate = formatDateValue(answer.regular[key]);
      if (formattedDate) answer.regular[key] = formattedDate;else {
        console.warn(`[formatAnswer] "${key}" value is invalid, removed: ${answer.regular[key]}` /*zh*/);
        delete answer.regular[key];
      }
    }
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    const experienceCountry = typeof experience?.Country === "string" ? experience.Country : undefined;
    for (const [key, value] of Object.entries(experience ?? {})) if (isPhoneLabel(key)) experience[key] = resolvePhoneValue(value, undefined, experienceCountry);
    if (experience?.Start && (experience.From = experience.Start, !hasValue(experience, "Start Date"))) {
      const startDate = formatDateValue(experience.Start);
      if (startDate) experience["Start Date"] = startDate;
    }
    if (experience?.End && (experience.To = experience.End, !hasValue(experience, "End Date"))) {
      const endDate = formatDateValue(experience.End);
      if (endDate) experience["End Date"] = endDate;
    }
    if (experience?.Company && !hasValue(experience, "Company Name")) experience["Company Name"] = experience.Company;
    if (experience?.Title && !hasValue(experience, "Position")) experience.Position = experience.Title;
    if (experience && "isCurrent" in experience) experience["I currently work here"] = experience.isCurrent;
    if (experience?.jobDescriptions) experience.Responsibilities = experience.jobDescriptions;
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    const educationCountry = typeof education?.Country === "string" ? education.Country : undefined;
    for (const [key, value] of Object.entries(education ?? {})) if (isPhoneLabel(key)) education[key] = resolvePhoneValue(value, undefined, educationCountry);
    if (education?.Start) education.From = education.Start;
    if (education?.End) education.To = education.End;
    if (education?.School) {
      education["School or University"] = education.School;
      if (!hasValue(education, "School Name")) education["School Name"] = education.School;
    }
    if (education?.Study) {
      education["Field of Study"] = education.Study;
      if (!hasValue(education, "Area of Study")) education["Area of Study"] = education.Study;
    }
    if (education) {
      const degreeVariants = getDegreeVariants(education.Degree);
      if (degreeVariants.length > 0 && !hasValue(education, "Degree Obtained")) education["Degree Obtained"] = degreeVariants.length > 1 ? degreeVariants : degreeVariants[0];
      const hasGraduateAnswer = Object.keys(education).some(key => /graduate/i.test(key) && hasValue(education, key));
      if (!hasGraduateAnswer) if (education.isCurrent === true) education["Did you Graduate?"] = "No";else if (education.isCurrent === false && degreeVariants.length > 0) education["Did you Graduate?"] = "Yes";
      if (education.End && !hasValue(education, "Graduation Date")) {
        const graduationDate = formatDateValue(education.End);
        if (graduationDate) education["Graduation Date"] = graduationDate;
      }
    }
  }
  return answer;
}
