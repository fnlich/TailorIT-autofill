// Constant values of sites/jacobs: each defined here once and imported where it is used.
import { UPPERCASE_ALPHABET, LOWERCASE_ALPHABET } from "./shared";
// sites/jacobs/answer
export const DATE_MONTH_YEAR_SUFFIX = "date (Month/Year)";
export const START_DATE_KEY = `Start ${DATE_MONTH_YEAR_SUFFIX}`;
export const END_DATE_KEY = `End ${DATE_MONTH_YEAR_SUFFIX}`;
// one value for sites/jacobs/operations, sites/jacobs/rules
export const LOWERCASE_TEXT_XPATH = `translate(normalize-space(.), '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}')`;
// sites/jacobs/operations
export const REMOVE_TEXT_XPATH_CONDITION = `contains(${LOWERCASE_TEXT_XPATH}, "remove") or contains(${LOWERCASE_TEXT_XPATH}, "delete")`;
export const FIELD_ENABLED_TIMEOUT_MS = 2000;
export const FIELD_ENABLED_POLL_INTERVAL_MS = 100;
export const SELECT2_SEARCH_SETTLE_DELAY_MS = 1100;
export const SELECT2_RESULTS_POLL_INTERVAL_MS = 100;
export const SELECT2_RESULTS_MAX_POLLS = 40;
// sites/jacobs/rules
export const EDUCATION_ROW_FIELDS_CONDITION = './/div[@data-schema-field-id="2021"] and .//div[@data-schema-field-id="1865"] and .//div[@data-schema-field-id="2106"]';
export const EXPERIENCE_ROW_FIELDS_CONDITION = './/div[@data-schema-field-id="1870"] and .//div[@data-schema-field-id="2108"] and .//div[@data-schema-field-id="3487"]';
export const RESUME_LABEL_CONDITION = `.//label[contains(${LOWERCASE_TEXT_XPATH}, "resume") or contains(${LOWERCASE_TEXT_XPATH}, "cv")]`;
export const ADDITIONAL_FILE_LABEL_CONDITION = `.//label[contains(${LOWERCASE_TEXT_XPATH}, "upload additional file")]`;
export const EDUCATION_ROW_FIELD_CHECKS = [{
  label: "College/university name",
  xpath: './/div[@data-schema-field-id="2021"]//select'
}, {
  label: "Level",
  xpath: './/div[@data-schema-field-id="1865"]//select'
}, {
  label: "Program/major",
  xpath: './/div[@data-schema-field-id="2106"]//select'
}, {
  label: "Start date (Month/Year)",
  xpath: './/div[@data-schema-field-id="1868"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "End date (Month/Year)",
  xpath: './/div[@data-schema-field-id="1867"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "Degree received? - Yes",
  xpath: './/div[@data-schema-field-id="3488"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="Yes" or following-sibling::label[contains(normalize-space(.), "Yes")])]'
}, {
  label: "Degree received? - No",
  xpath: './/div[@data-schema-field-id="3488"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="No" or following-sibling::label[contains(normalize-space(.), "No")])]'
}];
export const EXPERIENCE_ROW_FIELD_CHECKS = [{
  label: "Company",
  xpath: './/div[@data-schema-field-id="1870"]//input[@type="text" and not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "Position title",
  xpath: './/div[@data-schema-field-id="2108"]//input[@type="text" and not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "Start date (Month/Year)",
  xpath: './/div[@data-schema-field-id="1872"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "End date (Month/Year)",
  xpath: './/div[@data-schema-field-id="1871"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
}, {
  label: "Current employer? - Yes",
  xpath: './/div[@data-schema-field-id="3487"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="Yes" or following-sibling::label[contains(normalize-space(.), "Yes")])]'
}, {
  label: "Current employer? - No",
  xpath: './/div[@data-schema-field-id="3487"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="No" or following-sibling::label[contains(normalize-space(.), "No")])]'
}];
// sites/jacobs/rules (in getCleanLabelText)
export const IGNORED_CLASS_NAMES = new Set(["labelRequiredIcon", "screenReaderVisibility"]);
