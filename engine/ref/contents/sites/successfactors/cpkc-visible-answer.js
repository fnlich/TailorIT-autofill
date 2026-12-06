var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveCPKCIdenticalVisibleAnswer",
    () => resolveCPKCIdenticalVisibleAnswer
  ),
  parcelHelpers.export(
    exports,
    "getCPKCIdenticalVisibleItem",
    () => getCPKCIdenticalVisibleItem
  );
var _enums = require("~core/enums"),
  _selectOptions = require("./select-options");
let CPKC_QUESTION_LABEL = "Have you ever worked for CPKC?",
  CPKC_ADVERTISED_OPTIONS = [
    "No-have never worked for CPKC", "No-have never worked for CPKC", "Yes-current employee",
    "Yes-previous employee"
  ];
function isCPKCCareerPortal(input) {
  try {
    let pageUrl = new URL(input.ownerDocument.location.href);
    if ("https:" !== pageUrl.protocol
      || "career4.successfactors.com" !== pageUrl.hostname
      || "/portalcareer" !== pageUrl.pathname)
      return false;
    let companyParams = pageUrl.searchParams.getAll("company");
    if (companyParams.length) return 1 === companyParams.length && "CPR" === companyParams[0];
    let ownerDoc = input.ownerDocument,
      companyElements = Array.from(ownerDoc.querySelectorAll("[id]")).filter(element => "company" === element.id),
      companyInput = companyElements[0];
    return 1 === companyElements.length
      && companyInput?.tagName === "INPUT"
      && true === companyInput.isConnected
      && "hidden" === companyInput.type
      && "company" === companyInput.name
      && "CPR" === companyInput.value
      && companyInput.ownerDocument === ownerDoc
      && (!companyInput.closest("form") || companyInput.closest("form") === input.closest("form"))
  } catch {
    return false
  }
}
function resolveCPKCIdenticalVisibleAnswer(rule, answer, input) {
  if (!isCPKCCareerPortal(input)
    || rule.type !== _enums.FIELD_TYPE.SELECT
    || rule.label !== CPKC_QUESTION_LABEL
    || !Array.isArray(rule.options)
    || rule.options.length !== CPKC_ADVERTISED_OPTIONS.length
    || !rule.options.every((option, index) => option === CPKC_ADVERTISED_OPTIONS[index]))
    return null;
  let advertisedOrdinal = "number" == typeof answer || "string" == typeof answer && /^\d+$/.test(answer.trim()) ? Number(answer) : null,
    originalIndex = 1 === advertisedOrdinal || 2 === advertisedOrdinal ? advertisedOrdinal - 1 : answer === CPKC_ADVERTISED_OPTIONS[0] ? 0 : -1;
  return originalIndex < 0
    ? null
    : {
      value: CPKC_ADVERTISED_OPTIONS[0],
      useLiveOptionIndex: false,
      resolvedAdvertisedOrdinal: null !== advertisedOrdinal,
      originalIndex: originalIndex
    }
}
function isElementVisible(element) {
  if (!element.isConnected
    || 0 === element.getClientRects().length
    || "true" === element.getAttribute("aria-hidden")
    || "true" === element.getAttribute("aria-disabled")
    || element.hasAttribute?.("disabled")
    || element.matches?.(":disabled, [hidden]"))
    return false;
  let computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return !computedStyle
    || "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && "collapse" !== computedStyle.visibility
}
function getCPKCIdenticalVisibleItem(rule, answer, input, listbox, items) {
  let resolvedAnswer = resolveCPKCIdenticalVisibleAnswer(rule, answer, input),
    ariaOwns = input.getAttribute("aria-owns"),
    ariaControls = input.getAttribute("aria-controls");
  if (ariaOwns && ariaControls && ariaOwns !== ariaControls) return null;
  let listId = ariaOwns || ariaControls,
    matchingElements = Array.from(input.ownerDocument.querySelectorAll("[id]")).filter(element => element.id === listId);
  return listId
    && 1 === matchingElements.length
    && matchingElements[0] === listbox
    && resolvedAnswer
    && listbox
    && listbox.isConnected
    && "listbox" === listbox.getAttribute("role")
    && isElementVisible(listbox)
    && items.length === CPKC_ADVERTISED_OPTIONS.length
    && items.every((item, index) => "LI" === item.tagName
      && item.ownerDocument === input.ownerDocument
      && item.closest("ul") === listbox
      && "option" === item.getAttribute("role")
      && (0, _selectOptions.getSuccessFactorsComboboxOptionText)(item) === CPKC_ADVERTISED_OPTIONS[index]
      && isElementVisible(item)
      && (!item.querySelector("a") || isElementVisible(item.querySelector("a"))))
    ? items[resolvedAnswer.originalIndex]
    : null
}
