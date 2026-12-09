// Constant values of sites/avature: each defined here once and imported where it is used.
// sites/avature/answer
export const IGNORED_LABEL_PATTERNS = [/^job country$/i, /^job lob2$/i, /^job region$/i, /^job record type$/i, /^source/i, /^record type/i, /^dedupingby$/i];
export const LABEL_PUNCTUATION_REGEX = /[^a-zA-Z0-9\s\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g;
// sites/avature/combo-questions
export const STATE_LABELS = new Set(["state", "province", "state / province", "home state / province"]);
export const PLACEHOLDER_OPTIONS = new Set(["", "select an option", "select a state / province", "not required"]);
// sites/avature/country
export const COUNTRY_ALIAS_GROUPS = [["us", "usa", "u s", "u s a", "united states", "united states of america"], ["ca", "canada"], ["uk", "gb", "great britain", "united kingdom", "united kingdom of great britain and northern ireland"]];
// sites/avature/dataset-entries
export const DATASET_ENTRY_SELECTOR = 'div[id*="multipleDatasetEntry_"], fieldset.datasetField__row';
export const DATASET_CONTAINER_SELECTOR = ".multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField, .datasetcontent, .datasetField";
// sites/avature/dataset-entries (in getAvatureDatasetAddScope)
export const ADD_ROW_SELECTOR = 'a[id*="addRowFor"]';
// sites/avature/education-operation
export const MAX_CLIENT_SEARCH_ROUNDS = 5;
export const MAJOR_LABEL_REGEX = /\b(?:major|speciali[sz]ation|field of study|area of study|discipline)\b/i;
export const SCHOOL_LABEL_REGEX = /\b(?:institution|program|school|university|college)\b/i;
export const MINOR_LABEL_REGEX = /\bminor\b/i;
// sites/avature/index
export const MAX_COMBO_REFILL_ROUNDS = 3;
// sites/avature/operations
export const STATE_FIELD_LABELS = new Set(["state", "province", "state/province", "state / province", "home state/province", "home state / province"]);
export const STATE_PLACEHOLDER_OPTION_TEXTS = new Set(["", "select an option", "select a state/province", "not required"]);
// sites/avature/operations (in fillOtherEmployerInput)
export const FILL_OTHER_EMPLOYER_INPUT_TIMEOUT = 2500;
// sites/avature/operations (in fillEndDateIfNeeded)
export const FILL_END_DATE_IF_NEEDED_TIMEOUT = 4000;
// sites/avature/rule
export const EDUCATION_KEYWORDS = ["school", "degree", "university"];
export const EMPLOYMENT_KEYWORDS = ["employment", "work", "job", "company", "employer", "title"];
export const LABEL_XPATH = './/label | .//legend | .//div[contains(@class, "tc_formLabel")] | .//div[contains(@class, "labelText")] | .//div[contains(@class, "datasetlabelText")] | .//p[contains(@class, "tc_formLabel")] | .//span[contains(@class, "tc_formTitle")]';
export const DATASET_ENTRY_XPATH = './/div[contains(@id, "multipleDatasetEntry_") and not(contains(@class, "TableSampleRow"))] | .//fieldset[contains(@class, "datasetField__row") and not(contains(@class, "datasetField__row--sample"))]';
export const DATASET_WRAPPER_SELECTOR = ".multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField";
export const DATASET_ROW_SELECTOR = '[id*="multipleDatasetEntry_"], .datasetField__row';
export const DATASET_SELECTOR = `${DATASET_WRAPPER_SELECTOR}, ${DATASET_ROW_SELECTOR}`;
export const YEAR_MONTH_DESCRIPTION = "Return value must be in YYYY-MM format.";
export const DEFAULT_DATE_FORMAT = "YYYY-MM";
// sites/avature/rule (in findSelect2ResultsContainer)
export const RESULTS_SELECTORS = [".select2-container--open .select2-results__options", ".select2-dropdown .select2-results__options", '.select2-results__options[aria-expanded="true"]', '.select2-results__options[aria-hidden="false"]'];
// sites/avature/salary
export const AVATURE_NUMERIC_SALARY_DESCRIPTION = "Return a single non-negative number for salary. Do not include currency symbols, grouping commas, a range, units, or explanatory text.";
// sites/avature/submit-button
export const AVATURE_TRACKING_BUTTON_XPATH = '//button[(@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft"))] | //button[@type="submit" and (contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "next") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "continue") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "continue") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish"))] | //input[(@type="submit" or @type="button") and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft")) and not(contains(translate(@name, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@id, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back"))]';
export const AVATURE_FINAL_SUBMIT_BUTTON_XPATH = '//button[@type="submit" and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and (contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(normalize-space(.), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft"))] | //input[(@type="submit" or @type="button") and (@name="save" or @id="saveButton" or contains(@id, "-save") or contains(concat(" ", normalize-space(@class), " "), " saveButton ") or contains(@class, "submit")) and (contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "submit") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "apply") or contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "finish")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "previous")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@value, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "draft")) and not(contains(translate(@name, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back")) and not(contains(translate(@id, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "back"))]';
