// Constant values of sites/isolved: each defined here once and imported where it is used.
// sites/isolved/index
export const RULE_DOM_KEYS = ["$input", "$label", "children", "$checkboxs"];
// sites/isolved/index (in fillEducationAndEmployment)
export const MAX_DATE_RETRIES = 2;
// sites/isolved/inline-auth
export const INLINE_APPLICANT_FIELD_REQUIRED = new Map([["First name", true], ["Last name", true], ["Phone number", false], ["Street address line 1", true], ["Street address line 2", false], ["Country", true], ["State / Province", true], ["City", true], ["Zip / Postal code", true]]);
// sites/isolved/operation (in submitEducationSection)
export const SUBMIT_EDUCATION_SECTION_SUBMIT_SELECTOR = '#education_form input[type="submit"], #education_form button[type="submit"]';
// sites/isolved/operation (in submitEmploymentSection)
export const SUBMIT_EMPLOYMENT_SECTION_SUBMIT_SELECTOR = "#submit_employment";
// sites/isolved/rules (in isFieldRequired)
export const REQUIRED_MARKER_SELECTOR = '.required, abbr[title="required"], span[aria-label="required"], [class*="required-mark"], [class*="asterisk"]';
// sites/isolved/rules (in isReferencePage)
export const KNOWN_REFERENCE_TITLES = new Set(["reference name", "reference relationship", "reference phone number", "reference email address"]);
// sites/isolved/source-cascade
export const SOURCE_DEPENDENT_FIELDS = new Set(["source_id", "source_other"]);
// sites/isolved/source-cascade (in observeSourceCascade)
export const SOURCE_SELECT_SELECTOR = 'select#source_id, select[name="source_id"]';
