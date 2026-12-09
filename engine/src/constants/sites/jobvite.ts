// Constant values of sites/jobvite: each defined here once and imported where it is used.
// sites/jobvite/rules (in getFieldLabels)
export const LABEL_XPATH = `//label[@class='jv-form-field-label ng-binding ng-scope'] |
  //label[@for='jv-country-select'] |
  //legend[@class='jv-form-field-legend ng-binding'] |
  //span[@class='ng-binding ng-scope']`;
export const WORK_HISTORY_TITLE = "work history";
export const PREVIOUS_EMPLOYMENT_TITLE_REGEX = /^previous employment(?: \d+)?:?$/;
export const EMPLOYER_LABEL_PREFIXES = ["company name", "name of company", "employer name", "most recent employer"];
export const SECTION_TITLE_SELECTORS = [":scope > .jv-prescreen-element-sectiontitle", ":scope > .jv-prescreen-section-header"];
export const UNSUPPORTED_REFERENCE_TITLES = new Set(["business/professional references", "business references", "professional references", "references"]);
// sites/jobvite/rules (in isRequired)
export const REQUIRED_XPATH = ".//span[contains(@class, 'jv-required-label')]";
