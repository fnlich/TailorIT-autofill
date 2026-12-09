// Constant values of sites/amazon: each defined here once and imported where it is used.
// sites/amazon/country
export const COUNTRY_ALIAS_GROUPS = [new Set(["us", "usa", "united states", "united states of america"]), new Set(["ca", "canada"]), new Set(["uk", "gb", "gbr", "great britain", "united kingdom"])];
export const COUNTRY_ID_INPUT_SELECTOR = 'input.country-input[name^="applicant[addresses]"][name$="[country_id]"]';
// sites/amazon/index
export const SUBMIT_BUTTON_SELECTORS = ["button[data-direct-call-identifier]", "a#save-and-continue-form-button", "a.btn.btn-primary.mt-5", "button.btn.btn-primary", "div.form-group.submit-button button", "div.form-group.submit-button a"];
