// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "LISTBOX_UL_JSNAME", () => LISTBOX_UL_JSNAME),
  parcelHelpers.export(
    exports,
    "AUTOCOMPLETE_LISTBOX_JSNAME",
    () => AUTOCOMPLETE_LISTBOX_JSNAME
  ),
  parcelHelpers.export(exports, "getGoogleVisibleStepState", () => getGoogleVisibleStepState),
  parcelHelpers.export(exports, "waitForGooglePageClean", () => waitForGooglePageClean),
  parcelHelpers.export(exports, "GoogleTrackingManager", () => GoogleTrackingManager),
  parcelHelpers.export(exports, "isCountryLabel", () => isCountryLabel),
  parcelHelpers.export(
    exports,
    "getGooglePhoneCountryCodeScope",
    () => getGooglePhoneCountryCodeScope
  ),
  parcelHelpers.export(
    exports,
    "isGooglePhoneCountryCodeControl",
    () => isGooglePhoneCountryCodeControl
  ),
  parcelHelpers.export(
    exports,
    "isGooglePhoneCountryCodeRule",
    () => isGooglePhoneCountryCodeRule
  ),
  parcelHelpers.export(exports, "isGooglePhoneNumberRule", () => isGooglePhoneNumberRule),
  parcelHelpers.export(
    exports,
    "stageGooglePhoneCountryCodeRules",
    () => stageGooglePhoneCountryCodeRules
  ),
  parcelHelpers.export(exports, "findMainForm", () => findMainForm),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "findHigherEducationSection", () => findHigherEducationSection),
  parcelHelpers.export(exports, "findWorkExperienceSection", () => findWorkExperienceSection),
  parcelHelpers.export(exports, "getHigherEducationRules", () => getHigherEducationRules),
  parcelHelpers.export(exports, "getWorkExperienceRules", () => getWorkExperienceRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "isStructuredSectionFilled", () => isStructuredSectionFilled),
  parcelHelpers.export(
    exports,
    "getStructuredEducationSnapshot",
    () => getStructuredEducationSnapshot
  ),
  parcelHelpers.export(
    exports,
    "getStructuredWorkExperienceSnapshot",
    () => getStructuredWorkExperienceSnapshot
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getCurrentStepIndex", () => getCurrentStepIndex),
  parcelHelpers.export(exports, "findStepAdvanceButton", () => findStepAdvanceButton),
  parcelHelpers.export(exports, "isAdvanceButton", () => isAdvanceButton),
  parcelHelpers.export(
    exports,
    "getGoogleStepIndexFromVisibleContent",
    () => getGoogleStepIndexFromVisibleContent
  ),
  parcelHelpers.export(exports, "getCurrentStepFingerprint", () => getCurrentStepFingerprint),
  parcelHelpers.export(
    exports,
    "waitForStepAdvanceButtonEnabled",
    () => waitForStepAdvanceButtonEnabled
  ),
  parcelHelpers.export(exports, "waitForStepTransition", () => waitForStepTransition),
  parcelHelpers.export(exports, "isGoogleFormsPage", () => isGoogleFormsPage),
  parcelHelpers.export(exports, "extractGoogleFormsRules", () => extractGoogleFormsRules),
  parcelHelpers.export(exports, "getFormsPageFingerprint", () => getFormsPageFingerprint),
  parcelHelpers.export(exports, "isFormsAdvanceButton", () => isFormsAdvanceButton),
  parcelHelpers.export(exports, "isFormsSubmitButton", () => isFormsSubmitButton),
  parcelHelpers.export(exports, "waitForFormsPageTransition", () => waitForFormsPageTransition),
  parcelHelpers.export(exports, "getGoogleFormsSnapshot", () => getGoogleFormsSnapshot);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _answer = require("./answer");
let LISTBOX_UL_JSNAME = "rymPhb",
  AUTOCOMPLETE_LISTBOX_JSNAME = "hsfjDf",
  JSNAME_ATTR = "jsname",
  OPTION_LABEL_JSNAME = "K4r5Ff",
  LISTBOX_WRAPPER_JSNAME = "xl07Ob";
async function waitForGoogleContentReady(timeoutMs = 6e3) {
  let startTime = Date.now(),
    hasContent = () => {
      let{ stepper: stepper } = getGoogleVisibleStepState();
      return !!(stepper
        || document.querySelector("div.PukFX h2.yEACXb")
        || document.querySelector('input[jsname="YPqjbf"], textarea[jsname="YPqjbf"]'))
    };
  for (; Date.now() - startTime < timeoutMs;) {
    if (hasContent()) return;
    await (0, _delay.delay)(200)
  }
}
function isVisibleWithAncestors(element) {
  if (!element || !isVisible(element)) return false;
  let currentNode = element;
  for (; currentNode;) {
    if (currentNode.hasAttribute("hidden")
      || currentNode.hasAttribute("inert")
      || "true" === currentNode.getAttribute("aria-hidden"))
      return false;
    let style = window.getComputedStyle(currentNode);
    if ("none" === style.display || "hidden" === style.visibility) return false;
    currentNode = currentNode.parentElement
  }
  return true
}
function getStepIndexFromTab(selectedTab, tabs) {
  if (!selectedTab) return -1;
  let ariaLabel = (selectedTab.getAttribute("aria-label") ?? "").trim(),
    stepMatch = ariaLabel.match(/^Step\s*(\d+)\b/i);
  if (stepMatch) {
    let stepNumber = Number(stepMatch[1]);
    if (Number.isFinite(stepNumber) && stepNumber > 0) return stepNumber - 1
  }
  return tabs.indexOf(selectedTab)
}
function getStepTabLabel(tab) {
  if (!tab) return "";
  let ariaLabel = normalizeText(tab.getAttribute("aria-label") || "");
  if (ariaLabel) return ariaLabel;
  let spanText = normalizeText(tab.querySelector("span.JjWAne")?.textContent || "");
  return spanText || normalizeText(tab.textContent || "")
}
function getGoogleVisibleStepState(root = document) {
  let steppers = Array.from(root.querySelectorAll('div[role="tablist"][aria-label="Application stepper"]'))
      .filter(stepperEl => isVisibleWithAncestors(stepperEl)),
    stepper = steppers.find(candidateStepper => candidateStepper.querySelector('button[role="tab"][aria-selected="true"]'))
      ?? steppers[0]
      ?? null,
    tabs = stepper ? Array.from(stepper.querySelectorAll('button[role="tab"]')) : [],
    selectedTab = tabs.find(tab => "true" === tab.getAttribute("aria-selected")) ?? null;
  return {
    stepper: stepper,
    selectedTab: selectedTab,
    tabs: tabs,
    idx: getStepIndexFromTab(selectedTab, tabs),
    label: getStepTabLabel(selectedTab)
  }
}
function getVisibleStepLabel(root = document) {
  return getGoogleVisibleStepState(root).label
}
function getPageStabilitySignature(root) {
  let stepLabel = getVisibleStepLabel(root),
    fingerprint = normalizeText(getCurrentStepFingerprint(root)),
    sectionHeadings = Array
      .from(root.querySelectorAll("div.PukFX h2.yEACXb"))
      .map(heading => heading)
      .filter(heading => isVisible(heading))
      .map(heading => normalizeText(heading.textContent || ""))
      .filter(Boolean),
    radioGroupCount = Array.from(root.querySelectorAll('[role="radiogroup"]')).map(radioGroup => radioGroup).filter(radioGroup => isVisible(radioGroup)).length,
    comboboxCount = Array.from(root.querySelectorAll('[role="combobox"]')).map(combobox => combobox).filter(combobox => isVisible(combobox)).length,
    textInputCount = Array.from(root.querySelectorAll('input[jsname="YPqjbf"], textarea[jsname="YPqjbf"]')).map(input => input).filter(input => isVisible(input)).length,
    multiSelectCount = Array.from(root.querySelectorAll('ul[role="listbox"][aria-multiselectable="true"], div[role="group"]')).map(group => group).filter(group => isVisible(group)).length,
    controlCount = radioGroupCount + comboboxCount + textInputCount + multiSelectCount;
  return (fingerprint || stepLabel) && (0 !== controlCount || 0 !== sectionHeadings.length)
    ? [
      stepLabel,
      fingerprint,
      sectionHeadings.join("|"),
      controlCount.toString(),
      radioGroupCount.toString(),
      comboboxCount.toString(),
      textInputCount.toString(),
      multiSelectCount.toString()
    ].join("::")
    : ""
}
async function waitForGooglePageClean(timeoutMs = 5e3, pollIntervalMs = 200) {
  await waitForGoogleContentReady(Math.min(timeoutMs, 6e3));
  let deadline = Date.now() + timeoutMs,
    lastSignature = "",
    stableCount = 0;
  for (; Date.now() < deadline;) {
    let signature = getPageStabilitySignature(document.body);
    if (signature) {
      if (signature === lastSignature ? stableCount += 1 : (lastSignature = signature, stableCount = 1),
        stableCount >= 3) {
        await (0, _delay.delay)(300);
        return
      }
    } else lastSignature = "", stableCount = 0;
    await (0, _delay.delay)(pollIntervalMs)
  }
  await (0, _delay.delay)(250)
}
class GoogleTrackingManager {
  startOrResumeRun() {
    this.inProgress
      || (this.lastAutofillSnapshotByFingerprint = {},
        this.lastAutofillStructuredByFingerprint = {},
        this.inProgress = true)
  }
  finishRun(isFinished) {
    this.inProgress = !isFinished
  }
  getFingerprintKey(fingerprint) {
    let trimmedFingerprint = (fingerprint || "").trim();
    return trimmedFingerprint || "default"
  }
  recordAutofillSnapshot(fingerprint, snapshot, structured) {
    let fingerprintKey = this.getFingerprintKey(fingerprint);
    return this.lastAutofillSnapshotByFingerprint[fingerprintKey] = { ...snapshot },
      this.lastAutofillStructuredByFingerprint[fingerprintKey] = structured,
      fingerprintKey
  }
  getAutofillSnapshot(fingerprintKey, fallbackKey, defaultSnapshot) {
    return this.lastAutofillSnapshotByFingerprint[fingerprintKey]
      ?? this.lastAutofillSnapshotByFingerprint[fallbackKey]
      ?? defaultSnapshot
  }
  getAutofillStructured(fingerprintKey, fallbackKey, defaultStructured) {
    return this.lastAutofillStructuredByFingerprint[fingerprintKey]
      ?? this.lastAutofillStructuredByFingerprint[fallbackKey]
      ?? defaultStructured
  }
  constructor() {
    this.lastAutofillSnapshotByFingerprint = {},
      this.lastAutofillStructuredByFingerprint = {},
      this.inProgress = false
  }
}
function getFormRoot() {
  let form = document.querySelector("form");
  return form || document.body
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function isCountryLabel(label) {
  let normalizedLabel = label.toLowerCase().trim();
  return "country / region" === normalizedLabel || "country" === normalizedLabel || "country/region" === normalizedLabel
}
function getGooglePhoneCountryCodeScope(control) {
  let phoneInputSelector = 'input[aria-label="Phone number"]',
    fieldset = control.closest("fieldset");
  if (fieldset?.querySelector(phoneInputSelector)) return fieldset;
  let container = control.closest('[jsname="YzgRqe"]');
  for (; container;) {
    if (container.querySelector(phoneInputSelector)) return container;
    let parent = container.parentElement;
    container = parent ? parent.closest('[jsname="YzgRqe"]') : null
  }
  return null
}
function isGooglePhoneCountryCodeControl(control, label) {
  if (!getGooglePhoneCountryCodeScope(control)) return false;
  let normalizedLabel = normalizeText(label).toLowerCase();
  return "country calling code" === normalizedLabel
    || !normalizedLabel
      && normalizeText(control.closest("fieldset")?.textContent || "")
        .toLowerCase()
        .includes("country calling code")
}
function normalizeLowerText(text) {
  return normalizeText(text).toLowerCase()
}
function isGooglePhoneCountryCodeRule(rule) {
  return "country calling code" === normalizeLowerText(rule.label)
}
function isGooglePhoneNumberRule(rule) {
  let inputAriaLabel = normalizeLowerText(rule.$input?.getAttribute?.("aria-label") || "");
  return "phone number" === inputAriaLabel
    || ["phone", "phone number", "primary phone", "primary phone number", "mobile phone number"].includes(normalizeLowerText(rule.label))
}
function stageGooglePhoneCountryCodeRules(rules, refreshedRules) {
  let countryCodeRules = rules.filter(isGooglePhoneCountryCodeRule);
  if (0 === countryCodeRules.length)
    return {
      countryCodeRules: countryCodeRules,
      regularRules: rules,
      phoneRules: [],
      postPhoneRules: rules,
      phoneRulesRebound: true,
      phoneRulesSkipped: 0
    };
  let phoneRules = rules.filter(isGooglePhoneNumberRule),
    refreshedPhoneRules = refreshedRules.filter(isGooglePhoneNumberRule),
    isPhoneCountMatch = phoneRules.length === refreshedPhoneRules.length,
    phoneIndex = 0,
    skippedCount = 0,
    regularRules = [];
  for (let rule of rules)
    if (!isGooglePhoneCountryCodeRule(rule)) {
      if (!isGooglePhoneNumberRule(rule)) {
        regularRules.push(rule);
        continue
      }
      if (!isPhoneCountMatch) {
        skippedCount += 1;
        continue
      }
      regularRules.push(refreshedPhoneRules[phoneIndex]),
        phoneIndex += 1
    }
  return {
    countryCodeRules: countryCodeRules,
    regularRules: regularRules,
    phoneRules: regularRules.filter(isGooglePhoneNumberRule),
    postPhoneRules: regularRules.filter(rule => !isGooglePhoneNumberRule(rule)),
    phoneRulesRebound: isPhoneCountMatch,
    phoneRulesSkipped: skippedCount
  }
}
function isCountryCombobox(combobox, container, label) {
  if (!combobox.matches('div[role="combobox"][jsname="oYxtQd"]')) return false;
  if (isCountryLabel(label)) return true;
  let ariaLabel = normalizeText(combobox.getAttribute("aria-label") || "");
  if (isCountryLabel(ariaLabel)) return true;
  let labelledByText = normalizeText(getLabelledByText(combobox));
  if (isCountryLabel(labelledByText)) return true;
  let containerLabel = normalizeText(container.querySelector('[jsname="V67aGc"]')?.textContent || "");
  return !!isCountryLabel(containerLabel)
}
function isVisible(element) {
  if (!element?.isConnected) return false;
  let style = window.getComputedStyle(element);
  if ("none" === style.display || "hidden" === style.visibility) return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function findMainForm() {
  let form = document.querySelector("form");
  return form
}
function getListboxOptions(listbox) {
  let options = [];
  try {
    listbox.querySelectorAll('li[role="option"]')
      .forEach(optionNode => {
        let option = optionNode,
          labelEl = option.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`),
          labelText = labelEl?.textContent?.trim() ?? "",
          fullText = normalizeText(option.textContent ?? ""),
          dataValue = option.getAttribute("data-value") ?? "",
          optionText = labelText || fullText;
        "" === optionText && ("" === dataValue || "0" === dataValue)
          ? options.push("")
          : optionText ? options.push(optionText) : dataValue && options.push(dataValue)
      })
  } catch {}
  return options
}
function getControlledListbox(combobox) {
  let listboxId = combobox.getAttribute("aria-controls");
  if (!listboxId) return null;
  let controlledEl = document.getElementById(listboxId);
  if (!controlledEl || "listbox" !== controlledEl.getAttribute("role")) return null;
  let listbox = controlledEl,
    hasOptions = "UL" === controlledEl.tagName && controlledEl.querySelector('li[role="option"]');
  return hasOptions ? listbox : null
}
function getLabelledByText(element) {
  let labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    let firstId = labelledBy.trim().split(/\s+/)[0],
      labelEl = firstId ? document.getElementById(firstId) : null;
    if (labelEl?.textContent) return normalizeText(labelEl.textContent)
  }
  return ""
}
function findStateProvinceListbox(combobox) {
  let container = combobox.closest('[jsname="wSASue"]'),
    listboxWrapper = container?.querySelector('div[jsname="xl07Ob"]'),
    listbox = listboxWrapper?.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]')
      ?? combobox.closest('div[jsname="rT1Nze"]')
        ?.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]')
      ?? document.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]');
  return listbox && listbox.querySelector('li[role="option"]') ? listbox : null
}
function findListboxByAriaLabel(combobox) {
  let label = getLabelledByText(combobox);
  if (!label) return null;
  let wrappers = document.querySelectorAll(`div[jsname="${LISTBOX_WRAPPER_JSNAME}"]`);
  for (let wrapper of wrappers) {
    let listbox = wrapper.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
    if (!listbox) continue;
    let listboxLabel = (listbox.getAttribute("aria-label") ?? "").trim();
    if (listboxLabel !== label) continue;
    let rect = listbox.getBoundingClientRect();
    if (rect.height > 0 && rect.width > 0) return listbox
  }
  return null
}
async function openComboboxAndReadOptions(combobox, findListbox, readOptions) {
  let options = [];
  try {
    try {
      combobox.scrollIntoView({ block: "center", inline: "nearest" })
    } catch {}
    await (0, _delay.delay)(50),
      combobox.focus(),
      combobox.click(),
      await (0, _delay.delay)(80);
    let listbox = await (0, _getTargetOrTimeoutDefault.default)(
      () => findListbox(combobox) || findListboxByAriaLabel(combobox),
      () => false,
      30
    );
    listbox && (options = readOptions(listbox))
  } catch {}
  try {
    combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      combobox.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }));
    let focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    focusedElement
      && focusedElement !== combobox
      && (focusedElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
        focusedElement.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }))),
      combobox.blur()
  } catch {}
  if ("true" === combobox.getAttribute("aria-expanded")) {
    try {
      let rootElement = document.documentElement || document.body;
      rootElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
        rootElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
        rootElement.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    } catch {}
    if (await (0, _delay.delay)(40),
      "true" === combobox.getAttribute("aria-expanded")) {
      try {
        combobox.click()
      } catch {}
      await (0, _delay.delay)(40);
      try {
        combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
          combobox.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
          combobox.blur()
      } catch {}
    }
  }
  return await (0, _delay.delay)(80), options
}
function getInputLabel(input) {
  let ariaLabel = input.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  if (!input.id) return "";
  try {
    let escapedId = "undefined" != typeof CSS && CSS.escape ? CSS.escape(input.id) : input.id.replace(/["\\]/g, "\\$&"),
      labelEl = document.querySelector(`label[for="${escapedId}"]`);
    return labelEl?.textContent ? normalizeText(labelEl.textContent) : ""
  } catch {
    return ""
  }
}
function findPrecedingQuestionText(element, maxSiblings = 5) {
  let sibling = element.previousElementSibling;
  for (let i = 0; i < maxSiblings && sibling; i++) {
    let role = sibling.getAttribute("role"),
      tagName = sibling.tagName.toLowerCase();
    if ("button" === role || "button" === tagName) {
      sibling = sibling.previousElementSibling;
      continue
    }
    let text = (sibling.textContent || "").trim();
    if (text.length < 8 || /^\s*\*?\s*required\s*$/i.test(text)) {
      sibling = sibling.previousElementSibling;
      continue
    }
    let cleanedText = normalizeText(text).replace(/\s*\*+\s*$/, "").replace(/\s*required\s*$/i, "").trim();
    if (cleanedText.length >= 5) return cleanedText;
    sibling = sibling.previousElementSibling
  }
  return ""
}
function isUninformativeLabel(label) {
  return !!(!label || label.length <= 2 || /^\d+$/.test(label))
}
function hasRequiredFieldMarker(element) {
  let node = element;
  for (; node;) {
    let previousSibling = node.previousElementSibling;
    if (previousSibling?.querySelector('[aria-label="required field"]')
      || node.querySelector('[aria-label="required field"]'))
      return true;
    node = node.parentElement
  }
  return false
}
function isComboboxRequired(combobox, container) {
  if ("true" === combobox.getAttribute("aria-required")) return true;
  let labelElements = [];
  for (let attrName of ["aria-labelledby", "aria-describedby"])
    for (let id of (combobox.getAttribute(attrName) || "").trim().split(/\s+/)) {
      if (!id) continue;
      let referencedEl = document.getElementById(id);
      referencedEl && labelElements.push(referencedEl)
    }
  if (1 === container.querySelectorAll('[role="combobox"]').length) {
    let containerLabel = container.querySelector('[jsname="V67aGc"]');
    containerLabel && labelElements.push(containerLabel)
  }
  return labelElements.some(labelEl => {
    let markers = [
      ...labelEl.matches('[aria-label="required field"]') ? [labelEl] : [],
      ...Array.from(labelEl.querySelectorAll('[aria-label="required field"]'))
    ];
    return markers.some(marker => {
      if (!isVisible(marker)) return false;
      let node = marker;
      for (; node;) {
        let style = window.getComputedStyle(node);
        if (node.hasAttribute("hidden") || node.hasAttribute("inert") || "none" === style.display || "hidden" === style.visibility)
          return false;
        node = node.parentElement
      }
      return true
    })
  })
}
function getComboboxLabel(combobox, container) {
  let labelledBy = combobox.getAttribute("aria-labelledby");
  if (labelledBy)
    for (let id of labelledBy.trim().split(/\s+/)) {
      let labelEl = document.getElementById(id);
      if (labelEl?.textContent) {
        let text = normalizeText(labelEl.textContent);
        if (text && "required field" !== text) return text
      }
    }
  let containerLabel = container.querySelector('[jsname="V67aGc"]');
  if (containerLabel?.textContent) return normalizeText(containerLabel.textContent);
  let valueDisplay = container.querySelector('[jsname="Fb0Bif"]');
  return valueDisplay?.innerText?.trim() || ""
}
function findCoverLetterSection(root = getFormRoot()) {
  let sections = root.querySelectorAll("div.PukFX");
  for (let section of sections) {
    let heading = section.querySelector("h2.yEACXb"),
      headingText = normalizeText(heading?.textContent || "").toLowerCase();
    if (headingText.includes("cover letter")) return section
  }
  return null
}
function findCoverLetterTextarea(root = getFormRoot()) {
  let section = findCoverLetterSection(root);
  return section
    ? section.querySelector('textarea[jsname="YPqjbf"][aria-label="Cover letter"]')
      ?? section.querySelector('textarea[jsname="YPqjbf"]')
    : null
}
function getCoverLetterStatus(root = getFormRoot()) {
  let textarea = findCoverLetterTextarea(root);
  if (!textarea || !isVisible(textarea)) return "";
  let isRequired = textarea.required || "true" === textarea.getAttribute("aria-required") || hasRequiredFieldMarker(textarea);
  return isRequired ? "required" : "optional"
}
let HIGHER_EDUCATION_TITLE = "Higher education",
  WORK_EXPERIENCE_TITLE = "Work experience",
  WORK_EXPERIENCE_CITY_DEBUG_ID = "work-experience-city-input",
  WORK_EXPERIENCE_LIST_SELECTOR = `ul:has(input[debugid="${WORK_EXPERIENCE_CITY_DEBUG_ID}"])`;
function findHigherEducationSection(root) {
  let sections = root.querySelectorAll("div.PukFX");
  for (let section of sections) {
    let heading = section.querySelector("h2.yEACXb");
    if (heading && normalizeText(heading.textContent || "") === HIGHER_EDUCATION_TITLE) return section
  }
  return null
}
function findWorkExperienceSection(root) {
  let sections = root.querySelectorAll("div.PukFX");
  for (let section of sections) {
    let heading = section.querySelector("h2.yEACXb");
    if (heading && normalizeText(heading.textContent || "") === WORK_EXPERIENCE_TITLE) return section
  }
  return null
}
async function extractEducationEntryRules(entry, getLabel, findListbox, readOptions, eagerSelectOptions = true) {
  let children = [],
    addChild = rule => children.push(rule),
    schoolInput = entry.querySelector('input[aria-label="School name"]');
  if (schoolInput && isVisible(schoolInput)) {
    let schoolContainer = schoolInput.closest('[jsname="vhZMvf"]') || schoolInput.closest(".Ufn6O") || schoolInput.parentElement;
    addChild({
      label: "School name",
      required: true,
      type: _enums.FIELD_TYPE.TEXT,
      $label: schoolContainer || schoolInput,
      $input: schoolInput
    })
  }
  let resolveListbox = combobox => {
      let controlledListbox = findListbox(combobox);
      if (controlledListbox) return controlledListbox;
      let container = combobox.closest('[jsname="wSASue"]'),
        containerListbox = container?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      return containerListbox || findListboxByAriaLabel(combobox)
    },
    degreeCombobox = entry.querySelector('[jsname="sFKGad"] [jsname="oYxtQd"]');
  if (degreeCombobox && isVisible(degreeCombobox)) {
    let degreeContainer = degreeCombobox.closest('[jsname="wSASue"]') || degreeCombobox.parentElement,
      degreeListbox = resolveListbox(degreeCombobox),
      degreeOptions = degreeListbox ? readOptions(degreeListbox) : [];
    eagerSelectOptions
      && 0 === degreeOptions.length
      && (degreeOptions = await openComboboxAndReadOptions(degreeCombobox, resolveListbox, readOptions)),
      addChild({
        label: "Degree",
        required: true,
        type: _enums.FIELD_TYPE.SELECT,
        $label: degreeContainer || degreeCombobox,
        $input: degreeCombobox,
        options: degreeOptions
      })
  }
  let degreeStatusCombobox = entry.querySelector('[jsname="LrfOX"] [jsname="oYxtQd"]');
  if (degreeStatusCombobox && isVisible(degreeStatusCombobox)) {
    let statusContainer = degreeStatusCombobox.closest('[jsname="wSASue"]') || degreeStatusCombobox.parentElement,
      statusListbox = resolveListbox(degreeStatusCombobox),
      statusOptions = statusListbox ? readOptions(statusListbox) : [];
    eagerSelectOptions
      && 0 === statusOptions.length
      && (statusOptions = await openComboboxAndReadOptions(degreeStatusCombobox, resolveListbox, readOptions)),
      addChild({
        label: "Degree Status",
        required: true,
        type: _enums.FIELD_TYPE.SELECT,
        $label: statusContainer || degreeStatusCombobox,
        $input: degreeStatusCombobox,
        options: statusOptions
      })
  }
  let majorInput = entry.querySelector('input[aria-label="Major / area of study"]');
  if (majorInput && isVisible(majorInput)) {
    let majorContainer = majorInput.closest('[jsname="vhZMvf"]') || majorInput.closest(".Ufn6O") || majorInput.parentElement;
    addChild({
      label: "Major / area of study",
      required: true,
      type: _enums.FIELD_TYPE.TEXT,
      $label: majorContainer || majorInput,
      $input: majorInput
    })
  }
  let countryCombobox = Array.from(entry.querySelectorAll('div[role="combobox"][jsname="oYxtQd"]'))
        .find(candidate => {
          let candidateContainer = candidate.closest('[jsname="wSASue"]') || candidate.parentElement || entry,
            candidateLabel = normalizeText(getLabel(candidate, candidateContainer));
          return isCountryCombobox(candidate, candidateContainer, candidateLabel)
        })
      || null,
    countryControl = countryCombobox || entry.querySelector('[jsname="HK7Vfc"] [jsname="oYxtQd"]');
  if (countryControl && isVisible(countryControl)) {
    let countryContainer = countryControl.closest('[jsname="wSASue"]') || countryControl.parentElement;
    addChild({
      label: "Country / Region",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      $label: countryContainer || countryControl,
      $input: countryControl,
      options: []
    })
  }
  return children
}
async function getHigherEducationRules(eagerSelectOptions = true) {
  let formRoot = getFormRoot(),
    section = findHigherEducationSection(formRoot);
  if (!section) return [];
  let entries = Array.from(section.querySelectorAll("li.VdMCtc")).length
    ? Array.from(section.querySelectorAll("li.VdMCtc"))
    : section.querySelector('[jsname="ouDqDb"]') ? [section] : [];
  if (0 === entries.length) return [];
  let rules = [],
    getLabel = (combobox, container) => getComboboxLabel(combobox, container);
  for (let entry of entries) {
    let children = await extractEducationEntryRules(
      entry,
      getLabel,
      getControlledListbox,
      getListboxOptions,
      eagerSelectOptions
    );
    if (children.length > 0) {
      let firstChild = children[0];
      rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: children,
        $input: firstChild?.$input
      })
    }
  }
  return rules
}
function extractWorkExperienceEntryRules(entry, getLabel, findListbox, readOptions) {
  let children = [],
    addChild = rule => children.push(rule),
    employerInput = entry.querySelector('input[aria-label="Employer name"]');
  if (employerInput) {
    let employerContainer = employerInput.closest(".rbgmcb") || employerInput.parentElement;
    addChild({
      label: "Employer name",
      required: true,
      type: _enums.FIELD_TYPE.TEXT,
      $label: employerContainer || employerInput,
      $input: employerInput
    })
  }
  let jobTitleInput = entry.querySelector('input[aria-label="Job title"]');
  if (jobTitleInput) {
    let jobTitleContainer = jobTitleInput.closest(".rbgmcb") || jobTitleInput.parentElement;
    addChild({
      label: "Job title",
      required: true,
      type: _enums.FIELD_TYPE.TEXT,
      $label: jobTitleContainer || jobTitleInput,
      $input: jobTitleInput
    })
  }
  let comboboxes = Array.from(entry.querySelectorAll('div[role="combobox"][jsname="oYxtQd"], [role="combobox"]')),
    labeledMonthComboboxes = comboboxes.filter(combobox => {
      let container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
      return "Month" === normalizeText(getLabel(combobox, container))
    }),
    monthComboboxes = [...labeledMonthComboboxes];
  if (monthComboboxes.length < 2) {
    let extraMonthComboboxes = [],
      monthValueNodes = Array.from(entry.querySelectorAll('[jsname="nXb2Qb"] .VfPpkd-uusGie-fmcmS'));
    for (let monthValueNode of monthValueNodes) {
      let monthCombobox = monthValueNode.closest('[role="combobox"]');
      monthCombobox && extraMonthComboboxes.push(monthCombobox)
    }
    let selectedMonthOptions = Array.from(document.querySelectorAll('[aria-label="Month"] [aria-selected="true"] .VfPpkd-StrnGf-rymPhb-b9t22c'));
    for (let selectedOption of selectedMonthOptions) {
      let listbox = selectedOption.closest('[role="listbox"]'),
        listboxId = listbox?.id?.trim();
      if (listboxId)
        try {
          let escapedId = "undefined" != typeof CSS && CSS.escape ? CSS.escape(listboxId) : listboxId,
            controllingCombobox = entry.querySelector(`[role="combobox"][aria-controls="${escapedId}"]`);
          controllingCombobox && extraMonthComboboxes.push(controllingCombobox)
        } catch {
          let fallbackCombobox = entry.querySelector(`[role="combobox"][aria-controls="${listboxId}"]`);
          fallbackCombobox && extraMonthComboboxes.push(fallbackCombobox)
        }
    }
    if (extraMonthComboboxes.length > 0) {
      let uniqueComboboxes = new Set(monthComboboxes);
      for (let extraCombobox of extraMonthComboboxes) uniqueComboboxes.add(extraCombobox);
      monthComboboxes = Array.from(uniqueComboboxes)
        .sort((first, second) => {
          let position = first.compareDocumentPosition(second);
          return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0
        })
    }
  }
  let listboxes = Array.from(entry.querySelectorAll(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`)),
    startMonthCombobox = monthComboboxes[0];
  if (startMonthCombobox) {
    let startMonthListbox = findListbox(startMonthCombobox) || listboxes[0] || findListboxByAriaLabel(startMonthCombobox),
      startMonthOptions = startMonthListbox ? readOptions(startMonthListbox) : [],
      startMonthContainer = startMonthCombobox.closest('[jsname="wSASue"]') || startMonthCombobox.parentElement;
    addChild({
      label: "Start Month",
      required: true,
      type: _enums.FIELD_TYPE.SELECT,
      $label: startMonthContainer || startMonthCombobox,
      $input: startMonthCombobox,
      options: startMonthOptions
    })
  }
  let labeledYearInputs = Array.from(entry.querySelectorAll('input[type="number"][aria-label="Year"]')),
    yearInputs = [...labeledYearInputs];
  if (yearInputs.length < 2) {
    let yearCandidates = Array.from(entry.querySelectorAll('[jsname="s08b9"] input[jsname="YPqjbf"]'));
    for (let yearCandidate of yearCandidates) {
      if (yearInputs.includes(yearCandidate)) continue;
      let ariaLabel = (yearCandidate.getAttribute("aria-label") || "").toLowerCase();
      ("number" === yearCandidate.type || ariaLabel.includes("year")) && yearInputs.push(yearCandidate)
    }
  }
  let startYearInput = yearInputs[0];
  if (startYearInput) {
    let startYearContainer = startYearInput.closest(".rbgmcb") || startYearInput.closest('[jsname="wSASue"]') || startYearInput.parentElement;
    addChild({
      label: "Start Year",
      required: true,
      type: _enums.FIELD_TYPE.TEXT,
      $label: startYearContainer || startYearInput,
      $input: startYearInput
    })
  }
  let currentJobContainer = entry.querySelector('div[jsname="Q4XxXe"]'),
    currentJobCheckbox = currentJobContainer?.querySelector('input[type="checkbox"]')
      || entry.querySelector('input[type="checkbox"][value="This is your current job"]');
  if (currentJobCheckbox) {
    let currentJobLabel = currentJobCheckbox.closest("label") || currentJobCheckbox.parentElement;
    addChild({
      label: "This is your current job",
      required: false,
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: currentJobLabel || currentJobCheckbox,
      $input: currentJobCheckbox,
      $checkboxs: [currentJobCheckbox],
      options: ["true", "false"]
    })
  }
  let endMonthCombobox = monthComboboxes[1];
  if (endMonthCombobox) {
    let endMonthListbox = findListbox(endMonthCombobox)
        || listboxes[1]
        || entry.querySelector('[jsname="QBGAS"] ul[jsname="rymPhb"]')
        || findListboxByAriaLabel(endMonthCombobox),
      endMonthOptions = endMonthListbox ? readOptions(endMonthListbox) : [],
      endMonthContainer = endMonthCombobox.closest('[jsname="wSASue"]') || endMonthCombobox.parentElement;
    addChild({
      label: "End Month",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      $label: endMonthContainer || endMonthCombobox,
      $input: endMonthCombobox,
      options: endMonthOptions
    })
  }
  let endYearInput = yearInputs[1];
  if (endYearInput) {
    let endYearContainer = endYearInput.closest(".rbgmcb") || endYearInput.closest('[jsname="kjzUhc"]') || endYearInput.parentElement;
    addChild({
      label: "End Year",
      required: false,
      type: _enums.FIELD_TYPE.TEXT,
      $label: endYearContainer || endYearInput,
      $input: endYearInput
    })
  }
  let countryCombobox = comboboxes.find(combobox => {
      let container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement || entry,
        label = normalizeText(getLabel(combobox, container));
      return isCountryCombobox(combobox, container, label)
    })
    || entry.querySelector('[role="combobox"][aria-label="Country / Region"]')
    || comboboxes.find(combobox => {
      let container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
      return "Country / Region" === normalizeText(getLabel(combobox, container))
    });
  if (countryCombobox) {
    let countryContainer = countryCombobox.closest('[jsname="wSASue"]') || countryCombobox.parentElement;
    addChild({
      label: "Country / Region",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      $label: countryContainer || countryCombobox,
      $input: countryCombobox,
      options: []
    })
  }
  let cityInput = entry.querySelector('input[aria-label="City"]');
  if (cityInput) {
    let cityContainer = cityInput.closest(".rbgmcb") || cityInput.parentElement;
    addChild({
      label: "City",
      required: false,
      type: _enums.FIELD_TYPE.TEXT,
      $label: cityContainer || cityInput,
      $input: cityInput
    })
  }
  let stateInput = entry.querySelector('input[aria-label="State"]'),
    stateCombobox = comboboxes.find(combobox => {
      if (combobox === startMonthCombobox || combobox === endMonthCombobox || combobox === countryCombobox) return false;
      let container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement,
        label = normalizeText(getLabel(combobox, container));
      return "State / province" === label || "State" === label
    });
  if (stateCombobox && isVisible(stateCombobox)) {
    let stateContainer = stateCombobox.closest('[jsname="wSASue"]') || stateCombobox.parentElement,
      stateListbox = findListbox(stateCombobox) || findStateProvinceListbox(stateCombobox),
      stateOptions = stateListbox ? readOptions(stateListbox) : [];
    addChild({
      label: "State / province",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      $label: stateContainer || stateCombobox,
      $input: stateCombobox,
      options: stateOptions
    })
  } else if (stateInput && isVisible(stateInput)) {
    let stateInputContainer = stateInput.closest(".rbgmcb") || stateInput.parentElement;
    addChild({
      label: "State",
      required: false,
      type: _enums.FIELD_TYPE.TEXT,
      $label: stateInputContainer || stateInput,
      $input: stateInput
    })
  }
  return children
}
function getWorkExperienceTemplateRules() {
  return [
    { label: "Employer name", required: true, type: _enums.FIELD_TYPE.TEXT },
    { label: "Job title", required: true, type: _enums.FIELD_TYPE.TEXT },
    {
      label: "Start Month",
      required: true,
      type: _enums.FIELD_TYPE.SELECT,
      options: []
    },
    { label: "Start Year", required: true, type: _enums.FIELD_TYPE.TEXT },
    {
      label: "This is your current job",
      required: false,
      type: _enums.FIELD_TYPE.CHECKBOX,
      options: ["true", "false"]
    },
    {
      label: "End Month",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      options: []
    },
    { label: "End Year", required: false, type: _enums.FIELD_TYPE.TEXT },
    {
      label: "Country / Region",
      required: false,
      type: _enums.FIELD_TYPE.SELECT,
      options: []
    },
    { label: "City", required: false, type: _enums.FIELD_TYPE.TEXT },
    { label: "State", required: false, type: _enums.FIELD_TYPE.TEXT }
  ]
}
function getWorkExperienceEntries(section) {
  try {
    let entryList = section.querySelector(WORK_EXPERIENCE_LIST_SELECTOR);
    if (entryList) {
      let entries = Array.from(entryList.querySelectorAll(":scope > li"));
      if (entries.length > 0) return entries
    }
  } catch {}
  let classEntries = Array.from(section.querySelectorAll("li.SQdjAf"));
  return classEntries.length > 0 ? classEntries : Array.from(section.querySelectorAll('li[jsname="xb1Cqe"]'))
}
function getWorkExperienceRules() {
  let formRoot = getFormRoot(),
    section = findWorkExperienceSection(formRoot);
  if (!section) return [];
  let entries = getWorkExperienceEntries(section);
  if (0 === entries.length) return [];
  let rules = [],
    getLabel = (combobox, container) => getComboboxLabel(combobox, container);
  for (let entry of entries) {
    let children = extractWorkExperienceEntryRules(entry, getLabel, getControlledListbox, getListboxOptions);
    if (children.length > 0) {
      let firstChild = children[0];
      rules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "Work experience",
        required: true,
        children: children,
        $input: firstChild?.$input
      })
    }
  }
  return rules
}
function addTextInputRule(input, rules) {
  let label = getInputLabel(input);
  if (!label) return;
  let container = input.closest('[jsname="vhZMvf"]') || input.closest(".Ufn6O") || input.parentElement,
    isRequired = input.hasAttribute("required") || "true" === input.getAttribute("aria-required"),
    description = (0, _answer.getGoogleFieldDescription)(label);
  rules.push({
    label: label,
    required: !!isRequired,
    type: _enums.FIELD_TYPE.TEXT,
    $label: container || input,
    $input: input,
    ...description ? { description: description } : {}
  })
}
async function extractRules(options = {}) {
  let eagerSelectOptions = false !== options.eagerSelectOptions,
    silentLog = true === options.silentLog;
  await waitForGoogleContentReady();
  let formRoot = getFormRoot(),
    rules = [],
    educationSection = findHigherEducationSection(formRoot),
    workExperienceSection = findWorkExperienceSection(formRoot),
    radioGroups = formRoot.querySelectorAll('[role="radiogroup"]');
  for (let radioGroupNode of radioGroups) {
    let radioGroup = radioGroupNode;
    if (!isVisible(radioGroup)) continue;
    let jsdata = radioGroup.getAttribute("jsdata"),
      groupAriaLabel = radioGroup.getAttribute("aria-label") || "",
      questionLabel = normalizeText(jsdata || groupAriaLabel);
    if (!questionLabel && radioGroup.closest(".c62Bcc")) {
      let previousLabelEl = radioGroup.previousElementSibling;
      previousLabelEl?.classList.contains("DXNg3e") && (questionLabel = normalizeText(previousLabelEl.textContent || ""))
    }
    if (!questionLabel && radioGroup.closest('[jsname="GZu8wc"]')) {
      let previousHeadingEl = radioGroup.previousElementSibling;
      previousHeadingEl?.classList.contains("fqPzXd")
        && (questionLabel = normalizeText(previousHeadingEl.textContent || ""))
    }
    radioGroup.closest('[jsname="okRaaf"]')
      && (groupAriaLabel || "").toLowerCase().includes("alphabet")
      && (questionLabel = "Have you worked at Alphabet before?");
    let normalizedAriaLabel = groupAriaLabel.trim().toLowerCase();
    if ("gender radio input" === normalizedAriaLabel
      ? questionLabel = "Gender"
      : "veteran status radio input" === normalizedAriaLabel
        ? questionLabel = "Veteran status"
        : "disability radio input" === normalizedAriaLabel && (questionLabel = "Disability"),
      isUninformativeLabel(questionLabel)) {
      let precedingText = findPrecedingQuestionText(radioGroup);
      precedingText && (questionLabel = precedingText)
    }
    if (!questionLabel) continue;
    let radios = radioGroup.querySelectorAll('input[type="radio"]');
    if (0 === radios.length) continue;
    let radioOptions = [], radioInputs = [];
    if (radios.forEach(radioNode => {
      let radio = radioNode;
      if (!isVisible(radio)) return;
      let radioValue = radio.value?.trim(),
        radioLabel = getInputLabel(radio),
        optionText = radioLabel || radioValue || "";
      optionText && radioOptions.push(optionText),
        radioInputs.push(radio)
    }),
      0 === radioOptions.length)
      continue;
    let isRadioRequired = "true" === radioGroup.getAttribute("aria-required");
    rules.push({
      label: questionLabel,
      required: isRadioRequired,
      type: _enums.FIELD_TYPE.RADIOGROUP,
      $label: radioGroup,
      $input: radioInputs[0],
      $radioParent: radioGroup,
      options: radioOptions
    })
  }
  let comboboxes = Array.from(formRoot.querySelectorAll('div[role="combobox"][jsname="oYxtQd"], [role="combobox"]'));
  for (let i = 0; i < comboboxes.length; i++) {
    let combobox = comboboxes[i];
    if (!isVisible(combobox)
      || educationSection && educationSection.contains(combobox)
      || workExperienceSection && workExperienceSection.contains(combobox)) continue;
    if ("INPUT" === combobox.tagName && "list" === combobox.getAttribute("aria-autocomplete")) {
      let inputAriaLabel = (combobox.getAttribute("aria-label") ?? "").trim().toLowerCase();
      if ("state / province" !== inputAriaLabel && "state" !== inputAriaLabel) {
        addTextInputRule(combobox, rules);
        continue
      }
    }
    let comboboxContainer = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    if (!comboboxContainer) continue;
    let comboboxLabel = getComboboxLabel(combobox, comboboxContainer);
    combobox.closest('[jsname="hcMhFd"]') && (comboboxLabel = "Preferred Location");
    let isCountry = isCountryCombobox(combobox, comboboxContainer, comboboxLabel);
    if (isCountryLabel(comboboxLabel) || isCountry) {
      let isCountryRequired = isComboboxRequired(combobox, comboboxContainer),
        countryRule = {
          label: isCountryLabel(comboboxLabel) ? comboboxLabel : "Country / Region",
          required: !!isCountryRequired,
          type: _enums.FIELD_TYPE.SELECT,
          $label: comboboxContainer,
          $input: combobox,
          options: []
        };
      countryRule.scope = `country:${i}`, rules.push(countryRule);
      continue
    }
    let ariaControls = combobox.getAttribute("aria-controls"),
      listbox = getControlledListbox(combobox),
      selectOptions = listbox ? getListboxOptions(listbox) : [];
    if (0 === selectOptions.length) {
      let parentContainer = comboboxContainer.parentElement,
        siblingListbox = parentContainer?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      siblingListbox && (selectOptions = getListboxOptions(siblingListbox))
    }
    if ((!listbox || 0 === selectOptions.length)
      && ("State / province" === comboboxLabel || "state / province" === normalizeText(comboboxLabel || ""))) {
      let stateListbox = findStateProvinceListbox(combobox);
      stateListbox && (selectOptions = getListboxOptions(listbox = stateListbox))
    }
    if (eagerSelectOptions && 0 === selectOptions.length && ariaControls) {
      try {
        combobox.focus(), combobox.click();
        let isStateField = "State / province" === comboboxLabel || "state / province" === normalizeText(comboboxLabel || "");
        (listbox = await (0, _getTargetOrTimeoutDefault.default)(
            () => getControlledListbox(combobox) || (isStateField ? findStateProvinceListbox(combobox) : null),
            () => false,
            25
          ))
          && (selectOptions = getListboxOptions(listbox))
      } catch {}
      try {
        combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
          combobox.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }));
        let focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        focusedElement
          && focusedElement !== combobox
          && (focusedElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
            focusedElement.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }))),
          combobox.blur()
      } catch {}
      if ("true" === combobox.getAttribute("aria-expanded")) {
        try {
          let rootElement = document.documentElement || document.body;
          rootElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
            rootElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
            rootElement.dispatchEvent(new MouseEvent("click", { bubbles: true }))
        } catch {}
        if (await (0, _delay.delay)(40),
          "true" === combobox.getAttribute("aria-expanded")) {
          try {
            combobox.click()
          } catch {}
          await (0, _delay.delay)(40);
          try {
            combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
              combobox.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
              combobox.blur()
          } catch {}
        }
      }
      await (0, _delay.delay)(80)
    }
    let isSelectRequired = isComboboxRequired(combobox, comboboxContainer),
      selectDescription = (0, _answer.getGoogleFieldDescription)(comboboxLabel || "Combobox");
    rules.push({
      label: comboboxLabel || "Combobox",
      required: !!isSelectRequired,
      type: _enums.FIELD_TYPE.SELECT,
      $label: comboboxContainer,
      $input: combobox,
      options: selectOptions,
      ...selectDescription ? { description: selectDescription } : {}
    })
  }
  let textInputs = formRoot.querySelectorAll('input[jsname="YPqjbf"]:not([type="radio"]):not([type="checkbox"]), textarea[jsname="YPqjbf"]');
  for (let inputNode of textInputs) {
    let input = inputNode;
    if (!isVisible(input)
      || educationSection && educationSection.contains(input)
      || workExperienceSection && workExperienceSection.contains(input)) continue;
    let inputLabel = getInputLabel(input);
    if (!inputLabel) continue;
    let inputContainer = input.closest('[jsname="vhZMvf"]') || input.closest(".Ufn6O") || input.parentElement,
      isInputRequired = input.hasAttribute("required") || "true" === input.getAttribute("aria-required"),
      inputDescription = (0, _answer.getGoogleFieldDescription)(inputLabel);
    rules.push({
      label: inputLabel,
      required: !!isInputRequired,
      type: _enums.FIELD_TYPE.TEXT,
      $label: inputContainer || input,
      $input: input,
      ...inputDescription ? { description: inputDescription } : {}
    })
  }
  let checkboxes = formRoot.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]'),
    additionalLocationsList = formRoot.querySelector('ul[jsname="qQ26Uc"][aria-multiselectable="true"]')
      || document.querySelector('ul[jsname="qQ26Uc"][aria-multiselectable="true"]'),
    raceEthnicityList = formRoot.querySelector('ul[jsname="zjZ4Tc"][aria-multiselectable="true"]')
      || document.querySelector('ul[jsname="zjZ4Tc"][aria-multiselectable="true"]'),
    locationCheckboxes = new Set,
    raceCheckboxes = new Set,
    groupedCheckboxes = new Set,
    checkboxGroups = new Map;
  for (let checkboxNode of Array.from(checkboxes)) {
    let checkbox = checkboxNode;
    if (!isVisible(checkbox)) continue;
    let fullLabel = getInputLabel(checkbox);
    if (!fullLabel || !fullLabel.includes(" for question:")) continue;
    let separatorIndex = fullLabel.indexOf(" for question:"),
      optionLabel = fullLabel.slice(0, separatorIndex).trim(),
      questionText = normalizeText(fullLabel.slice(separatorIndex + 14)),
      hasRequiredSuffix = /\s*required\.?\s*$/i.test(questionText),
      question = questionText.replace(/\s*required\.?\s*$/i, "").trim();
    if (!question || !optionLabel) continue;
    let existingGroup = checkboxGroups.get(question);
    existingGroup
      ? (existingGroup.options.includes(optionLabel) || existingGroup.options.push(optionLabel),
        existingGroup.inputs.push(checkbox),
        hasRequiredSuffix && (existingGroup.requiredFromLabel = true))
      : checkboxGroups.set(question, {
        options: [optionLabel],
        inputs: [checkbox],
        requiredFromLabel: hasRequiredSuffix || undefined
      }),
      groupedCheckboxes.add(checkbox)
  }
  for (let[groupLabel, { options: groupOptions, inputs: groupInputs, requiredFromLabel: requiredFromLabel }]of checkboxGroups) {
    if (0 === groupInputs.length) continue;
    let isGroupRequired = groupInputs.some(groupInput => "true" === groupInput.getAttribute("aria-required"))
      || !!requiredFromLabel
      || hasRequiredFieldMarker(groupInputs[0]);
    rules.push({
      label: groupLabel,
      required: isGroupRequired,
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: groupInputs[0].closest("label") || groupInputs[0].parentElement,
      $input: groupInputs[0],
      $checkboxs: groupInputs,
      options: groupOptions
    })
  }
  for (let checkboxEl of checkboxes) {
    let checkboxInput = checkboxEl;
    if (!isVisible(checkboxInput)
      || educationSection && educationSection.contains(checkboxInput)
      || workExperienceSection && workExperienceSection.contains(checkboxInput)) continue;
    if (additionalLocationsList?.contains(checkboxInput)) {
      locationCheckboxes.add(checkboxInput);
      continue
    }
    if (raceEthnicityList?.contains(checkboxInput)) {
      raceCheckboxes.add(checkboxInput);
      continue
    }
    if (groupedCheckboxes.has(checkboxInput)) continue;
    let section = checkboxInput.closest("div.PukFX");
    if (section) {
      let sectionHeading = section.querySelector("h2.yEACXb");
      if (sectionHeading && /r[e\u00e9]sum[e\u00e9]/i.test(normalizeText(sectionHeading.textContent || ""))) {
        let checkboxValue = (checkboxInput.value ?? "").trim().toLowerCase(),
          checkboxLabelLower = (getInputLabel(checkboxInput) ?? "").toLowerCase();
        if ("autofill" === checkboxValue
          || checkboxLabelLower.includes("fill out your application")
          || checkboxLabelLower.includes("résumé information"))
          continue
      }
    }
    let checkboxLabel = getInputLabel(checkboxInput);
    if (!checkboxLabel) continue;
    let forLabelText = checkboxInput.id
        ? normalizeText(document.querySelector(`label[for="${"undefined" != typeof CSS && CSS.escape ? CSS.escape(checkboxInput.id) : checkboxInput.id.replace(/["\\]/g, "\\$&")}"]`)?.textContent
          ?? "")
        : "",
      combinedLabel = (checkboxLabel + " " + forLabelText).trim() || checkboxLabel;
    if (checkboxInput.closest("div.C9KZ4d")) {
      let consentText = combinedLabel.toLowerCase();
      (consentText.includes("privacy")
          || consentText.includes("consent")
          || consentText.includes("applicant and candidate"))
        && (checkboxLabel = "Privacy policy consent")
    }
    (combinedLabel || "").toLowerCase().includes("consent")
      && ((combinedLabel || "").toLowerCase().includes("self-identification")
        || (combinedLabel || "").toLowerCase().includes("voluntary"))
      && (checkboxLabel = "Consent terms");
    let lowerCombinedLabel = (combinedLabel || "").toLowerCase(),
      isConsentRequired = lowerCombinedLabel.includes("privacy") && lowerCombinedLabel.includes("consent")
        || lowerCombinedLabel.includes("applicant and candidate privacy")
        || lowerCombinedLabel.includes("hereby certify") && lowerCombinedLabel.includes("true and accurate")
        || lowerCombinedLabel.includes("consent")
          && (lowerCombinedLabel.includes("self-identification") || lowerCombinedLabel.includes("voluntary")),
      checkboxContainer = checkboxInput.closest("label") || checkboxInput.parentElement;
    rules.push({
      label: checkboxLabel,
      required: isConsentRequired || hasRequiredFieldMarker(checkboxInput),
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: checkboxContainer || checkboxInput,
      $input: checkboxInput,
      $checkboxs: [checkboxInput],
      options: ["true", "false"]
    })
  }
  if (additionalLocationsList && (silentLog || 0 === locationCheckboxes.size)) {
    let locationInputs = additionalLocationsList.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]');
    for (let locationNode of locationInputs) {
      let locationCheckbox = locationNode;
      (silentLog || isVisible(locationCheckbox)) && locationCheckboxes.add(locationCheckbox)
    }
  }
  if (raceEthnicityList && 0 === raceCheckboxes.size) {
    let raceInputs = raceEthnicityList.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]');
    for (let raceNode of raceInputs) {
      let raceCheckbox = raceNode;
      isVisible(raceCheckbox) && raceCheckboxes.add(raceCheckbox)
    }
  }
  if (additionalLocationsList && locationCheckboxes.size > 0) {
    let locationCheckboxList = Array.from(locationCheckboxes),
      locationOptions = [];
    for (let locationInput of locationCheckboxList) {
      let locationOption = locationInput.closest('li[role="option"]'),
        locationName = (locationOption?.getAttribute("data-display-name") || locationInput.value || "").trim()
          || (locationOption?.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`)?.textContent ?? "").trim();
      locationOptions.push(locationName || "Unknown")
    }
    rules.push({
      label: "Additional location(s)",
      required: false,
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: additionalLocationsList,
      $input: locationCheckboxList[0],
      $checkboxs: locationCheckboxList,
      options: locationOptions
    })
  }
  if (raceEthnicityList && raceCheckboxes.size > 0) {
    let raceCheckboxList = Array.from(raceCheckboxes),
      raceOptions = [];
    for (let raceInput of raceCheckboxList) {
      let raceOption = raceInput.closest('li[role="option"]'),
        raceName = (raceOption?.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`)?.textContent ?? "").trim()
          || (raceOption?.getAttribute("aria-label") || raceInput.value || "").trim();
      raceOptions.push(raceName || "Unknown")
    }
    rules.push({
      label: "Race / ethnic group",
      required: true,
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: raceEthnicityList,
      $input: raceCheckboxList[0],
      $checkboxs: raceCheckboxList,
      options: raceOptions
    })
  }
  if (educationSection) {
    let educationEntry = educationSection.querySelector("li.VdMCtc")
      || educationSection.querySelector('li[jsname="lVns0"]')
      || (educationSection.querySelector('[jsname="ouDqDb"]') ? educationSection : null);
    if (educationEntry) {
      let educationChildren = await extractEducationEntryRules(
        educationEntry,
        (educationCombobox, educationContainer) => getComboboxLabel(educationCombobox, educationContainer),
        getControlledListbox,
        getListboxOptions,
        eagerSelectOptions
      );
      educationChildren.length > 0
        && rules.push({
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          required: true,
          children: educationChildren
        })
    }
  }
  if (workExperienceSection) {
    let workExperienceRules = getWorkExperienceRules(),
      templateChildren = getWorkExperienceTemplateRules(),
      workChildren = workExperienceRules[0]?.children ?? templateChildren,
      childrenByLabel = new Map;
    templateChildren.forEach(templateChild => childrenByLabel.set(templateChild.label, { ...templateChild })),
      workChildren.forEach(workChild => childrenByLabel.set(workChild.label, workChild)),
      workChildren = templateChildren.map(templateRule => childrenByLabel.get(templateRule.label) ?? templateRule);
    let resolveListbox = targetCombobox => {
        let controlledListbox = getControlledListbox(targetCombobox);
        if (controlledListbox) return controlledListbox;
        let wrapper = targetCombobox.closest('[jsname="wSASue"]'),
          wrapperListbox = wrapper?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
        return wrapperListbox || findListboxByAriaLabel(targetCombobox)
      },
      endMonthRule = workChildren.find(endMonthCandidate => "End Month" === endMonthCandidate.label);
    if (endMonthRule?.$input && (!endMonthRule.options || 0 === endMonthRule.options.length)) {
      let endMonthWrapper = endMonthRule.$input.closest('[jsname="QBGAS"]'),
        endMonthListbox = endMonthWrapper?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      if (endMonthListbox) {
        let endMonthOptions = getListboxOptions(endMonthListbox);
        endMonthOptions.length && (endMonthRule.options = endMonthOptions)
      }
      eagerSelectOptions
        && !endMonthRule.options?.length
        && (endMonthRule.options = await openComboboxAndReadOptions(endMonthRule.$input, resolveListbox, getListboxOptions))
    }
    let startMonthRule = workChildren.find(startMonthCandidate => "Start Month" === startMonthCandidate.label);
    eagerSelectOptions
      && startMonthRule?.$input
      && (!startMonthRule.options || 0 === startMonthRule.options.length)
      && (startMonthRule.options = await openComboboxAndReadOptions(startMonthRule.$input, resolveListbox, getListboxOptions)),
      endMonthRule
        && (!endMonthRule.options || 0 === endMonthRule.options.length)
        && startMonthRule?.options?.length
        && (endMonthRule.options = [...startMonthRule.options]);
    let stateRule = workChildren.find(stateCandidate => "State / province" === stateCandidate.label);
    eagerSelectOptions
      && stateRule?.$input
      && (!stateRule.options || 0 === stateRule.options.length)
      && (stateRule.options = await openComboboxAndReadOptions(stateRule.$input, resolveListbox, getListboxOptions)),
      workChildren.length > 0
        && rules.push({
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Work experience",
          required: true,
          children: workChildren
        })
  }
  let seenKeys = new Set,
    uniqueRules = rules.filter(rule => {
      let scope = rule.scope || "",
        dedupeKey = `${rule.type}:${rule.label.toLowerCase()}:${scope}`;
      return !seenKeys.has(dedupeKey) && (seenKeys.add(dedupeKey), true)
    });
  return uniqueRules
}
function readRuleValue(rule) {
  try {
    let fieldRule = rule;
    if (rule.type === _enums.FIELD_TYPE.TEXT && fieldRule.$input) {
      let input = fieldRule.$input;
      return input?.value ?? ""
    }
    if (rule.type === _enums.FIELD_TYPE.SELECT && fieldRule.$input) {
      let combobox = fieldRule.$input,
        container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement,
        valueDisplay = combobox.querySelector('[jsname="Fb0Bif"]') || container?.querySelector('[jsname="Fb0Bif"]'),
        displayText = normalizeText(valueDisplay?.textContent ?? ""),
        displayLower = displayText.toLowerCase(),
        labelLower = normalizeText(rule.label ?? "").toLowerCase();
      if (!displayText) return "";
      return displayLower === labelLower ? "" : displayText
    }
    if (rule.type === _enums.FIELD_TYPE.RADIOGROUP && fieldRule.$radioParent) {
      let radios = Array.from(fieldRule.$radioParent.querySelectorAll('input[type="radio"]')),
        checkedRadio = radios.find(radio => radio.checked);
      if (!checkedRadio) return "";
      let options = rule.options,
        checkedIndex = radios.indexOf(checkedRadio);
      if (options && checkedIndex >= 0 && checkedIndex < options.length) return options[checkedIndex];
      let radioLabel = getInputLabel(checkedRadio);
      if (radioLabel) return radioLabel;
      return checkedRadio.value ?? ""
    }
    if (rule.type === _enums.FIELD_TYPE.CHECKBOX && fieldRule.$checkboxs?.length) {
      let checkboxOptions = rule.options;
      if (checkboxOptions?.length && "true" !== checkboxOptions[0] && "false" !== checkboxOptions[0]) {
        let selectedOptions = [];
        return fieldRule.$checkboxs.forEach((checkboxNode, index) => {
          let checkbox = checkboxNode,
            optionItem = checkbox.closest('li[role="option"]'),
            isChecked = checkbox.checked
              || "true" === checkbox.getAttribute("aria-checked")
              || optionItem?.getAttribute("aria-selected") === "true";
          isChecked && checkboxOptions[index] && selectedOptions.push(checkboxOptions[index])
        }),
          selectedOptions.join(", ")
      }
      return fieldRule.$checkboxs[0].checked ? "true" : "false"
    }
  } catch {}
  return ""
}
function isStructuredSectionFilled(snapshots, sectionRules) {
  if (0 === snapshots.length || 0 === sectionRules.length) return false;
  let isTruthy = value => {
      let normalized = String(value ?? "").trim().toLowerCase();
      return "true" === normalized || "yes" === normalized || "1" === normalized || "y" === normalized
    },
    hasValue = fieldValue => "" !== String(fieldValue ?? "").trim();
  for (let i = 0; i < sectionRules.length; i++) {
    let sectionRule = sectionRules[i],
      entrySnapshot = snapshots[i] ?? {},
      children = (sectionRule.children ?? []).filter(child => !!child?.label);
    if (0 === children.length) return false;
    let requiredChildren = children.filter(candidateChild => true === candidateChild.required),
      childrenToCheck = requiredChildren.length > 0 ? requiredChildren : children,
      isCurrentJob = isTruthy(entrySnapshot["This is your current job"]);
    for (let childRule of childrenToCheck) {
      let label = childRule.label;
      if (label && (!isCurrentJob || "End Month" !== label && "End Year" !== label)) {
        if ("State" === label || "State / province" === label) {
          if (hasValue(entrySnapshot.State) || hasValue(entrySnapshot["State / province"])) continue;
          return false
        }
        if (!hasValue(entrySnapshot[label])) return false
      }
    }
  }
  return true
}
async function getStructuredEducationSnapshot(eagerSelectOptions = true) {
  let educationRules = await getHigherEducationRules(eagerSelectOptions);
  return educationRules.length
    ? educationRules.map(educationRule => {
      let snapshot = {};
      return educationRule.children?.forEach(child => {
        snapshot[child.label] = readRuleValue(child)
      }),
        snapshot
    })
    : []
}
function getStructuredWorkExperienceSnapshot() {
  let workRules = getWorkExperienceRules();
  return workRules.length
    ? workRules.map(workRule => {
      let snapshot = {};
      return workRule.children?.forEach(child => {
        snapshot[child.label] = readRuleValue(child)
      }),
        snapshot
    })
    : []
}
async function getFormSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules)
    try {
      if (rule.type === _enums.FIELD_TYPE.EMPLOYMENT || rule.type === _enums.FIELD_TYPE.EDUCATION) continue;
      snapshot[rule.label] = readRuleValue(rule)
    } catch (error) {
      snapshot[rule.label] = ""
    }
  return snapshot
}
function hasAdvanceButtonText(button) {
  let text = (button.textContent || "").trim().toLowerCase(),
    ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return !!(text.includes("next")
    || ariaLabel.includes("next")
    || text.includes("continue")
    || ariaLabel.includes("continue")
    || text.includes("submit")
    || ariaLabel.includes("submit"))
}
function isAdvanceRoleButton(element) {
  if ("BUTTON" === element.tagName) return hasAdvanceButtonText(element);
  if ("button" === element.getAttribute("role")) {
    let jsname = (element.getAttribute("jsname") || "").toLowerCase();
    if ("ocpkoe" === jsname || "m2uyvd" === jsname) return true;
    let text = (element.textContent || "").trim().toLowerCase(),
      ariaLabel = (element.getAttribute("aria-label") || "").toLowerCase();
    return text.includes("next")
      || text.includes("continue")
      || ariaLabel.includes("next")
      || ariaLabel.includes("continue")
      || text.includes("submit")
      || ariaLabel.includes("submit")
      || "apply" === text
      || "apply" === ariaLabel
  }
  return false
}
function getCurrentStepIndex() {
  return getGoogleVisibleStepState().idx
}
function findAdvanceButtonInContainer(container) {
  let nextButton = container.querySelector('button[aria-label="Next"]')
    ?? container.querySelector('button[jsname="OCpkoe"]')
    ?? container.querySelector('div[role="button"][jsname="OCpkoe"]')
    ?? Array.from(container.querySelectorAll("button"))
      .find(button => isVisible(button) && "next" === (button.textContent || "").trim().toLowerCase())
    ?? null;
  if (nextButton && isVisible(nextButton)) return nextButton;
  let submitProfileButton = container.querySelector('button[aria-label*="Submit profile"]')
    ?? container.querySelector('div[role="button"][aria-label*="Submit profile"]')
    ?? null;
  if (submitProfileButton && isVisible(submitProfileButton)) return submitProfileButton;
  let applyButton = container.querySelector('button[aria-label="Apply"]')
    ?? container.querySelector('div[role="button"][aria-label="Apply"]')
    ?? null;
  if (applyButton && isVisible(applyButton)) return applyButton;
  let submitButton = container.querySelector('button[jsname="M2UYVd"]')
    ?? container.querySelector('div[role="button"][jsname="M2UYVd"]')
    ?? Array.from(container.querySelectorAll("button"))
      .find(button => {
        if (!isVisible(button) || "gQ2Xie" === button.getAttribute("jsname")) return false;
        let text = (button.textContent || "").toLowerCase(),
          ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
        return text.includes("submit") || ariaLabel.includes("submit") || "apply" === text || "apply" === ariaLabel
      })
    ?? null;
  if (submitButton && isVisible(submitButton)) return submitButton;
  let fallbackSubmitButton = container.querySelector('div[role="button"][aria-label*="Submit"], div[role="button"][aria-label*="submit"]');
  return fallbackSubmitButton && isVisible(fallbackSubmitButton) ? fallbackSubmitButton : null
}
function isInViewport(element) {
  let rect = element.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0
}
function findAdvanceButtonByAriaLabel() {
  let advanceMatchers = [
      label => "next" === label,
      label => label.includes("submit profile") || label.includes("submit profile & continue"),
      label => "apply" === label
    ],
    isExcludedLabel = label => "back" === label
      || "save" === label
      || "cancel" === label
      || label.includes("cancel editing")
      || label.includes("back to careers profile"),
    candidates = [],
    buttons = document.querySelectorAll("button"),
    roleButtons = document.querySelectorAll('div[role="button"]');
  for (let button of [...Array.from(buttons), ...Array.from(roleButtons)]) {
    if (!isVisible(button)) continue;
    let rect = button.getBoundingClientRect();
    if (rect.top >= window.innerHeight || rect.bottom <= 0) continue;
    let ariaLabel = (button.getAttribute("aria-label") || "").trim().toLowerCase();
    if (!ariaLabel || isExcludedLabel(ariaLabel)) continue;
    let isMatch = advanceMatchers.some(matcher => matcher(ariaLabel));
    isMatch && candidates.push(button)
  }
  if (0 === candidates.length) return null;
  candidates.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  let isPreferredLabel = label => "next" === label || label.includes("submit profile") || label.includes("submit profile & continue"),
    preferredCandidates = candidates.filter(candidate => isPreferredLabel((candidate.getAttribute("aria-label") || "").trim().toLowerCase()));
  return preferredCandidates.length > 0 ? preferredCandidates[0] : candidates[0]
}
function findBottomActionBar() {
  let actionBarSelectors = [".Rwgx2d", ".dWXgBe", ".wvIRqb", ".fg78g", ".ltQAf", ".gFnO5d"],
    visibleBars = [];
  for (let selector of actionBarSelectors)
    document.querySelectorAll(selector)
      .forEach(bar => {
        isVisible(bar) && isInViewport(bar) && visibleBars.push(bar)
      });
  return 0 === visibleBars.length
    ? null
    : (visibleBars.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top),
      visibleBars[0])
}
function hasNextButton(container) {
  let nextButton = container.querySelector('button[aria-label="Next"]')
    ?? container.querySelector('button[jsname="OCpkoe"]')
    ?? container.querySelector('div[role="button"][jsname="OCpkoe"]');
  return !!(nextButton && isVisible(nextButton))
}
function findActionBarWithNextButton() {
  let actionBarSelectors = [".Rwgx2d", ".dWXgBe", ".wvIRqb", ".fg78g", ".ltQAf", ".gFnO5d"],
    visibleBars = [];
  for (let selector of actionBarSelectors)
    document.querySelectorAll(selector)
      .forEach(bar => {
        isVisible(bar) && isInViewport(bar) && visibleBars.push(bar)
      });
  if (0 === visibleBars.length) return null;
  visibleBars.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  let barWithNext = visibleBars.find(bar => hasNextButton(bar));
  return barWithNext || visibleBars[0]
}
function isContinueLikeButton(button) {
  let text = (button.textContent || "").toLowerCase(),
    ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return !!(text.includes("continue")
    || ariaLabel.includes("continue")
    || (text.includes("next") || ariaLabel.includes("next")) && !text.includes("submit") && !ariaLabel.includes("submit")
    || (text.includes("submit") || ariaLabel.includes("submit"))
      && (text.includes("continue") || ariaLabel.includes("continue")))
}
function findVisibleAdvanceButton() {
  let buttons = Array.from(document.querySelectorAll("button"))
      .filter(button => isVisible(button) && hasAdvanceButtonText(button) && "gQ2Xie" !== button.getAttribute("jsname")),
    roleButtons = Array.from(document.querySelectorAll('div[role="button"]'))
      .filter(roleButton => isVisible(roleButton)
        && isAdvanceRoleButton(roleButton)
        && "geghkb" !== (roleButton.getAttribute("jsname") || "").toLowerCase()),
    allButtons = [...buttons, ...roleButtons],
    inViewButtons = allButtons.filter(button => {
      let rect = button.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0
    });
  if (0 === inViewButtons.length) return null;
  inViewButtons.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  let preferredButtons = inViewButtons.filter(button => isContinueLikeButton(button));
  return preferredButtons.length > 0 ? preferredButtons[0] : inViewButtons[0]
}
function isReviewAndApplyStep(fingerprint) {
  let lowerFingerprint = fingerprint.toLowerCase();
  return /review\s*&\s*apply|review\s+and\s+apply/.test(lowerFingerprint)
    || lowerFingerprint.includes("review") && lowerFingerprint.includes("apply")
}
function guardApplyButton(button, allowApply) {
  return button && (allowApply || "apply" !== (button.getAttribute("aria-label") || "").trim().toLowerCase()) ? button : null
}
function findStepAdvanceButton() {
  let fingerprint = getCurrentStepFingerprint(),
    isReviewStep = isReviewAndApplyStep(fingerprint),
    ariaLabelButton = findAdvanceButtonByAriaLabel(),
    guardedAriaButton = guardApplyButton(ariaLabelButton, isReviewStep);
  if (guardedAriaButton) return guardedAriaButton;
  let actionBar = isReviewStep ? findBottomActionBar() : findActionBarWithNextButton();
  if (actionBar) {
    let barButton = findAdvanceButtonInContainer(actionBar),
      guardedBarButton = guardApplyButton(barButton, isReviewStep);
    if (guardedBarButton) return guardedBarButton
  }
  let visibleButton = findVisibleAdvanceButton(),
    guardedVisibleButton = guardApplyButton(visibleButton, isReviewStep);
  if (guardedVisibleButton) return guardedVisibleButton;
  let lowerFingerprint = fingerprint.toLowerCase();
  if (!lowerFingerprint.includes("careers profile")) {
    let primaryBars = document.querySelectorAll(".Rwgx2d"),
      secondaryBars = document.querySelectorAll(".dWXgBe");
    for (let bar of [...primaryBars, ...secondaryBars]) {
      if (!isVisible(bar)) continue;
      let containerButton = findAdvanceButtonInContainer(bar),
        guardedContainerButton = guardApplyButton(containerButton, isReviewStep);
      if (guardedContainerButton) return guardedContainerButton
    }
  }
  let submitProfileButtons = Array.from(document.querySelectorAll('button[jsname="M2UYVd"]'))
      .concat(Array.from(document.querySelectorAll("button"))
        .filter(button => (button.getAttribute("aria-label") || "").toLowerCase().includes("submit profile"))),
    visibleSubmitProfileButton = submitProfileButtons.find(button => isVisible(button)),
    guardedSubmitProfileButton = guardApplyButton(visibleSubmitProfileButton ?? null, isReviewStep);
  if (guardedSubmitProfileButton) return guardedSubmitProfileButton;
  let submitContainers = document.querySelectorAll(".wvIRqb");
  for (let submitContainer of submitContainers) {
    let containerSubmitButton = submitContainer.querySelector('button[jsname="M2UYVd"]')
        ?? submitContainer.querySelector('button[aria-label*="Submit profile"]'),
      guardedContainerSubmit = guardApplyButton(
        containerSubmitButton && isVisible(containerSubmitButton) ? containerSubmitButton : null,
        isReviewStep
      );
    if (guardedContainerSubmit) return guardedContainerSubmit
  }
  let visibleButtons = Array.from(document.querySelectorAll("button"))
      .filter(button => isVisible(button) && hasAdvanceButtonText(button) && "gQ2Xie" !== button.getAttribute("jsname")),
    nextButton = visibleButtons.find(button => {
      let text = (button.textContent || "").toLowerCase(),
        ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
      return (text.includes("next") || text.includes("continue") || ariaLabel.includes("next") || ariaLabel.includes("continue"))
        && !text.includes("submit")
        && !ariaLabel.includes("submit")
    }),
    guardedNextButton = guardApplyButton(nextButton ?? null, isReviewStep);
  if (guardedNextButton) return guardedNextButton;
  let submitButton = visibleButtons.find(button => (button.getAttribute("aria-label") || "").toLowerCase().includes("submit")
      || (button.textContent || "").toLowerCase().includes("submit")),
    fallbackButton = submitButton ?? visibleButtons[0] ?? null;
  return guardApplyButton(fallbackButton, isReviewStep)
}
function isAdvanceButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  let advanceButton = findStepAdvanceButton();
  if (advanceButton && (advanceButton === target || advanceButton.contains(target))) return true;
  let closestButton = target.closest?.("button");
  if (closestButton) return "gQ2Xie" !== closestButton.getAttribute("jsname") && hasAdvanceButtonText(closestButton);
  let closestRoleButton = target.closest?.('div[role="button"]');
  return !!closestRoleButton
    && closestRoleButton.getAttribute("jsname")?.toLowerCase() !== "geghkb"
    && isAdvanceRoleButton(closestRoleButton)
}
function getVisibleStepIndex() {
  return getGoogleVisibleStepState().idx
}
function getGoogleStepIndexFromVisibleContent() {
  return getVisibleStepIndex()
}
function getCurrentStepFingerprint(root) {
  let scopeRoot = root ?? document.body,
    sections = scopeRoot.querySelectorAll("div.PukFX");
  for (let section of sections) {
    let sectionHeading = section.querySelector("h2.yEACXb");
    if (!sectionHeading) continue;
    let style = window.getComputedStyle(sectionHeading);
    if ("none" === style.display || "hidden" === style.visibility) continue;
    let rect = sectionHeading.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return (sectionHeading.textContent ?? "").replace(/\s+/g, " ").trim()
  }
  if (scopeRoot.querySelector("div.xBCDBe.kAZple") || scopeRoot.querySelector("div.xBCDBe")) return "EEO";
  let pageHeading = scopeRoot.querySelector("h1") || scopeRoot.querySelector("h2"),
    pageHeadingText = (pageHeading?.textContent ?? "").toLowerCase();
  if (/voluntary|self-identification/.test(pageHeadingText)) return "EEO";
  if (scopeRoot.querySelector("div.C9KZ4d")) return "Consent";
  let{ selectedTab: selectedTab } = getGoogleVisibleStepState(scopeRoot);
  if (selectedTab) {
    let tabAriaLabel = (selectedTab.getAttribute("aria-label") ?? "").trim(),
      tabTitle = tabAriaLabel.replace(/^Step\s*\d+\s*-\s*/i, "").trim();
    if (tabTitle) return tabTitle;
    let tabLabelSpan = selectedTab.querySelector("span.JjWAne"),
      tabLabelText = (tabLabelSpan?.textContent ?? "").replace(/\s+/g, " ").trim();
    if (tabLabelText) return tabLabelText
  }
  return ""
}
async function waitForStepAdvanceButtonEnabled(button, timeoutMs, intervalMs) {
  let isEnabled = targetButton => !targetButton.disabled && "true" !== targetButton.getAttribute("aria-disabled");
  if (isEnabled(button)) return button;
  let deadline = Date.now() + timeoutMs;
  for (; Date.now() < deadline && (await (0, _delay.delay)(intervalMs), button.isConnected);)
    if (isEnabled(button)) return button;
  return null
}
async function waitForStepTransition(previousFingerprint, timeoutMs, intervalMs) {
  await (0, _delay.delay)(800);
  let deadline = Date.now() + timeoutMs;
  for (; Date.now() < deadline;) {
    let fingerprint = getCurrentStepFingerprint();
    if ("" !== fingerprint && fingerprint !== previousFingerprint) return true;
    await (0, _delay.delay)(intervalMs)
  }
  return false
}
function isGoogleFormsPage() {
  return "docs.google.com" === window.location.hostname && window.location.pathname.startsWith("/forms/")
}
async function extractGoogleFormsRules() {
  let rules = [];
  await (0, _delay.delay)(500);
  let questionItems = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n');
  for (let itemNode of questionItems) {
    let item = itemNode;
    if (!isVisible(item)) continue;
    let titleEl = item.querySelector("span.M7eMe"),
      title = normalizeText(titleEl?.textContent || "");
    if (!title) continue;
    let isRequired = !!item.querySelector("span.vnumgf") || null !== item.querySelector('[aria-required="true"]'),
      unsupportedWidget = item.querySelector("div.bj084d");
    if (unsupportedWidget) continue;
    let radioGroup = item.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      let radios = Array.from(radioGroup.querySelectorAll('[role="radio"]')),
        radioOptions = [];
      for (let radio of radios) {
        let radioValue = (radio.getAttribute("aria-label") || radio.getAttribute("data-value") || "").trim();
        radioValue && radioOptions.push(radioValue)
      }
      rules.push({
        label: title,
        required: isRequired,
        type: _enums.FIELD_TYPE.RADIOGROUP,
        $label: titleEl || item,
        $input: radios[0] || radioGroup,
        $radioParent: radioGroup,
        options: radioOptions
      });
      continue
    }
    let checkboxes = Array.from(item.querySelectorAll('[role="checkbox"]'));
    if (checkboxes.length > 0) {
      let checkboxOptions = [];
      for (let checkbox of checkboxes) {
        let checkboxValue = (checkbox.getAttribute("aria-label") || checkbox.getAttribute("data-value") || "").trim();
        checkboxValue && checkboxOptions.push(checkboxValue)
      }
      rules.push({
        label: title,
        required: isRequired,
        type: _enums.FIELD_TYPE.CHECKBOX,
        $label: titleEl || item,
        $input: checkboxes[0],
        $checkboxs: checkboxes,
        options: checkboxOptions
      });
      continue
    }
    let listbox = item.querySelector('[role="listbox"]');
    if (listbox) {
      let optionNodes = Array.from(listbox.querySelectorAll('[role="option"], [data-value]')),
        selectOptions = [];
      for (let optionNode of optionNodes) {
        let optionValue = (optionNode.getAttribute("data-value") || optionNode.textContent || "").trim();
        optionValue && selectOptions.push(optionValue)
      }
      rules.push({
        label: title,
        required: isRequired,
        type: _enums.FIELD_TYPE.SELECT,
        $label: titleEl || item,
        $input: listbox,
        options: selectOptions
      });
      continue
    }
    let textInput = item.querySelector('input[type="text"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"]'),
      textarea = item.querySelector("textarea"),
      inputEl = textInput || textarea;
    if (inputEl) {
      rules.push({
        label: title,
        required: isRequired,
        type: _enums.FIELD_TYPE.TEXT,
        $label: titleEl || item,
        $input: inputEl
      });
      continue
    }
  }
  return rules
}
function getFormsPageFingerprint() {
  let pageHistory = document.querySelector('input[name="pageHistory"]')?.value || "",
    pageTitle = normalizeText(document.querySelector(".HZh16d")?.textContent || "");
  return`${pageHistory}|${pageTitle}`
}
function isFormsAdvanceButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  let button = target.closest('div[role="button"]');
  if (!button) return false;
  let jsname = button.getAttribute("jsname") || "";
  if ("OCpkoe" === jsname || "M2UYVd" === jsname) return true;
  let text = (button.textContent || "").trim().toLowerCase();
  return !!(text.includes("next")
    || text.includes("Next page" /*zh*/)
    || text.includes("submit")
    || text.includes("Submit" /*zh*/))
}
function isFormsSubmitButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  let button = target.closest('div[role="button"]');
  if (!button) return false;
  let jsname = button.getAttribute("jsname") || "";
  if ("M2UYVd" === jsname) return true;
  let text = (button.textContent || "").trim().toLowerCase(),
    ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return text.includes("submit") || text.includes("Submit" /*zh*/) || ariaLabel.includes("submit")
}
async function waitForFormsPageTransition(previousFingerprint, timeoutMs = 6e3, intervalMs = 250) {
  await (0, _delay.delay)(300);
  let deadline = Date.now() + timeoutMs;
  for (; Date.now() < deadline;) {
    let fingerprint = getFormsPageFingerprint();
    if (fingerprint !== previousFingerprint) return true;
    await (0, _delay.delay)(intervalMs)
  }
  return false
}
function getGoogleFormsSnapshot() {
  let snapshot = {},
    questionItems = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n');
  for (let item of questionItems) {
    let titleEl = item.querySelector("span.M7eMe"),
      title = normalizeText(titleEl?.textContent || "");
    if (!title) continue;
    let checkedRadio = item.querySelector('[role="radio"][aria-checked="true"]');
    if (checkedRadio) {
      snapshot[title] = (checkedRadio.getAttribute("aria-label") || checkedRadio.getAttribute("data-value") || "").trim();
      continue
    }
    let checkedBoxes = Array.from(item.querySelectorAll('[role="checkbox"][aria-checked="true"]'));
    if (checkedBoxes.length > 0) {
      snapshot[title] = checkedBoxes.map(checkbox => (checkbox.getAttribute("aria-label") || checkbox.getAttribute("data-value") || "").trim())
        .join(", ");
      continue
    }
    let textInput = item.querySelector('input[type="text"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], textarea');
    if (textInput) {
      snapshot[title] = (textInput.value || "").trim();
      continue
    }
    let selectedOption = item.querySelector('[role="option"][aria-selected="true"]');
    selectedOption
      && (snapshot[title] = (selectedOption.getAttribute("data-value") || selectedOption.textContent || "").trim())
  }
  return snapshot
}
