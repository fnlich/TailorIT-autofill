// Constant values of sites/paylocity: each defined here once and imported where it is used.
// sites/paylocity (in hasGraduated)
export const GRADUATED_KEYS = ["Did you graduate?", "Did you Graduate?", "didGraduate", "Did You Graduate?", "graduated", "Graduated", "Did you graduate", "didYouGraduate"];
// sites/paylocity/address-client-search
export const PAYLOCITY_LOCATION_MAX_LENGTH = 40;
// sites/paylocity/answer
export const HOW_DID_YOU_HEAR_PATTERN = /how\s+did\s+you\s+hear/i;
// sites/paylocity/answer (in formatDateValue)
export const NON_DATE_PATTERN = /^(immediately|asap|now|flexible|negotiable|tbd|to be determined|n\/a|na|not applicable)$/i;
// sites/paylocity/answer (in formatAnswer)
export const AVAILABLE_TO_START_KEYS = ["Available to Start", "available to start", "Date Available to Start", "dateAvailableToStart"];
// sites/paylocity/date
export const PAYLOCITY_DATE_FORMATS = ["YYYY-MM-DD", "YYYY-M-D", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY", "YYYY-MM", "YYYY-M", "YYYY/MM", "YYYY/M", "MM/YYYY", "M/YYYY"];
// sites/paylocity/operations
export const PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS = 100;
export const PERSONAL_COUNTRY_CONTROL_IDS = new Set(["public-site-address-country-select-wrapper", "public-site-address-country"]);
export const PERSONAL_ADDRESS_CONTROL_ORDER = ["public-site-address-address-1", "public-site-address-address-2", "public-site-address-city", "public-site-address-county", "public-site-address-us-state-select-wrapper", "public-site-address-us-state", "public-site-address-zip"];
export const PERSONAL_ADDRESS_TEXT_INPUT_IDS = new Set(["public-site-address-address-1", "public-site-address-address-2", "public-site-address-city", "public-site-address-county", "public-site-address-zip"]);
export const PERSONAL_STATE_CONTROL_IDS = new Set(["public-site-address-us-state-select-wrapper", "public-site-address-us-state"]);
export const PERSONAL_ADDRESS_LABEL_ALIASES = {
  "public-site-address-address-1": ["Address Line 1", "Address 1"],
  "public-site-address-address-2": ["Address Line 2", "Address 2"],
  "public-site-address-city": ["City", "Locality"],
  "public-site-address-county": ["County"],
  "public-site-address-us-state-select-wrapper": ["State", "Administrative Area", "Province"],
  "public-site-address-us-state": ["State", "Administrative Area", "Province"],
  "public-site-address-zip": ["Zip Code", "Zip", "Postal Code", "Postal"]
};
export const COUNTRY_SEARCH_POLL_ATTEMPTS = 20;
export const COUNTRY_COMMIT_POLL_ATTEMPTS = 12;
export const COUNTRY_POLL_INTERVAL_MS = 50;
export const COUNTRY_OPEN_ATTEMPTS = 2;
export const COUNTRY_SEARCH_RECOVERY_LIMIT = 2;
export const SKILL_COMMIT_ATTEMPTS = 2;
export const SKILL_READBACK_POLL_ATTEMPTS = 8;
export const SKILL_READBACK_POLL_INTERVAL_MS = 50;
// sites/paylocity/rules
export const SMS_CONSENT_CONTROL_ID = "info.smsOptedIn";
export const PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION = "Return the date in MM/DD/YYYY format.";
export const SALARY_RANGE_LABELS = {
  "info.minimumDesiredSalary": "Minimum Desired Salary",
  "info.maximumDesiredSalary": "Maximum Desired Salary"
};
export const REFERENCES_SECTION_SELECTOR = "#pcty-wr-apply-references";
export const REFERENCE_FIELD_DESCRIPTION = "This is a reference contact field. Use the applicant's professional or personal reference information; do not use the applicant's own personal info.";
export const REFERENCE_FIELD_ORDER = ["name", "email", "phone", "referenceType", "yearsKnown"];
export const REFERENCE_FIELD_LABELS = {
  name: "Name",
  email: "Email Address",
  phone: "Phone Number",
  referenceType: "Personal or Work Reference?",
  yearsKnown: "Years Known"
};
// sites/paylocity/rules (in preloadDropdownOptions)
export const DROPDOWN_SELECTORS = ['[role="combobox"][data-for]', ".rw-dropdownlist", '[id*="select-wrapper"]', 'button[aria-haspopup="listbox"]'];
// sites/paylocity/rules (in getFormSnapshot)
export const INFO_FIELD_IDS = ["info.firstName", "info.lastName", "info.middleName", "info.preferredName", "info.email", "info.cellPhone", "info.phone", "info.linkedIn", "info.referredBy"];
// sites/paylocity/rules (in getFormSnapshot)
export const ADDRESS_FIELD_IDS = ["public-site-address-address-1", "public-site-address-address-2", "public-site-address-city", "public-site-address-county", "public-site-address-zip"];
