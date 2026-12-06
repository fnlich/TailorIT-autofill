var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "submit", () => submit),
  parcelHelpers.export(exports, "extraction", () => extraction),
  parcelHelpers.export(exports, "pronouns", () => pronouns),
  parcelHelpers.export(exports, "resume", () => resume),
  parcelHelpers.export(exports, "locationField", () => locationField),
  parcelHelpers.export(exports, "ops", () => ops),
  parcelHelpers.export(exports, "autocheck", () => autocheck),
  parcelHelpers.export(exports, "labels", () => labels),
  parcelHelpers.export(exports, "timing", () => timing);
var _siteRulesSession = require("~contents/shared/site-rules-session"),
  _siteAccessors = require("~core/site-rules/site-accessors"),
  _leverJson = require("~remote-rules/sites/lever.json"),
  _leverJsonDefault = parcelHelpers.interopDefault(_leverJson);
let SITE_KEY = "lever",
  accessors = (0, _siteAccessors.createSiteRuleAccessors)({
    siteKey: SITE_KEY,
    builtin: _leverJsonDefault.default,
    getSnapshotRules: () => {
      let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)();
      return snapshot && snapshot.siteKey === SITE_KEY ? snapshot.rules : null
    }
  }),
  first = list => list[0] ?? "",
  submit = {
    buttonXp: () => first(accessors.selectorList("SUBMIT_BUTTON_XP")),
    exactButtonXp: () => first(accessors.selectorList("SUBMIT_EXACT_BUTTON_XP")),
    successXpList: () => accessors.selectorList("SUBMIT_SUCCESS_XP")
  },
  extraction = {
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
  },
  pronouns = {
    textFieldId: () => first(accessors.selectorList("CUSTOM_PRONOUNS_TEXT_FIELD_ID")),
    optionId: () => first(accessors.selectorList("CUSTOM_PRONOUNS_OPTION_ID")),
    textFieldXp: () => first(accessors.selectorList("CUSTOM_PRONOUNS_TEXT_FIELD_XP")),
    fallbackText: () => first(accessors.answerList("CUSTOM_PRONOUNS_FALLBACK_TEXT"))
  },
  resume = {
    uploadInputCss: () => accessors.css("RESUME_UPLOAD_INPUT_CSS"),
    uploadInputAltCss: () => accessors.css("RESUME_UPLOAD_INPUT_ALT_CSS"),
    uploadContainerCss: () => accessors.css("RESUME_UPLOAD_CONTAINER_CSS"),
    hasFileClass: () => first(accessors.selectorList("RESUME_HAS_FILE_CLASS")),
    fieldLabel: () => first(accessors.labelList("RESUME_FIELD_LABEL"))
  },
  locationField = {
    inputCss: () => accessors.css("LOCATION_INPUT_CSS"),
    hiddenInputCss: () => accessors.css("LOCATION_HIDDEN_INPUT_CSS")
  },
  ops = {
    applicationFormTabId: () => first(accessors.selectorList("APPLICATION_FORM_TAB_ID")),
    selectByLabelXp: label => accessors.selectorTemplate("SELECT_BY_LABEL_XP_TPL", { label: label }),
    checkboxAltTextCss: () => accessors.css("CHECKBOX_ALT_TEXT_CSS")
  },
  autocheck = {
    keywords: () => accessors.labelList("AUTOCHECK_CHECKBOX_KEYWORDS").map(keyword => keyword.toLowerCase()),
    textStripRegExp: () => accessors.labelRegExp("CHECKBOX_TEXT_STRIP_PATTERN", "g"),
    defaultValue: () => first(accessors.answerList("AUTOCHECK_DEFAULT_VALUE"))
  },
  labels = {
    requiredMarkRegExp: () => accessors.labelRegExp("REQUIRED_MARK_PATTERN"),
    snapshotRequiredMarkRegExps: () => accessors.labelRegExpList("SNAPSHOT_REQUIRED_MARK_PATTERNS"),
    additionalInfoFallbackLabel: () => first(accessors.labelList("ADDITIONAL_INFO_FALLBACK_LABEL")),
    snapshotSkipLabels: () => accessors.labelList("SNAPSHOT_SKIP_LABELS"),
    dateFieldLabel: () => first(accessors.labelList("DATE_FIELD_LABEL")),
    dateFormat: () => first(accessors.answerList("DATE_FORMAT")),
    checkboxIgnoredOptionTexts: () => accessors.answerList("CHECKBOX_IGNORED_OPTION_TEXTS"),
    selectIgnoredOptionTexts: () => accessors.answerList("SELECT_IGNORED_OPTION_TEXTS")
  },
  timing = {
    prefillTabClickDelayMs: () => accessors.param("PREFILL_TAB_CLICK_DELAY_MS", 500),
    selectCommitDelayMs: () => accessors.param("SELECT_COMMIT_DELAY_MS", 500),
    radioCommitDelayMs: () => accessors.param("RADIO_COMMIT_DELAY_MS", 500),
    checkboxClickDelayMs: () => accessors.param("CHECKBOX_CLICK_DELAY_MS", 200)
  }
