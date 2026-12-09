// Constant values of navigation: each defined here once and imported where it is used.
// navigation/navigation-state
export const WORKDAY_ACCOUNT_SUBMIT_TARGETS = [{
  selector: '[data-automation-id="click_filter"][aria-label="Reset Password"]',
  buttonText: "Reset Password"
}, {
  selector: '[data-automation-id="click_filter"][aria-label="Create Account"]',
  buttonText: "Create Account"
}, {
  selector: '[data-automation-id="click_filter"][aria-label="Sign In"]',
  buttonText: "Sign In"
}, {
  selector: '[data-automation-id="noCaptchaWrapper"] [data-automation-id="click_filter"][aria-label="Submit"]'
}, {
  selector: 'button[data-automation-id="createAccountSubmitButton"]',
  buttonText: "Create Account"
}, {
  selector: 'button[data-automation-id="signInSubmitButton"]',
  buttonText: "Sign In"
}, {
  selector: 'button[data-automation-id="resetPasswordButton"]',
  buttonText: "Reset Password"
}];
export const WORKDAY_NATIVE_ACCOUNT_SUBMIT_SELECTOR = 'button[data-automation-id="createAccountSubmitButton"], button[data-automation-id="signInSubmitButton"], button[data-automation-id="resetPasswordButton"]';
// one value for navigation/navigation-state, sites/myworkday/operations
export const WORKDAY_NAVIGATION_BUTTON_SELECTOR = 'button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"]';
// navigation/navigation-state
export const EMPTY_LISTBOX_VALUES = new Set(["", "select one", "select", "please select", "not selected"]);
