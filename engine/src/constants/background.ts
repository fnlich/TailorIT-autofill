// Constant values of background: each defined here once and imported where it is used.
// background/handlers/openDayforcePolicyTab
export const ALLOWED_POLICY_URLS = new Set(["https://www.dayforce.com/privacy", "https://www.dayforce.com/terms"]);
// background/icims-auth-continuation
export const ICIMS_AUTH_TTL_MS = 600000;
// background/meta-careers-location-request-capture
export const META_CAREERS_LOCATION_REQUEST_CAPTURE_ALLOWED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "x-asbd-id", "x-fb-lsd", "x-requested-with"]);
export const META_CAREERS_LOCATION_CAPTURE_TTL_MS = 5000;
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
