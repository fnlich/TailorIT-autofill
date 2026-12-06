var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "primeMyWorkdayPageSnapshot", () => primeMyWorkdayPageSnapshot),
  parcelHelpers.export(exports, "fiberBridge", () => fiberBridge),
  parcelHelpers.export(exports, "checkboxControl", () => checkboxControl),
  parcelHelpers.export(exports, "searchDropdown", () => searchDropdown),
  parcelHelpers.export(exports, "listboxDropdown", () => listboxDropdown),
  parcelHelpers.export(exports, "promptOptions", () => promptOptions),
  parcelHelpers.export(exports, "countryPhoneCode", () => countryPhoneCode),
  parcelHelpers.export(exports, "comboQuestions", () => comboQuestions),
  parcelHelpers.export(exports, "pageShell", () => pageShell),
  parcelHelpers.export(exports, "ruleExtraction", () => ruleExtraction),
  parcelHelpers.export(exports, "experienceSections", () => experienceSections),
  parcelHelpers.export(exports, "stepNames", () => stepNames),
  parcelHelpers.export(exports, "agreements", () => agreements),
  parcelHelpers.export(exports, "addButtons", () => addButtons),
  parcelHelpers.export(exports, "fieldLabels", () => fieldLabels),
  parcelHelpers.export(exports, "placeholders", () => placeholders),
  parcelHelpers.export(exports, "searchFields", () => searchFields),
  parcelHelpers.export(exports, "checkboxOptions", () => checkboxOptions),
  parcelHelpers.export(exports, "pageText", () => pageText),
  parcelHelpers.export(exports, "workdayApi", () => workdayApi),
  parcelHelpers.export(exports, "answerFormatting", () => answerFormatting),
  parcelHelpers.export(exports, "submitTracking", () => submitTracking),
  parcelHelpers.export(exports, "accountFlow", () => accountFlow),
  parcelHelpers.export(exports, "accountFlowText", () => accountFlowText),
  parcelHelpers.export(exports, "accountFlowTiming", () => accountFlowTiming),
  parcelHelpers.export(exports, "paginationObserver", () => paginationObserver);
var _siteRulesSession = require("~contents/shared/site-rules-session"),
  _siteAccessors = require("~core/site-rules/site-accessors"),
  _myworkdayJson = require("~remote-rules/sites/myworkday.json"),
  _myworkdayJsonDefault = parcelHelpers.interopDefault(_myworkdayJson);
let SITE_KEY = "myworkday",
  siteRules = (0, _siteAccessors.createSiteRuleAccessors)({
    siteKey: SITE_KEY,
    builtin: _myworkdayJsonDefault.default,
    getSnapshotRules: () => {
      let currentSnapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)();
      if (currentSnapshot && currentSnapshot.siteKey === SITE_KEY) return currentSnapshot.rules;
      let pageSnapshot = (0, _siteRulesSession.getSiteRulesPageSnapshot)(SITE_KEY);
      return pageSnapshot ? pageSnapshot.rules : null
    }
  }),
  primeMyWorkdayPageSnapshot = () => {
    (0, _siteRulesSession.primeSiteRulesPageSnapshot)(SITE_KEY)
  },
  POLL_INTERVAL_BOUNDS = { min: 10, max: 2e3 },
  SHORT_DELAY_BOUNDS = { max: 5e3 },
  MAX_TIMEOUT_MS = 6e4,
  TIMEOUT_BOUNDS = { max: MAX_TIMEOUT_MS },
  positiveIntegerBounds = max => ({ integer: true, min: 1, max: max }),
  COUNT_BOUNDS_6 = positiveIntegerBounds(6),
  COUNT_BOUNDS_10 = positiveIntegerBounds(10),
  COUNT_BOUNDS_20 = positiveIntegerBounds(20),
  COUNT_BOUNDS_50 = positiveIntegerBounds(50),
  COUNT_BOUNDS_100 = positiveIntegerBounds(100),
  DISTANCE_PX_BOUNDS = { max: 2e3 },
  COUNT_BOUNDS_600 = positiveIntegerBounds(600),
  TRANSITION_TTL_BOUNDS = { min: 1e4, max: 3e5 },
  firstOrEmpty = list => list[0] ?? "",
  getBuiltinList = (section, key) => {
    let builtinValue = _myworkdayJsonDefault.default[section][key];
    return Array.isArray(builtinValue) ? builtinValue : []
  },
  containsQuote = text => text.includes('"') || text.includes("'"),
  unquotedListOrBuiltin = (section, key, list) => {
    let unquotedEntries = list.filter(entry => !containsQuote(entry));
    return unquotedEntries.length
      ? unquotedEntries
      : getBuiltinList(section, key).filter(builtinEntry => !containsQuote(builtinEntry))
  },
  safeLabelList = key => unquotedListOrBuiltin("labelPatterns", key, siteRules.labelList(key)),
  safeAnswerList = key => unquotedListOrBuiltin("answerMaps", key, siteRules.answerList(key)),
  safeSelector = key => firstOrEmpty(unquotedListOrBuiltin("selectorTables", key, siteRules.selectorList(key))),
  nonEmpty = list => list.filter(entry => "" !== entry),
  toLower = text => text.toLowerCase(),
  lowerNonEmpty = list => nonEmpty(list).map(toLower),
  toWordGroups = list => nonEmpty(list).map(entry => nonEmpty(entry.split("|"))),
  getBuiltinAnswerRecord = key => {
    let record = _myworkdayJsonDefault.default.answerMaps[key];
    return record && !Array.isArray(record) && "object" == typeof record ? record : {}
  },
  lowercaseKeys = record => Object.fromEntries(Object.entries(record).map(([key, value]) => [toLower(key), value])),
  memoSet = (key, getList) => siteRules.memo(`set:${key}`, () => new Set(getList())),
  fiberBridge = {
    requestTimeoutMs: () => siteRules.param("FIBER_REQUEST_TIMEOUT_MS", 3e3, { min: 500, max: MAX_TIMEOUT_MS }),
    optionsResponseTimeoutMs: () => siteRules.param("FIBER_OPTIONS_RESPONSE_TIMEOUT_MS", 1e3, { min: 100, max: MAX_TIMEOUT_MS })
  },
  checkboxControl = {
    fiberConfirmWaitMs: () => siteRules.param("CHECKBOX_FIBER_CONFIRM_WAIT_MS", 500, SHORT_DELAY_BOUNDS),
    clickConfirmWaitMs: () => siteRules.param("CHECKBOX_CLICK_CONFIRM_WAIT_MS", 250, SHORT_DELAY_BOUNDS),
    confirmPollIntervalMs: () => siteRules.param("CHECKBOX_CONFIRM_POLL_INTERVAL_MS", 25, POLL_INTERVAL_BOUNDS),
    stableMs: () => siteRules.param("CHECKBOX_STABLE_MS", 300, { max: 900 }),
    stableTimeoutMs: () => siteRules.param("CHECKBOX_STABLE_TIMEOUT_MS", 1200, { min: 1e3, max: MAX_TIMEOUT_MS }),
    stablePollIntervalMs: () => siteRules.param("CHECKBOX_STABLE_POLL_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS)
  },
  searchDropdown = {
    rootAncestorXp: () => siteRules.xpath("SEARCH_ROOT_ANCESTOR_XP"),
    selectedItemRemoveControlsCss: () => siteRules.css("SELECTED_ITEM_REMOVE_CONTROLS_CSS"),
    selectedItemsXp: () => siteRules.xpath("SELECTED_ITEMS_XP"),
    activeListContainerCss: () => siteRules.css("ACTIVE_LIST_CONTAINER_CSS"),
    promptButtonCss: () => siteRules.css("SEARCH_PROMPT_BUTTON_CSS"),
    optionItemsXp: () => siteRules.xpath("SEARCH_OPTION_ITEMS_XP"),
    activeListOptionItemsXp: () => siteRules.xpath("ACTIVE_LIST_OPTION_ITEMS_XP"),
    removeClickDelayMs: () => siteRules.param("SEARCH_REMOVE_CLICK_DELAY_MS", 50, SHORT_DELAY_BOUNDS),
    clearWaitTimeoutMs: () => siteRules.param("SEARCH_CLEAR_WAIT_TIMEOUT_MS", 1e3, TIMEOUT_BOUNDS),
    pollIntervalMs: () => siteRules.param("SEARCH_POLL_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    promptEscapeCloseTimeoutMs: () => siteRules.param("SEARCH_PROMPT_ESCAPE_CLOSE_TIMEOUT_MS", 300, TIMEOUT_BOUNDS),
    settleDelayMs: () => siteRules.param("SEARCH_SETTLE_DELAY_MS", 50, SHORT_DELAY_BOUNDS),
    promptOpenDelayMs: () => siteRules.param("SEARCH_PROMPT_OPEN_DELAY_MS", 100, SHORT_DELAY_BOUNDS),
    activeInputWaitRetryStale: () => siteRules.param("SEARCH_ACTIVE_INPUT_WAIT_RETRY_STALE", 8, COUNT_BOUNDS_50),
    activeInputWaitRetry: () => siteRules.param("SEARCH_ACTIVE_INPUT_WAIT_RETRY", 1, COUNT_BOUNDS_50),
    mismatchRetryLimit: () => siteRules.param("SEARCH_MISMATCH_RETRY_LIMIT", 2, COUNT_BOUNDS_10),
    virtualScrollEveryNRetry: () => siteRules.param("SEARCH_VIRTUAL_SCROLL_EVERY_N_RETRY", 4, COUNT_BOUNDS_50),
    clickCommitWaitMs: () => siteRules.param("SEARCH_CLICK_COMMIT_WAIT_MS", 250, SHORT_DELAY_BOUNDS),
    multiNextValueDelayMs: () => siteRules.param("SEARCH_MULTI_NEXT_VALUE_DELAY_MS", 200, SHORT_DELAY_BOUNDS),
    closeAfterTabDelayMs: () => siteRules.param("SEARCH_CLOSE_AFTER_TAB_DELAY_MS", 200, SHORT_DELAY_BOUNDS),
    promptCloseTimeoutMs: () => siteRules.param("SEARCH_PROMPT_CLOSE_TIMEOUT_MS", 800, TIMEOUT_BOUNDS),
    slowOptionMaxRetry: () => siteRules.param("SEARCH_SLOW_OPTION_MAX_RETRY", 150, COUNT_BOUNDS_600),
    skillsOptionMaxRetry: () => siteRules.param("SEARCH_SKILLS_OPTION_MAX_RETRY", 30, COUNT_BOUNDS_600),
    defaultNoMatchStableRetry: () => siteRules.param("SEARCH_DEFAULT_NO_MATCH_STABLE_RETRY", 1, COUNT_BOUNDS_50),
    educationNoMatchStableRetry: () => siteRules.param("SEARCH_EDUCATION_NO_MATCH_STABLE_RETRY", 8, COUNT_BOUNDS_50),
    defaultOptionStableRetry: () => siteRules.param("SEARCH_DEFAULT_OPTION_STABLE_RETRY", 2, COUNT_BOUNDS_50),
    resubmitRetryInterval: () => siteRules.param("SEARCH_RESUBMIT_RETRY_INTERVAL", 12, COUNT_BOUNDS_50),
    multiSelectCommitRetryLimit: () => siteRules.param("SEARCH_MULTI_SELECT_COMMIT_RETRY_LIMIT", 2, COUNT_BOUNDS_10),
    multiSelectCommitWaitMs: () => siteRules.param("SEARCH_MULTI_SELECT_COMMIT_WAIT_MS", 800, SHORT_DELAY_BOUNDS),
    activeListWaitRetry: () => siteRules.param("SEARCH_ACTIVE_LIST_WAIT_RETRY", 5, COUNT_BOUNDS_50)
  },
  listboxDropdown = {
    optionsXp: () => siteRules.xpath("LISTBOX_OPTIONS_XP"),
    selectedOptionXp: () => siteRules.xpath("LISTBOX_SELECTED_OPTION_XP"),
    openNoSelectionXp: () => siteRules.xpath("LISTBOX_OPEN_NO_SELECTION_XP"),
    optionCss: () => siteRules.css("LISTBOX_OPTION_CSS"),
    openedListboxCss: () => siteRules.css("OPENED_LISTBOX_CSS"),
    closingOptionsXp: () => siteRules.xpath("CLOSING_LISTBOX_OPTIONS_XP"),
    optionsByIdXp: listboxId => containsQuote(listboxId)
      ? siteRules.xpath("LISTBOX_OPTIONS_XP")
      : siteRules.selectorTemplate("LISTBOX_OPTIONS_BY_ID_XP_TPL", { listboxId: listboxId }),
    buttonByControlsXp: listboxId => siteRules.selectorTemplate(
      "LISTBOX_BUTTON_BY_CONTROLS_XP_TPL",
      { listboxId: containsQuote(listboxId) ? "" : listboxId }
    ),
    expandedButtonXp: () => siteRules.xpath("EXPANDED_LISTBOX_BUTTON_XP"),
    waitPollIntervalMs: () => siteRules.param("LISTBOX_WAIT_POLL_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    openWaitTimeoutMs: () => siteRules.param("LISTBOX_OPEN_WAIT_TIMEOUT_MS", 600, TIMEOUT_BOUNDS),
    closeWaitTimeoutMs: () => siteRules.param("LISTBOX_CLOSE_WAIT_TIMEOUT_MS", 600, TIMEOUT_BOUNDS),
    closeWaitIntervalMs: () => siteRules.param("LISTBOX_CLOSE_WAIT_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    staleDoubleClickGapMs: () => siteRules.param("STALE_LISTBOX_DOUBLE_CLICK_GAP_MS", 20, SHORT_DELAY_BOUNDS),
    optionWaitMs: () => siteRules.param("LISTBOX_OPTION_WAIT_MS", 500, SHORT_DELAY_BOUNDS),
    commitWaitMs: () => siteRules.param("LISTBOX_COMMIT_WAIT_MS", 250, SHORT_DELAY_BOUNDS),
    stableCommitWaitMs: () => siteRules.param("LISTBOX_STABLE_COMMIT_WAIT_MS", 1200, SHORT_DELAY_BOUNDS),
    domAttemptLimit: () => siteRules.param("LISTBOX_DOM_ATTEMPT_LIMIT", 3, COUNT_BOUNDS_10),
    degreeWaitTimeoutMs: () => siteRules.param("DEGREE_LISTBOX_WAIT_TIMEOUT_MS", 2e3, TIMEOUT_BOUNDS),
    degreeWaitIntervalMs: () => siteRules.param("DEGREE_LISTBOX_WAIT_INTERVAL_MS", 100, POLL_INTERVAL_BOUNDS),
    popupMaxDistancePx: () => siteRules.param("LISTBOX_POPUP_MAX_DISTANCE_PX", 240, DISTANCE_PX_BOUNDS)
  },
  promptOptions = {
    waitIntervalMs: () => siteRules.param("PROMPT_OPTIONS_WAIT_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    scrollDelayMs: () => siteRules.param("PROMPT_OPTIONS_SCROLL_DELAY_MS", 80, SHORT_DELAY_BOUNDS),
    waitTimeoutMs: () => siteRules.param("PROMPT_OPTIONS_WAIT_TIMEOUT_MS", 800, TIMEOUT_BOUNDS),
    scrollMaxSteps: () => siteRules.param("PROMPT_OPTIONS_SCROLL_MAX_STEPS", 40, COUNT_BOUNDS_100)
  },
  countryPhoneCode = {
    apiCountryLimit: () => siteRules.param("COUNTRY_PHONE_CODE_API_COUNTRY_LIMIT", 40, COUNT_BOUNDS_100),
    fetchConcurrency: () => siteRules.param("COUNTRY_PHONE_CODE_FETCH_CONCURRENCY", 12, COUNT_BOUNDS_20)
  },
  comboQuestions = {
    settleDelayMs: () => siteRules.param("COMBO_QUESTION_SETTLE_DELAY_MS", 300, SHORT_DELAY_BOUNDS)
  },
  pageShell = {
    countryButtonXp: () => siteRules.xpath("COUNTRY_BUTTON_XP"),
    mainContentXp: () => siteRules.xpath("MAIN_CONTENT_XP"),
    applyFlowPageXp: () => siteRules.xpath("APPLY_FLOW_PAGE_XP"),
    activeStepTitleCss: () => siteRules.css("ACTIVE_STEP_TITLE_CSS"),
    containerBlurClickRepeat: () => siteRules.param("CONTAINER_BLUR_CLICK_REPEAT", 3, COUNT_BOUNDS_10),
    sectionAddWaitPollIntervalMs: () => siteRules.param("SECTION_ADD_WAIT_POLL_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    websiteAddWaitPollIntervalMs: () => siteRules.param("WEBSITE_ADD_WAIT_POLL_INTERVAL_MS", 50, POLL_INTERVAL_BOUNDS),
    loadingClearTimeoutMs: () => siteRules.param("PAGE_LOADING_CLEAR_TIMEOUT_MS", 8e3, TIMEOUT_BOUNDS),
    loadingClearIntervalMs: () => siteRules.param("PAGE_LOADING_CLEAR_INTERVAL_MS", 100, POLL_INTERVAL_BOUNDS),
    formReadyTimeoutMs: () => siteRules.param("FORM_READY_TIMEOUT_MS", 15e3, TIMEOUT_BOUNDS),
    formReadyIntervalMs: () => siteRules.param("FORM_READY_INTERVAL_MS", 200, POLL_INTERVAL_BOUNDS),
    fieldCountStableMaxRounds: () => siteRules.param("FIELD_COUNT_STABLE_MAX_ROUNDS", 10, COUNT_BOUNDS_50),
    fieldCountStableIntervalMs: () => siteRules.param("FIELD_COUNT_STABLE_INTERVAL_MS", 300, SHORT_DELAY_BOUNDS)
  },
  ruleExtraction = {
    maxRetry: () => siteRules.param("RULES_MAX_RETRY", 3, COUNT_BOUNDS_6),
    retryBaseTimeoutMs: () => siteRules.param("RULES_RETRY_BASE_TIMEOUT_MS", 2e3, { max: 1e4 }),
    retryPollIntervalMs: () => siteRules.param("RULES_RETRY_POLL_INTERVAL_MS", 200, POLL_INTERVAL_BOUNDS),
    requiredAbbrXp: () => siteRules.xpath("REQUIRED_ABBR_XP"),
    requiredControlXp: () => siteRules.xpath("REQUIRED_CONTROL_XP"),
    sectionSettleTimeoutMs: () => siteRules.param("RULE_SECTION_SETTLE_TIMEOUT_MS", 2e3, TIMEOUT_BOUNDS),
    sectionSettleIntervalMs: () => siteRules.param("RULE_SECTION_SETTLE_INTERVAL_MS", 150, POLL_INTERVAL_BOUNDS),
    sectionStableReads: () => siteRules.param("RULE_SECTION_STABLE_READS", 4, COUNT_BOUNDS_50)
  },
  experienceSections = {
    educationSectionNames: () => memoSet("EDUCATION_SECTION_NAMES", () => siteRules.labelList("EDUCATION_SECTION_NAMES")),
    employmentSectionNames: () => memoSet("EMPLOYMENT_SECTION_NAMES", () => siteRules.labelList("EMPLOYMENT_SECTION_NAMES")),
    educationHeadingKeyword: () => firstOrEmpty(siteRules.labelList("EDUCATION_HEADING_KEYWORD")),
    myExperienceAliasName: () => firstOrEmpty(siteRules.labelList("MY_EXPERIENCE_SECTION_ALIAS_NAME")),
    myExperienceSectionId: () => safeSelector("MY_EXPERIENCE_SECTION_ID"),
    myExperienceEmploymentSectionXp: () => siteRules.selectorTemplate(
      "MY_EXPERIENCE_EMPLOYMENT_SECTION_XP_TPL",
      { sectionId: safeSelector("MY_EXPERIENCE_SECTION_ID") }
    ),
    myExperienceEmploymentFieldIds: () => safeAnswerList("MY_EXPERIENCE_EMPLOYMENT_FIELD_IDS"),
    myExperiencePanelPrefix: () => firstOrEmpty(safeLabelList("MY_EXPERIENCE_PANEL_PREFIX")),
    employmentGroupAriaPrefixes: () => safeLabelList("EMPLOYMENT_GROUP_ARIA_PREFIXES"),
    structuredGroupAriaPrefixes: () => siteRules.labelList("STRUCTURED_GROUP_ARIA_PREFIXES"),
    groupPanelAriaSuffix: () => firstOrEmpty(safeLabelList("GROUP_PANEL_ARIA_SUFFIX")),
    employmentGroupAutomationIdPrefix: () => safeSelector("EMPLOYMENT_GROUP_AUTOMATION_ID_PREFIX"),
    educationGroupAriaPrefixesLower: () => safeLabelList("EDUCATION_GROUP_ARIA_PREFIXES_LOWER"),
    educationGroupAriaInfixesLower: () => safeLabelList("EDUCATION_GROUP_ARIA_INFIXES_LOWER"),
    educationGroupAutomationIdPrefix: () => safeSelector("EDUCATION_GROUP_AUTOMATION_ID_PREFIX"),
    groupDescendantDivXp: group => siteRules.selectorTemplate("GROUP_DESCENDANT_DIV_XP_TPL", { group: group }),
    groupAnyXp: group => siteRules.selectorTemplate("GROUP_ANY_XP_TPL", { group: group }),
    educationSectionAutomationIds: () => safeAnswerList("EDUCATION_SECTION_AUTOMATION_IDS"),
    educationSectionLabelledByKeywords: () => safeLabelList("EDUCATION_SECTION_LABELLEDBY_KEYWORDS"),
    educationSectionLabelledByIds: () => safeAnswerList("EDUCATION_SECTION_LABELLEDBY_IDS"),
    employmentSectionDeleteLabelledByIds: () => safeLabelList("EMPLOYMENT_SECTION_DELETE_LABELLEDBY_IDS"),
    employmentSectionAddLabelledByIds: () => safeLabelList("EMPLOYMENT_SECTION_ADD_LABELLEDBY_IDS"),
    employmentSectionXp: (myExperiencePredicate, labelledByPredicates) => siteRules.selectorTemplate("EMPLOYMENT_SECTION_XP_TPL", {
      myExperiencePredicate: myExperiencePredicate,
      labelledByPredicates: labelledByPredicates
    }),
    educationAddButtonXp: educationSectionPredicate => siteRules.selectorTemplate(
      "EDUCATION_ADD_BUTTON_XP_TPL",
      { educationSectionPredicate: educationSectionPredicate }
    ),
    sectionHeadingTags: () => memoSet(
      "SECTION_HEADING_TAGS",
      () => siteRules.labelList("SECTION_HEADING_TAGS").map(tag => tag.toUpperCase())
    ),
    sectionHeadingXp: () => siteRules.memo(
      "derivedXpath:SECTION_HEADING_TAGS",
      () => siteRules
          .labelList("SECTION_HEADING_TAGS")
          .filter(tag => /^[a-z][a-z0-9]*$/i.test(tag))
          .map(tag => `//${tag.toLowerCase()}`)
          .join(" | ")
        || "//h3 | //h4"
    )
  },
  stepNames = {
    myExperienceStepKeywords: () => lowerNonEmpty(siteRules.labelList("MY_EXPERIENCE_STEP_KEYWORDS")),
    myExperienceStepName: () => firstOrEmpty(siteRules.labelList("MY_EXPERIENCE_STEP_NAME")),
    activeStepPrefixPattern: () => siteRules.labelRegExp("ACTIVE_STEP_PREFIX_PATTERN", "i"),
    disclosureStepKeywords: () => lowerNonEmpty(siteRules.labelList("DISCLOSURE_STEP_KEYWORDS")),
    broadContainerSkipTexts: () => lowerNonEmpty(siteRules.labelList("BROAD_CONTAINER_SKIP_TEXT"))
  },
  agreements = {
    automationIdKeywords: () => lowerNonEmpty(siteRules.labelList("AGREEMENT_AUTOMATION_ID_KEYWORDS")),
    textKeywords: () => lowerNonEmpty(siteRules.labelList("AGREEMENT_TEXT_KEYWORDS")),
    checkboxNames: () => nonEmpty(siteRules.answerList("AGREEMENT_CHECKBOX_NAMES")),
    checkboxAutomationIds: () => nonEmpty(siteRules.answerList("AGREEMENT_CHECKBOX_AUTOMATION_IDS"))
  },
  addButtons = {
    automationIds: () => lowerNonEmpty(siteRules.answerList("ADD_BUTTON_AUTOMATION_IDS")),
    texts: () => lowerNonEmpty(siteRules.labelList("ADD_BUTTON_TEXTS")),
    ariaLabelPattern: () => siteRules.labelRegExp("ADD_BUTTON_ARIA_LABEL_PATTERN")
  },
  fieldLabels = {
    skillsFieldLabels: () => lowerNonEmpty(siteRules.labelList("SKILLS_FIELD_LABELS")),
    countryPhoneCodeLabels: () => lowerNonEmpty(siteRules.labelList("COUNTRY_PHONE_CODE_LABELS")),
    countryPhoneCodeCompactLabels: () => lowerNonEmpty(siteRules.labelList("COUNTRY_PHONE_CODE_COMPACT_LABELS")),
    countryPhoneCodeCompactWordGroups: () => toWordGroups(lowerNonEmpty(siteRules.labelList("COUNTRY_PHONE_CODE_COMPACT_WORD_GROUPS"))),
    countryProgressLabels: () => lowerNonEmpty(siteRules.labelList("COUNTRY_PROGRESS_LABELS")),
    countryProgressCompactLabels: () => lowerNonEmpty(siteRules.labelList("COUNTRY_PROGRESS_COMPACT_LABELS")),
    countryRuleSectionLabels: () => lowerNonEmpty(siteRules.labelList("COUNTRY_RULE_SECTION_LABELS")),
    dropdownUnselectedTextPattern: () => siteRules.labelRegExp("DROPDOWN_UNSELECTED_TEXT_PATTERN", "i"),
    selfIdentifyLabel: () => firstOrEmpty(siteRules.labelList("SELF_IDENTIFY_LABEL")),
    degreeLabel: () => toLower(firstOrEmpty(siteRules.labelList("DEGREE_LABEL"))),
    fieldOfStudyLabel: () => toLower(firstOrEmpty(siteRules.labelList("FIELD_OF_STUDY_LABEL"))),
    dateFormatHintPattern: () => siteRules.labelRegExp("DATE_FORMAT_HINT_PATTERN", "i", 1),
    salaryLabelPattern: () => siteRules.labelRegExp("SALARY_LABEL_PATTERN", "i"),
    salaryRangeLabelPattern: () => siteRules.labelRegExp("SALARY_RANGE_LABEL_PATTERN", "i"),
    websiteHeadingLabels: () => memoSet("WEBSITE_HEADING_LABELS", () => siteRules.labelList("WEBSITE_HEADING_LABELS"))
  },
  placeholders = {
    selectOneText: () => toLower(firstOrEmpty(siteRules.answerList("SELECT_PLACEHOLDER_TEXT"))),
    selectOneCompactKey: () => toLower(firstOrEmpty(siteRules.answerList("SELECT_PLACEHOLDER_TEXT"))).replace(/\s+/g, ""),
    emptySnapshotValues: () => ["", toLower(firstOrEmpty(siteRules.answerList("SELECT_PLACEHOLDER_TEXT"))), "[]", "/", "//"]
  },
  searchFields = {
    multiSelectRootAutomationIds: () => nonEmpty(siteRules.answerList("MULTI_SELECT_ROOT_AUTOMATION_IDS")),
    noMatchesText: () => firstOrEmpty(safeAnswerList("NO_MATCHES_TEXT")),
    noMatchesTextLower: () => toLower(firstOrEmpty(safeAnswerList("NO_MATCHES_TEXT"))),
    noMatchesNodeXp: text => siteRules.selectorTemplate("NO_MATCHES_NODE_XP_TPL", { text: text }),
    activeListNoMatchesNodeXp: text => siteRules.selectorTemplate("ACTIVE_LIST_NO_MATCHES_NODE_XP_TPL", { text: text }),
    noItemsOptionTexts: () => lowerNonEmpty(siteRules.answerList("NO_ITEMS_OPTION_TEXTS")),
    skillsFieldKeyKeywords: () => lowerNonEmpty(siteRules.labelList("SKILLS_FIELD_KEY_KEYWORDS")),
    skillsFieldTextKeywords: () => lowerNonEmpty(siteRules.labelList("SKILLS_FIELD_TEXT_KEYWORDS")),
    fieldOfStudyKeyKeywords: () => lowerNonEmpty(siteRules.labelList("FIELD_OF_STUDY_KEY_KEYWORDS")),
    fieldOfStudyTextKeywords: () => lowerNonEmpty(siteRules.labelList("FIELD_OF_STUDY_TEXT_KEYWORDS")),
    schoolFieldKeyKeywords: () => lowerNonEmpty(siteRules.labelList("SCHOOL_FIELD_KEY_KEYWORDS")),
    schoolFieldTextKeywords: () => lowerNonEmpty(siteRules.labelList("SCHOOL_FIELD_TEXT_KEYWORDS")),
    countryAliasGroups: () => toWordGroups(lowerNonEmpty(siteRules.answerList("COUNTRY_ALIAS_GROUPS")))
  },
  checkboxOptions = {
    affirmativeOptionTexts: () => {
      let optionTexts = siteRules.answerRecord("CHECKBOX_AFFIRMATIVE_OPTION_TEXTS");
      return {
        true: toLower(optionTexts.true ?? "yes"),
        false: toLower(optionTexts.false ?? "no")
      }
    },
    haveReadKeywords: () => lowerNonEmpty(siteRules.labelList("CHECKBOX_HAVE_READ_KEYWORD")),
    currentKeywords: () => lowerNonEmpty(siteRules.labelList("CHECKBOX_CURRENT_KEYWORD")),
    currentJobLabelPattern: () => siteRules.labelRegExp("CURRENT_JOB_CHECKBOX_LABEL_PATTERN", "i"),
    currentJobLabel: () => toLower(firstOrEmpty(siteRules.labelList("CURRENT_JOB_CHECKBOX_LABEL"))),
    employmentEndDateLabel: () => toLower(firstOrEmpty(siteRules.labelList("EMPLOYMENT_END_DATE_LABEL")))
  },
  pageText = {
    loadingTextPattern: () => siteRules.labelRegExp("LOADING_TEXT_PATTERN", "i"),
    selfIdentifyStepTitlePattern: () => siteRules.labelRegExp("SELF_IDENTIFY_STEP_TITLE_PATTERN", "i"),
    dateRequiredErrorPattern: () => siteRules.labelRegExp("DATE_REQUIRED_ERROR_PATTERN", "i"),
    websiteAddButtonLabelPattern: () => siteRules.labelRegExp("WEBSITE_ADD_BUTTON_LABEL_PATTERN", "i"),
    questionnaireIdMark: () => firstOrEmpty(safeLabelList("QUESTIONNAIRE_ID_MARK")),
    questionnaireControlsCss: () => siteRules.memo("derivedCss:QUESTIONNAIRE_ID_MARK", () => {
      let idMark = firstOrEmpty(safeLabelList("QUESTIONNAIRE_ID_MARK"));
      return ["input", "button", "textarea", "select"].map(tagName => `${tagName}[id*="${idMark}"]`).join(",")
    })
  },
  workdayApi = {
    degreeOptionsPath: () => siteRules.answerUrlPath("DEGREE_OPTIONS_URL_PATH"),
    phoneCountryCodesPath: () => siteRules.answerUrlPath("PHONE_COUNTRY_CODES_URL_PATH"),
    countryNamesPath: () => siteRules.answerUrlPath("COUNTRY_NAMES_URL_PATH"),
    countryPhoneCodePath: countryId => siteRules.answerUrlPathTemplate("COUNTRY_PHONE_CODE_URL_PATH_TPL", { countryId: countryId }),
    schoolSearchPath: () => siteRules.answerUrlPath("EDUCATION_SCHOOL_SEARCH_URL_PATH"),
    fieldOfStudySearchPath: () => siteRules.answerUrlPath("EDUCATION_FIELD_OF_STUDY_SEARCH_URL_PATH"),
    jobCountryLookupTimeoutMs: () => siteRules.param("JOB_COUNTRY_LOOKUP_TIMEOUT_MS", 1e3, { integer: true, min: 100, max: 1e3 }),
    jobCountryCacheMs: () => siteRules.param("JOB_COUNTRY_CACHE_MS", 3e5, { min: 1e3, max: 3e5 }),
    jobCountryUnavailableCooldownMs: () => siteRules.param("JOB_COUNTRY_UNAVAILABLE_COOLDOWN_MS", 3e4, { min: 1e3, max: 3e4 }),
    searchParamName: () => firstOrEmpty(siteRules.answerList("EDUCATION_SEARCH_PARAM_NAME"))
  },
  EDUCATION_FIELD_TYPES = new Set(["school", "degree", "discipline"]),
  answerFormatting = {
    ignoredFillRuleLabels: () => nonEmpty(siteRules.labelList("IGNORED_FILL_RULE_LABELS")),
    educationValidationRuleLabels: fieldType => {
      let labelsText = siteRules.answerRecord("EDUCATION_VALIDATION_RULE_LABELS")[fieldType]
        ?? getBuiltinAnswerRecord("EDUCATION_VALIDATION_RULE_LABELS")[fieldType]
        ?? "";
      return new Set(nonEmpty(labelsText.split("|")).map(toLower))
    },
    educationFieldTypeByLabel: label => {
      let fieldType = lowercaseKeys(siteRules.answerRecord("EDUCATION_FIELD_LABELS"))[toLower(label)];
      return fieldType && EDUCATION_FIELD_TYPES.has(fieldType) ? fieldType : null
    },
    educationRecordKeyByLabel: label => lowercaseKeys(siteRules.answerRecord("EDUCATION_RECORD_KEY_BY_LABEL"))[toLower(label)] ?? null,
    nameLabelPattern: () => siteRules.labelRegExp("NAME_LABEL_PATTERN", "i"),
    stateFieldNames: () => nonEmpty(siteRules.labelList("STATE_FIELD_NAMES")),
    stateFieldNameKeys: normalizeName => siteRules.memo(
      "set:STATE_FIELD_NAMES:normalized",
      () => new Set(nonEmpty(siteRules.labelList("STATE_FIELD_NAMES")).map(normalizeName))
    ),
    phoneDeviceTypeFieldNames: () => lowerNonEmpty(siteRules.labelList("PHONE_DEVICE_TYPE_FIELD_NAMES")),
    phoneDeviceTypeFieldWordGroups: () => toWordGroups(lowerNonEmpty(siteRules.labelList("PHONE_DEVICE_TYPE_FIELD_WORD_GROUPS"))),
    defaultSelectValues: () => memoSet(
      "DEFAULT_SELECT_VALUES",
      () => lowerNonEmpty(siteRules.answerList("DEFAULT_SELECT_VALUES"))
    ),
    countryValueCandidates: () => siteRules.memo(
      "countryValueCandidates",
      () => Object.fromEntries(Object.entries(siteRules.answerRecord("COUNTRY_VALUE_CANDIDATES"))
        .map(([country, candidates]) => [toLower(country), nonEmpty(candidates.split("|"))]))
    ),
    plusOneCountryNames: () => lowerNonEmpty(siteRules.answerList("PLUS_ONE_COUNTRY_NAMES")),
    countryPhoneCodeFieldNames: () => lowerNonEmpty(siteRules.labelList("ANSWER_COUNTRY_PHONE_CODE_FIELD_NAMES")),
    countryCodeFieldNames: () => lowerNonEmpty(siteRules.labelList("ANSWER_COUNTRY_CODE_FIELD_NAMES")),
    countryFieldNames: () => lowerNonEmpty(siteRules.labelList("ANSWER_COUNTRY_FIELD_NAMES")),
    countryCompactFieldNames: () => lowerNonEmpty(siteRules.labelList("ANSWER_COUNTRY_COMPACT_FIELD_NAMES")),
    sourceQuestionLabels: () => nonEmpty(siteRules.labelList("SOURCE_QUESTION_LABELS")),
    disabilityAliasKeys: () => nonEmpty(siteRules.answerList("DISABILITY_ALIAS_KEYS"))
  },
  submitTracking = {
    submitButtonTextKeywords: () => lowerNonEmpty(siteRules.labelList("SUBMIT_BUTTON_TEXT_KEYWORDS")),
    forwardStepWaitTimeoutMs: () => siteRules.param("FORWARD_STEP_WAIT_TIMEOUT_MS", 3500, TIMEOUT_BOUNDS),
    phoneKeyKeywords: () => lowerNonEmpty(siteRules.labelList("TRACKING_PHONE_KEY_KEYWORDS")),
    phoneKeyPatterns: () => siteRules.labelRegExpList("TRACKING_PHONE_KEY_PATTERNS"),
    phoneCountryCodeKeys: () => lowerNonEmpty(siteRules.labelList("TRACKING_PHONE_COUNTRY_CODE_KEYS")),
    commitInputCss: () => siteRules.css("COMMIT_BEFORE_SUBMIT_INPUT_CSS")
  },
  accountFlow = {
    emailInputCss: () => siteRules.css("ACCOUNT_EMAIL_INPUT_CSS"),
    passwordInputCss: () => siteRules.css("ACCOUNT_PASSWORD_INPUT_CSS"),
    verifyPasswordInputCss: () => siteRules.css("ACCOUNT_VERIFY_PASSWORD_INPUT_CSS"),
    privacyCheckboxCss: () => siteRules.css("ACCOUNT_PRIVACY_CHECKBOX_CSS"),
    createFieldSignalCss: () => siteRules.css("ACCOUNT_CREATE_FIELD_SIGNAL_CSS"),
    jdApplyButtonCss: () => siteRules.css("JD_APPLY_BUTTON_CSS"),
    applicationNavButtonCss: () => siteRules.css("APPLICATION_NAV_BUTTON_CSS"),
    signInWithEmailButtonCss: () => siteRules.css("SIGN_IN_WITH_EMAIL_BUTTON_CSS"),
    createAccountSubmitCss: () => siteRules.css("CREATE_ACCOUNT_SUBMIT_CSS"),
    createAccountDetectButtonCss: () => siteRules.css("CREATE_ACCOUNT_DETECT_BUTTON_CSS"),
    signInSubmitCss: () => siteRules.css("SIGN_IN_SUBMIT_CSS"),
    signInDetectButtonCss: () => siteRules.css("SIGN_IN_DETECT_BUTTON_CSS"),
    forgotPasswordSubmitCss: () => siteRules.css("FORGOT_PASSWORD_SUBMIT_CSS"),
    resetPasswordSubmitCss: () => siteRules.css("RESET_PASSWORD_SUBMIT_CSS"),
    forgotPasswordAlertCss: () => siteRules.css("FORGOT_PASSWORD_ALERT_CSS"),
    submitErrorCss: () => siteRules.css("ACCOUNT_SUBMIT_ERROR_CSS"),
    createAccountLinkCss: () => siteRules.css("CREATE_ACCOUNT_LINK_CSS"),
    signInContentCss: () => siteRules.css("SIGN_IN_CONTENT_CSS"),
    signInFormCss: () => siteRules.css("SIGN_IN_FORM_CSS"),
    authViewTitleCss: () => siteRules.css("AUTH_VIEW_TITLE_CSS"),
    pageTextRootPrimaryCss: () => siteRules.css("ACCOUNT_PAGE_TEXT_ROOT_PRIMARY_CSS"),
    pageTextRootFallbackCss: () => siteRules.css("ACCOUNT_PAGE_TEXT_ROOT_FALLBACK_CSS"),
    forgotPasswordHeadingCss: () => siteRules.css("FORGOT_PASSWORD_HEADING_CSS"),
    resetPasswordHeadingCss: () => siteRules.css("RESET_PASSWORD_HEADING_CSS"),
    clickableCandidateCss: () => siteRules.css("CLICKABLE_CANDIDATE_CSS"),
    formFieldWrapperCss: () => siteRules.css("ACCOUNT_FORM_FIELD_WRAPPER_CSS"),
    formFieldSignalCss: () => siteRules.css("ACCOUNT_FORM_FIELD_SIGNAL_CSS"),
    applicationStepTitleCss: () => siteRules.css("APPLICATION_STEP_TITLE_CSS")
  },
  accountFlowText = {
    applicationStepTitlePattern: () => siteRules.labelRegExp("APPLICATION_STEP_TITLE_PATTERN", "i"),
    applyManuallyButtonTextPattern: () => siteRules.labelRegExp("APPLY_MANUALLY_BUTTON_TEXT_PATTERN", "i"),
    signInWithEmailTextPattern: () => siteRules.labelRegExp("SIGN_IN_WITH_EMAIL_TEXT_PATTERN", "i"),
    signInTitlePattern: () => siteRules.labelRegExp("SIGN_IN_TITLE_PATTERN", "i"),
    createAccountTitlePattern: () => siteRules.labelRegExp("CREATE_ACCOUNT_TITLE_PATTERN", "i"),
    createAccountTextPattern: () => siteRules.labelRegExp("CREATE_ACCOUNT_TEXT_PATTERN", "i"),
    createAccountSecondaryTextPatterns: () => siteRules.labelRegExpList("CREATE_ACCOUNT_SECONDARY_TEXT_PATTERNS", "i"),
    passwordRequirementsTextPattern: () => siteRules.labelRegExp("PASSWORD_REQUIREMENTS_TEXT_PATTERN", "i"),
    signInTextPatterns: () => siteRules.labelRegExpList("SIGN_IN_TEXT_PATTERNS", "i"),
    socialSignInTextPattern: () => siteRules.labelRegExp("SOCIAL_SIGN_IN_TEXT_PATTERN", "i"),
    signInOrDividerPattern: () => siteRules.labelRegExp("SIGN_IN_OR_DIVIDER_PATTERN", "i"),
    forgotPasswordTextPattern: () => siteRules.labelRegExp("FORGOT_PASSWORD_TEXT_PATTERN", "i"),
    resetPasswordTextPattern: () => siteRules.labelRegExp("RESET_PASSWORD_TEXT_PATTERN", "i"),
    applyButtonTextPattern: () => siteRules.labelRegExp("APPLY_BUTTON_TEXT_PATTERN", "i"),
    continueApplicationButtonTextPattern: () => siteRules.labelRegExp("CONTINUE_APPLICATION_BUTTON_TEXT_PATTERN", "i"),
    submitErrorPatterns: () => siteRules.memo("submitErrorPatterns", () => {
      let remotePatterns = siteRules.answerRecord("ACCOUNT_SUBMIT_ERROR_PATTERNS"),
        builtinPatterns = getBuiltinAnswerRecord("ACCOUNT_SUBMIT_ERROR_PATTERNS"),
        compiledPatterns = {};
      for (let[key, builtinSource]of Object.entries(builtinPatterns)) {
        let source = remotePatterns[key] ?? builtinSource;
        try {
          compiledPatterns[key] = RegExp(source, "i")
        } catch {
          compiledPatterns[key] = RegExp(builtinSource, "i")
        }
      }
      return compiledPatterns
    }),
    urlLoginPathPattern: () => siteRules.labelRegExp("URL_LOGIN_PATH_PATTERN", "i"),
    urlUserHomePathPattern: () => siteRules.labelRegExp("URL_USER_HOME_PATH_PATTERN", "i"),
    urlPasswordResetPathPattern: () => siteRules.labelRegExp("URL_PASSWORD_RESET_PATH_PATTERN", "i"),
    urlApplyManuallyPathPattern: () => siteRules.labelRegExp("URL_APPLY_MANUALLY_PATH_PATTERN", "i"),
    urlApplyPathPattern: () => siteRules.labelRegExp("URL_APPLY_PATH_PATTERN", "i"),
    urlApplyChainSplitPattern: () => siteRules.labelRegExp("URL_APPLY_CHAIN_SPLIT_PATTERN", "i"),
    urlJobDetailPathPatterns: () => siteRules.labelRegExpList("URL_JOB_DETAIL_PATH_PATTERNS", "i"),
    urlRedirectQueryParam: () => firstOrEmpty(siteRules.answerList("URL_REDIRECT_QUERY_PARAM"))
  },
  accountFlowTiming = {
    signInChoiceWaitMaxRetry: () => siteRules.param("SIGN_IN_CHOICE_WAIT_MAX_RETRY", 80, COUNT_BOUNDS_600),
    submitMessageWaitMaxRetry: () => siteRules.param("SUBMIT_MESSAGE_WAIT_MAX_RETRY", 80, COUNT_BOUNDS_600),
    standardAutofillStartDelayMs: () => siteRules.param("STANDARD_AUTOFILL_START_DELAY_MS", 1e3, SHORT_DELAY_BOUNDS),
    accountTransitionTtlMs: () => siteRules.param("WORKDAY_ACCOUNT_TRANSITION_TTL_MS", 6e4, TRANSITION_TTL_BOUNDS),
    submitErrorRefreshDelayMs: () => siteRules.param("ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS", 500, SHORT_DELAY_BOUNDS)
  },
  paginationObserver = {
    progressBarCss: () => siteRules.css("PROGRESS_BAR_CSS"),
    progressActiveStepCss: () => siteRules.css("PROGRESS_ACTIVE_STEP_CSS"),
    progressActiveStepLabelCss: () => siteRules.css("PROGRESS_ACTIVE_STEP_LABEL_CSS"),
    applyFlowReadyRootAutomationIds: () => safeAnswerList("APPLY_FLOW_READY_ROOT_AUTOMATION_IDS"),
    applyFlowReadyRootCss: () => siteRules.memo(
      "derivedCss:APPLY_FLOW_READY_ROOT_AUTOMATION_IDS",
      () => safeAnswerList("APPLY_FLOW_READY_ROOT_AUTOMATION_IDS")
        .map(automationId => `[data-automation-id="${automationId}"]`)
        .join(", ")
    ),
    pageReadyFillableControlCss: () => siteRules.css("PAGE_READY_FILLABLE_CONTROL_CSS"),
    pageReadyExperienceControlCss: () => siteRules.css("PAGE_READY_EXPERIENCE_CONTROL_CSS"),
    experienceStepTitleKeywords: () => lowerNonEmpty(siteRules.labelList("EXPERIENCE_STEP_TITLE_KEYWORDS")),
    myInformationStepTitleKeywords: () => lowerNonEmpty(siteRules.labelList("MY_INFORMATION_STEP_TITLE_KEYWORD")),
    reviewStepTitleKeywords: () => lowerNonEmpty(siteRules.labelList("REVIEW_STEP_TITLE_KEYWORD")),
    experienceStepBodyPattern: () => siteRules.labelRegExp("EXPERIENCE_STEP_BODY_PATTERN"),
    myInformationStepBodyPattern: () => siteRules.labelRegExp("MY_INFORMATION_STEP_BODY_PATTERN"),
    navButtonAutomationIds: () => nonEmpty(siteRules.answerList("NAV_BUTTON_AUTOMATION_IDS")),
    navButtonTexts: () => lowerNonEmpty(siteRules.labelList("NAV_BUTTON_TEXTS")),
    navButtonTextKeywords: () => lowerNonEmpty(siteRules.labelList("NAV_BUTTON_TEXT_KEYWORDS")),
    navClickTargetCss: () => siteRules.css("NAV_CLICK_TARGET_CSS"),
    defaultAutofillDelayMs: () => siteRules.param("DEFAULT_AUTOFILL_DELAY_MS", 200, SHORT_DELAY_BOUNDS),
    experienceAutofillDelayMs: () => siteRules.param("EXPERIENCE_AUTOFILL_DELAY_MS", 1200, SHORT_DELAY_BOUNDS),
    nativeAdvanceCheckDelaysMs: () => {
      let delays = siteRules
        .answerList("NATIVE_ADVANCE_CHECK_DELAYS_MS")
        .map(Number)
        .filter(delayMs => Number.isFinite(delayMs) && delayMs > 0 && delayMs <= MAX_TIMEOUT_MS);
      return delays.length ? delays : [800, 1600, 3e3, 6e3, 1e4, 14e3]
    },
    progressPollIntervalMs: () => siteRules.param("PROGRESS_POLL_INTERVAL_MS", 600, POLL_INTERVAL_BOUNDS),
    progressBarWaitRetryIntervalMs: () => siteRules.param("PROGRESS_BAR_WAIT_RETRY_INTERVAL_MS", 100, POLL_INTERVAL_BOUNDS)
  }
