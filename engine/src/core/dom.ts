import { matchesAnyDomain, focusIframeSectionResult, focusIframeLabel } from "./utils";
import { escapeXPath, getOrderedNodes } from "./xpath";
import { normalizeFieldLabel } from "../utils/field-label";
import { ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET, LEVER_FIELD_FOCUS_TOP_OFFSET, SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET, RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET, JOBSCORE_FIELD_FOCUS_TOP_OFFSET, IBM_FIELD_FOCUS_TOP_OFFSET, RIPPLING_FIELD_FOCUS_TOP_OFFSET, QUALCOMM_FIELD_FOCUS_TOP_OFFSET, MAXIMUS_FIELD_FOCUS_TOP_OFFSET, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET, ORACLE_NAVIGATION_TRAIN_SELECTOR, ORACLE_INPUT_ROW_SELECTOR, SCROLL_ALIGNMENT_TOLERANCE_PX, FOCUS_TARGET_KEYS, ORACLE_CLOUD_DOMAINS, ELEMENT_SCROLL_CONTAINER_DOMAINS, ADDRESS_FIELD_ATTRIBUTE_HINTS, FIELD_FOCUS_TOP_OFFSET_RULES, TEXT_NODE_TYPE } from "../constants/core";
export { ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET };
export { LEVER_FIELD_FOCUS_TOP_OFFSET };
export { SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET };
export { RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET };
export { JOBSCORE_FIELD_FOCUS_TOP_OFFSET };
export { IBM_FIELD_FOCUS_TOP_OFFSET };
export { RIPPLING_FIELD_FOCUS_TOP_OFFSET };
export { QUALCOMM_FIELD_FOCUS_TOP_OFFSET };
export { MAXIMUS_FIELD_FOCUS_TOP_OFFSET };
export { RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET };
let fieldFocusRules = [];
const fieldFocusTargetsByLabel = new Map();
const sectionResultFocusRules = new Map();
function flattenFieldFocusRules(rules) {
  if (!Array.isArray(rules)) return [];
  const flattenedRules = [];
  for (const rule of rules) if (rule && typeof rule === "object") {
    flattenedRules.push(rule);
    flattenedRules.push(...flattenFieldFocusRules(rule.children));
  }
  return flattenedRules;
}
export function setFieldFocusRules(rules) {
  fieldFocusRules = flattenFieldFocusRules(rules);
}
export function clearFieldFocusRules() {
  fieldFocusRules = [];
  fieldFocusTargetsByLabel.clear();
  sectionResultFocusRules.clear();
}
export function setSectionResultFocusRules(sectionType, rowRules) {
  sectionResultFocusRules.set(sectionType, rowRules);
}
export function updateFieldFocusRule(rule) {
  if (!rule?.label) return;
  const normalizedLabel = normalizeFieldLabel(rule.label);
  if (!normalizedLabel) return;
  const updatedRules = flattenFieldFocusRules([rule]);
  const updatedLabels = new Set(updatedRules.map(updatedRule => normalizeFieldLabel(updatedRule.label ?? "")).filter(Boolean));
  fieldFocusRules = [...fieldFocusRules.filter(existingRule => !updatedLabels.has(normalizeFieldLabel(existingRule.label ?? ""))), ...updatedRules];
}
export function updateFieldFocusRuleTarget(label, input, targets: Record<string, any> = {}) {
  if (!input) return;
  const fieldRow = targets.$fieldRow ?? (isElementVisible(input) ? null : findVisibleParentElement(input));
  const normalizedLabel = normalizeFieldLabel(label);
  if (normalizedLabel) fieldFocusTargetsByLabel.set(normalizedLabel, {
    label,
    $input: input,
    ...targets,
    ...(fieldRow ? {
      $fieldRow: fieldRow
    } : {})
  });
}
function findVisibleParentElement(element) {
  let parent = element.parentElement;
  while (parent && parent.tagName?.toLowerCase() !== "body") {
    if (isElementVisible(parent)) return parent;
    parent = parent.parentElement;
  }
  return null;
}
export function updateFileInputFieldFocusRule(label, fileInput) {
  updateFieldFocusRuleTarget(label, fileInput);
}
function getCurrentHostname() {
  return typeof window === "undefined" ? "" : window.location?.hostname ?? "";
}
export function getElementIndex(element) {
  if (!element || !element.parentNode) return [-1, 0];
  const siblings = Array.from(element.parentNode.children);
  let index = 0;
  while (element = element.previousElementSibling) index++;
  return [index, siblings.length];
}
function getSiteFocusTopOffset() {
  const hostname = getCurrentHostname();
  return hostname ? FIELD_FOCUS_TOP_OFFSET_RULES.find(({
    domains
  }) => matchesAnyDomain(hostname, domains))?.offset ?? 0 : 0;
}
function parseScrollPadding(paddingValue) {
  if (!paddingValue || paddingValue === "auto") return 0;
  const parsedPadding = Number.parseFloat(paddingValue);
  return Number.isFinite(parsedPadding) ? parsedPadding : 0;
}
function getDocumentScrollPaddingTop() {
  if (typeof document === "undefined" || typeof getComputedStyle !== "function") return 0;
  const rootElement = document.documentElement;
  const bodyElement = document.body;
  return Math.max(rootElement ? parseScrollPadding(getComputedStyle(rootElement).scrollPaddingTop) : 0, bodyElement ? parseScrollPadding(getComputedStyle(bodyElement).scrollPaddingTop) : 0);
}
function isInsideOracleNavigationTrain(node) {
  const element = node;
  return typeof element.closest === "function" && !!element.closest(ORACLE_NAVIGATION_TRAIN_SELECTOR);
}
function isHiddenInput(element) {
  const tagName = element.tagName?.toLowerCase();
  const inputType = element.getAttribute?.("type")?.toLowerCase();
  return tagName === "input" && inputType === "hidden";
}
function hasZeroSize(element) {
  if (typeof element.getBoundingClientRect !== "function") return false;
  const rect = element.getBoundingClientRect();
  return rect.width === 0 && rect.height === 0;
}
function isElementVisible(node) {
  const element = node;
  return element?.offsetParent !== null && !isHiddenInput(element) && !hasZeroSize(element);
}
function isElementLike(candidate) {
  return !!(candidate && typeof candidate === "object" && typeof candidate.getBoundingClientRect === "function");
}
function collectRuleTargetElements(rule) {
  const elements = [];
  for (const key of FOCUS_TARGET_KEYS) {
    const target = rule[key];
    if (Array.isArray(target)) {
      elements.push(...target.filter(isElementLike));
      continue;
    }
    if (isElementLike(target)) elements.push(target);
  }
  return matchesAnyDomain(getCurrentHostname(), ["icims.com"]) ? elements.flatMap(element => {
    const icimsDropdown = element.tagName?.toLowerCase() === "select" && element.isConnected !== false && element.id ? element.ownerDocument?.getElementById(`${element.id}_icimsDropdown`) : null;
    return icimsDropdown && icimsDropdown.parentElement === element.parentElement ? (console.debug("[Autofill][section-focus] icims-visible-dropdown", {
      connected: icimsDropdown.isConnected
    }), [element, icimsDropdown]) : [element];
  }) : elements;
}
function findVisibleRuleTarget(rule) {
  const visibleTarget = collectRuleTargetElements(rule).find(element => element.isConnected !== false && isElementVisible(element)) ?? null;
  if (visibleTarget) return visibleTarget;
  for (const childRule of rule.children ?? []) {
    const childTarget = findVisibleRuleTarget(childRule);
    if (childTarget) return childTarget;
  }
  return null;
}
function findRegisteredTargetByLabel(label) {
  const normalizedLabel = normalizeFieldLabel(label);
  if (!normalizedLabel) return null;
  const registeredTarget = fieldFocusTargetsByLabel.get(normalizedLabel);
  const registeredElement = registeredTarget ? findVisibleRuleTarget(registeredTarget) : null;
  if (registeredElement) return registeredElement;
  const matchingRule = fieldFocusRules.find(rule => normalizeFieldLabel(rule.label ?? "") === normalizedLabel);
  return matchingRule ? findVisibleRuleTarget(matchingRule) : null;
}
export function focusSectionResultRow(sectionType, rowIndex, fieldLabel, shouldFallbackToIframe = true) {
  if (!Number.isInteger(rowIndex) || rowIndex < 0) return;
  const recordRule = sectionResultFocusRules.get(sectionType)?.[rowIndex];
  const targetRule = fieldLabel === undefined ? recordRule : flattenFieldFocusRules(recordRule?.children).find(childRule => normalizeFieldLabel(childRule.label ?? "") === normalizeFieldLabel(fieldLabel));
  const focusRule = fieldLabel !== undefined && targetRule ? {
    ...targetRule,
    $label: undefined
  } : targetRule;
  const targetElement = focusRule ? findVisibleRuleTarget(focusRule) : null;
  console.debug("[Autofill][section-focus] navigation", {
    type: sectionType,
    index: rowIndex,
    scope: fieldLabel === undefined ? "record" : "field",
    reason: recordRule ? targetRule ? targetElement ? "target-found" : "target-unavailable" : "field-not-found" : "record-not-registered"
  });
  if (targetElement) scrollElementIntoFocus(targetElement, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET);else if (shouldFallbackToIframe) focusIframeSectionResult({
    type: sectionType,
    index: rowIndex,
    fieldLabel
  });
}
function hasDirectTextContaining(element, text) {
  const childNodes = element.childNodes;
  if (!childNodes) return false;
  for (let i = 0; i < childNodes.length; i++) {
    const childNode = childNodes[i];
    if (childNode.nodeType === TEXT_NODE_TYPE && (childNode.nodeValue ?? "").includes(text)) return true;
  }
  return false;
}
function elementContainsText(element, text) {
  return hasDirectTextContaining(element, text) || (element.getAttribute?.("value") ?? "").includes(text);
}
function normalizeAddressKey(label) {
  return label.replace(/[*\s_-]+/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function containsWholePhrase(text, phrase) {
  const pattern = phrase.trim().split(/\s+/).map(escapeRegExp).join("\\s+");
  return !!pattern && RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`, "i").test(text);
}
function getAddressFieldHints(label) {
  return ADDRESS_FIELD_ATTRIBUTE_HINTS[normalizeAddressKey(label)] ?? [];
}
function getAriaLabelledByText(element) {
  const labelledBy = element.getAttribute?.("aria-labelledby");
  const getElementById = document?.getElementById?.bind(document);
  return labelledBy && getElementById ? labelledBy.split(/\s+/).map(id => getElementById(id)?.textContent ?? "").join(" ") : "";
}
function matchesAddressField(element, label, hints) {
  const ariaText = `${element.getAttribute?.("aria-label") ?? ""} ${getAriaLabelledByText(element)}`;
  if (containsWholePhrase(ariaText, label)) return true;
  const nameAttribute = (element.getAttribute?.("name") ?? "").toLowerCase();
  const idAttribute = (element.getAttribute?.("id") ?? "").toLowerCase();
  return hints.some(hint => {
    const normalizedHint = hint.toLowerCase();
    return nameAttribute === normalizedHint || idAttribute === normalizedHint || idAttribute.startsWith(`${normalizedHint}-`) || idAttribute.includes(normalizedHint);
  });
}
function getVisibleInputRow(element) {
  const inputRow = element.closest?.(ORACLE_INPUT_ROW_SELECTOR);
  return inputRow && isElementVisible(inputRow) ? inputRow : null;
}
function findOracleAddressField(label) {
  if (typeof document === "undefined") return null;
  const hints = getAddressFieldHints(label);
  if (hints.length === 0 || typeof document.querySelectorAll !== "function") return null;
  const candidates = Array.from(document.querySelectorAll('input[role="combobox"], [role="combobox"], input[name], select[name], textarea[name], [aria-label], [aria-labelledby]'));
  for (const candidate of candidates) if (!isInsideOracleNavigationTrain(candidate) && matchesAddressField(candidate, label, hints) && isElementVisible(candidate)) return getVisibleInputRow(candidate) ?? candidate;
  return null;
}
function isExtensionHostElement(element) {
  return element.tagName === "PLASMO-CSUI" || element.classList?.contains?.("ti-edit-ai-host") === true;
}
function findTextElementInShadowRoots(text) {
  if (typeof document === "undefined" || typeof document.createTreeWalker !== "function" || typeof NodeFilter === "undefined") return null;
  const searchRoot = (root, isShadowRoot) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    const nextElement = () => walker.nextNode();
    for (let element: any = nextElement(); element; element = nextElement()) if (!isExtensionHostElement(element)) {
      if (isShadowRoot && elementContainsText(element, text) && isElementVisible(element)) return element;
      if (element.shadowRoot) {
        const match = searchRoot(element.shadowRoot, true);
        if (match) return match;
      }
    }
    return null;
  };
  return searchRoot(document, false);
}
function findLabelElement(label) {
  const xpath = `//*[contains(text(), ${escapeXPath(label)}) or contains(@value, ${escapeXPath(label)})]`;
  const isOracleCloud = matchesAnyDomain(getCurrentHostname(), ORACLE_CLOUD_DOMAINS);
  if (isOracleCloud) {
    const oracleField = findOracleAddressField(label);
    if (oracleField) return oracleField;
  }
  const matchedElement = getOrderedNodes(xpath).map(node => {
    const labelElement = node;
    return labelElement.matches?.("label.iCIMS_508_Label") ? labelElement.id ? Array.from(labelElement.ownerDocument.querySelectorAll("input[aria-labelledby], select[aria-labelledby], textarea[aria-labelledby]")).find(input => input.getAttribute("aria-labelledby")?.split(/\s+/).includes(labelElement.id) && isElementVisible(input)) ?? null : null : node;
  }).find(candidate => {
    if (!candidate || !isElementVisible(candidate)) return false;
    if (!isOracleCloud) return true;
    const candidateElement = candidate;
    return !isInsideOracleNavigationTrain(candidateElement);
  });
  return matchedElement || findTextElementInShadowRoots(label);
}
function scrollElementIntoFocus(element, extraOffset = 0) {
  if (matchesAnyDomain(getCurrentHostname(), ELEMENT_SCROLL_CONTAINER_DOMAINS)) {
    console.debug("[Autofill][field-focus] using element scroll container", {
      hostname: getCurrentHostname()
    });
    element.scrollIntoView({
      behavior: "smooth",
      block: /(^|\.)icims\.com$/i.test(getCurrentHostname()) ? "center" : "start"
    });
    return;
  }
  const topOffset = Math.max(getSiteFocusTopOffset(), getDocumentScrollPaddingTop()) + extraOffset;
  if (topOffset > 0 && typeof window !== "undefined" && typeof window.scrollTo === "function" && typeof element.getBoundingClientRect === "function") {
    const rect = element.getBoundingClientRect();
    const isAlreadyAligned = Math.abs(rect.top - topOffset) <= SCROLL_ALIGNMENT_TOLERANCE_PX;
    if (isAlreadyAligned) return;
    const scrollTop = Math.max((window.scrollY ?? window.pageYOffset ?? 0) + rect.top - topOffset, 0);
    window.scrollTo({
      top: scrollTop,
      behavior: "smooth"
    });
    return;
  }
  element.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}
function focusLabelByText(label) {
  const labelElement = findLabelElement(label);
  return !!labelElement && (scrollElementIntoFocus(labelElement), true);
}
export function focusFieldByRuleLabel(label) {
  if (/(^|\.)myworkdayjobs\.com$/i.test(getCurrentHostname())) {
    const workdayTarget = findRegisteredTargetByLabel(label);
    if (workdayTarget) {
      scrollElementIntoFocus(workdayTarget, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET);
      focusIframeLabel(label);
      return;
    }
  }
  if (focusLabelByText(label)) {
    focusIframeLabel(label);
    return;
  }
  const ruleTarget = findRegisteredTargetByLabel(label);
  if (ruleTarget) scrollElementIntoFocus(ruleTarget, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET);
  focusIframeLabel(label);
}
export function focusLabelElement(label) {
  focusFieldByRuleLabel(label);
}
