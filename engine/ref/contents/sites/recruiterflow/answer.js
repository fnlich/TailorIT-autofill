var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatPhoneNumber", () => formatPhoneNumber),
  parcelHelpers.export(exports, "formatDate", () => formatDate),
  parcelHelpers.export(exports, "formatMonthYearDate", () => formatMonthYearDate),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _phoneCountryCode = require("~core/phone-country-code");
let WORK_EXPERIENCE_FIELD_LABELS = {
    Start: "From",
    StartDate: "Start Date",
    End: "To",
    EndDate: "End Date",
    isCurrent: "I currently work here"
  },
  EDUCATION_FIELD_LABELS = {
    Start: "From",
    StartDate: "Start Date",
    End: "To",
    EndDate: "End Date",
    School: "School or University",
    Study: "Field of Study"
  };
function setFieldIfEmpty(record, fieldKey, fieldValue) {
  (undefined === record[fieldKey] || null === record[fieldKey] || "" === String(record[fieldKey]).trim())
    && (record[fieldKey] = fieldValue)
}
function formatPhoneNumber(phoneNumber, phoneCountryCode) {
  let phoneText = (0, _phoneCountryCode.resolvePhoneAnswerText)(phoneNumber);
  if (!phoneText) return phoneText;
  let dialCode = extractDialCode(phoneCountryCode || "");
  if (dialCode) {
    let dialCodePattern = dialCode.split("").join("\\s*"),
      dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
    if (dialCodePrefixRegex.test(phoneText)) return phoneText.replace(dialCodePrefixRegex, "").trim()
  }
  return phoneText
}
function extractDialCode(countryCodeText) {
  return countryCodeText.match(/\+\s*(\d{1,4})/)?.[1]
    || (/^\s*\d{1,4}\s*$/.test(countryCodeText) ? countryCodeText.replace(/\D/g, "") : "")
}
function getPhoneCountryCodeAnswer(answer) {
  let regularAnswers = answer.regular || {},
    countryCodeKeys = ["Phone Country Code", "Country Phone Code", "phoneCountryCode", "phone_country_code"];
  for (let countryCodeKey of countryCodeKeys) {
    let countryCodeText = (0, _phoneCountryCode.resolvePhoneAnswerText)(regularAnswers[countryCodeKey]);
    if (countryCodeText) return countryCodeText
  }
  return (0, _phoneCountryCode.resolvePhoneAnswerText)(answer.profileData?.phoneCountryCode
    ?? answer.profileData?.phone_country_code
    ?? answer.profile_data?.phoneCountryCode
    ?? answer.profile_data?.phone_country_code)
}
function formatDate(date) {
  return date ? (0, _dayjsDefault.default)(date).format("MM/DD/YYYY") : ""
}
function formatMonthYearDate(date) {
  return date ? (0, _dayjsDefault.default)(date).format("MM/YYYY") : ""
}
function formatWorkExperience(experience) {
  let formattedExperience = { ...experience };
  return formattedExperience?.Start
    && (setFieldIfEmpty(
      formattedExperience,
      WORK_EXPERIENCE_FIELD_LABELS.Start,
      formattedExperience.Start
    ),
      setFieldIfEmpty(
        formattedExperience,
        WORK_EXPERIENCE_FIELD_LABELS.StartDate,
        formattedExperience.Start
      )),
    formattedExperience?.End
      && (setFieldIfEmpty(
        formattedExperience,
        WORK_EXPERIENCE_FIELD_LABELS.End,
        formattedExperience.End
      ),
        setFieldIfEmpty(
          formattedExperience,
          WORK_EXPERIENCE_FIELD_LABELS.EndDate,
          formattedExperience.End
        )),
    formattedExperience?.isCurrent !== undefined
      && setFieldIfEmpty(
        formattedExperience,
        WORK_EXPERIENCE_FIELD_LABELS.isCurrent,
        formattedExperience.isCurrent
      ),
    formattedExperience?.Company && setFieldIfEmpty(formattedExperience, "Company Name", formattedExperience.Company),
    formattedExperience
}
function formatEducation(education) {
  let formattedEducation = { ...education };
  return formattedEducation?.Start
    && (setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.Start, formattedEducation.Start),
      setFieldIfEmpty(
        formattedEducation,
        EDUCATION_FIELD_LABELS.StartDate,
        formattedEducation.Start
      )),
    formattedEducation?.End
      && (setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.End, formattedEducation.End),
        setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.EndDate, formattedEducation.End)),
    formattedEducation?.School
      && (setFieldIfEmpty(
        formattedEducation,
        EDUCATION_FIELD_LABELS.School,
        formattedEducation.School
      ),
        setFieldIfEmpty(formattedEducation, "School Name", formattedEducation.School)),
    formattedEducation?.Study
      && setFieldIfEmpty(formattedEducation, EDUCATION_FIELD_LABELS.Study, formattedEducation.Study),
    formattedEducation
}
function formatAnswer(answer) {
  let phoneKeys = ["Phone", "phone", "Phone Number"],
    phoneCountryCode = getPhoneCountryCodeAnswer(answer);
  if (answer.regular) for (let phoneKey of phoneKeys)
    answer.regular[phoneKey]
      && (answer.regular[phoneKey] = formatPhoneNumber(answer.regular[phoneKey], phoneCountryCode));
  return answer.workExperience
    && answer.workExperience.length > 0
    && (answer.workExperience = answer.workExperience.map(formatWorkExperience)),
    answer.education && answer.education.length > 0 && (answer.education = answer.education.map(formatEducation)),
    answer
}
