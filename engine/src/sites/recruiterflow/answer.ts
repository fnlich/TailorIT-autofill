import dayjs from "dayjs";
import { resolvePhoneAnswerText } from "../../core/phone-country-code/index";
import { WORK_EXPERIENCE_FIELD_LABELS, EDUCATION_FIELD_LABELS, GET_PHONE_COUNTRY_CODE_ANSWER_COUNTRY_CODE_KEYS, PHONE_KEYS } from "../../constants/sites/recruiterflow";
function setFieldIfEmpty(record, fieldKey, fieldValue) {
  if (record[fieldKey] === undefined || record[fieldKey] === null || String(record[fieldKey]).trim() === "") record[fieldKey] = fieldValue;
}
export function formatPhoneNumber(phoneNumber, phoneCountryCode) {
  const phoneText = resolvePhoneAnswerText(phoneNumber);
  if (!phoneText) return phoneText;
  const dialCode = extractDialCode(phoneCountryCode || "");
  if (dialCode) {
    const dialCodePattern = dialCode.split("").join("\\s*");
    const dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
    if (dialCodePrefixRegex.test(phoneText)) return phoneText.replace(dialCodePrefixRegex, "").trim();
  }
  return phoneText;
}
function extractDialCode(countryCodeText) {
  return countryCodeText.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(countryCodeText) ? countryCodeText.replace(/\D/g, "") : "");
}
function getPhoneCountryCodeAnswer(answer) {
  const regularAnswers = answer.regular || {};
  for (const countryCodeKey of GET_PHONE_COUNTRY_CODE_ANSWER_COUNTRY_CODE_KEYS) {
    const countryCodeText = resolvePhoneAnswerText(regularAnswers[countryCodeKey]);
    if (countryCodeText) return countryCodeText;
  }
  return resolvePhoneAnswerText(answer.profileData?.phoneCountryCode ?? answer.profileData?.phone_country_code ?? answer.profile_data?.phoneCountryCode ?? answer.profile_data?.phone_country_code);
}
export function formatDate(date) {
  return date ? dayjs(date).format("MM/DD/YYYY") : "";
}
export function formatMonthYearDate(date) {
  return date ? dayjs(date).format("MM/YYYY") : "";
}
function formatWorkExperience(experience) {
  const formattedExperience = {
    ...experience
  };
  if (formattedExperience?.Start) {
    setFieldIfEmpty(formattedExperience, WORK_EXPERIENCE_FIELD_LABELS.Start, formattedExperience.Start);
    setFieldIfEmpty(formattedExperience, WORK_EXPERIENCE_FIELD_LABELS.StartDate, formattedExperience.Start);
  }
  if (formattedExperience?.End) {
    setFieldIfEmpty(formattedExperience, WORK_EXPERIENCE_FIELD_LABELS.End, formattedExperience.End);
    setFieldIfEmpty(formattedExperience, WORK_EXPERIENCE_FIELD_LABELS.EndDate, formattedExperience.End);
  }
  if (formattedExperience?.isCurrent !== undefined) setFieldIfEmpty(formattedExperience, WORK_EXPERIENCE_FIELD_LABELS.isCurrent, formattedExperience.isCurrent);
  if (formattedExperience?.Company) setFieldIfEmpty(formattedExperience, "Company Name", formattedExperience.Company);
  return formattedExperience;
}
function formatEducation(education) {
  const formattedEducation = {
    ...education
  };
  if (formattedEducation?.Start) {
    setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.Start, formattedEducation.Start);
    setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.StartDate, formattedEducation.Start);
  }
  if (formattedEducation?.End) {
    setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.End, formattedEducation.End);
    setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.EndDate, formattedEducation.End);
  }
  if (formattedEducation?.School) {
    setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.School, formattedEducation.School);
    setFieldIfEmpty(formattedEducation, "School Name", formattedEducation.School);
  }
  if (formattedEducation?.Study) setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.Study, formattedEducation.Study);
  return formattedEducation;
}
export function formatAnswer(answer) {
  const phoneCountryCode = getPhoneCountryCodeAnswer(answer);
  if (answer.regular) for (const phoneKey of PHONE_KEYS) if (answer.regular[phoneKey]) answer.regular[phoneKey] = formatPhoneNumber(answer.regular[phoneKey], phoneCountryCode);
  if (answer.workExperience && answer.workExperience.length > 0) answer.workExperience = answer.workExperience.map(formatWorkExperience);
  if (answer.education && answer.education.length > 0) answer.education = answer.education.map(formatEducation);
  return answer;
}
