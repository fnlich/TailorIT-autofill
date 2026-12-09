// Constant values of sites/xcompany: each defined here once and imported where it is used.
// sites/xcompany/answer (in formatAnswer)
export const NAME_FIELDS = ["First Name", "First name", "Last Name", "Last name"];
// one value for sites/xcompany/operations, sites/xcompany/rules
export const FORM_ROOT_SELECTOR = "#main x-island form";
// one value for sites/xcompany/operations, sites/xcompany/rules
export const QUESTION_SELECTOR = '[class*="_question_"]';
// sites/xcompany/operations
export const FIELD_INPUT_SELECTOR = `${QUESTION_SELECTOR} input:not([type="hidden"]):not([disabled]), ${QUESTION_SELECTOR} textarea:not([disabled]), ${QUESTION_SELECTOR} select:not([disabled]), ${QUESTION_SELECTOR} input[type="file"]:not([disabled])`;
// sites/xcompany/operations (in fillConsentCheckbox)
export const CONSENT_PREFIX = "By checking this box";
// sites/xcompany/rules
export const QUESTION_LABEL_SELECTOR = '[class*="_questionLabel_"], [class*="_questionLabelMedium_"]';
