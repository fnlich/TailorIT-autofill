// Constant values of sites/gohire: each defined here once and imported where it is used.
// sites/gohire/index
export const WIDGET_IFRAME_SELECTOR = 'iframe[src*="app.gohire.io/widget/"]';
export const EDIT_AI_ROOT_ID = "tailorit-gohire-edit-ai-root";
export const APPLY_BUTTON_XPATH = '//a[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")] | //button[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")]';
// sites/gohire/rules
export const FIELD_CONTAINER_SELECTOR = ".gh-widget-form-box, .form-group, .input-group, .field";
export const POLL_INTERVAL_MS = 50;
export const RULES_STABLE_MS = 200;
export const EXTRACT_TIMEOUT_MS = 5000;
