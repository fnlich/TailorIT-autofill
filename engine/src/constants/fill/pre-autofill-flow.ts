// Constant values of fill/pre-autofill-flow: each defined here once and imported where it is used.
// fill/pre-autofill-flow/account-flow-state
export const PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY = "signupSetupMissingFields";
export const PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY = "signupSubmitError";
export const WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_KEY = "workdayForgotPasswordSubmitMessage";
export const WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_EVENT = "TailoritWorkdayForgotPasswordSubmitMessage";
export const PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS = 300;
export const PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE = "Paused: Action Needed!";
export const PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS = 250;
export const PRE_AUTOFILL_ACCOUNT_FLOW_FILLING_MODE = "signup_autofill_flow";
export const PRE_AUTOFILL_ACCOUNT_FLOW_SESSION_KEY = "TAILORIT_SIGNUP_AUTOFILL_FLOW_SESSION";
export const PRE_AUTOFILL_ACCOUNT_TRANSITION_SESSION_KEY = "TAILORIT_SIGNUP_AUTOFILL_FLOW_PENDING_SUBMIT";
export const PRE_AUTOFILL_ACCOUNT_FLOW_PROGRESS_TYPE = "SIGNUP_AUTOFILL_FLOW_STEP";
export const PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT = "TailoritPreAutofillAccountCredentialsChanged";
export const PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT = "TailoritPreAutofillAccountTransitionChanged";
export const PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS = 300000;
export const PRE_AUTOFILL_ACCOUNT_TRANSITION_TTL_MS = 10000;
export const PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS = 1000;
export const PRE_AUTOFILL_ACCOUNT_STEP_LABELS = {
  clickApply: "Click Apply",
  clickContinueApplication: "Click Continue Application",
  selectedApplyManually: "Choose Apply Manually",
  emailAddress: "Enter Email Address",
  password: "Enter Password",
  signInWithEmail: "Sign in with email",
  verifyNewPassword: "Verify New Password",
  agreePrivacyNotice: "Agree to Privacy Notice",
  clickCreateAccount: "Click Create Account",
  clickSignIn: "Click Sign In",
  clickResetPassword: "Click Reset Password"
};
export const PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS = [PRE_AUTOFILL_ACCOUNT_STEP_LABELS.clickApply, PRE_AUTOFILL_ACCOUNT_STEP_LABELS.selectedApplyManually];
export const PRE_AUTOFILL_ACCOUNT_REGISTRATION_FORM_STEPS = [PRE_AUTOFILL_ACCOUNT_STEP_LABELS.emailAddress, PRE_AUTOFILL_ACCOUNT_STEP_LABELS.password, PRE_AUTOFILL_ACCOUNT_STEP_LABELS.verifyNewPassword];
export const PRE_AUTOFILL_ACCOUNT_REGISTRATION_STEPS = [...PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS, ...PRE_AUTOFILL_ACCOUNT_REGISTRATION_FORM_STEPS];
export const PRE_AUTOFILL_ACCOUNT_SIGN_IN_FORM_STEPS = [PRE_AUTOFILL_ACCOUNT_STEP_LABELS.emailAddress, PRE_AUTOFILL_ACCOUNT_STEP_LABELS.password];
export const PRE_AUTOFILL_ACCOUNT_SIGN_IN_STEPS = [...PRE_AUTOFILL_ACCOUNT_SIGN_IN_FORM_STEPS];
export const PRE_AUTOFILL_ACCOUNT_RESET_PASSWORD_STEPS = [PRE_AUTOFILL_ACCOUNT_STEP_LABELS.password, PRE_AUTOFILL_ACCOUNT_STEP_LABELS.verifyNewPassword];
export const PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG = {
  registration: {
    steps: PRE_AUTOFILL_ACCOUNT_REGISTRATION_STEPS,
    progressTitle: "Creating account",
    ctaText: "Account Creation & Autofill"
  },
  sign_in: {
    steps: PRE_AUTOFILL_ACCOUNT_SIGN_IN_STEPS,
    progressTitle: "Signing in",
    ctaText: "Sign In & Autofill"
  },
  forgot_password: {
    steps: [PRE_AUTOFILL_ACCOUNT_STEP_LABELS.emailAddress],
    progressTitle: "Autofilling",
    ctaText: "Autofill"
  },
  reset_password: {
    steps: PRE_AUTOFILL_ACCOUNT_RESET_PASSWORD_STEPS,
    progressTitle: "Autofilling",
    ctaText: "Autofill"
  }
};
export const PRE_AUTOFILL_ACCOUNT_FLOW_STATES = Object.keys(PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG);
// fill/pre-autofill-flow/account-flow
export const PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS = 500;
// fill/pre-autofill-flow/core
export const PRE_AUTOFILL_FLOW_DEBUG_DELAY_MS = 1000;
// fill/pre-autofill-flow/core (in getPreAutofillFlowDebugDelayMs)
export const DEBUG_FLAG_KEY = "tailorit_pre_autofill_debug";
