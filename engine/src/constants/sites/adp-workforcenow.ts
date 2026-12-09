// Constant values of sites/adp-workforcenow: each defined here once and imported where it is used.
// sites/adp-workforcenow/address
export const STREET_SUFFIX_ABBREVIATIONS = new Map([["street", "st"], ["avenue", "ave"], ["boulevard", "blvd"], ["road", "rd"], ["drive", "dr"], ["lane", "ln"], ["court", "ct"], ["circle", "cir"], ["place", "pl"], ["terrace", "ter"], ["parkway", "pkwy"], ["highway", "hwy"], ["trail", "trl"], ["crescent", "cres"], ["parade", "pde"], ["way", "way"], ["close", "close"]]);
export const DIRECTION_ABBREVIATIONS = new Map([["north", "n"], ["south", "s"], ["east", "e"], ["west", "w"], ["northeast", "ne"], ["northwest", "nw"], ["southeast", "se"], ["southwest", "sw"]]);
// sites/adp-workforcenow/answer
export const ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL = {
  "Mobile Number": "Mobile Country Code",
  "Home Phone Number": "Home Phone Country Code"
};
export const ADP_WORKFORCENOW_PHONE_NUMBER_LABELS = Object.keys(ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL);
export const FALLBACK_PHONE_NUMBER_LABELS = ["Phone Number", "Mobile Number"];
export const FALLBACK_PHONE_COUNTRY_CODE_LABELS = ["Phone Country Code", "Mobile Country Code"];
// sites/adp-workforcenow/application-entry
export const APPLY_BUTTON_SELECTOR = "button:is(#recruitment_jobDescription_apply, #recruitment_jobDescription_candidateApply):enabled:not([aria-disabled='true'])";
export const PRIVACY_DIALOG_SELECTOR = "sdf-focus-pane#jdv_privacy_dailog[data-sdf-modal]";
export const CONSENT_CONTINUE_BUTTON_SELECTOR = `${PRIVACY_DIALOG_SELECTOR} sdf-button[aria-label="Consent & Continue"]:not([disabled]):not([aria-disabled="true"])`;
export const APPLICATION_FORM_INPUT_SELECTOR = ".login-form-container input:not([type='hidden']), .mdf-validated-field input:not([type='hidden'])";
// sites/adp-workforcenow/checkbox-selectors
export const PREFERRED_NAME_CHECKBOX_SELECTORS = ["#usePreferredName input[type='checkbox']", 'input[name="usePreferredName"][type="checkbox"]'];
export const SMS_CONSENT_CHECKBOX_SELECTORS = ["#consentCheckBox input[type='checkbox']", 'input[name="consentCheckBox"][type="checkbox"]'];
export const SMS_CONSENT_FALLBACK_SELECTOR = ".personal-info-consent input[type='checkbox']";
// sites/adp-workforcenow/native-address
export const ADDRESS_OWNER_SELECTOR = ".personal-step-container";
// sites/adp-workforcenow/number-answer
export const DECIMAL_NUMBER_SOURCE = "[+-]?(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)";
export const PLAIN_NUMBER_REGEX = RegExp(`^${DECIMAL_NUMBER_SOURCE}$`);
export const THOUSANDS_SEPARATED_NUMBER_REGEX = /^[+-]?[1-9][0-9]{0,2}(?:,[0-9]{3})+(?:\.[0-9]+)?$/;
export const YEARS_NUMBER_REGEX = RegExp(`^(${DECIMAL_NUMBER_SOURCE})\\s*(?:years?|yrs?)$`, "i");
// sites/adp-workforcenow/rules-contract
export const SITE_KEY = "adp-workforcenow";
// sites/adp-workforcenow/rules
export const VSID_CONTAINER_SELECTOR = ".personal-step-container.vsid-padding-container, .vsid-padding-container";
