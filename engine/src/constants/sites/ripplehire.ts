// Constant values of sites/ripplehire: each defined here once and imported where it is used.
// sites/ripplehire/entry-navigation
export const ENTRY_TIMEOUT_MS = 15000;
export const OPEN_FORM_FAILED_MESSAGE = "Autofill could not open the application form. Please open it manually and try again.";
export const JOB_CHANGED_MESSAGE = "The job page changed while opening the application. Please click Autofill again on the intended job.";
// sites/ripplehire/index
export const LOCATION_CLIENT_SEARCH_LOG_PREFIX = "[RippleHire][locationClientSearch]";
export const LOCATION_CLIENT_SEARCH_STEP_LOG_PREFIX = "[RippleHire][locationClientSearchStep]";
export const MAX_LOGGED_ROUNDS = 5;
export const MAX_LOGGED_CANDIDATES = 25;
export const MAX_LOGGED_ELAPSED_MS = 60000;
export const MAX_FAILURE_REASON_LENGTH = 128;
export const KNOWN_FAILURE_REASONS = new Set(["missing-original-answer", "request-error", "invalid-response", "round-limit", "invalid-search-request", "changed-resolve-session-id", "repeated-search", "capture-error", "invalid-capture-result", "capture-failed", "candidate-limit", "invalid-candidates", "invalid-candidate", "duplicate-candidate", "invalid-selection", "commit-failed", "commit-error", "empty", "retryable-failure", "resolver-exception"]);
// sites/ripplehire/location-client-search
export const CLEAR_TIMEOUT_MS = 250;
// sites/ripplehire/location-typeahead
export const BOOTSTRAP_MENU_SELECTOR = "ul.typeahead.dropdown-menu[role=listbox]";
export const PAC_CONTAINER_SELECTOR = ".pac-container";
export const PAC_INPUT_SELECTOR = "#currentLocation[name=currentLocation].pac-target-input";
export const NO_RESULTS_SELECTOR = ".no-results, [data-no-results=true]";
export const LOADING_SELECTOR = ".loading, .typeahead-loading, [data-loading=true]";
export const POLL_INTERVAL_MS = 10;
export const SEARCH_TIMEOUT_MS = 3000;
export const COMMIT_TIMEOUT_MS = 1000;
// sites/ripplehire/operations
export const OPEN_RESUME_SELECTOR = "#openResume, .openResume";
export const RESUME_FILE_INPUT_SELECTOR = '#resumeDrag, #myModal input[type="file"], input[type="file"][name="resume"]';
export const RESUME_SUBMIT_SELECTOR = "#resumeSumbmit";
export const RESUME_MODAL_SELECTOR = "#myModal";
export const ANALYZING_FILES_SELECTOR = ".analyzing-files";
export const FILE_PREVIEW_SELECTOR = ".file-preview, .change-files";
export const FILE_READY_TIMEOUT_MS = 10000;
export const FILE_READY_POLL_INTERVAL_MS = 150;
export const TRACKED_INPUT_TYPES = ["text", "email", "tel", "search", "url", "number", "date"];
export const PARSING_STABLE_MS = 800;
export const PARSING_TIMEOUT_MS = 15000;
export const PARSING_POLL_INTERVAL_MS = 200;
// sites/ripplehire/rules
export const EXPECTED_SALARY_DESCRIPTION = "Please return the expected salary amount as a number in USD. Do not include currency symbols, commas, or units.";
// sites/ripplehire/skills-operation (in createLetterKeyEvent)
export const KEY_CODE = 65;
// sites/ripplehire/submit-tracking
export const SUBMIT_APPLICATION_TEXT = "submit application";
