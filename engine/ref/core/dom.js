var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET",
    () => ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "LEVER_FIELD_FOCUS_TOP_OFFSET",
    () => LEVER_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET",
    () => SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET",
    () => RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "JOBSCORE_FIELD_FOCUS_TOP_OFFSET",
    () => JOBSCORE_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(exports, "IBM_FIELD_FOCUS_TOP_OFFSET", () => IBM_FIELD_FOCUS_TOP_OFFSET),
  parcelHelpers.export(
    exports,
    "RIPPLING_FIELD_FOCUS_TOP_OFFSET",
    () => RIPPLING_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "QUALCOMM_FIELD_FOCUS_TOP_OFFSET",
    () => QUALCOMM_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "MAXIMUS_FIELD_FOCUS_TOP_OFFSET",
    () => MAXIMUS_FIELD_FOCUS_TOP_OFFSET
  ),
  parcelHelpers.export(
    exports,
    "RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET",
    () => RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET
  ),
  parcelHelpers.export(exports, "setFieldFocusRules", () => setFieldFocusRules),
  parcelHelpers.export(exports, "clearFieldFocusRules", () => clearFieldFocusRules),
  parcelHelpers.export(exports, "setSectionResultFocusRules", () => setSectionResultFocusRules),
  parcelHelpers.export(exports, "updateFieldFocusRule", () => updateFieldFocusRule),
  parcelHelpers.export(exports, "updateFieldFocusRuleTarget", () => updateFieldFocusRuleTarget),
  parcelHelpers.export(
    exports,
    "updateFileInputFieldFocusRule",
    () => updateFileInputFieldFocusRule
  ),
  parcelHelpers.export(exports, "getElementIndex", () => getElementIndex),
  parcelHelpers.export(exports, "focusSectionResultRow", () => focusSectionResultRow),
  parcelHelpers.export(exports, "focusFieldByRuleLabel", () => focusFieldByRuleLabel),
  parcelHelpers.export(exports, "focusLabelElement", () => focusLabelElement);
var _utils = require("./utils"),
  _xpath = require("./xpath"),
  _fieldLabel = require("~utils/fieldLabel");
let ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET = 96,
  LEVER_FIELD_FOCUS_TOP_OFFSET = 110,
  SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET = 110,
  RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET = 110,
  JOBSCORE_FIELD_FOCUS_TOP_OFFSET = 150,
  IBM_FIELD_FOCUS_TOP_OFFSET = 110,
  RIPPLING_FIELD_FOCUS_TOP_OFFSET = 65,
  QUALCOMM_FIELD_FOCUS_TOP_OFFSET = 220,
  MAXIMUS_FIELD_FOCUS_TOP_OFFSET = 150,
  RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET = 50,
  ORACLE_NAVIGATION_TRAIN_SELECTOR = ".apply-flow-navigation-train",
  ORACLE_INPUT_ROW_SELECTOR = ".input-row",
  SCROLL_ALIGNMENT_TOLERANCE_PX = 1,
  FOCUS_TARGET_KEYS = ["$input", "$label", "$fieldRow", "$checkboxs", "$radioParent", "$radios"],
  ORACLE_CLOUD_DOMAINS = ["oraclecloud.com", "oraclegovcloud.com"],
  ELEMENT_SCROLL_CONTAINER_DOMAINS = [
    "icims.com", "ultipro.com", "ultipro.ca", "rec.pro.ukg.net", "successfactors.eu",
    "successfactors.com", "sapsf.com", "sapsf.eu"
  ],
  ADDRESS_FIELD_ATTRIBUTE_HINTS = {
    country: ["country"],
    addressline1: ["addressLine1"],
    zipcode: ["postalCode"],
    postalcode: ["postalCode"],
    zip: ["postalCode"],
    city: ["city"],
    state: ["region2"],
    province: ["region2"],
    county: ["region1"]
  },
  FIELD_FOCUS_TOP_OFFSET_RULES = [
    { domains: ["maximus.avature.net"], offset: MAXIMUS_FIELD_FOCUS_TOP_OFFSET },
    {
      domains: ["jobs.lever.co", "jobs.eu.lever.co"],
      offset: LEVER_FIELD_FOCUS_TOP_OFFSET
    },
    {
      domains: ["jobs.smartrecruiters.com"],
      offset: SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET
    },
    {
      domains: ["recruiterflow.com"],
      offset: RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET
    },
    { domains: ["jobscore.com"], offset: JOBSCORE_FIELD_FOCUS_TOP_OFFSET },
    { domains: ["careers.ibm.com"], offset: IBM_FIELD_FOCUS_TOP_OFFSET },
    {
      domains: ["ats.rippling.com", "rippling-ats.com"],
      offset: RIPPLING_FIELD_FOCUS_TOP_OFFSET
    },
    {
      domains: ["careers.qualcomm.com", "jobs.qualcomm.com"],
      offset: QUALCOMM_FIELD_FOCUS_TOP_OFFSET
    },
    {
      domains: ORACLE_CLOUD_DOMAINS,
      offset: ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET
    }
  ],
  fieldFocusRules = [],
  fieldFocusTargetsByLabel = new Map,
  sectionResultFocusRules = new Map;
function flattenFieldFocusRules(rules) {
  if (!Array.isArray(rules)) return [];
  let flattenedRules = [];
  for (let rule of rules)
    rule
      && "object" == typeof rule
      && (flattenedRules.push(rule),
        flattenedRules.push(...flattenFieldFocusRules(rule.children)));
  return flattenedRules
}
function setFieldFocusRules(rules) {
  fieldFocusRules = flattenFieldFocusRules(rules)
}
function clearFieldFocusRules() {
  fieldFocusRules = [],
    fieldFocusTargetsByLabel.clear(),
    sectionResultFocusRules.clear()
}
function setSectionResultFocusRules(sectionType, rowRules) {
  sectionResultFocusRules.set(sectionType, rowRules)
}
function updateFieldFocusRule(rule) {
  if (!rule?.label) return;
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
  if (!normalizedLabel) return;
  let updatedRules = flattenFieldFocusRules([rule]),
    updatedLabels = new Set(updatedRules.map(updatedRule => (0, _fieldLabel.normalizeFieldLabel)(updatedRule.label ?? ""))
      .filter(Boolean));
  fieldFocusRules = [
    ...fieldFocusRules.filter(existingRule => !updatedLabels.has((0, _fieldLabel.normalizeFieldLabel)(existingRule.label ?? ""))),
    ...updatedRules
  ]
}
function updateFieldFocusRuleTarget(label, input, targets = {}) {
  if (!input) return;
  let fieldRow = targets.$fieldRow ?? (isElementVisible(input) ? null : findVisibleParentElement(input)),
    normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  normalizedLabel
    && fieldFocusTargetsByLabel.set(normalizedLabel, {
      label: label,
      $input: input,
      ...targets,
      ...fieldRow ? { $fieldRow: fieldRow } : {}
    })
}
function findVisibleParentElement(element) {
  let parent = element.parentElement;
  for (; parent && parent.tagName?.toLowerCase() !== "body";) {
    if (isElementVisible(parent)) return parent;
    parent = parent.parentElement
  }
  return null
}
function updateFileInputFieldFocusRule(label, fileInput) {
  updateFieldFocusRuleTarget(label, fileInput)
}
function getCurrentHostname() {
  return "undefined" == typeof window ? "" : window.location?.hostname ?? ""
}
function getElementIndex(element) {
  if (!element || !element.parentNode) return [-1, 0];
  let siblings = Array.from(element.parentNode.children),
    index = 0;
  for (; element = element.previousElementSibling;) index++;
  return [index, siblings.length]
}
function getSiteFocusTopOffset() {
  let hostname = getCurrentHostname();
  return hostname
    ? FIELD_FOCUS_TOP_OFFSET_RULES.find(({ domains: domains }) => _utils.matchesAnyDomain(hostname, domains))?.offset ?? 0
    : 0
}
function parseScrollPadding(paddingValue) {
  if (!paddingValue || "auto" === paddingValue) return 0;
  let parsedPadding = Number.parseFloat(paddingValue);
  return Number.isFinite(parsedPadding) ? parsedPadding : 0
}
function getDocumentScrollPaddingTop() {
  if ("undefined" == typeof document || "function" != typeof getComputedStyle) return 0;
  let rootElement = document.documentElement,
    bodyElement = document.body;
  return Math.max(
    rootElement ? parseScrollPadding(getComputedStyle(rootElement).scrollPaddingTop) : 0,
    bodyElement ? parseScrollPadding(getComputedStyle(bodyElement).scrollPaddingTop) : 0
  )
}
function isInsideOracleNavigationTrain(node) {
  let element = node;
  return "function" == typeof element.closest && !!element.closest(ORACLE_NAVIGATION_TRAIN_SELECTOR)
}
function isHiddenInput(element) {
  let tagName = element.tagName?.toLowerCase(),
    inputType = element.getAttribute?.("type")?.toLowerCase();
  return "input" === tagName && "hidden" === inputType
}
function hasZeroSize(element) {
  if ("function" != typeof element.getBoundingClientRect) return false;
  let rect = element.getBoundingClientRect();
  return 0 === rect.width && 0 === rect.height
}
function isElementVisible(node) {
  let element = node;
  return element?.offsetParent !== null && !isHiddenInput(element) && !hasZeroSize(element)
}
function isElementLike(candidate) {
  return !!(candidate && "object" == typeof candidate && "function" == typeof candidate.getBoundingClientRect)
}
function collectRuleTargetElements(rule) {
  let elements = [];
  for (let key of FOCUS_TARGET_KEYS) {
    let target = rule[key];
    if (Array.isArray(target)) {
      elements.push(...target.filter(isElementLike));
      continue
    }
    isElementLike(target) && elements.push(target)
  }
  return (0, _utils.matchesAnyDomain)(getCurrentHostname(), ["icims.com"])
    ? elements.flatMap(element => {
      let icimsDropdown = element.tagName?.toLowerCase() === "select" && false !== element.isConnected && element.id
        ? element.ownerDocument?.getElementById(`${element.id}_icimsDropdown`)
        : null;
      return icimsDropdown && icimsDropdown.parentElement === element.parentElement
        ? (console.debug(
          "[Autofill][section-focus] icims-visible-dropdown",
          { connected: icimsDropdown.isConnected }
        ),
          [element, icimsDropdown])
        : [element]
    })
    : elements
}
function findVisibleRuleTarget(rule) {
  let visibleTarget = collectRuleTargetElements(rule)
    .find(element => false !== element.isConnected && isElementVisible(element)) ?? null;
  if (visibleTarget) return visibleTarget;
  for (let childRule of rule.children ?? []) {
    let childTarget = findVisibleRuleTarget(childRule);
    if (childTarget) return childTarget
  }
  return null
}
function findRegisteredTargetByLabel(label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  if (!normalizedLabel) return null;
  let registeredTarget = fieldFocusTargetsByLabel.get(normalizedLabel),
    registeredElement = registeredTarget ? findVisibleRuleTarget(registeredTarget) : null;
  if (registeredElement) return registeredElement;
  let matchingRule = fieldFocusRules.find(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label ?? "") === normalizedLabel);
  return matchingRule ? findVisibleRuleTarget(matchingRule) : null
}
function focusSectionResultRow(sectionType, rowIndex, fieldLabel, shouldFallbackToIframe = true) {
  if (!Number.isInteger(rowIndex) || rowIndex < 0) return;
  let recordRule = sectionResultFocusRules.get(sectionType)?.[rowIndex],
    targetRule = undefined === fieldLabel
      ? recordRule
      : flattenFieldFocusRules(recordRule?.children)
        .find(childRule => (0, _fieldLabel.normalizeFieldLabel)(childRule.label ?? "") === (0, _fieldLabel.normalizeFieldLabel)(fieldLabel)),
    focusRule = undefined !== fieldLabel && targetRule ? { ...targetRule, $label: undefined } : targetRule,
    targetElement = focusRule ? findVisibleRuleTarget(focusRule) : null;
  console.debug("[Autofill][section-focus] navigation", {
    type: sectionType,
    index: rowIndex,
    scope: undefined === fieldLabel ? "record" : "field",
    reason: recordRule
      ? targetRule ? targetElement ? "target-found" : "target-unavailable" : "field-not-found"
      : "record-not-registered"
  }),
    targetElement
      ? scrollElementIntoFocus(targetElement, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET)
      : shouldFallbackToIframe
        && (0, _utils.focusIframeSectionResult)({ type: sectionType, index: rowIndex, fieldLabel: fieldLabel })
}
let TEXT_NODE_TYPE = 3;
function hasDirectTextContaining(element, text) {
  let childNodes = element.childNodes;
  if (!childNodes) return false;
  for (let i = 0; i < childNodes.length; i++) {
    let childNode = childNodes[i];
    if (childNode.nodeType === TEXT_NODE_TYPE && (childNode.nodeValue ?? "").includes(text)) return true
  }
  return false
}
function elementContainsText(element, text) {
  return hasDirectTextContaining(element, text) || (element.getAttribute?.("value") ?? "").includes(text)
}
function normalizeAddressKey(label) {
  return label.replace(/[*\s_-]+/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase()
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function containsWholePhrase(text, phrase) {
  let pattern = phrase.trim().split(/\s+/).map(escapeRegExp).join("\\s+");
  return !!pattern && RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`, "i").test(text)
}
function getAddressFieldHints(label) {
  return ADDRESS_FIELD_ATTRIBUTE_HINTS[normalizeAddressKey(label)] ?? []
}
function getAriaLabelledByText(element) {
  let labelledBy = element.getAttribute?.("aria-labelledby"),
    getElementById = document?.getElementById?.bind(document);
  return labelledBy && getElementById ? labelledBy.split(/\s+/).map(id => getElementById(id)?.textContent ?? "").join(" ") : ""
}
function matchesAddressField(element, label, hints) {
  let ariaText = `${element.getAttribute?.("aria-label") ?? ""} ${getAriaLabelledByText(element)}`;
  if (containsWholePhrase(ariaText, label)) return true;
  let nameAttribute = (element.getAttribute?.("name") ?? "").toLowerCase(),
    idAttribute = (element.getAttribute?.("id") ?? "").toLowerCase();
  return hints.some(hint => {
    let normalizedHint = hint.toLowerCase();
    return nameAttribute === normalizedHint
      || idAttribute === normalizedHint
      || idAttribute.startsWith(`${normalizedHint}-`)
      || idAttribute.includes(normalizedHint)
  })
}
function getVisibleInputRow(element) {
  let inputRow = element.closest?.(ORACLE_INPUT_ROW_SELECTOR);
  return inputRow && isElementVisible(inputRow) ? inputRow : null
}
function findOracleAddressField(label) {
  if ("undefined" == typeof document) return null;
  let hints = getAddressFieldHints(label);
  if (0 === hints.length || "function" != typeof document.querySelectorAll) return null;
  let candidates = Array.from(document.querySelectorAll('input[role="combobox"], [role="combobox"], input[name], select[name], textarea[name], [aria-label], [aria-labelledby]'));
  for (let candidate of candidates)
    if (!isInsideOracleNavigationTrain(candidate)
      && matchesAddressField(candidate, label, hints)
      && isElementVisible(candidate)) return getVisibleInputRow(candidate) ?? candidate;
  return null
}
function isExtensionHostElement(element) {
  return "PLASMO-CSUI" === element.tagName || element.classList?.contains?.("ti-edit-ai-host") === true
}
function findTextElementInShadowRoots(text) {
  if ("undefined" == typeof document || "function" != typeof document.createTreeWalker || "undefined" == typeof NodeFilter)
    return null;
  let searchRoot = (root, isShadowRoot) => {
    let walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT),
      nextElement = () => walker.nextNode();
    for (let element = nextElement(); element; element = nextElement())
      if (!isExtensionHostElement(element)) {
        if (isShadowRoot && elementContainsText(element, text) && isElementVisible(element)) return element;
        if (element.shadowRoot) {
          let match = searchRoot(element.shadowRoot, true);
          if (match) return match
        }
      }
    return null
  };
  return searchRoot(document, false)
}
function findLabelElement(label) {
  let xpath = `//*[contains(text(), ${(0, _xpath.escapeXPath)(label)}) or contains(@value, ${(0, _xpath.escapeXPath)(label)})]`,
    isOracleCloud = (0, _utils.matchesAnyDomain)(getCurrentHostname(), ORACLE_CLOUD_DOMAINS);
  if (isOracleCloud) {
    let oracleField = findOracleAddressField(label);
    if (oracleField) return oracleField
  }
  let matchedElement = (0, _xpath.getOrderedNodes)(xpath)
    .map(node => {
      let labelElement = node;
      return labelElement.matches?.("label.iCIMS_508_Label")
        ? labelElement.id
          ? Array.from(labelElement.ownerDocument.querySelectorAll("input[aria-labelledby], select[aria-labelledby], textarea[aria-labelledby]"))
              .find(input => input.getAttribute("aria-labelledby")?.split(/\s+/).includes(labelElement.id) && isElementVisible(input))
            ?? null
          : null
        : node
    })
    .find(candidate => {
      if (!candidate || !isElementVisible(candidate)) return false;
      if (!isOracleCloud) return true;
      let candidateElement = candidate;
      return !isInsideOracleNavigationTrain(candidateElement)
    });
  return matchedElement || findTextElementInShadowRoots(label)
}
function scrollElementIntoFocus(element, extraOffset = 0) {
  if ((0, _utils.matchesAnyDomain)(getCurrentHostname(), ELEMENT_SCROLL_CONTAINER_DOMAINS)) {
    console.debug(
      "[Autofill][field-focus] using element scroll container",
      { hostname: getCurrentHostname() }
    ),
      element.scrollIntoView({
        behavior: "smooth",
        block: /(^|\.)icims\.com$/i.test(getCurrentHostname()) ? "center" : "start"
      });
    return
  }
  let topOffset = Math.max(getSiteFocusTopOffset(), getDocumentScrollPaddingTop()) + extraOffset;
  if (topOffset > 0
    && "undefined" != typeof window
    && "function" == typeof window.scrollTo
    && "function" == typeof element.getBoundingClientRect) {
    let rect = element.getBoundingClientRect(),
      isAlreadyAligned = Math.abs(rect.top - topOffset) <= SCROLL_ALIGNMENT_TOLERANCE_PX;
    if (isAlreadyAligned) return;
    let scrollTop = Math.max((window.scrollY ?? window.pageYOffset ?? 0) + rect.top - topOffset, 0);
    window.scrollTo({ top: scrollTop, behavior: "smooth" });
    return
  }
  element.scrollIntoView({ behavior: "smooth", block: "start" })
}
function focusLabelByText(label) {
  let labelElement = findLabelElement(label);
  return !!labelElement && (scrollElementIntoFocus(labelElement), true)
}
function focusFieldByRuleLabel(label) {
  if (/(^|\.)myworkdayjobs\.com$/i.test(getCurrentHostname())) {
    let workdayTarget = findRegisteredTargetByLabel(label);
    if (workdayTarget) {
      scrollElementIntoFocus(workdayTarget, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET),
        (0, _utils.focusIframeLabel)(label);
      return
    }
  }
  if (focusLabelByText(label)) {
    (0, _utils.focusIframeLabel)(label);
    return
  }
  let ruleTarget = findRegisteredTargetByLabel(label);
  ruleTarget && scrollElementIntoFocus(ruleTarget, RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET),
    (0, _utils.focusIframeLabel)(label)
}
function focusLabelElement(label) {
  focusFieldByRuleLabel(label)
}
