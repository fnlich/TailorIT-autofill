// Constant values of store: each defined here once and imported where it is used.
import { TEMPLATE_ID } from "./jobs/resume";
// store/external-job
export const EXTERNAL_JOB_INITIAL_STATE = {
  page: "init",
  jobId: null,
  jobInfo: null,
  matchedSkillCount: 0,
  totalSkillCount: 0,
  matchedScore: 0,
  missingJobSkills: false,
  formValues: {
    jobTitle: "",
    url: "",
    companyName: "",
    jobDescription: "",
    companyId: undefined
  },
  analyzeStatus: "idle",
  scrapeFallbackStatus: "idle",
  isAddingAnotherJob: false,
  manualOverrideJobId: null,
  pendingOverrideJobId: null
};
// store/external-job (in parsePageWithMarkdown)
export const TIMEOUT_MS = 30000;
// store/inventory-match-job
export const INVENTORY_MATCH_JOB_INITIAL_STATE = {
  jobInfo: null
};
// store/resume
export const INITIAL_RESUME_STATE = {
  resumeMap: {},
  resumeCollection: [],
  tailorResume: null,
  lastUsedResume: undefined,
  lastUsedOriginalResume: false,
  tailorResumeName: "",
  disableUploadResume: false,
  template: TEMPLATE_ID.standard,
  openResumeSelector: false,
  openAutofillInfo: false,
  autofillInfoInitialSection: null,
  autofillChangedFields: [],
  enableUploadResume: true,
  fromAgent: false,
  agentData: null,
  agentCoverLetter: null,
  currentJobCoverLetter: null,
  editWithAiCoverLetterSeed: null,
  coverLetterDetectionStatus: "",
  openCoverLetterPreview: false,
  userEditedResumeNames: {}
};
// store/workday-signup-info
export const WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY = "WORKDAY_SIGNUP_INFORMATION";
export const WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR = "Password does not meet Workday requirements.";
