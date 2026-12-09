// Constant values of sites/adp-myjobs: each defined here once and imported where it is used.
// sites/adp-myjobs/education
export const EDUCATION_LABEL_ALIASES = {
  "School/University Name": "School",
  "Education Level": "Degree"
};
// sites/adp-myjobs/index
export const MAX_COMBO_QUESTION_ROUNDS = 8;
// sites/adp-myjobs/operations
export const RESUME_GROUP_SELECTOR = 'adp-form-group[data-name="resume"], adp-form-group[id$="__group__resume"]';
export const RESUME_UPLOAD_BUTTON_SELECTOR = 'sdf-button[aria-label^="upload" i], [role="button"][aria-label^="upload" i], sdf-button[icon="action-refresh"], sdf-button[icon="action-upload"]';
export const RESUME_PREVIEW_BUTTON_SELECTOR = 'sdf-button[aria-label^="open resume" i], [role="button"][aria-label^="open resume" i], sdf-button[icon="action-show"]';
export const FOCUS_PANE_SELECTOR = "sdf-focus-pane";
export const SAVE_BUTTON_SELECTOR = 'sdf-button[aria-label="save" i], button[aria-label="save" i], [role="button"][aria-label="save" i]';
// sites/adp-myjobs/operations (in findVisibleFilterInput)
export const FILTER_SELECTOR = 'input[part="filter-input"], input#select-filter-input, input.filter, input[aria-label*="filter" i], input[placeholder*="Filter" i]';
// sites/adp-myjobs/operations (in findFilterClearButton)
export const CLEAR_BUTTON_SELECTOR = 'button.filter-input-clear, button[aria-label="[CLEAR_BUTTON]"], [role="button"].filter-input-clear';
export const SCROLL_STALL_TIMEOUT_MS = 4000;
export const SCROLL_SEARCH_TIMEOUT_MS = 20000;
