export const RESUME_PROCESS_STATUS = {
  WAITING: 1,
  1: "WAITING",
  READY: 2,
  2: "READY",
  FAIL: 3,
  3: "FAIL"
};
export const UPLOADING_STATUS = {
  INIT: 0,
  0: "INIT",
  UPLOADING: 1,
  1: "UPLOADING",
  SUCCESS: 2,
  2: "SUCCESS"
};
export const VISITOR_STORAGE_KEYS = {
  VISITOR_FILTERS: "visitor_filters",
  VISITOR_NOUN_STRANDARDS: "visitor_noun_standards",
  VISITOR_ID: "visitor_id",
  DEVICE_ID: "device_id"
};
export const AB_TEST_STORAGE_KEYS = {
  ONBOARDING: "ab_onboarding"
};
export const AB_ONBOARDING_VERSION = {
  V2: "v2",
  V3: "v3"
};
export const ENV = {
  DEVELOPMENT: "development",
  PRODUCTION: "production",
  STAGING: "staging",
  LOCAL: "local",
  PREPROD: "preprod"
};
export const BUILD_ENV = {
  DEVELOPMENT: ENV.DEVELOPMENT,
  [ENV.DEVELOPMENT]: "DEVELOPMENT",
  PRODUCTION: ENV.PRODUCTION,
  [ENV.PRODUCTION]: "PRODUCTION",
  PREPROD: ENV.PREPROD,
  [ENV.PREPROD]: "PREPROD",
  STAGING: ENV.STAGING,
  [ENV.STAGING]: "STAGING"
};
export const RUNTIME_ENV = {
  DEVELOPMENT: ENV.DEVELOPMENT,
  [ENV.DEVELOPMENT]: "DEVELOPMENT",
  PRODUCTION: ENV.PRODUCTION,
  [ENV.PRODUCTION]: "PRODUCTION",
  STAGING: ENV.STAGING,
  [ENV.STAGING]: "STAGING",
  LOCAL: ENV.LOCAL,
  [ENV.LOCAL]: "LOCAL"
};
export const PROFILE_CURRENT_STAGE = {
  NO_FILTER: 1,
  1: "NO_FILTER",
  NO_RESUME: 10,
  10: "NO_RESUME",
  RESUME_PARSING: 21,
  21: "RESUME_PARSING",
  FILTE_RESUME_READY: 30,
  30: "FILTE_RESUME_READY",
  FAILED_RESUME: 40,
  40: "FAILED_RESUME",
  FAILED_WITHOUT_FILTER: 41,
  41: "FAILED_WITHOUT_FILTER",
  V3_TO_SEEKER_TYPE: 50,
  50: "V3_TO_SEEKER_TYPE",
  V3_RUSH_TO_BASIC_PREF: 51,
  51: "V3_RUSH_TO_BASIC_PREF",
  V3_NO_RUSH_TO_BASIC_PREF: 52,
  52: "V3_NO_RUSH_TO_BASIC_PREF",
  V3_TO_CAREER_GOAL: 53,
  53: "V3_TO_CAREER_GOAL",
  V3_TO_ADVANCED_PREF: 54,
  54: "V3_TO_ADVANCED_PREF",
  V3_RUSH_TO_RESUME: 55,
  55: "V3_RUSH_TO_RESUME",
  V3_NOT_RUSH_TO_RESUME: 56,
  56: "V3_NOT_RUSH_TO_RESUME"
};
export const FILTERS_MESSAGE = {
  EMPTY: "empty filters",
  INVALID: "invalid filters"
};
export const USER_STORAGE_KEY = {
  USER_ID: "userid",
  VISIT_RESUME_PAGE: "visit_resume_page",
  RESUME_LAST_POPUP_TIME: "resume_last_popup_time",
  DD_SURVEY_POPUPED: "user_dd_survey_popuped",
  DD_OFFICE_HOUR_LAST_POPUP_TIME: "dd_office_hour_last_popup_time"
};
export const QUERY_KEYS = {
  UTM_SOURCE: "utm_source",
  SHARE_ID: "share_id",
  REDIRECT: "redirect",
  LOGIN: "login",
  INVITER_ID: "inviter_id",
  UTM_CAMPAIGN: "utm_campaign",
  IMP_ID: "imp_id",
  UTM_ID: "utm_id",
  POS: "pos",
  RETARGET: "retarget"
};
export const USER_VISIT_STATE = {
  list_never_reached: 0,
  0: "list_never_reached",
  list_reached_within_1_days: 1,
  1: "list_reached_within_1_days",
  list_reached_over_1_days: 2,
  2: "list_reached_over_1_days"
};
export const MENU_KEY = {
  LIST: "list",
  RESUME: "resume",
  PROFILE: "profile",
  CADIDATES: "candidates"
};
export const TRAFFIC_AB_STATUS = {
  on: "on",
  off: "off"
};
export const USER_CLIENT_TYPES = {
  unknown: -1,
  "-1": "unknown",
  web: 0,
  0: "web",
  mobile_web: 1,
  1: "mobile_web",
  app: 2,
  2: "app"
};
export const LANDING_ROUTE_KEY = {
  RESUME_AI: "resume_ai",
  JOB_MATCHING: "job_matching",
  INSIDER_CONNECTIONS: "insider_connections",
  AI_COPILOT_TAILORIT: "ai_copilot_tailorit",
  H1B_JOBS: "h1b_jobs",
  ABOUT_US: "about_us",
  BLOG: "blog",
  INTERN_LIST: "intern_list",
  NEW_GRAD: "new_grad",
  TAILORIT_FOR_GOOD: "tailorit_for_good",
  AI_JOB_ASSISTANT: "ai_job_assistant",
  AI_COVER_LETTER_GENERATOR: "ai_cover_letter_generator",
  AI_RESUME_HELPER: "ai_resume_helper",
  AI_JOB_TRACKER: "ai_job_tracker",
  TOOLS_ASSEMBLE: "tools_assemble",
  LINKEDIN_101_GUIDE: "linkedin_101_guide",
  UNLIMATE_GUIDE_TO_H1B: "unlimited_guide_to_h1b",
  LAND_TOP_INTERNSHIP: "land_top_internship",
  MASTERING_INTERVIEWS: "MASTERING_INTERVIEWS",
  ENERGIZE_YOUR_JOB_SEARCH: "ENERGIZE_YOUR_JOB_SEARCH",
  HOW_TO_WRITE_A_RESUME: "HOW_TO_WRITE_A_RESUME",
  HOW_TO_GET_A_INTERNSHIP: "HOW_TO_GET_A_INTERNSHIP",
  PRIVACY_POLICY: "privacy_policy",
  TERMS_OF_SERVICE: "terms_of_service",
  FOR_EMPLOYER: "/enterprise/invite",
  DIVIDER: "divider"
};
export const IFRAME_EVENTS = {
  EXECUTE_IFRAME_FUNCTION: "EXECUTE_IFRAME_FUNCTION",
  UPDATE_IFRAME_DATA: "UPDATE_IFRAME_DATA",
  FOCUS_IFRAME_LABEL: "FOCUS_IFRAME_LABEL",
  FOCUS_IFRAME_SECTION_RESULT: "FOCUS_IFRAME_SECTION_RESULT",
  CANCEL_AUTO_FILL: "CANCEL_AUTO_FILL",
  SKIP_AUTO_FILL: "SKIP_AUTO_FILL",
  SUBMIT_APPLICATION: "SUBMIT_APPLICATION",
  CHECK_IFRAME_COVER_LETTER: "CHECK_IFRAME_COVER_LETTER",
  REDIRECT_IFRAME: "REDIRECT_IFRAME",
  IFRAME_LOADED: "IFRAME_LOADED",
  REQUEST_IFRAME_LOADED: "REQUEST_IFRAME_LOADED"
};
