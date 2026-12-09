import greenhouseJson from "../../constants/site-rules/greenhouse.json";
import { ghLabelRegExp, ghAnswerRegExp, ghAnswerRegExpList, ghParam, ghCss, ghCssList, ghSelectorList, ghSelectorTemplate, ghLabelList, ghAnswerList, ghAnswerRecord, ghAnswerTemplate } from "./site-rules";
import { CANONICAL_RULE_KEYS } from "../../constants/sites/greenhouse";
const firstOf = list => list[0] ?? "";
const bundledAnswerMap = mapKey => {
  const answerMap = greenhouseJson.answerMaps?.[mapKey];
  return answerMap && typeof answerMap === "object" && !Array.isArray(answerMap) ? answerMap : {};
};
const labelRegExp = ghLabelRegExp;
const answerRegExp = ghAnswerRegExp;
const answerRegExpList = ghAnswerRegExpList;
export const reactSelect = {
  waitTimeoutMs: () => ghParam("REACT_SELECT_WAIT_TIMEOUT_MS", 5000),
  injectTimeoutMs: () => ghParam("REACT_SELECT_INJECT_TIMEOUT_MS", 1000),
  container: () => ghCss("REACT_SELECT_CONTAINER"),
  containerLoose: () => ghCss("REACT_SELECT_CONTAINER_LOOSE"),
  control: () => ghCss("REACT_SELECT_CONTROL"),
  inputPrimary: () => ghCss("REACT_SELECT_INPUT_PRIMARY"),
  inputPlain: () => ghCss("REACT_SELECT_INPUT_PLAIN"),
  inputByIdPrefix: () => ghCss("REACT_SELECT_INPUT_BY_ID_PREFIX"),
  any: () => ghCss("REACT_SELECT_ANY"),
  toggleChain: () => ghCssList("REACT_SELECT_TOGGLE_CHAIN"),
  indicators: () => ghCss("REACT_SELECT_INDICATORS"),
  menu: () => ghCss("REACT_SELECT_MENU"),
  option: () => ghCss("REACT_SELECT_OPTION"),
  firstEnabledOption: () => ghCss("REACT_SELECT_FIRST_ENABLED_OPTION"),
  optionDisabledClass: () => firstOf(ghSelectorList("REACT_SELECT_OPTION_DISABLED_CLASS")),
  valueContainer: () => ghCss("REACT_SELECT_VALUE_CONTAINER"),
  singleValue: () => ghCss("REACT_SELECT_SINGLE_VALUE"),
  placeholder: () => ghCss("REACT_SELECT_PLACEHOLDER"),
  clearIndicator: () => ghCss("REACT_SELECT_CLEAR_INDICATOR"),
  noOptionsNotice: () => ghCss("REACT_SELECT_NO_OPTIONS_NOTICE"),
  loadingNotice: () => ghCss("REACT_SELECT_LOADING_NOTICE"),
  inputXp: () => firstOf(ghSelectorList("REACT_SELECT_INPUT_XP")),
  containerXp: () => firstOf(ghSelectorList("REACT_SELECT_CONTAINER_XP")),
  menuListXp: () => firstOf(ghSelectorList("REACT_SELECT_MENU_LIST_XP")),
  singleValueXp: () => firstOf(ghSelectorList("REACT_SELECT_SINGLE_VALUE_XP")),
  multiValueLabelXp: () => firstOf(ghSelectorList("REACT_SELECT_MULTI_VALUE_LABEL_XP")),
  containerClass: () => firstOf(ghSelectorList("REACT_SELECT_CONTAINER_CLASS")),
  optionClass: () => firstOf(ghSelectorList("REACT_SELECT_OPTION_CLASS")),
  autocompleteProbe: () => ghCss("AUTOCOMPLETE_PROBE")
};
export const select2 = {
  containerClass: () => firstOf(ghSelectorList("SELECT2_CONTAINER_CLASS")),
  chosen: () => ghCss("SELECT2_CHOSEN"),
  containerXp: () => firstOf(ghSelectorList("SELECT2_CONTAINER_XP"))
};
export const sections = {
  educationXp: () => firstOf(ghSelectorList("EDUCATION_SECTION_XP")),
  employmentXp: () => firstOf(ghSelectorList("EMPLOYMENT_SECTION_XP")),
  educationScopedXp: () => firstOf(ghSelectorList("EDUCATION_SECTION_SCOPED_XP")),
  employmentScopedXp: () => firstOf(ghSelectorList("EMPLOYMENT_SECTION_SCOPED_XP")),
  educationItemXp: () => firstOf(ghSelectorList("EDUCATION_SECTION_ITEM_XP")),
  employmentItemXp: () => firstOf(ghSelectorList("EMPLOYMENT_SECTION_ITEM_XP")),
  educationContainerV2Xp: () => firstOf(ghSelectorList("EDUCATION_CONTAINER_V2_XP")),
  employmentContainerV2Xp: () => firstOf(ghSelectorList("EMPLOYMENT_CONTAINER_V2_XP")),
  educationFormV2Xp: () => firstOf(ghSelectorList("EDUCATION_FORM_V2_XP")),
  employmentFormV2Xp: () => firstOf(ghSelectorList("EMPLOYMENT_FORM_V2_XP")),
  textInputWrapperXp: () => firstOf(ghSelectorList("TEXT_INPUT_WRAPPER_XP")),
  educationCss: () => ghCss("EDUCATION_SECTION_CSS"),
  employmentCss: () => ghCss("EMPLOYMENT_SECTION_CSS"),
  educationRowCss: () => ghCss("EDUCATION_ROW_CSS"),
  employmentRowCss: () => ghCss("EMPLOYMENT_ROW_CSS"),
  educationContainerV2Css: () => ghCss("EDUCATION_CONTAINER_V2_CSS"),
  employmentContainerV2Css: () => ghCss("EMPLOYMENT_CONTAINER_V2_CSS"),
  educationFormV2Css: () => ghCss("EDUCATION_FORM_V2_CSS"),
  employmentFormV2Css: () => ghCss("EMPLOYMENT_FORM_V2_CSS"),
  addAnotherContainer: () => ghCss("ADD_ANOTHER_SECTION_CONTAINER"),
  removeEducationXp: () => firstOf(ghSelectorList("SECTION_REMOVE_EDUCATION_XP")),
  removeEmploymentXp: () => firstOf(ghSelectorList("SECTION_REMOVE_EMPLOYMENT_XP")),
  v2CheckboxContainerXp: () => firstOf(ghSelectorList("V2_CHECKBOX_CONTAINER_XP"))
};
export const extraction = {
  planAFieldLabelXp: () => firstOf(ghSelectorList("PLANA_FIELD_LABEL_XP")),
  demographicContainerXp: () => firstOf(ghSelectorList("DEMOGRAPHIC_CONTAINER_XP")),
  raceContainerFallbackXp: () => firstOf(ghSelectorList("RACE_CONTAINER_FALLBACK_XP")),
  visibleLabelXp: () => firstOf(ghSelectorList("VISIBLE_LABEL_XP")),
  sectionLabelXp: () => firstOf(ghSelectorList("SECTION_LABEL_XP")),
  educationFormNestedXp: () => firstOf(ghSelectorList("EDUCATION_FORM_NESTED_XP")),
  employmentFormFlatXp: () => firstOf(ghSelectorList("EMPLOYMENT_FORM_FLAT_XP")),
  dateInputStartMonthXp: () => firstOf(ghSelectorList("DATE_INPUT_START_MONTH_XP")),
  dateInputStartYearXp: () => firstOf(ghSelectorList("DATE_INPUT_START_YEAR_XP")),
  dateInputEndMonthXp: () => firstOf(ghSelectorList("DATE_INPUT_END_MONTH_XP")),
  dateInputEndYearXp: () => firstOf(ghSelectorList("DATE_INPUT_END_YEAR_XP")),
  legendLabelXp: () => firstOf(ghSelectorList("LEGEND_LABEL_XP")),
  dateLabelFallbackStartXp: () => firstOf(ghSelectorList("DATE_LABEL_FALLBACK_START_XP")),
  dateLabelFallbackEndXp: () => firstOf(ghSelectorList("DATE_LABEL_FALLBACK_END_XP")),
  currentRoleLabelXp: () => firstOf(ghSelectorList("CURRENT_ROLE_LABEL_XP")),
  currentRoleCheckboxFallbackXp: () => firstOf(ghSelectorList("CURRENT_ROLE_CHECKBOX_FALLBACK_XP")),
  requiredAsteriskXp: () => firstOf(ghSelectorList("REQUIRED_ASTERISK_XP")),
  optionLabelByInputXp: inputId => ghSelectorTemplate("OPTION_LABEL_BY_INPUT_XP", {
    id: inputId
  }),
  selectLocatePrimaryXp: () => firstOf(ghSelectorList("SELECT_LOCATE_PRIMARY_XP")),
  selectLocateScopedXp: () => firstOf(ghSelectorList("SELECT_LOCATE_SCOPED_XP")),
  selectLocateWideXp: () => firstOf(ghSelectorList("SELECT_LOCATE_WIDE_XP")),
  textInputXp: () => firstOf(ghSelectorList("TEXT_INPUT_XP")),
  fieldContainerCss: () => ghCss("FIELD_CONTAINER_CSS"),
  checkboxGroupContainerCss: () => ghCss("CHECKBOX_GROUP_CONTAINER_CSS"),
  radioGroupContainerCss: () => ghCss("RADIO_GROUP_CONTAINER_CSS"),
  hispanicLabelXp: () => firstOf(ghSelectorList("HISPANIC_LABEL_XP")),
  v2SelectContainerScopedXp: () => firstOf(ghSelectorList("V2_SELECT_CONTAINER_SCOPED_XP")),
  v2TextWrapperScopedXp: () => firstOf(ghSelectorList("V2_TEXT_WRAPPER_SCOPED_XP")),
  v2CheckboxCandidateXp: () => firstOf(ghSelectorList("V2_CHECKBOX_CANDIDATE_XP")),
  addAnotherButtonXp: section => ghSelectorTemplate("ADD_ANOTHER_BUTTON_XP", {
    section
  }),
  addAnotherButtonGlobalXp: section => ghSelectorTemplate("ADD_ANOTHER_BUTTON_GLOBAL_XP", {
    section
  })
};
export const answerRules = {
  nameTitleCaseLabels: () => ghLabelList("NAME_TITLE_CASE_LABELS"),
  phoneFieldLabel: () => firstOf(ghLabelList("PHONE_FIELD_LABEL")),
  locationCityAnswerKeys: () => ghLabelList("LOCATION_CITY_ANSWER_KEYS"),
  websiteFieldLabel: () => firstOf(ghLabelList("WEBSITE_FIELD_LABEL")),
  linkedinFieldKeyword: () => firstOf(ghLabelList("LINKEDIN_FIELD_KEYWORD")),
  linkedinUrlKeyword: () => firstOf(ghLabelList("LINKEDIN_URL_KEYWORD")),
  currentRoleAnswerLabel: () => firstOf(ghLabelList("CURRENT_ROLE_ANSWER_LABEL")),
  dateMonthFieldRegExp: () => labelRegExp("DATE_MONTH_FIELD_PATTERN"),
  dateTextFieldRegExp: () => labelRegExp("DATE_TEXT_FIELD_PATTERN"),
  phoneCcNormalizedKeys: () => ghLabelList("PHONE_CC_NORMALIZED_KEYS"),
  phoneCcLooseKey: () => firstOf(ghLabelList("PHONE_CC_LOOSE_KEY")),
  phoneCcValueRegExps: () => answerRegExpList("PHONE_CC_VALUE_PATTERNS"),
  phoneCombinedValueRegExp: () => answerRegExp("PHONE_COMBINED_VALUE_PATTERN", undefined, 2),
  phonePlusCodeRegExp: () => answerRegExp("PHONE_PLUS_CODE_PATTERN", undefined, 1),
  phonePrefixSplitRegExp: () => answerRegExp("PHONE_PREFIX_SPLIT_PATTERN", undefined, 2),
  schoolNameStripPrefixes: () => ghAnswerList("SCHOOL_NAME_STRIP_PREFIXES").filter(prefix => prefix !== ""),
  schoolNameConnectors: () => ghAnswerList("SCHOOL_NAME_CONNECTORS"),
  schoolFallbackOption: () => firstOf(ghAnswerList("SCHOOL_FALLBACK_OPTION")),
  monthAbbreviations: () => ghAnswerList("MONTH_ABBREVIATIONS"),
  booleanOptionTexts: () => ghAnswerList("BOOLEAN_OPTION_TEXTS"),
  locationCountrySuffixRegExp: () => answerRegExp("LOCATION_COUNTRY_SUFFIX_PATTERN", "i"),
  monthTwoDigitPlaceholder: () => firstOf(ghAnswerList("MONTH_INPUT_TWO_DIGIT_PLACEHOLDER"))
};
export const phone = {
  countryContainer: () => ghCss("PHONE_COUNTRY_CONTAINER"),
  inputFieldset: () => ghCss("PHONE_INPUT_FIELDSET"),
  countryInput: () => ghCss("PHONE_COUNTRY_INPUT"),
  countryListboxId: () => firstOf(ghSelectorList("COUNTRY_LISTBOX_ID")),
  itiContainer: () => ghCss("ITI_CONTAINER"),
  itiSearchInputClass: () => firstOf(ghSelectorList("ITI_SEARCH_INPUT_CLASS")),
  itiRealInput: () => ghCss("ITI_REAL_INPUT"),
  itiRealInputStrict: () => ghCss("ITI_REAL_INPUT_STRICT"),
  countrySearchMap: () => ghAnswerRecord("PHONE_COUNTRY_SEARCH_MAP"),
  countrySearchDefault: () => firstOf(ghAnswerList("PHONE_COUNTRY_SEARCH_DEFAULT"))
};
export const upload = {
  resumeGroup: () => ghCss("RESUME_UPLOAD_GROUP"),
  resumeFieldset: () => ghCss("RESUME_FIELDSET"),
  resumeContainer: () => ghCss("RESUME_UPLOAD_CONTAINER"),
  removeFileButton: () => ghCss("REMOVE_FILE_BUTTON"),
  resumeAttachButtonXp: () => firstOf(ghSelectorList("RESUME_ATTACH_BUTTON_XP")),
  resumeFileInputXp: () => firstOf(ghSelectorList("RESUME_FILE_INPUT_XP")),
  resumeFileInputFallbackXp: () => firstOf(ghSelectorList("RESUME_FILE_INPUT_FALLBACK_XP")),
  coverLetterFileInputXp: () => firstOf(ghSelectorList("COVER_LETTER_FILE_INPUT_XP")),
  uploadLabel: () => ghCss("UPLOAD_LABEL"),
  coverLetterKeyword: () => firstOf(ghLabelList("COVER_LETTER_UPLOAD_KEYWORD"))
};
export const consent = {
  consentLabelXp: text => ghSelectorTemplate("CONSENT_LABEL_XP", {
    text
  }),
  acknowledgeLabelXp: () => firstOf(ghSelectorList("ACKNOWLEDGE_LABEL_XP")),
  nestedAcknowledgeLabelXp: () => firstOf(ghSelectorList("NESTED_ACKNOWLEDGE_LABEL_XP")),
  checkboxFieldset: () => ghCss("CHECKBOX_FIELDSET"),
  checkboxWrapper: () => ghCss("CHECKBOX_WRAPPER"),
  labelPrefix: () => firstOf(ghLabelList("CONSENT_LABEL_PREFIX")),
  acknowledgeKeyword: () => firstOf(ghLabelList("ACKNOWLEDGE_KEYWORD"))
};
export const race = {
  containerByKeywordXp: keyword => ghSelectorTemplate("RACE_CONTAINER_BY_KEYWORD_XP", {
    keyword
  }),
  labelKeyword: () => firstOf(ghLabelList("RACE_LABEL_KEYWORD"))
};
export const synth = {
  hispanicKeyword: () => firstOf(ghLabelList("HISPANIC_KEYWORD")),
  locationKeyword: () => firstOf(ghLabelList("LOCATION_KEYWORD")),
  currentKeyword: () => firstOf(ghLabelList("CURRENT_KEYWORD")),
  raceLabel: () => firstOf(ghLabelList("SYNTH_RACE_LABEL")),
  educationAggregateLabel: () => firstOf(ghLabelList("EDUCATION_AGGREGATE_LABEL")),
  employmentAggregateLabelClassic: () => firstOf(ghLabelList("EMPLOYMENT_AGGREGATE_LABEL_CLASSIC")),
  employmentAggregateLabelV2: () => firstOf(ghLabelList("EMPLOYMENT_AGGREGATE_LABEL_V2")),
  dateLabels: () => ghAnswerRecord("SYNTH_DATE_LABELS"),
  dateLabel: dateKey => ghAnswerRecord("SYNTH_DATE_LABELS")[dateKey] ?? bundledAnswerMap("SYNTH_DATE_LABELS")[dateKey] ?? "",
  placeholderValuePrefixes: () => ghAnswerList("PLACEHOLDER_VALUE_PREFIXES").filter(prefix => prefix !== ""),
  reactSelectPlaceholderTexts: () => ghAnswerList("REACT_SELECT_PLACEHOLDER_TEXTS")
};
export const fieldCanonicalRules = () => {
  const rules = [];
  for (const ruleKey of CANONICAL_RULE_KEYS) {
    const parts = ghLabelList(ruleKey);
    if (parts.length < 2) continue;
    let idRegExp = null;
    try {
      idRegExp = new RegExp(parts[0]);
    } catch {}
    rules.push({
      idRegExp,
      canonical: parts[1],
      aliases: parts.slice(2)
    });
  }
  return rules;
};
export const locationField = {
  input: () => ghCss("LOCATION_INPUT"),
  cityFallbackLabels: () => ghLabelList("LOCATION_CITY_FALLBACK_LABELS"),
  fieldLabels: () => ghLabelList("LOCATION_FIELD_LABELS"),
  defaultLabel: () => firstOf(ghLabelList("LOCATION_DEFAULT_LABEL"))
};
export const timing = {
  fiberResponseTimeoutMs: () => ghParam("FIBER_RESPONSE_TIMEOUT_MS", 3000),
  inputClearDelayMs: () => ghParam("INPUT_CLEAR_DELAY_MS", 50),
  inputSettleDelayMs: () => ghParam("INPUT_SETTLE_DELAY_MS", 300),
  clearSettleDelayMs: () => ghParam("CLEAR_SETTLE_DELAY_MS", 100),
  rsPollIntervalMs: () => ghParam("RS_POLL_INTERVAL_MS", 50),
  rsMenuPollIntervalMs: () => ghParam("RS_MENU_POLL_INTERVAL_MS", 100),
  rsRecheckDelayMs: () => ghParam("RS_RECHECK_DELAY_MS", 200),
  rsCommitDelayMs: () => ghParam("RS_COMMIT_DELAY_MS", 100),
  rsCloseTimeoutMs: () => ghParam("RS_CLOSE_TIMEOUT_MS", 300),
  rsMenuAppearTimeoutMs: () => ghParam("RS_MENU_APPEAR_TIMEOUT_MS", 500),
  nativeSelectCommitDelayMs: () => ghParam("NATIVE_SELECT_COMMIT_DELAY_MS", 50),
  sectionRemoveDelayMs: () => ghParam("SECTION_REMOVE_DELAY_MS", 200),
  sectionRemoveSettleMs: () => ghParam("SECTION_REMOVE_SETTLE_MS", 100),
  addSectionRenderDelayMs: () => ghParam("ADD_SECTION_RENDER_DELAY_MS", 300),
  addSectionSettleMs: () => ghParam("ADD_SECTION_SETTLE_MS", 200),
  checkboxClickDelayMs: () => ghParam("CHECKBOX_CLICK_DELAY_MS", 50),
  acknowledgeClickDelayMs: () => ghParam("ACKNOWLEDGE_CLICK_DELAY_MS", 100),
  phoneListboxPollIntervalMs: () => ghParam("PHONE_LISTBOX_POLL_INTERVAL_MS", 100),
  phoneCountryCommitDelayMs: () => ghParam("PHONE_COUNTRY_COMMIT_DELAY_MS", 200),
  inputRetryCount: () => ghParam("INPUT_RETRY_COUNT", 5),
  inputRetryDelayMs: () => ghParam("INPUT_RETRY_DELAY_MS", 100),
  resumeAttachWaitTimeoutMs: () => ghParam("RESUME_ATTACH_WAIT_TIMEOUT_MS", 2000),
  resumeAttachWaitIntervalMs: () => ghParam("RESUME_ATTACH_WAIT_INTERVAL_MS", 100),
  resumeAttachDelayMs: () => ghParam("RESUME_ATTACH_DELAY_MS", 200),
  planbLoadingDelayMs: () => ghParam("PLANB_LOADING_DELAY_MS", 3000),
  planbMenuAppearTimeoutMs: () => ghParam("PLANB_MENU_APPEAR_TIMEOUT_MS", 1000),
  planbMenuAppearIntervalMs: () => ghParam("PLANB_MENU_APPEAR_INTERVAL_MS", 50),
  planbMenuRetryDelayMs: () => ghParam("PLANB_MENU_RETRY_DELAY_MS", 200),
  planbOptionsTimeoutMs: () => ghParam("PLANB_OPTIONS_TIMEOUT_MS", 2000),
  planbOptionsIntervalMs: () => ghParam("PLANB_OPTIONS_INTERVAL_MS", 100),
  planbMenuCloseStepDelayMs: () => ghParam("PLANB_MENU_CLOSE_STEP_DELAY_MS", 50),
  coverLetterObserverTimeoutMs: () => ghParam("COVER_LETTER_OBSERVER_TIMEOUT_MS", 10000),
  phoneCcMaxDigits: () => ghParam("PHONE_CC_MAX_DIGITS", 4),
  coverLetterDetectionDelaysMs: () => {
    const delays = ghAnswerList("COVER_LETTER_DETECTION_DELAYS_MS").map(Number).filter(delay => Number.isFinite(delay) && delay > 0);
    return delays.length ? delays : [500, 1500, 3000, 6000, 10000];
  }
};
export const education = {
  labelKeys: () => ghLabelList("EDUCATION_LABEL_KEYS"),
  recordLabels: () => ghAnswerRecord("EDUCATION_RECORD_LABELS"),
  searchTypes: () => ghAnswerRecord("EDUCATION_SEARCH_TYPES"),
  resolvableLabels: () => ghLabelList("RESOLVABLE_EDUCATION_LABELS"),
  resolveQuestions: () => ghAnswerRecord("EDUCATION_RESOLVE_QUESTIONS"),
  resolveDescriptions: () => ghAnswerRecord("EDUCATION_RESOLVE_DESCRIPTIONS"),
  resolveDescFallback: label => ghAnswerTemplate("EDUCATION_RESOLVE_DESC_FALLBACK_TPL", {
    label
  }),
  skipOptionTexts: () => ghLabelList("EDUCATION_SKIP_OPTION_TEXTS"),
  defaultResolveLabels: () => ghLabelList("DEFAULT_EDUCATION_RESOLVE_LABELS"),
  searchTermStripPrefixRegExp: () => labelRegExp("SEARCH_TERM_STRIP_PREFIX_PATTERN", "i"),
  termParamDesc: label => ghAnswerTemplate("EDUCATION_TERM_PARAM_DESC_TPL", {
    label
  }),
  pageParamDesc: () => firstOf(ghAnswerList("EDUCATION_PAGE_PARAM_DESC")),
  pageDefault: () => firstOf(ghAnswerList("EDUCATION_PAGE_DEFAULT"))
};
export const urls = {
  requestHeaders: () => ({
    ...ghAnswerRecord("REQUEST_HEADERS")
  }),
  educationSearchApi: (boardToken, searchType) => ghAnswerTemplate("URL_EDUCATION_SEARCH_API_TPL", {
    token: boardToken,
    type: searchType
  }),
  boardTokenQueryParam: () => firstOf(ghAnswerList("URL_BOARD_TOKEN_QUERY_PARAM")),
  boardTokenPathRegExps: () => answerRegExpList("URL_BOARD_TOKEN_PATH_PATTERNS"),
  geocodeProxyBase: () => firstOf(ghAnswerList("URL_GEOCODE_PROXY_BASE")),
  geocodeAutocompletePath: () => firstOf(ghAnswerList("URL_GEOCODE_AUTOCOMPLETE_PATH"))
};
export const isPlanBHost = host => ghAnswerList("PLAN_B_HOST_PREFIXES").some(prefix => prefix !== "" && host.startsWith(prefix));
export const locationResolve = {
  defaultLayer: () => firstOf(ghAnswerList("LOCATION_CONTROL_DEFAULT_LAYER")),
  question: () => firstOf(ghAnswerList("LOCATION_RESOLVE_QUESTION")),
  description: () => firstOf(ghAnswerList("LOCATION_RESOLVE_DESCRIPTION")),
  textParamDesc: () => firstOf(ghAnswerList("LOCATION_TEXT_PARAM_DESC")),
  apiKeyParamDesc: () => firstOf(ghAnswerList("LOCATION_API_KEY_PARAM_DESC")),
  layersParamDesc: () => firstOf(ghAnswerList("LOCATION_LAYERS_PARAM_DESC")),
  scrapeEnvMarker: () => firstOf(ghAnswerList("SCRAPE_ENV_MARKER")),
  scrapeEnvRegExp: () => answerRegExp("SCRAPE_ENV_PATTERN")
};
export const snapshot = {
  schoolCss: () => ghCss("SNAPSHOT_SCHOOL_CSS"),
  degreeCss: () => ghCss("SNAPSHOT_DEGREE_CSS"),
  disciplineCss: () => ghCss("SNAPSHOT_DISCIPLINE_CSS"),
  startLegendCss: () => ghCss("SNAPSHOT_START_LEGEND_CSS"),
  endLegendCss: () => ghCss("SNAPSHOT_END_LEGEND_CSS"),
  dateStartMonthCss: () => ghCss("DATE_START_MONTH_CSS"),
  dateStartYearCss: () => ghCss("DATE_START_YEAR_CSS"),
  dateEndMonthCss: () => ghCss("DATE_END_MONTH_CSS"),
  dateEndYearCss: () => ghCss("DATE_END_YEAR_CSS"),
  select2IdPrefix: () => firstOf(ghSelectorList("SELECT2_ID_PREFIX")),
  employmentCurrentInput: () => ghCss("EMPLOYMENT_CURRENT_INPUT"),
  labelCurrentFor: inputId => ghSelectorTemplate("LABEL_CURRENT_FOR_TPL", {
    id: inputId
  }),
  currentRoleCheckboxV2: () => ghCss("CURRENT_ROLE_CHECKBOX_V2"),
  labelByIdPrefix: idPrefix => ghSelectorTemplate("LABEL_BY_ID_PREFIX_TPL", {
    id: idPrefix
  }),
  inputByIdPrefix: idPrefix => ghSelectorTemplate("INPUT_BY_ID_PREFIX_TPL", {
    id: idPrefix
  }),
  inputByIdSubstr: idSubstring => ghSelectorTemplate("INPUT_BY_ID_SUBSTR_TPL", {
    id: idSubstring
  }),
  currentRoleIdToken: () => firstOf(ghSelectorList("CURRENT_ROLE_ID_TOKEN")),
  v2EduIdPrefixes: () => ghAnswerList("V2_EDU_SNAPSHOT_ID_PREFIXES"),
  employmentInputLabels: () => ghAnswerRecord("EMPLOYMENT_SNAPSHOT_INPUT_LABELS"),
  v2EmploymentInputLabels: () => ghAnswerRecord("V2_EMPLOYMENT_SNAPSHOT_INPUT_LABELS")
};
export const country = {
  optionPollCount: () => ghParam("COUNTRY_OPTION_POLL_COUNT", 16),
  commitPollCount: () => ghParam("COUNTRY_COMMIT_POLL_COUNT", 12),
  pollIntervalMs: () => ghParam("COUNTRY_POLL_INTERVAL_MS", 50),
  identityInput: () => ghCss("COUNTRY_IDENTITY_INPUT"),
  menuListbox: () => ghCss("COUNTRY_MENU_LISTBOX"),
  labelTexts: () => ghLabelList("COUNTRY_LABEL_TEXTS"),
  labelRequiredMarkRegExp: () => labelRegExp("COUNTRY_LABEL_REQUIRED_MARK_PATTERN"),
  excludeIdentityRegExp: () => labelRegExp("COUNTRY_EXCLUDE_IDENTITY_PATTERN"),
  nameExact: () => firstOf(ghLabelList("COUNTRY_NAME_EXACT")),
  nameSuffixRegExp: () => labelRegExp("COUNTRY_NAME_SUFFIX_PATTERN"),
  idRegExp: () => labelRegExp("COUNTRY_ID_PATTERN"),
  phoneCountryCodeCanonicalLabel: () => firstOf(ghLabelList("PHONE_COUNTRY_CODE_CANONICAL_LABEL")),
  aliasGroups: () => ghAnswerList("COUNTRY_ALIAS_GROUPS").map(group => group.split("|"))
};
export const submit = {
  buttonXp: () => ghSelectorList("SUBMIT_BUTTON_XP")[0] ?? null,
  successXpList: () => ghSelectorList("SUBMIT_SUCCESS_XP")
};
export const controls = {
  currentEmploymentCheckbox: () => ghCss("CURRENT_EMPLOYMENT_CHECKBOX"),
  fileUploadContainer: () => ghCss("FILE_UPLOAD_CONTAINER")
};
export const optionLists = {
  ignoredOptionTexts: () => ghAnswerList("IGNORED_OPTION_TEXTS"),
  exactMatchFieldLabels: () => ghAnswerList("EXACT_MATCH_FIELD_LABELS"),
  autocompleteExcludeTexts: () => ghAnswerList("AUTOCOMPLETE_EXCLUDE_TEXTS"),
  degreeFallbackOptions: () => ghAnswerList("DEGREE_FALLBACK_OPTIONS"),
  disciplineFallbackOptions: () => ghAnswerList("DISCIPLINE_FALLBACK_OPTIONS"),
  raceFallbackOptions: () => ghAnswerList("RACE_FALLBACK_OPTIONS"),
  phoneCountryCodeAnswerKeys: () => ghAnswerList("PHONE_COUNTRY_CODE_ANSWER_KEYS")
};
