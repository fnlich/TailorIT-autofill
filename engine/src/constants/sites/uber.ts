// Constant values of sites/uber: each defined here once and imported where it is used.
// sites/uber/answer
export const PRESENT_KEYWORDS = ["present", "current", "now", "till now", "to present", "to-present", "to current", "to-current", "to now", "to-now", "-present"];
export const DATE_PART_KEY_ALIASES = {
  startMonth: ["Start Date - Month", "Start date month", "Start Month", "startMonth", "start_month"],
  startYear: ["Start Date - Year", "Start date year", "Start Year", "startYear", "start_year"],
  endMonth: ["End Date - Month", "End date month", "End Month", "endMonth", "end_month"],
  endYear: ["End Date - Year", "End date year", "End Year", "endYear", "end_year"]
};
// sites/uber/answer (in normalizePhoneFields)
export const PHONE_KEYS = ["Mobile phone number", "Phone", "Mobile", "Phone number"];
// sites/uber/answer (in formatAnswer)
export const LINK_KEYS = ["LinkedIn", "Github", "Portfolio"];
// one value for sites/uber/answer, sites/uber/operations
export const ZIP_KEYS = ["Zip code", "Zip Code", "ZIP code", "ZIP Code", "zipcode", "zip_code", "Zip", "zip"];
// sites/uber/operations
export const EXPANDABLE_SECTION_KEYWORDS = ["education", "experience", "employment", "work", "add", "edit"];
// sites/uber/operations (in preFillForm)
export const SCROLL_STEPS = 6;
// sites/uber/operations (in createDescriptionFieldOperationHandler)
export const DESCRIPTION_KEYS = ["Description (optional)", "Description", "description", "jobDescriptions", "Job Description", "jobDescription"];
// sites/uber/operations (in fillInputTextField)
export const FILL_INPUT_TEXT_FIELD_MAX_WAITS = 20;
// sites/uber/operations (in fillSelectField)
export const FILL_SELECT_FIELD_MAX_WAITS = 30;
// sites/uber/operations (in fillSelectField)
export const MAX_CHECKS = 10;
// one value for sites/uber/operations, sites/uber/rules
export const RESIDENCY_QUESTION = "Do you reside in the United States?";
// one value for sites/uber/operations, sites/uber/rules
export const ACCOMMODATIONS_QUESTION = "Do you need to request accommodations during the recruiting process due to disability?";
// one value for sites/uber/operations, sites/uber/rules
export const DISABILITY_QUESTION = "Please check one of the boxes below";
// sites/uber/rules
export const UBER_DATE_MONTH_DESCRIPTION = "Return only the month in MM format, from 01 to 12.";
export const UBER_DATE_YEAR_DESCRIPTION = "Return only the year in YYYY format.";
export const UBER_PHONE_CODE_DESCRIPTION = "Return the country name shown in the phone country selector, such as United States. Do not return only the dial code because multiple countries can share the same code.";
// sites/uber/rules (in getDateFieldOrder)
export const DATE_FIELD_ORDER = {
  "start date - month": 1,
  "start date - year": 2,
  "end date - month": 3,
  "end date - year": 4
};
// sites/uber/rules (in waitForSectionsStable)
export const REQUIRED_STABLE_COUNT = 4;
export const PHONE_INPUT_SELECTOR = 'input[name="mobileNumber"], input[type="tel"]:not([role="combobox"]), input[inputmode="tel"]:not([role="combobox"]), input[autocomplete*="tel"]:not([role="combobox"]), input[autocomplete="tel-national"]:not([role="combobox"])';
// sites/uber/rules (in extractRules)
export const URL_FIELD_LABELS = {
  linkedInURL: "LinkedIn",
  githubURL: "Github",
  otherURL: "Portfolio"
};
