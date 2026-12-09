export const PROFILE_CURRENT_STAGE = {
  NO_FILTER: 1,
  1: "NO_FILTER",
  NO_RESUME: 10,
  10: "NO_RESUME",
  RESUME_PARSING: 21,
  21: "RESUME_PARSING",
  FILTER_RESUME_READY: 30,
  30: "FILTER_RESUME_READY",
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
export const PROFILE_STATE_LINK_ENUM = {
  0: "/",
  [PROFILE_CURRENT_STAGE.NO_FILTER]: "/onboarding-v3/mode-selection",
  [PROFILE_CURRENT_STAGE.NO_RESUME]: "/onboarding-v3/mode-selection",
  [PROFILE_CURRENT_STAGE.RESUME_PARSING]: "/matching",
  [PROFILE_CURRENT_STAGE.FILTER_RESUME_READY]: "/jobs/recommend",
  [PROFILE_CURRENT_STAGE.FAILED_RESUME]: "/onboarding-v3/resume-upload",
  [PROFILE_CURRENT_STAGE.FAILED_WITHOUT_FILTER]: "/jobs/recommend",
  [PROFILE_CURRENT_STAGE.V3_TO_SEEKER_TYPE]: "/onboarding-v3/mode-selection",
  [PROFILE_CURRENT_STAGE.V3_RUSH_TO_BASIC_PREF]: "/onboarding-v3/diagnostics",
  [PROFILE_CURRENT_STAGE.V3_NO_RUSH_TO_BASIC_PREF]: "/onboarding-v3/diagnostics",
  [PROFILE_CURRENT_STAGE.V3_TO_CAREER_GOAL]: "/onboarding-v3/career-goals",
  [PROFILE_CURRENT_STAGE.V3_TO_ADVANCED_PREF]: "/onboarding-v3/advanced-preferences",
  [PROFILE_CURRENT_STAGE.V3_RUSH_TO_RESUME]: "/onboarding-v3/resume-upload",
  [PROFILE_CURRENT_STAGE.V3_NOT_RUSH_TO_RESUME]: "/onboarding-v3/resume-upload"
};
export const TAILORIT_APPLY_NOW_BUTTON_ID = "apply-now-button-id";
export const TAILORIT_JOB_DETAIL_JSON_ID = "tailorit-helper-job-detail-info";
export const DETAIL_PATHNAME = "/jobs/info";
export const JOB_RECOMMEND_LIST_PATHNAME = "/jobs/recommend";
export const JOB_APPLY_LIST_PATHNAME = "/jobs/applied";
export const TAILOR_RESUME_ID_PREFIX = "tailor-resume-";
