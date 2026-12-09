// Constant values of sites/jobcredits: each defined here once and imported where it is used.
// sites/jobcredits/route
export const JOBCREDITS_PATH = "^/JobCredits/Questionnaire/[^/]+\\.aspx$";
// sites/jobcredits/rules
export const LABEL_OVERRIDES = {
  FirstName: "First Name",
  MiddleInitial: "Middle Initial",
  LastName: "Last Name"
};
export const MANUAL_ONLY_PATTERN = /social security|\bssn\b|signature|under penalties|certify|consent|authorize/i;
