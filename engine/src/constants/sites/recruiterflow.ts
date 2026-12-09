// Constant values of sites/recruiterflow: each defined here once and imported where it is used.
// sites/recruiterflow/answer
export const WORK_EXPERIENCE_FIELD_LABELS = {
  Start: "From",
  StartDate: "Start Date",
  End: "To",
  EndDate: "End Date",
  isCurrent: "I currently work here"
};
export const EDUCATION_FIELD_LABELS = {
  Start: "From",
  StartDate: "Start Date",
  End: "To",
  EndDate: "End Date",
  School: "School or University",
  Study: "Field of Study"
};
// sites/recruiterflow/answer (in getPhoneCountryCodeAnswer)
export const GET_PHONE_COUNTRY_CODE_ANSWER_COUNTRY_CODE_KEYS = ["Phone Country Code", "Country Phone Code", "phoneCountryCode", "phone_country_code"];
// sites/recruiterflow/answer (in formatAnswer)
export const PHONE_KEYS = ["Phone", "phone", "Phone Number"];
// sites/recruiterflow/index (in getRegularPhoneCountryCode)
export const GET_REGULAR_PHONE_COUNTRY_CODE_COUNTRY_CODE_KEYS = ["Phone Country Code", "Country Phone Code", "Country Code", "phoneCountryCode", "phone_country_code"];
// sites/recruiterflow/operations (in fillInputTextField)
export const EVENT_TYPES = ["input", "change", "blur"];
// sites/recruiterflow/operations (in debugFormState)
export const PERSONAL_INFO_FIELDS = ["first_name", "last_name", "email", "phone", "location.city", "location.state", "location.postal_code"];
// sites/recruiterflow/phone-country-code
export const PREFERRED_COUNTRY_BY_DIAL_CODE = {
  1: "United States",
  44: "United Kingdom"
};
// sites/recruiterflow/rules
export const EXPERIENCE_WRAPPER_SELECTOR = ".experience-input-wrapper";
export const EDUCATION_WRAPPER_SELECTOR = ".education-input-wrapper";
export const REPEATABLE_SECTION_SELECTOR = `${EXPERIENCE_WRAPPER_SELECTOR}, ${EDUCATION_WRAPPER_SELECTOR}`;
