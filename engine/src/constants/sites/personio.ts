// Constant values of sites/personio: each defined here once and imported where it is used.
// sites/personio/index
export const SUBMIT_BUTTON_SELECTOR = 'button.career-submit-application-btn[type="submit"]';
// sites/personio/rules
export const FORM_FIELD_SELECTOR = 'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), textarea, select';
export const DOCUMENT_FIELD_SELECTOR = ".document-field-wrapper";
// sites/personio/salary
export const ALLOWED_SALARY_KEYS = new Set(["Currency", "Amount", "Amount (Numbers only)", "Time Frame"]);
