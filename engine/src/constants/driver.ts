// Constant values of driver: each defined here once and imported where it is used.
import { SUBMIT_BUTTON_SELECTORS } from "./sites/amazon";
// driver/navigation
// -- verbatim: components/NextPageButton/index.js, its module-level helpers (its click telemetry and button text left out) --
export const SUCCESSFACTORS_NEXT_BUTTON_SELECTOR = 'button[title="Next"][name="Next"][type="button"]';
export const SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR = 'button[type="submit"][value="apply"], span[role="button"][id*="_submitBtn"], span[role="button"].rcmSaveButton';
export const SUCCESSFACTORS_NAV_BUTTON_SELECTOR = `${SUCCESSFACTORS_NEXT_BUTTON_SELECTOR}, ${SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR}`;
// one value for driver/navigation, sites/amazon/index
export const AMAZON_ACTIVE_FORM_SELECTOR = ".application-content .question-form.active, .question-form.active";
// driver/validity
export const MAX_PATTERNS = 64;
export const FLAGS = ['valueMissing', 'typeMismatch', 'patternMismatch', 'tooLong', 'tooShort', 'rangeUnderflow', 'rangeOverflow', 'stepMismatch', 'badInput', 'customError', 'valid'];
// one value for sites/amazon/index, driver/navigation
export const AMAZON_NAV_BUTTON_SELECTOR = SUBMIT_BUTTON_SELECTORS.join(", ");
