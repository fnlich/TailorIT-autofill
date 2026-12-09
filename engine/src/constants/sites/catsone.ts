// Constant values of sites/catsone: each defined here once and imported where it is used.
// sites/catsone/answer
export const STATE_LABELS = new Set(["state", "state province"]);
export const COUNTRY_LABELS = new Set(["country", "country region", "country territory", "country of residence", "residence country"]);
// sites/catsone/call-time
export const CATSONE_CALL_TIME_DESCRIPTION = "This asks for a preferred time to contact the candidate, not a phone number. Return only an explicitly provided availability time or time window, including timezone if provided. Do not invent availability.";
// sites/catsone/index
export const SUBMIT_BUTTON_XPATH = './/button[@type="submit"] | .//input[@type="submit"] | .//button[.//span[normalize-space()="Submit Application"]] | .//button[contains(@class, "submit")] | .//button[contains(normalize-space(.), "Submit")] | .//button[contains(normalize-space(.), "Apply")] | .//button[contains(normalize-space(.), "Send")] | .//input[contains(@value, "Submit")] | .//input[contains(@value, "Apply")]';
// sites/catsone/operations
export const UPLOAD_START_TIMEOUT = 2000;
export const RESUME_PARSE_TIMEOUT = 20000;
export const FIELDS_SETTLE_DURATION = 500;
export const FIELDS_SETTLE_TIMEOUT = 5000;
// sites/catsone/rules
export const TEXT_INPUT_TYPES = ["text", "email", "tel", "number", "url", "password", "date"];
export const TEXT_INPUT_SELECTOR = 'input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="url"], input[type="password"], input[type="date"], textarea';
export const DEFAULT_DATE_FORMAT = "MM-DD-YYYY";
export const SNAPSHOT_IGNORED_TYPES = new Set(["hidden", "file", "button", "submit", "reset"]);
export const CAPTCHA_RESPONSE_REGEX = /(?:^|[-_])(?:g-)?recaptcha-response|(?:^|[-_])h-captcha-response|(?:^|[-_])captcha-response/;
