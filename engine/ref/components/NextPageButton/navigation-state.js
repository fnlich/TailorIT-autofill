var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WORKDAY_ACCOUNT_SUBMIT_BUTTON_SELECTOR",
    () => WORKDAY_ACCOUNT_SUBMIT_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "WORKDAY_NAVIGATION_BUTTON_SELECTOR",
    () => WORKDAY_NAVIGATION_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "shouldDisableNextPageButton",
    () => shouldDisableNextPageButton
  ),
  parcelHelpers.export(
    exports,
    "getUnfilledRequiredWorkdayListboxes",
    () => getUnfilledRequiredWorkdayListboxes
  ),
  parcelHelpers.export(
    exports,
    "hasUnfilledRequiredWorkdayListbox",
    () => hasUnfilledRequiredWorkdayListbox
  ),
  parcelHelpers.export(exports, "getWorkdayContinueBlockers", () => getWorkdayContinueBlockers),
  parcelHelpers.export(
    exports,
    "getWorkdayNextPageButtonTarget",
    () => getWorkdayNextPageButtonTarget
  ),
  parcelHelpers.export(
    exports,
    "shouldTrackNextPageButtonClick",
    () => shouldTrackNextPageButtonClick
  ),
  parcelHelpers.export(
    exports,
    "shouldClickNextPageButtonTarget",
    () => shouldClickNextPageButtonTarget
  );
let WORKDAY_ACCOUNT_SUBMIT_TARGETS = [
    {
      selector: '[data-automation-id="click_filter"][aria-label="Reset Password"]',
      buttonText: "Reset Password"
    },
    {
      selector: '[data-automation-id="click_filter"][aria-label="Create Account"]',
      buttonText: "Create Account"
    },
    {
      selector: '[data-automation-id="click_filter"][aria-label="Sign In"]',
      buttonText: "Sign In"
    },
    {
      selector: '[data-automation-id="noCaptchaWrapper"] [data-automation-id="click_filter"][aria-label="Submit"]'
    },
    {
      selector: 'button[data-automation-id="createAccountSubmitButton"]',
      buttonText: "Create Account"
    },
    {
      selector: 'button[data-automation-id="signInSubmitButton"]',
      buttonText: "Sign In"
    },
    {
      selector: 'button[data-automation-id="resetPasswordButton"]',
      buttonText: "Reset Password"
    }
  ],
  WORKDAY_NATIVE_ACCOUNT_SUBMIT_SELECTOR = 'button[data-automation-id="createAccountSubmitButton"], button[data-automation-id="signInSubmitButton"], button[data-automation-id="resetPasswordButton"]',
  WORKDAY_ACCOUNT_SUBMIT_BUTTON_SELECTOR = WORKDAY_ACCOUNT_SUBMIT_TARGETS.map(target => target.selector).join(", "),
  WORKDAY_NAVIGATION_BUTTON_SELECTOR = 'button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"]',
  EMPTY_LISTBOX_VALUES = new Set(["", "select one", "select", "please select", "not selected"]);
function shouldDisableNextPageButton({
  isFilling: isFilling,
  targetName: targetName,
  walmartCompositeDialogOpen: walmartCompositeDialogOpen
}) {
  return isFilling || "walmart" === targetName && walmartCompositeDialogOpen
}
function getButtonText(button) {
  return (button.innerText?.trim()
    || button.textContent?.trim()
    || button.getAttribute("value")?.trim()
    || button.getAttribute("aria-label")?.trim()
    || "").toLowerCase()
}
function getNavigationButtonType(button) {
  let buttonText = getButtonText(button),
    ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "",
    isSubmit = "submit" === buttonText
      || "apply" === buttonText
      || buttonText.includes("submit")
      || "submit" === ariaLabel
      || ariaLabel.includes("submit");
  return isSubmit ? "submit" : "continue"
}
function isElementVisible(element) {
  let hasCheckVisibility = "function" == typeof element.checkVisibility;
  return hasCheckVisibility ? !!element.checkVisibility() : !!element.offsetParent
}
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function isListboxUnfilled(listbox) {
  let displayText = normalizeText(listbox.innerText || listbox.textContent || listbox.getAttribute("value")).toLowerCase();
  return EMPTY_LISTBOX_VALUES.has(displayText)
}
function getListboxLabel(listbox) {
  let fieldContainer = listbox.closest('[data-automation-id^="formField-"]') ?? listbox.closest("fieldset"),
    fieldText = normalizeText(fieldContainer?.textContent);
  return fieldText || normalizeText(listbox.getAttribute("aria-label"))
}
function isListboxRequired(listbox) {
  let ariaLabel = normalizeText(listbox.getAttribute("aria-label")).toLowerCase();
  if (ariaLabel.includes("required")) return true;
  let fieldContainer = listbox.closest('[data-automation-id^="formField-"]') ?? listbox.closest("fieldset");
  return !!fieldContainer?.querySelector?.(".requiredAsterisk, abbr[title='required']")
}
function getUnfilledRequiredWorkdayListboxes(root) {
  return Array
    .from(root.querySelectorAll('button[aria-haspopup="listbox"][type="button"]'))
    .filter(listbox => !(!isElementVisible(listbox) || listbox.closest("#tailorit-helper-id"))
      && !!isListboxRequired(listbox)
      && ("true" === listbox.getAttribute("aria-invalid") || isListboxUnfilled(listbox)))
    .map(listbox => ({
      label: getListboxLabel(listbox),
      text: normalizeText(listbox.innerText || listbox.textContent),
      value: normalizeText(listbox.getAttribute("value"))
    }))
}
function hasUnfilledRequiredWorkdayListbox(root) {
  return getUnfilledRequiredWorkdayListboxes(root).length > 0
}
function normalizeWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function getWorkdayValidationErrorBlockers(root) {
  return Array
    .from(root.querySelectorAll('button, [role="alert"], [data-automation-id="errorMessage"]'))
    .filter(element => {
      if (!isElementVisible(element) || element.closest("#tailorit-helper-id")) return false;
      let text = normalizeWhitespace(element.innerText || element.textContent);
      return /^Error[-:]/i.test(text) || /The field .+ is required and must have a value/i.test(text)
    })
    .map(element => {
      let errorText = normalizeWhitespace(element.innerText || element.textContent);
      return {
        reason: "native_validation_error",
        label: errorText.replace(/^Error[-:]/i, "").trim() || "Workday validation",
        text: errorText
      }
    })
}
function hasCheckIconNearby(checkbox) {
  let iconContainers = [
    checkbox.parentElement,
    checkbox.parentElement?.parentElement,
    "function" == typeof checkbox.closest ? checkbox.closest("label") : null
  ];
  return iconContainers.some(container => container?.querySelector?.('svg[class*="wd-icon-check"], .wd-icon-check-small, .wd-icon-check'))
}
function isCheckboxChecked(checkbox) {
  return "true" === checkbox.getAttribute("aria-checked")
    || checkbox.parentElement?.getAttribute("aria-checked") === "true"
    || hasCheckIconNearby(checkbox)
}
function getRequiredDisabilityStatusCheckboxes(root) {
  return Array.from(root.querySelectorAll('input[type="checkbox"][id*="disabilityStatus"], input[type="checkbox"][name*="disabilityStatus"]'))
    .filter(checkbox => !(!isElementVisible(checkbox) || checkbox.closest("#tailorit-helper-id"))
      && "true" === checkbox.getAttribute("aria-required"))
}
function getSelfIdentifyCheckboxBlockers(root) {
  let checkboxes = getRequiredDisabilityStatusCheckboxes(root);
  return 0 === checkboxes.length
    ? []
    : checkboxes.some(isCheckboxChecked)
      ? []
      : [{
        reason: "unfilled_self_identify_checkbox",
        label: "Please check one of the boxes below:"
      }]
}
function getWorkdayContinueBlockers(root) {
  let listboxBlockers = getUnfilledRequiredWorkdayListboxes(root)
    .map(listbox => ({
      reason: "unfilled_required_listbox",
      label: listbox.label,
      text: listbox.text
    }));
  return [
    ...listboxBlockers,
    ...getWorkdayValidationErrorBlockers(root),
    ...getSelfIdentifyCheckboxBlockers(root)
  ]
}
function queryVisibleElements(root, selector) {
  return Array.from(root.querySelectorAll(selector))
    .filter(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id")))
}
function getAccountSubmitButtonText({ element: element, target: target }) {
  if (target.buttonText) return target.buttonText;
  let nativeSubmitButton = element.closest('[data-automation-id="noCaptchaWrapper"]')
      ?.querySelector(WORKDAY_NATIVE_ACCOUNT_SUBMIT_SELECTOR),
    automationId = nativeSubmitButton?.getAttribute("data-automation-id");
  return "createAccountSubmitButton" === automationId
    ? "Create Account"
    : "resetPasswordButton" === automationId ? "Reset Password" : "Sign In"
}
function getWorkdayAccountSubmitTarget(root) {
  for (let target of WORKDAY_ACCOUNT_SUBMIT_TARGETS) {
    let element = queryVisibleElements(root, target.selector)[0];
    if (element)
      return {
        element: element,
        type: "continue",
        source: "workday_account_submit",
        buttonText: getAccountSubmitButtonText({ element: element, target: target }),
        suppressClickTracking: true
      }
  }
  return null
}
function getWorkdayNextPageButtonTarget(root) {
  let navigationButton = queryVisibleElements(root, WORKDAY_NAVIGATION_BUTTON_SELECTOR)[0];
  return navigationButton
    ? {
      element: navigationButton,
      type: getNavigationButtonType(navigationButton),
      source: "workday_navigation"
    }
    : getWorkdayAccountSubmitTarget(root)
}
function shouldTrackNextPageButtonClick({ targetName: targetName, suppressClickTracking: suppressClickTracking }) {
  return !(("myworkday" === targetName || "dayforce" === targetName) && suppressClickTracking)
}
function shouldClickNextPageButtonTarget({ targetType: targetType, currentStation: currentStation, source: source }) {
  return "workday_account_submit" === source || targetType === currentStation
}
