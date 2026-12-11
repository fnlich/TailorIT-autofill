// Constant values of background: each defined here once and imported where it is used.
// background/icims-auth-continuation
export const ICIMS_AUTH_TTL_MS = 600000;
// background/handlers/resolveCapturedMetaCareersLocation
export const META_CAREERS_LOCATION_RETRYABLE_FAILURE = { action: "RETRYABLE_FAILURE", selected_values: [] };
// background/meta-careers-location-request-capture
export const META_CAREERS_LOCATION_REQUEST_CAPTURE_ALLOWED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "x-asbd-id", "x-fb-lsd", "x-requested-with"]);
export const META_CAREERS_LOCATION_CAPTURE_TTL_MS = 5000;
// background/meta-careers-location-resolve (2026-12-10, TailorIT: the city the reference's backend chose from Meta's
// own search, chosen in the worker; engine/README.md "Changes since v4.0")
export const META_CAREERS_LOCATION_RETURN_EMPTY = { action: "RETURN_EMPTY", selected_values: [] };
/** How long the replay of Meta's city search may take in the page. */
export const META_CAREERS_LOCATION_REPLAY_TIMEOUT_MS = 8000;
/** An answer to it read past this size is not read. */
export const META_CAREERS_LOCATION_REPLAY_MAX_BYTES = 1000000;
/** What Meta writes before the JSON of an answer, so that no page can run it as a script. */
export const META_CAREERS_RESPONSE_PREFIX_REGEX = /^\s*for\s*\(\s*;\s*;\s*\)\s*;/;
/** The keys of a city entry of Meta's typeahead answer that hold its text, in the order read. */
export const META_CAREERS_CITY_TEXT_KEYS = ["text", "title", "name", "label"];
/** 2026-12-10 (the audit's review, D-2): a city's other names, each compared as the name it maps to ("Bangalore,
 *  Karnataka" is Bengaluru's), written as compared: no case, accents, dots or apostrophes; a hyphen a space. */
export const META_CAREERS_CITY_ALIASES = new Map([
  ["bangalore", "bengaluru"], ["bombay", "mumbai"], ["madras", "chennai"], ["calcutta", "kolkata"], ["poona", "pune"],
  ["gurgaon", "gurugram"], ["cochin", "kochi"], ["trivandrum", "thiruvananthapuram"], ["mysore", "mysuru"],
  ["mangalore", "mangaluru"], ["trichy", "tiruchirappalli"], ["benares", "varanasi"], ["banaras", "varanasi"],
  ["baroda", "vadodara"], ["peking", "beijing"], ["nanking", "nanjing"], ["saigon", "ho chi minh city"],
  ["rangoon", "yangon"], ["dacca", "dhaka"], ["kiev", "kyiv"], ["new york city", "new york"], ["nyc", "new york"]
]);
/** 2026-12-10 (the audit's review, D-2): a country's other names, each compared as the country list's name
 *  (constants/country.ts COUNTRY_OPTIONS), written as compared. No two-letter code that is also a state's (CA, IN): a
 *  state's code is compared as its state (constants/general.ts STATE_MAP). */
export const META_CAREERS_COUNTRY_ALIASES = new Map([
  ["us", "united states"], ["usa", "united states"], ["united states of america", "united states"],
  ["uk", "united kingdom"], ["gb", "united kingdom"], ["great britain", "united kingdom"], ["britain", "united kingdom"],
  ["uae", "united arab emirates"], ["turkey", "turkiye"], ["russia", "russian federation"],
  ["czechia", "czech republic"], ["the netherlands", "netherlands"], ["holland", "netherlands"],
  ["hong kong", "hong kong sar"], ["viet nam", "vietnam"], ["republic of korea", "south korea"], ["burma", "myanmar"]
]);
// background/oracle-education-lov-main-world-capture
export const ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS = 6000;
// background/phenom-school-main-world-capture
export const PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_ALLOWED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "x-csrf-token"]);
export const PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS = 15000;
// background/phenom-school-request-capture
export const CAPTURED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "cookie", "origin", "referer", "x-csrf-token"]);
// background/tab-job-id-context
export const TAB_JOB_ID_TTL_MS = 1800000;
export const EQUIVALENT_HOST_GROUPS = [["jobs.intuit.com", "intuit.avature.net", "intuit-quiz.app.intuit.com"], ["ultipro.com", "ultipro.ca", "rec.pro.ukg.net"]];
export const TAILORIT_DOMAINS = ["tailorit.org", "tailorit-inter.com"];
