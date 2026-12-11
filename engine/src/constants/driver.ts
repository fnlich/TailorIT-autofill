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
// driver/self-fill
/** 2026-12-10 (the audit's S3-02): how long a fill its filler began itself waits for the worker's word on it (`adopt`:
 *  the worker begins a run for it, as a press begins one, reading the profile and the posting), at most. */
export const SELF_START_WAIT_MS = 20_000;
// driver/confirm
/** 2026-12-10 (the audit's S2-01): when the page after a Submit, a new document, is read for the site's success rules
 *  (the reference's resumeAtsSubmission delays), how long its changes are read after that at most, and how far apart. */
export const CONFIRM_READ_DELAYS_MS = [0, 100, 500, 1500];
export const CONFIRM_WATCH_MS = 10_000;
export const CONFIRM_READ_GAP_MS = 100;
/** What a success rule's id may be to be answered (the reference's ids: letters, digits, '-' and '_'). */
export const CONFIRM_RULE_ID = /^[A-Za-z0-9_-]{1,100}$/;
/** Jacobs' page after submitting, read by its address alone (the reference's ats-job-applied.ts "jacobs-url-confirm"). */
export const JACOBS_URL_CONFIRM_RULE = "jacobs-url-confirm";
export const JACOBS_SUCCESS_PATH = "/en_US/careers/Success";
