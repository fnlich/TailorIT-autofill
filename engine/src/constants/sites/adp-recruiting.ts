// Constant values of sites/adp-recruiting: each defined here once and imported where it is used.
// sites/adp-recruiting/operations (in isStateProvinceField)
export const STATE_LABEL_KEYS = ["state", "province", "stateprovince", "provincestate", "stateregion", "stateterritory", "stateprov", "stateprovinceterritory"];
// sites/adp-recruiting/rules
export const ADP_RECRUITING_PAGER_NEXT_ATTACH = "thePagerDualNext";
export const VSID_CONTAINER_SELECTOR = ".vdl-accordian-panel.applicationvsid-main-container, .applicationvsid-main-container";
export const FIELD_CONTAINER_XPATH = `
  .//div[contains(@class, "element") and (
    .//label or
    .//*[contains(@class, "mdf-label")]
  )]
  | .//*[contains(@class, "mdf-validated-field") and child::*[contains(@class, "mdf-label")]]
`;
// sites/adp-recruiting/rules (in resolveCheckableGroupLabel)
export const QUESTION_TEXT_SELECTORS = ["legend", "h1, h2, h3, h4, h5, h6", ".preamble", ".bold", ".qLabel", '[class*="question"]', '[class*="Question"]', '[class*="title"]', '[class*="Title"]', "p"];
export const DASH_WRAPPED_TEXT_REGEX = /^[\s\u200B\u2014\u2013-]+(.+?)[\s\u200B\u2014\u2013-]+$/;
export const TEXT_INPUT_SELECTOR = 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="number"], textarea';
