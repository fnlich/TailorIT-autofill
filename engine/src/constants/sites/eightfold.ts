// Constant values of sites/eightfold: each defined here once and imported where it is used.
// sites/eightfold
export const PHONE_COUNTRY_CODE_LABELS = new Set(["country code", "country phone code", "phone country code", "phone code", "phone country phone code"]);
export const PHONE_NUMBER_LABELS = new Set(["number", "phone", "phone number", "phone phone number", "phone device type", "phone phone device type", "phone extension", "phone phone extension"]);
export const MAX_DYNAMIC_FIELD_ROUNDS = 24;
export const DYNAMIC_FIELD_IDLE_TIMEOUT_MS = 2500;
export const MAX_SELECT_HYDRATION_ROUNDS = 4;
export const MAX_PENDING_HYDRATION_RETRIES = 1;
// sites/eightfold/careerhub
export const MAX_DYNAMIC_RULE_ROUNDS = 4;
export const DYNAMIC_RULE_SETTLE_DELAY_MS = 600;
export const DYNAMIC_RULE_QUIET_PERIOD_MS = 200;
export const DYNAMIC_RULE_SETTLE_MAX_WAIT_MS = 1600;
// sites/eightfold/location-operation
export const LOCATION_SUGGEST_PATH = "/api/suggest";
export const LOCATION_SUGGEST_DICTIONARY = "location_noarea";
// sites/eightfold/operations
export const PILL_VALUE_SELECTOR = '[data-testid="pill-value"], .pill-tag:not(.add-pill-tag), .selected-pill, [role="listitem"]';
export const OPERATIONS_MAX_POLL_ATTEMPTS = 8;
export const POLL_INTERVAL_MS = 25;
// one value for sites/eightfold/operations, sites/eightfold/records
export const COMMITTED_VALUE_ATTRIBUTE = "data-tailorit-careerhub-committed-value";
// sites/eightfold/records
export const RECORDS_MAX_POLL_ATTEMPTS = 12;
export const DEFAULT_PAUSE_MS = 25;
export const FIELD_CONTAINER_SELECTOR = ".fieldContainer-3aJo0";
// sites/eightfold/records (in fillCareerHubRecords)
export const FIELD_LABELS = {
  role: "Role / Job Title",
  organization: "Company",
  location: "Location",
  school: "School",
  degree: "Degree",
  major: "Major",
  description: "Description",
  startMonth: "Start Month",
  startYear: "Start Year",
  endMonth: "End Month",
  endYear: "End Year",
  isCurrent: "Currently in this role"
};
// sites/eightfold/records (in getFieldControl)
export const CONTROL_IDS = {
  role: "title",
  organization: "work",
  location: "location",
  school: "school",
  degree: "degree",
  major: "major"
};
// sites/eightfold/records (in getExactOptionControl)
export const LISTBOX_IDS = {
  role: "search-results-title",
  organization: "search-results-work",
  location: "search-results-location",
  school: "search-results-school"
};
// sites/eightfold/rules
export const PREFERENCE_GROUP_LABELS = {
  "question-label-preferred_job_title": "Preferred Roles",
  "question-label-skills": "Preferred Skills",
  "question-label-location": "Preferred Locations"
};
// sites/eightfold/steps
export const ACTIVE_STEP_SELECTOR = '#active-onboarding-step[aria-current="step"]';
export const STEP_BY_ARIA_LABEL = {
  "Personal Info step 1 of 4": "personal-info",
  "Preferences step 2 of 4": "preferences",
  "Experience step 3 of 4": "experience",
  "Education step 4 of 4": "education"
};
