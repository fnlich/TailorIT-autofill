import { getCurrentSiteRulesSnapshot } from "../../fill/shared/site-rules-session";
import { createSiteRuleAccessors } from "../../core/site-rules/site-accessors";
import leverJson from "../../constants/site-rules/lever.json";
import { SITE_KEY } from "../../constants/sites/lever";
const accessors = createSiteRuleAccessors({
  siteKey: SITE_KEY,
  builtin: leverJson,
  getSnapshotRules: () => {
    const snapshot = getCurrentSiteRulesSnapshot();
    return snapshot && snapshot.siteKey === SITE_KEY ? snapshot.rules : null;
  }
});
const first = list => list[0] ?? "";
export const submit = {
  buttonXp: () => first(accessors.selectorList("SUBMIT_BUTTON_XP")),
  exactButtonXp: () => first(accessors.selectorList("SUBMIT_EXACT_BUTTON_XP")),
  successXpList: () => accessors.selectorList("SUBMIT_SUCCESS_XP")
};
export const extraction = {
  questionBlockXp: () => first(accessors.selectorList("QUESTION_BLOCK_XP")),
  applicationLabelXp: () => first(accessors.selectorList("APPLICATION_LABEL_XP")),
  applicationFieldXp: () => first(accessors.selectorList("APPLICATION_FIELD_XP")),
  additionalBlockClass: () => first(accessors.selectorList("ADDITIONAL_BLOCK_CLASS")),
  additionalInfoTextareaCss: () => accessors.css("ADDITIONAL_INFO_TEXTAREA_CSS"),
  labelTextDivXp: () => first(accessors.selectorList("LABEL_TEXT_DIV_XP")),
  labelFirstTextNodeXp: () => first(accessors.selectorList("LABEL_FIRST_TEXT_NODE_XP")),
  requiredMarkXp: () => first(accessors.selectorList("REQUIRED_MARK_XP")),
  complexSectionXpList: () => accessors.selectorList("COMPLEX_SECTION_XP"),
  checkboxInputXp: () => first(accessors.selectorList("CHECKBOX_INPUT_XP")),
  optionLabelXp: () => first(accessors.selectorList("OPTION_LABEL_XP")),
  textInputXp: () => first(accessors.selectorList("TEXT_INPUT_XP")),
  snapshotTextInputXp: () => first(accessors.selectorList("SNAPSHOT_TEXT_INPUT_XP")),
  fileInputXp: () => first(accessors.selectorList("FILE_INPUT_XP")),
  selectXp: () => first(accessors.selectorList("SELECT_XP")),
  optionXp: () => first(accessors.selectorList("OPTION_XP")),
  radioInputXp: () => first(accessors.selectorList("RADIO_INPUT_XP")),
  radioInputCss: () => accessors.css("RADIO_INPUT_CSS"),
  optionTextSiblingXp: () => first(accessors.selectorList("OPTION_TEXT_SIBLING_XP")),
  optionTextFallbackXp: () => first(accessors.selectorList("OPTION_TEXT_FALLBACK_XP")),
  eeoOptionTextCss: () => accessors.css("EEO_OPTION_TEXT_CSS"),
  eeoOptionDescCss: () => accessors.css("EEO_OPTION_DESC_CSS")
};
export const pronouns = {
  textFieldId: () => first(accessors.selectorList("CUSTOM_PRONOUNS_TEXT_FIELD_ID")),
  optionId: () => first(accessors.selectorList("CUSTOM_PRONOUNS_OPTION_ID")),
  textFieldXp: () => first(accessors.selectorList("CUSTOM_PRONOUNS_TEXT_FIELD_XP")),
  fallbackText: () => first(accessors.answerList("CUSTOM_PRONOUNS_FALLBACK_TEXT"))
};
export const resume = {
  uploadInputCss: () => accessors.css("RESUME_UPLOAD_INPUT_CSS"),
  uploadInputAltCss: () => accessors.css("RESUME_UPLOAD_INPUT_ALT_CSS"),
  uploadContainerCss: () => accessors.css("RESUME_UPLOAD_CONTAINER_CSS"),
  hasFileClass: () => first(accessors.selectorList("RESUME_HAS_FILE_CLASS")),
  fieldLabel: () => first(accessors.labelList("RESUME_FIELD_LABEL"))
};
export const locationField = {
  inputCss: () => accessors.css("LOCATION_INPUT_CSS"),
  hiddenInputCss: () => accessors.css("LOCATION_HIDDEN_INPUT_CSS")
};
export const ops = {
  applicationFormTabId: () => first(accessors.selectorList("APPLICATION_FORM_TAB_ID")),
  selectByLabelXp: label => accessors.selectorTemplate("SELECT_BY_LABEL_XP_TPL", {
    label
  }),
  checkboxAltTextCss: () => accessors.css("CHECKBOX_ALT_TEXT_CSS")
};
export const autocheck = {
  keywords: () => accessors.labelList("AUTOCHECK_CHECKBOX_KEYWORDS").map(keyword => keyword.toLowerCase()),
  textStripRegExp: () => accessors.labelRegExp("CHECKBOX_TEXT_STRIP_PATTERN", "g"),
  defaultValue: () => first(accessors.answerList("AUTOCHECK_DEFAULT_VALUE"))
};
export const labels = {
  requiredMarkRegExp: () => accessors.labelRegExp("REQUIRED_MARK_PATTERN"),
  snapshotRequiredMarkRegExps: () => accessors.labelRegExpList("SNAPSHOT_REQUIRED_MARK_PATTERNS"),
  additionalInfoFallbackLabel: () => first(accessors.labelList("ADDITIONAL_INFO_FALLBACK_LABEL")),
  snapshotSkipLabels: () => accessors.labelList("SNAPSHOT_SKIP_LABELS"),
  dateFieldLabel: () => first(accessors.labelList("DATE_FIELD_LABEL")),
  dateFormat: () => first(accessors.answerList("DATE_FORMAT")),
  checkboxIgnoredOptionTexts: () => accessors.answerList("CHECKBOX_IGNORED_OPTION_TEXTS"),
  selectIgnoredOptionTexts: () => accessors.answerList("SELECT_IGNORED_OPTION_TEXTS")
};
export const timing = {
  prefillTabClickDelayMs: () => accessors.param("PREFILL_TAB_CLICK_DELAY_MS", 500),
  selectCommitDelayMs: () => accessors.param("SELECT_COMMIT_DELAY_MS", 500),
  radioCommitDelayMs: () => accessors.param("RADIO_COMMIT_DELAY_MS", 500),
  checkboxClickDelayMs: () => accessors.param("CHECKBOX_CLICK_DELAY_MS", 200)
};
