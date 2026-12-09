import { WORKDAY_NAVIGATION_BUTTON_SELECTOR, WORKDAY_ACCOUNT_SUBMIT_TARGETS, WORKDAY_NATIVE_ACCOUNT_SUBMIT_SELECTOR, EMPTY_LISTBOX_VALUES } from "../constants/navigation";
export const WORKDAY_ACCOUNT_SUBMIT_BUTTON_SELECTOR = WORKDAY_ACCOUNT_SUBMIT_TARGETS.map(target => target.selector).join(", ");
export { WORKDAY_NAVIGATION_BUTTON_SELECTOR };
export function shouldDisableNextPageButton({
  isFilling,
  targetName,
  walmartCompositeDialogOpen
}) {
  return isFilling || targetName === "walmart" && walmartCompositeDialogOpen;
}
function getButtonText(button) {
  return (button.innerText?.trim() || button.textContent?.trim() || button.getAttribute("value")?.trim() || button.getAttribute("aria-label")?.trim() || "").toLowerCase();
}
function getNavigationButtonType(button) {
  const buttonText = getButtonText(button);
  const ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "";
  const isSubmit = buttonText === "submit" || buttonText === "apply" || buttonText.includes("submit") || ariaLabel === "submit" || ariaLabel.includes("submit");
  return isSubmit ? "submit" : "continue";
}
function isElementVisible(element) {
  const hasCheckVisibility = typeof element.checkVisibility === "function";
  return hasCheckVisibility ? !!element.checkVisibility() : !!element.offsetParent;
}
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
function isListboxUnfilled(listbox) {
  const displayText = normalizeText(listbox.innerText || listbox.textContent || listbox.getAttribute("value")).toLowerCase();
  return EMPTY_LISTBOX_VALUES.has(displayText);
}
function getListboxLabel(listbox) {
  const fieldContainer = listbox.closest('[data-automation-id^="formField-"]') ?? listbox.closest("fieldset");
  const fieldText = normalizeText(fieldContainer?.textContent);
  return fieldText || normalizeText(listbox.getAttribute("aria-label"));
}
function isListboxRequired(listbox) {
  const ariaLabel = normalizeText(listbox.getAttribute("aria-label")).toLowerCase();
  if (ariaLabel.includes("required")) return true;
  const fieldContainer = listbox.closest('[data-automation-id^="formField-"]') ?? listbox.closest("fieldset");
  return !!fieldContainer?.querySelector?.(".requiredAsterisk, abbr[title='required']");
}
export function getUnfilledRequiredWorkdayListboxes(root) {
  return Array.from(root.querySelectorAll('button[aria-haspopup="listbox"][type="button"]')).filter(listbox => !(!isElementVisible(listbox) || listbox.closest("#tailorit-helper-id")) && !!isListboxRequired(listbox) && (listbox.getAttribute("aria-invalid") === "true" || isListboxUnfilled(listbox))).map(listbox => ({
    label: getListboxLabel(listbox),
    text: normalizeText(listbox.innerText || listbox.textContent),
    value: normalizeText(listbox.getAttribute("value"))
  }));
}
export function hasUnfilledRequiredWorkdayListbox(root) {
  return getUnfilledRequiredWorkdayListboxes(root).length > 0;
}
function normalizeWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
function getWorkdayValidationErrorBlockers(root) {
  return Array.from(root.querySelectorAll('button, [role="alert"], [data-automation-id="errorMessage"]')).filter(element => {
    if (!isElementVisible(element) || element.closest("#tailorit-helper-id")) return false;
    const text = normalizeWhitespace(element.innerText || element.textContent);
    return /^Error[-:]/i.test(text) || /The field .+ is required and must have a value/i.test(text);
  }).map(element => {
    const errorText = normalizeWhitespace(element.innerText || element.textContent);
    return {
      reason: "native_validation_error",
      label: errorText.replace(/^Error[-:]/i, "").trim() || "Workday validation",
      text: errorText
    };
  });
}
function hasCheckIconNearby(checkbox) {
  const iconContainers = [checkbox.parentElement, checkbox.parentElement?.parentElement, typeof checkbox.closest === "function" ? checkbox.closest("label") : null];
  return iconContainers.some(container => container?.querySelector?.('svg[class*="wd-icon-check"], .wd-icon-check-small, .wd-icon-check'));
}
function isCheckboxChecked(checkbox) {
  return checkbox.getAttribute("aria-checked") === "true" || checkbox.parentElement?.getAttribute("aria-checked") === "true" || hasCheckIconNearby(checkbox);
}
function getRequiredDisabilityStatusCheckboxes(root) {
  return Array.from(root.querySelectorAll('input[type="checkbox"][id*="disabilityStatus"], input[type="checkbox"][name*="disabilityStatus"]')).filter(checkbox => !(!isElementVisible(checkbox) || checkbox.closest("#tailorit-helper-id")) && checkbox.getAttribute("aria-required") === "true");
}
function getSelfIdentifyCheckboxBlockers(root) {
  const checkboxes = getRequiredDisabilityStatusCheckboxes(root);
  return checkboxes.length === 0 ? [] : checkboxes.some(isCheckboxChecked) ? [] : [{
    reason: "unfilled_self_identify_checkbox",
    label: "Please check one of the boxes below:"
  }];
}
export function getWorkdayContinueBlockers(root) {
  const listboxBlockers = getUnfilledRequiredWorkdayListboxes(root).map(listbox => ({
    reason: "unfilled_required_listbox",
    label: listbox.label,
    text: listbox.text
  }));
  return [...listboxBlockers, ...getWorkdayValidationErrorBlockers(root), ...getSelfIdentifyCheckboxBlockers(root)];
}
function queryVisibleElements(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id")));
}
function getAccountSubmitButtonText({
  element,
  target
}) {
  if (target.buttonText) return target.buttonText;
  const nativeSubmitButton = element.closest('[data-automation-id="noCaptchaWrapper"]')?.querySelector(WORKDAY_NATIVE_ACCOUNT_SUBMIT_SELECTOR);
  const automationId = nativeSubmitButton?.getAttribute("data-automation-id");
  return automationId === "createAccountSubmitButton" ? "Create Account" : automationId === "resetPasswordButton" ? "Reset Password" : "Sign In";
}
function getWorkdayAccountSubmitTarget(root) {
  for (const target of WORKDAY_ACCOUNT_SUBMIT_TARGETS) {
    const element = queryVisibleElements(root, target.selector)[0];
    if (element) return {
      element,
      type: "continue",
      source: "workday_account_submit",
      buttonText: getAccountSubmitButtonText({
        element,
        target
      }),
      suppressClickTracking: true
    };
  }
  return null;
}
export function getWorkdayNextPageButtonTarget(root) {
  const navigationButton = queryVisibleElements(root, WORKDAY_NAVIGATION_BUTTON_SELECTOR)[0];
  return navigationButton ? {
    element: navigationButton,
    type: getNavigationButtonType(navigationButton),
    source: "workday_navigation"
  } : getWorkdayAccountSubmitTarget(root);
}
export function shouldTrackNextPageButtonClick({
  targetName,
  suppressClickTracking
}) {
  return !((targetName === "myworkday" || targetName === "dayforce") && suppressClickTracking);
}
export function shouldClickNextPageButtonTarget({
  targetType,
  currentStation,
  source
}) {
  return source === "workday_account_submit" || targetType === currentStation;
}
