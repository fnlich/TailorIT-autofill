var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "submit", () => submit),
  parcelHelpers.export(exports, "prefill", () => prefill),
  parcelHelpers.export(exports, "skeleton", () => skeleton),
  parcelHelpers.export(exports, "classTokens", () => classTokens),
  parcelHelpers.export(exports, "educationSection", () => educationSection),
  parcelHelpers.export(exports, "educationSync", () => educationSync),
  parcelHelpers.export(exports, "snapshotRead", () => snapshotRead),
  parcelHelpers.export(exports, "optionsProbe", () => optionsProbe),
  parcelHelpers.export(exports, "combobox", () => combobox),
  parcelHelpers.export(exports, "locationFill", () => locationFill),
  parcelHelpers.export(exports, "textField", () => textField),
  parcelHelpers.export(exports, "selectControl", () => selectControl),
  parcelHelpers.export(exports, "checkboxControl", () => checkboxControl),
  parcelHelpers.export(exports, "upload", () => upload),
  parcelHelpers.export(exports, "countryFill", () => countryFill),
  parcelHelpers.export(exports, "tracks", () => tracks),
  parcelHelpers.export(exports, "canonicalSchool", () => canonicalSchool),
  parcelHelpers.export(exports, "locationResolve", () => locationResolve),
  parcelHelpers.export(exports, "fieldMetadata", () => fieldMetadata),
  parcelHelpers.export(exports, "answerRules", () => answerRules);
var _siteRulesSession = require("~contents/shared/site-rules-session"),
  _siteAccessors = require("~core/site-rules/site-accessors"),
  _ashbyJson = require("~remote-rules/sites/ashby.json"),
  _ashbyJsonDefault = parcelHelpers.interopDefault(_ashbyJson);
let SITE_KEY = "ashby",
  accessors = (0, _siteAccessors.createSiteRuleAccessors)({
    siteKey: SITE_KEY,
    builtin: _ashbyJsonDefault.default,
    getSnapshotRules: () => {
      let snapshot = (0, _siteRulesSession.getCurrentSiteRulesSnapshot)();
      return snapshot && snapshot.siteKey === SITE_KEY ? snapshot.rules : null
    }
  }),
  first = list => list[0] ?? "",
  labelRegExp = accessors.labelRegExp,
  answerRegExp = accessors.answerRegExp,
  nonEmpty = list => list.filter(item => "" !== item),
  toLower = text => text.toLowerCase(),
  lowerList = list => nonEmpty(list).map(toLower),
  lowerKeys = record => Object.fromEntries(Object.entries(record).map(([key, value]) => [toLower(key), value])),
  submit = {
    buttonXp: () => first(accessors.selectorList("SUBMIT_BUTTON_XP")),
    successXpList: () => accessors.selectorList("SUBMIT_SUCCESS_XP"),
    successContainerClass: () => first(accessors.selectorList("SUCCESS_CONTAINER_CLASS"))
  },
  prefill = {
    applicationFormTabId: () => first(accessors.selectorList("APPLICATION_FORM_TAB_ID")),
    tabClickDelayMs: () => accessors.param("PREFILL_TAB_CLICK_DELAY_MS", 500)
  },
  skeleton = {
    sectionHeaderProbeXp: () => first(accessors.selectorList("SECTION_HEADER_PROBE_XP")),
    sectionContainerXp: () => first(accessors.selectorList("SECTION_CONTAINER_XP")),
    sectionTitleTextXp: () => first(accessors.selectorList("SECTION_TITLE_TEXT_XP")),
    fieldEntryScopedXp: () => first(accessors.selectorList("FIELD_ENTRY_SCOPED_XP")),
    fieldEntryGlobalXp: () => first(accessors.selectorList("FIELD_ENTRY_GLOBAL_XP")),
    questionTitleLabelXp: () => first(accessors.selectorList("QUESTION_TITLE_LABEL_XP")),
    questionDescriptionXp: () => accessors.xpath("QUESTION_DESCRIPTION_XP"),
    genericLabelXp: () => first(accessors.selectorList("GENERIC_LABEL_XP")),
    labelClassAttrXp: () => first(accessors.selectorList("LABEL_CLASS_ATTR_XP")),
    comboboxInputXp: () => first(accessors.selectorList("COMBOBOX_INPUT_XP")),
    textInputXpChain: () => accessors.selectorList("TEXT_INPUT_XP_CHAIN"),
    locationInputContainerXp: () => first(accessors.selectorList("LOCATION_INPUT_CONTAINER_XP")),
    anyInputXp: () => first(accessors.selectorList("ANY_INPUT_XP")),
    yesnoContainerXp: () => first(accessors.selectorList("YESNO_CONTAINER_XP")),
    optionButtonTextXp: () => first(accessors.selectorList("OPTION_BUTTON_TEXT_XP")),
    fieldsetXp: () => first(accessors.selectorList("FIELDSET_XP")),
    optionContainerXp: () => first(accessors.selectorList("OPTION_CONTAINER_XP")),
    optionLabelTextXp: () => first(accessors.selectorList("OPTION_LABEL_TEXT_XP")),
    checkboxInputXp: () => first(accessors.selectorList("CHECKBOX_INPUT_XP"))
  },
  classTokens = {
    required: () => first(accessors.labelList("REQUIRED_CLASS_TOKEN")),
    active: () => first(accessors.labelList("ACTIVE_CLASS_TOKEN")),
    recaptcha: () => first(accessors.labelList("RECAPTCHA_CLASS_TOKEN")),
    requiredMarkChar: () => first(accessors.labelList("REQUIRED_MARK_CHAR"))
  },
  educationSection = {
    rowCss: () => accessors.css("EDUCATION_ROW_CSS"),
    fieldEntryClosestCss: () => accessors.css("FIELD_ENTRY_CLOSEST_CSS"),
    comboboxInputCss: () => accessors.css("EDUCATION_COMBOBOX_INPUT_CSS"),
    textInputCss: () => accessors.css("EDUCATION_TEXT_INPUT_CSS"),
    controlCss: () => accessors.css("EDUCATION_CONTROL_CSS"),
    containerProbeCss: () => accessors.css("FIELD_CONTAINER_PROBE_CSS"),
    historyLabel: () => first(accessors.labelList("EDUCATION_HISTORY_LABEL")),
    schoolLabel: () => first(accessors.labelList("EDUCATION_SCHOOL_LABEL")),
    degreeLabel: () => first(accessors.labelList("EDUCATION_DEGREE_LABEL")),
    fieldOfStudyLabels: () => accessors.labelList("EDUCATION_FIELD_OF_STUDY_LABELS"),
    startDateLabel: () => first(accessors.labelList("EDUCATION_START_DATE_LABEL")),
    endDateLabel: () => first(accessors.labelList("EDUCATION_END_DATE_LABEL")),
    yearLabelSuffix: () => first(accessors.labelList("DATE_YEAR_LABEL_SUFFIX")),
    monthLabelSuffix: () => first(accessors.labelList("DATE_MONTH_LABEL_SUFFIX")),
    monthOptionNamePattern: () => labelRegExp("MONTH_OPTION_NAME_PATTERN"),
    monthKeyword: () => toLower(first(accessors.labelList("MONTH_KEYWORD"))),
    yearOptionPattern: () => labelRegExp("YEAR_OPTION_PATTERN"),
    monthPlaceholderPattern: () => labelRegExp("MONTH_PLACEHOLDER_PATTERN", "i")
  },
  educationSync = {
    addButtonCss: () => accessors.css("ADD_EDUCATION_BUTTON_CSS"),
    addKeyword: () => first(accessors.labelList("EDUCATION_ADD_KEYWORD")),
    deleteKeywords: () => nonEmpty(accessors.labelList("EDUCATION_DELETE_KEYWORDS")),
    educationKeyword: () => first(accessors.labelList("EDUCATION_KEYWORD")),
    addButtonWaitMs: () => accessors.param("EDUCATION_ADD_BUTTON_WAIT_MS", 1500),
    rowChangeWaitMs: () => accessors.param("EDUCATION_ROW_CHANGE_WAIT_MS", 2e3),
    rowChangeIntervalMs: () => accessors.param("EDUCATION_ROW_CHANGE_INTERVAL_MS", 100),
    buttonPollIntervalMs: () => accessors.param("EDUCATION_BUTTON_POLL_INTERVAL_MS", 100),
    deleteDelayMs: () => accessors.param("EDUCATION_DELETE_DELAY_MS", 300)
  },
  snapshotRead = {
    textInputXp: () => first(accessors.selectorList("SNAPSHOT_TEXT_INPUT_XP")),
    precedingLabelXp: () => first(accessors.selectorList("PRECEDING_LABEL_XP")),
    fieldsetXp: () => first(accessors.selectorList("SNAPSHOT_FIELDSET_XP")),
    radioInputXp: () => first(accessors.selectorList("RADIO_INPUT_XP")),
    radioTrueLabelXp: () => first(accessors.selectorList("RADIO_TRUE_LABEL_XP")),
    checkboxInputXp: () => first(accessors.selectorList("SNAPSHOT_CHECKBOX_INPUT_XP")),
    checkedSpanXp: () => first(accessors.selectorList("CHECKED_SPAN_XP")),
    followingSiblingLabelXp: () => first(accessors.selectorList("FOLLOWING_SIBLING_LABEL_XP")),
    buttonXp: () => first(accessors.selectorList("BUTTON_XP")),
    containerClosestCss: () => accessors.css("INPUT_CONTAINER_CLOSEST_CSS"),
    precedingSiblingAnyXp: () => first(accessors.selectorList("PRECEDING_SIBLING_ANY_XP")),
    labelForCss: id => accessors.cssTemplate("LABEL_FOR_TPL", { id: id })
  },
  optionsProbe = {
    toggleButtonCss: () => accessors.css("TOGGLE_BUTTON_CSS"),
    listboxOptionsCss: () => accessors.css("LISTBOX_OPTIONS_CSS"),
    listboxScopedOptionCss: () => accessors.css("LISTBOX_SCOPED_OPTION_CSS"),
    selectPlaceholderText: () => first(accessors.labelList("SELECT_PLACEHOLDER_TEXT")),
    expandKeywords: () => nonEmpty(accessors.labelList("SEARCH_EXPAND_KEYWORDS")),
    schoolKeywords: () => nonEmpty(accessors.labelList("SCHOOL_LABEL_KEYWORDS")),
    locationKeywords: () => nonEmpty(accessors.labelList("LOCATION_LABEL_KEYWORDS")),
    schoolProbeQueries: () => accessors.answerList("SCHOOL_PROBE_QUERIES"),
    locationProbeQueries: () => accessors.answerList("LOCATION_PROBE_QUERIES"),
    defaultProbeQueries: () => accessors.answerList("DEFAULT_PROBE_QUERIES"),
    formatExample: option => accessors.answerTemplate("OPTION_FORMAT_EXAMPLE_TPL", { option: option }),
    pollMaxRetry: () => accessors.param("OPTIONS_POLL_MAX_RETRY", 8),
    pollIntervalMs: () => accessors.param("OPTIONS_POLL_INTERVAL_MS", 100),
    escapeDelayMs: () => accessors.param("SEARCH_PROBE_ESCAPE_DELAY_MS", 50),
    locationCollectLimit: () => accessors.param("LOCATION_OPTION_COLLECT_LIMIT", 20)
  },
  combobox = {
    listboxOptionsCss: () => accessors.css("LISTBOX_OPTIONS_CSS"),
    controlledOptionCss: () => accessors.css("CONTROLLED_OPTION_CSS"),
    schoolLikeKeywords: () => nonEmpty(accessors.labelList("SCHOOL_COMBOBOX_KEYWORDS")),
    pollMaxTry: () => accessors.param("COMBOBOX_POLL_MAX_TRY", 12),
    pollIntervalMs: () => accessors.param("COMBOBOX_POLL_INTERVAL_MS", 100),
    commitDelayMs: () => accessors.param("COMBOBOX_COMMIT_DELAY_MS", 200),
    searchFocusDelayMs: () => accessors.param("SEARCH_INPUT_FOCUS_DELAY_MS", 50),
    searchSettleDelayMs: () => accessors.param("SEARCH_INPUT_SETTLE_DELAY_MS", 300)
  },
  LOCATION_OPTION_WAIT_MIN_MS = 8e3,
  locationFill = {
    optionWaitMs: () => accessors.param(
      "LOCATION_OPTION_WAIT_MS",
      LOCATION_OPTION_WAIT_MIN_MS,
      { min: LOCATION_OPTION_WAIT_MIN_MS }
    ),
    commitWaitMs: () => accessors.param("LOCATION_COMMIT_WAIT_MS", 2e3)
  },
  textField = {
    commitDelayMs: () => accessors.param("TEXT_COMMIT_DELAY_MS", 300),
    verifyRetryCount: () => accessors.param("TEXT_VERIFY_RETRY_COUNT", 5),
    verifyIntervalMs: () => accessors.param("TEXT_VERIFY_INTERVAL_MS", 100),
    datepickerPopperCss: () => accessors.css("DATEPICKER_POPPER_CSS"),
    datepickerWrapperCss: () => accessors.css("DATEPICKER_WRAPPER_CSS"),
    pickDatePlaceholder: () => first(accessors.labelList("PICK_DATE_PLACEHOLDER")),
    dateFieldLabelPattern: () => labelRegExp("DATE_FIELD_LABEL_PATTERN"),
    availableStartDateText: () => toLower(first(accessors.labelList("AVAILABLE_START_DATE_TEXT")))
  },
  selectControl = {
    optionLabelXpTpl: value => accessors.selectorTemplate("SELECT_OPTION_LABEL_XP_TPL", { value: value }),
    optionInputXp: () => first(accessors.selectorList("SELECT_OPTION_INPUT_XP")),
    clickDelayMs: () => accessors.param("SELECT_OPTION_CLICK_DELAY_MS", 200),
    nativeMaxAttempts: () => accessors.param("NATIVE_SELECT_MAX_ATTEMPTS", 3),
    nativeFirstDelayMs: () => accessors.param("NATIVE_SELECT_FIRST_DELAY_MS", 150),
    nativeRetryDelayMs: () => accessors.param("NATIVE_SELECT_RETRY_DELAY_MS", 250)
  },
  checkboxControl = {
    optionButtonXpTpl: value => accessors.selectorTemplate("CHECKBOX_OPTION_BUTTON_XP_TPL", { value: value }),
    clickDelayMs: () => accessors.param("CHECKBOX_CLICK_DELAY_MS", 500)
  },
  upload = {
    resumeSystemInputCss: () => accessors.css("RESUME_SYSTEM_FILE_INPUT_CSS"),
    fieldEntryContainerCss: () => accessors.css("FIELD_ENTRY_CONTAINER_CSS"),
    fileInputCss: () => accessors.css("FILE_INPUT_CSS"),
    fieldProbeWithFileCss: () => accessors.css("FIELD_PROBE_WITH_FILE_CSS"),
    textControlCss: () => accessors.cssList("TEXT_CONTROL_CSS").join(","),
    resumeLabelPattern: () => labelRegExp("RESUME_LABEL_PATTERN", "i"),
    coverLetterLabelPattern: () => labelRegExp("COVER_LETTER_LABEL_PATTERN", "i"),
    coverLetterFileInputPattern: () => labelRegExp("COVER_LETTER_FILE_INPUT_PATTERN", "i"),
    deleteFileButtonXp: () => first(accessors.selectorList("DELETE_FILE_BUTTON_XP")),
    deleteDelayMs: () => accessors.param("RESUME_DELETE_DELAY_MS", 200),
    coverLetterDetectionDelaysMs: () => {
      let delays = accessors
        .answerList("COVER_LETTER_DETECTION_DELAYS_MS")
        .map(Number)
        .filter(delay => Number.isFinite(delay) && delay > 0);
      return delays.length ? delays : [500, 1500, 3e3, 6e3, 1e4]
    },
    coverLetterObserverTimeoutMs: () => accessors.param("COVER_LETTER_OBSERVER_TIMEOUT_MS", 1e4)
  },
  countryFill = {
    fieldPathCss: () => accessors.css("COUNTRY_FIELD_PATH_CSS"),
    labelText: () => toLower(first(accessors.labelList("COUNTRY_LABEL_TEXTS"))),
    requiredMarkStripPattern: () => labelRegExp("REQUIRED_MARK_STRIP_PATTERN", "g"),
    controlledOptionCss: () => accessors.css("CONTROLLED_OPTION_CSS"),
    aliasGroups: () => accessors.answerList("COUNTRY_ALIAS_GROUPS").map(group => lowerList(group.split("|"))),
    optionPollCount: () => accessors.param("COUNTRY_OPTION_POLL_COUNT", 12),
    pollIntervalMs: () => accessors.param("COUNTRY_POLL_INTERVAL_MS", 100),
    commitDelayMs: () => accessors.param("COUNTRY_COMMIT_DELAY_MS", 200),
    commitPollCount: () => accessors.param("COUNTRY_COMMIT_POLL_COUNT", 6),
    clearDelayMs: () => accessors.param("COUNTRY_CLEAR_DELAY_MS", 50)
  },
  tracks = {
    educationTrackPrefixes: () => nonEmpty(accessors.labelList("EDUCATION_TRACK_PREFIXES")),
    schoolTrackPrefix: () => first(accessors.labelList("SCHOOL_TRACK_PREFIX")),
    trackSuffixPattern: () => labelRegExp("TRACK_SUFFIX_PATTERN", undefined, 1)
  },
  canonicalSchool = {
    domainSuffix: () => first(accessors.answerList("ASHBY_DOMAIN_SUFFIX")),
    endpointPath: () => accessors.answerUrlPath("URL_GRAPHQL_ENDPOINT_PATH"),
    opParam: () => first(accessors.answerList("URL_GRAPHQL_OP_PARAM")),
    operationName: () => first(accessors.answerList("SCHOOL_SEARCH_OPERATION_NAME")),
    query: () => accessors.answerTemplate("SCHOOL_SEARCH_QUERY_TPL", {
      operationName: first(accessors.answerList("SCHOOL_SEARCH_OPERATION_NAME"))
    }),
    requestHeaders: () => ({ ...accessors.answerRecord("SCHOOL_SEARCH_HEADERS") }),
    stripPrefixPattern: () => answerRegExp("SCHOOL_NAME_STRIP_PREFIX_PATTERN"),
    matchTokenSlack: () => accessors.param("CANONICAL_MATCH_TOKEN_SLACK", 1),
    matchMinTokens: () => accessors.param("CANONICAL_MATCH_MIN_TOKENS", 2),
    round2MaxTokens: () => accessors.param("CANONICAL_ROUND2_MAX_TOKENS", 4),
    round2MinTokens: () => accessors.param("CANONICAL_ROUND2_MIN_TOKENS", 2)
  },
  locationResolve = {
    systemFieldPathCss: () => accessors.css("LOCATION_SYSTEM_FIELD_PATH_CSS"),
    preferredIntentPattern: () => labelRegExp("PREFERRED_LOCATION_INTENT_PATTERN", "i"),
    workFromIntentPattern: () => labelRegExp("WORK_FROM_LOCATION_INTENT_PATTERN", "i"),
    futureWorkFromIntentPattern: () => labelRegExp("FUTURE_WORK_FROM_LOCATION_INTENT_PATTERN", "i"),
    preferredGeoPattern: () => labelRegExp("PREFERRED_LOCATION_GEO_PATTERN", "i"),
    endpointPath: () => accessors.answerUrlPath("URL_GRAPHQL_ENDPOINT_PATH"),
    opParam: () => first(accessors.answerList("URL_GRAPHQL_OP_PARAM")),
    operationName: () => first(accessors.answerList("LOCATION_OPERATION_NAME")),
    locationTypes: () => accessors.answerList("LOCATION_TYPES"),
    query: () => accessors.answerTemplate(
      "LOCATION_QUERY_TPL",
      { operationName: first(accessors.answerList("LOCATION_OPERATION_NAME")) }
    ),
    question: () => first(accessors.answerList("LOCATION_RESOLVE_QUESTION")),
    description: () => first(accessors.answerList("LOCATION_RESOLVE_DESCRIPTION")),
    operationNameParamDesc: () => first(accessors.answerList("LOCATION_OPERATION_NAME_PARAM_DESC")),
    variablesParamDesc: types => accessors.answerTemplate("LOCATION_VARIABLES_PARAM_DESC_TPL", { types: types }),
    queryParamDesc: () => first(accessors.answerList("LOCATION_QUERY_PARAM_DESC"))
  },
  fieldMetadata = {
    timeoutMs: () => accessors.param("FIELD_METADATA_TIMEOUT_MS", 1e3),
    locationFieldTypeEnum: () => first(accessors.labelList("ASHBY_FIELD_TYPE_LOCATION")),
    locationSerializationIdEnum: () => first(accessors.labelList("ASHBY_SERIALIZATION_LOCATION_FIELD"))
  },
  answerRules = {
    monthNameToNumber: () => lowerKeys(accessors.answerRecord("MONTH_NAME_TO_NUMBER")),
    presentLikeValues: () => lowerList(accessors.answerList("PRESENT_LIKE_VALUES")),
    presentKeyword: () => toLower(first(nonEmpty(accessors.answerList("PRESENT_KEYWORD")))),
    booleanTrueTokens: () => lowerList(accessors.answerList("BOOLEAN_TRUE_TOKENS")),
    schoolKeys: () => accessors.answerList("SCHOOL_ANSWER_KEYS"),
    degreeKeys: () => accessors.answerList("DEGREE_ANSWER_KEYS"),
    fieldOfStudyKeys: () => accessors.answerList("FIELD_OF_STUDY_ANSWER_KEYS"),
    startMonthKeys: () => accessors.answerList("START_MONTH_KEYS"),
    startYearKeys: () => accessors.answerList("START_YEAR_KEYS"),
    endMonthKeys: () => accessors.answerList("END_MONTH_KEYS"),
    endYearKeys: () => accessors.answerList("END_YEAR_KEYS"),
    currentKeys: () => accessors.answerList("CURRENT_ANSWER_KEYS"),
    dateInputValue: (year, month) => accessors.answerTemplate("DATE_INPUT_WRITE_TPL", { year: year, month: month })
  }
