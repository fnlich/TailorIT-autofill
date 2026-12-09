// Constant values of sites/tesla: each defined here once and imported where it is used.
import { MONTH_NAMES } from "./shared";
// sites/tesla/date (in parseTeslaDateValue)
export const MONTH_PATTERN = MONTH_NAMES.join("|");
// sites/tesla/index (in submitApplication)
export const SUBMIT_BUTTON_XPATH = ".//button[@name='submit']";
// one value for sites/tesla/operations, sites/tesla/rules
export const EEO_DISCLOSURE_LABEL = "equal employee opportunities";
// sites/tesla/operations
export const EEO_DISCLOSURE_PANEL_PHRASES = ["pre-offer invitation to self-identify", "voluntary self-identification of disability"];
// sites/tesla/operations (in fillInputTextField)
export const MAX_WAIT_ATTEMPTS = 10;
// sites/tesla/rules
export const DATE_FORMAT = "YYYY-MM-DD";
export const FORM_SELECTOR = 'form[class*="job-application-form"]';
export const HIDDEN_CONTAINER_SELECTOR = '[hidden], [aria-hidden="true"], [inert], div[class*="HiddenFields"]';
