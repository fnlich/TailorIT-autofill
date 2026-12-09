import { FIELD_TYPE } from "../../constants/core-enums";
import { getSuccessFactorsComboboxOptionText } from "./select-options";
import { CPKC_QUESTION_LABEL, CPKC_ADVERTISED_OPTIONS } from "../../constants/sites/successfactors";
function isCPKCCareerPortal(input) {
  try {
    const pageUrl = new URL(input.ownerDocument.location.href);
    if (pageUrl.protocol !== "https:" || pageUrl.hostname !== "career4.successfactors.com" || pageUrl.pathname !== "/portalcareer") return false;
    const companyParams = pageUrl.searchParams.getAll("company");
    if (companyParams.length) return companyParams.length === 1 && companyParams[0] === "CPR";
    const ownerDoc = input.ownerDocument;
    const companyElements = Array.from(ownerDoc.querySelectorAll("[id]")).filter(element => element.id === "company");
    const companyInput = companyElements[0];
    return companyElements.length === 1 && companyInput?.tagName === "INPUT" && companyInput.isConnected === true && companyInput.type === "hidden" && companyInput.name === "company" && companyInput.value === "CPR" && companyInput.ownerDocument === ownerDoc && (!companyInput.closest("form") || companyInput.closest("form") === input.closest("form"));
  } catch {
    return false;
  }
}
export function resolveCPKCIdenticalVisibleAnswer(rule, answer, input) {
  if (!isCPKCCareerPortal(input) || rule.type !== FIELD_TYPE.SELECT || rule.label !== CPKC_QUESTION_LABEL || !Array.isArray(rule.options) || rule.options.length !== CPKC_ADVERTISED_OPTIONS.length || !rule.options.every((option, index) => option === CPKC_ADVERTISED_OPTIONS[index])) return null;
  const advertisedOrdinal = typeof answer === "number" || typeof answer === "string" && /^\d+$/.test(answer.trim()) ? Number(answer) : null;
  const originalIndex = advertisedOrdinal === 1 || advertisedOrdinal === 2 ? advertisedOrdinal - 1 : answer === CPKC_ADVERTISED_OPTIONS[0] ? 0 : -1;
  return originalIndex < 0 ? null : {
    value: CPKC_ADVERTISED_OPTIONS[0],
    useLiveOptionIndex: false,
    resolvedAdvertisedOrdinal: advertisedOrdinal !== null,
    originalIndex
  };
}
function isElementVisible(element) {
  if (!element.isConnected || element.getClientRects().length === 0 || element.getAttribute("aria-hidden") === "true" || element.getAttribute("aria-disabled") === "true" || element.hasAttribute?.("disabled") || element.matches?.(":disabled, [hidden]")) return false;
  const computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return !computedStyle || computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse";
}
export function getCPKCIdenticalVisibleItem(rule, answer, input, listbox, items) {
  const resolvedAnswer = resolveCPKCIdenticalVisibleAnswer(rule, answer, input);
  const ariaOwns = input.getAttribute("aria-owns");
  const ariaControls = input.getAttribute("aria-controls");
  if (ariaOwns && ariaControls && ariaOwns !== ariaControls) return null;
  const listId = ariaOwns || ariaControls;
  const matchingElements = Array.from(input.ownerDocument.querySelectorAll("[id]")).filter(element => element.id === listId);
  return listId && matchingElements.length === 1 && matchingElements[0] === listbox && resolvedAnswer && listbox && listbox.isConnected && listbox.getAttribute("role") === "listbox" && isElementVisible(listbox) && items.length === CPKC_ADVERTISED_OPTIONS.length && items.every((item, index) => item.tagName === "LI" && item.ownerDocument === input.ownerDocument && item.closest("ul") === listbox && item.getAttribute("role") === "option" && getSuccessFactorsComboboxOptionText(item) === CPKC_ADVERTISED_OPTIONS[index] && isElementVisible(item) && (!item.querySelector("a") || isElementVisible(item.querySelector("a")))) ? items[resolvedAnswer.originalIndex] : null;
}
