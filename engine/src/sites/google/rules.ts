// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { getGoogleFieldDescription } from "./answer";
import { LISTBOX_UL_JSNAME, AUTOCOMPLETE_LISTBOX_JSNAME, JSNAME_ATTR, OPTION_LABEL_JSNAME, LISTBOX_WRAPPER_JSNAME, HIGHER_EDUCATION_TITLE, WORK_EXPERIENCE_TITLE, WORK_EXPERIENCE_LIST_SELECTOR, PHONE_INPUT_SELECTOR, ACTION_BAR_SELECTORS } from "../../constants/sites/google";
export { LISTBOX_UL_JSNAME };
export { AUTOCOMPLETE_LISTBOX_JSNAME };
async function waitForGoogleContentReady(timeoutMs = 6000) {
  const startTime = Date.now();
  const hasContent = () => {
    const {
      stepper
    } = getGoogleVisibleStepState();
    return !!(stepper || document.querySelector("div.PukFX h2.yEACXb") || document.querySelector('input[jsname="YPqjbf"], textarea[jsname="YPqjbf"]'));
  };
  while (Date.now() - startTime < timeoutMs) {
    if (hasContent()) return;
    await delay(200);
  }
}
function isVisibleWithAncestors(element) {
  if (!element || !isVisible(element)) return false;
  let currentNode = element;
  while (currentNode) {
    if (currentNode.hasAttribute("hidden") || currentNode.hasAttribute("inert") || currentNode.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(currentNode);
    if (style.display === "none" || style.visibility === "hidden") return false;
    currentNode = currentNode.parentElement;
  }
  return true;
}
function getStepIndexFromTab(selectedTab, tabs) {
  if (!selectedTab) return -1;
  const ariaLabel = (selectedTab.getAttribute("aria-label") ?? "").trim();
  const stepMatch = ariaLabel.match(/^Step\s*(\d+)\b/i);
  if (stepMatch) {
    const stepNumber = Number(stepMatch[1]);
    if (Number.isFinite(stepNumber) && stepNumber > 0) return stepNumber - 1;
  }
  return tabs.indexOf(selectedTab);
}
function getStepTabLabel(tab) {
  if (!tab) return "";
  const ariaLabel = normalizeText(tab.getAttribute("aria-label") || "");
  if (ariaLabel) return ariaLabel;
  const spanText = normalizeText(tab.querySelector("span.JjWAne")?.textContent || "");
  return spanText || normalizeText(tab.textContent || "");
}
export function getGoogleVisibleStepState(root = document) {
  const steppers = Array.from(root.querySelectorAll('div[role="tablist"][aria-label="Application stepper"]')).filter(stepperEl => isVisibleWithAncestors(stepperEl));
  const stepper = steppers.find(candidateStepper => candidateStepper.querySelector('button[role="tab"][aria-selected="true"]')) ?? steppers[0] ?? null;
  const tabs = stepper ? Array.from(stepper.querySelectorAll('button[role="tab"]')) : [];
  const selectedTab = tabs.find(tab => tab.getAttribute("aria-selected") === "true") ?? null;
  return {
    stepper,
    selectedTab,
    tabs,
    idx: getStepIndexFromTab(selectedTab, tabs),
    label: getStepTabLabel(selectedTab)
  };
}
function getVisibleStepLabel(root = document) {
  return getGoogleVisibleStepState(root).label;
}
function getPageStabilitySignature(root) {
  const stepLabel = getVisibleStepLabel(root);
  const fingerprint = normalizeText(getCurrentStepFingerprint(root));
  const sectionHeadings = Array.from(root.querySelectorAll("div.PukFX h2.yEACXb")).map(heading => heading).filter(heading => isVisible(heading)).map(heading => normalizeText(heading.textContent || "")).filter(Boolean);
  const radioGroupCount = Array.from(root.querySelectorAll('[role="radiogroup"]')).map(radioGroup => radioGroup).filter(radioGroup => isVisible(radioGroup)).length;
  const comboboxCount = Array.from(root.querySelectorAll('[role="combobox"]')).map(combobox => combobox).filter(combobox => isVisible(combobox)).length;
  const textInputCount = Array.from(root.querySelectorAll('input[jsname="YPqjbf"], textarea[jsname="YPqjbf"]')).map(input => input).filter(input => isVisible(input)).length;
  const multiSelectCount = Array.from(root.querySelectorAll('ul[role="listbox"][aria-multiselectable="true"], div[role="group"]')).map(group => group).filter(group => isVisible(group)).length;
  const controlCount = radioGroupCount + comboboxCount + textInputCount + multiSelectCount;
  return (fingerprint || stepLabel) && (controlCount !== 0 || sectionHeadings.length !== 0) ? [stepLabel, fingerprint, sectionHeadings.join("|"), controlCount.toString(), radioGroupCount.toString(), comboboxCount.toString(), textInputCount.toString(), multiSelectCount.toString()].join("::") : "";
}
export async function waitForGooglePageClean(timeoutMs = 5000, pollIntervalMs = 200) {
  await waitForGoogleContentReady(Math.min(timeoutMs, 6000));
  const deadline = Date.now() + timeoutMs;
  let lastSignature = "";
  let stableCount = 0;
  while (Date.now() < deadline) {
    const signature = getPageStabilitySignature(document.body);
    if (signature) {
      if (signature === lastSignature) stableCount += 1;else {
        lastSignature = signature;
        stableCount = 1;
      }
      if (stableCount >= 3) {
        await delay(300);
        return;
      }
    } else {
      lastSignature = "";
      stableCount = 0;
    }
    await delay(pollIntervalMs);
  }
  await delay(250);
}
export class GoogleTrackingManager {
  declare inProgress: any;
  declare lastAutofillSnapshotByFingerprint: any;
  declare lastAutofillStructuredByFingerprint: any;
  startOrResumeRun() {
    if (!this.inProgress) {
      this.lastAutofillSnapshotByFingerprint = {};
      this.lastAutofillStructuredByFingerprint = {};
      this.inProgress = true;
    }
  }
  finishRun(isFinished) {
    this.inProgress = !isFinished;
  }
  getFingerprintKey(fingerprint) {
    const trimmedFingerprint = (fingerprint || "").trim();
    return trimmedFingerprint || "default";
  }
  recordAutofillSnapshot(fingerprint, snapshot, structured) {
    const fingerprintKey = this.getFingerprintKey(fingerprint);
    this.lastAutofillSnapshotByFingerprint[fingerprintKey] = {
      ...snapshot
    };
    this.lastAutofillStructuredByFingerprint[fingerprintKey] = structured;
    return fingerprintKey;
  }
  getAutofillSnapshot(fingerprintKey, fallbackKey, defaultSnapshot) {
    return this.lastAutofillSnapshotByFingerprint[fingerprintKey] ?? this.lastAutofillSnapshotByFingerprint[fallbackKey] ?? defaultSnapshot;
  }
  getAutofillStructured(fingerprintKey, fallbackKey, defaultStructured) {
    return this.lastAutofillStructuredByFingerprint[fingerprintKey] ?? this.lastAutofillStructuredByFingerprint[fallbackKey] ?? defaultStructured;
  }
  constructor() {
    this.lastAutofillSnapshotByFingerprint = {};
    this.lastAutofillStructuredByFingerprint = {};
    this.inProgress = false;
  }
}
function getFormRoot() {
  const form = document.querySelector("form");
  return form || document.body;
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
export function isCountryLabel(label) {
  const normalizedLabel = label.toLowerCase().trim();
  return normalizedLabel === "country / region" || normalizedLabel === "country" || normalizedLabel === "country/region";
}
export function getGooglePhoneCountryCodeScope(control) {
  const fieldset = control.closest("fieldset");
  if (fieldset?.querySelector(PHONE_INPUT_SELECTOR)) return fieldset;
  let container = control.closest('[jsname="YzgRqe"]');
  while (container) {
    if (container.querySelector(PHONE_INPUT_SELECTOR)) return container;
    const parent = container.parentElement;
    container = parent ? parent.closest('[jsname="YzgRqe"]') : null;
  }
  return null;
}
export function isGooglePhoneCountryCodeControl(control, label) {
  if (!getGooglePhoneCountryCodeScope(control)) return false;
  const normalizedLabel = normalizeText(label).toLowerCase();
  return normalizedLabel === "country calling code" || !normalizedLabel && normalizeText(control.closest("fieldset")?.textContent || "").toLowerCase().includes("country calling code");
}
function normalizeLowerText(text) {
  return normalizeText(text).toLowerCase();
}
export function isGooglePhoneCountryCodeRule(rule) {
  return normalizeLowerText(rule.label) === "country calling code";
}
export function isGooglePhoneNumberRule(rule) {
  const inputAriaLabel = normalizeLowerText(rule.$input?.getAttribute?.("aria-label") || "");
  return inputAriaLabel === "phone number" || ["phone", "phone number", "primary phone", "primary phone number", "mobile phone number"].includes(normalizeLowerText(rule.label));
}
export function stageGooglePhoneCountryCodeRules(rules, refreshedRules) {
  const countryCodeRules = rules.filter(isGooglePhoneCountryCodeRule);
  if (countryCodeRules.length === 0) return {
    countryCodeRules,
    regularRules: rules,
    phoneRules: [],
    postPhoneRules: rules,
    phoneRulesRebound: true,
    phoneRulesSkipped: 0
  };
  const phoneRules = rules.filter(isGooglePhoneNumberRule);
  const refreshedPhoneRules = refreshedRules.filter(isGooglePhoneNumberRule);
  const isPhoneCountMatch = phoneRules.length === refreshedPhoneRules.length;
  let phoneIndex = 0;
  let skippedCount = 0;
  const regularRules = [];
  for (const rule of rules) if (!isGooglePhoneCountryCodeRule(rule)) {
    if (!isGooglePhoneNumberRule(rule)) {
      regularRules.push(rule);
      continue;
    }
    if (!isPhoneCountMatch) {
      skippedCount += 1;
      continue;
    }
    regularRules.push(refreshedPhoneRules[phoneIndex]);
    phoneIndex += 1;
  }
  return {
    countryCodeRules,
    regularRules,
    phoneRules: regularRules.filter(isGooglePhoneNumberRule),
    postPhoneRules: regularRules.filter(rule => !isGooglePhoneNumberRule(rule)),
    phoneRulesRebound: isPhoneCountMatch,
    phoneRulesSkipped: skippedCount
  };
}
function isCountryCombobox(combobox, container, label) {
  if (!combobox.matches('div[role="combobox"][jsname="oYxtQd"]')) return false;
  if (isCountryLabel(label)) return true;
  const ariaLabel = normalizeText(combobox.getAttribute("aria-label") || "");
  if (isCountryLabel(ariaLabel)) return true;
  const labelledByText = normalizeText(getLabelledByText(combobox));
  if (isCountryLabel(labelledByText)) return true;
  const containerLabel = normalizeText(container.querySelector('[jsname="V67aGc"]')?.textContent || "");
  return !!isCountryLabel(containerLabel);
}
function isVisible(element) {
  if (!element?.isConnected) return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
export function findMainForm() {
  const form = document.querySelector("form");
  return form;
}
function getListboxOptions(listbox) {
  const options = [];
  try {
    listbox.querySelectorAll('li[role="option"]').forEach(optionNode => {
      const option = optionNode;
      const labelEl = option.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`);
      const labelText = labelEl?.textContent?.trim() ?? "";
      const fullText = normalizeText(option.textContent ?? "");
      const dataValue = option.getAttribute("data-value") ?? "";
      const optionText = labelText || fullText;
      if (optionText === "" && (dataValue === "" || dataValue === "0")) options.push("");else if (optionText) options.push(optionText);else if (dataValue) options.push(dataValue);
    });
  } catch {}
  return options;
}
function getControlledListbox(combobox) {
  const listboxId = combobox.getAttribute("aria-controls");
  if (!listboxId) return null;
  const controlledEl = document.getElementById(listboxId);
  if (!controlledEl || controlledEl.getAttribute("role") !== "listbox") return null;
  const listbox = controlledEl;
  const hasOptions = controlledEl.tagName === "UL" && controlledEl.querySelector('li[role="option"]');
  return hasOptions ? listbox : null;
}
function getLabelledByText(element) {
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    const firstId = labelledBy.trim().split(/\s+/)[0];
    const labelEl = firstId ? document.getElementById(firstId) : null;
    if (labelEl?.textContent) return normalizeText(labelEl.textContent);
  }
  return "";
}
function findStateProvinceListbox(combobox) {
  const container = combobox.closest('[jsname="wSASue"]');
  const listboxWrapper = container?.querySelector('div[jsname="xl07Ob"]');
  const listbox = listboxWrapper?.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]') ?? combobox.closest('div[jsname="rT1Nze"]')?.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]') ?? document.querySelector('ul[jsname="rymPhb"][role="listbox"][aria-label="State / province"]');
  return listbox && listbox.querySelector('li[role="option"]') ? listbox : null;
}
function findListboxByAriaLabel(combobox) {
  const label = getLabelledByText(combobox);
  if (!label) return null;
  const wrappers = document.querySelectorAll(`div[jsname="${LISTBOX_WRAPPER_JSNAME}"]`);
  for (const wrapper of wrappers) {
    const listbox = wrapper.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
    if (!listbox) continue;
    const listboxLabel = (listbox.getAttribute("aria-label") ?? "").trim();
    if (listboxLabel !== label) continue;
    const rect = listbox.getBoundingClientRect();
    if (rect.height > 0 && rect.width > 0) return listbox;
  }
  return null;
}
async function openComboboxAndReadOptions(combobox, findListbox, readOptions) {
  let options = [];
  try {
    try {
      combobox.scrollIntoView({
        block: "center",
        inline: "nearest"
      });
    } catch {}
    await delay(50);
    combobox.focus();
    combobox.click();
    await delay(80);
    const listbox = await getTargetOrTimeout(() => findListbox(combobox) || findListboxByAriaLabel(combobox), () => false, 30);
    if (listbox) options = readOptions(listbox);
  } catch {}
  try {
    combobox.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true
    }));
    combobox.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Escape",
      bubbles: true
    }));
    const focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (focusedElement && focusedElement !== combobox) {
      focusedElement.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true
      }));
      focusedElement.dispatchEvent(new KeyboardEvent("keyup", {
        key: "Escape",
        bubbles: true
      }));
    }
    combobox.blur();
  } catch {}
  if (combobox.getAttribute("aria-expanded") === "true") {
    try {
      const rootElement = document.documentElement || document.body;
      rootElement.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true
      }));
      rootElement.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true
      }));
      rootElement.dispatchEvent(new MouseEvent("click", {
        bubbles: true
      }));
    } catch {}
    await delay(40);
    if (combobox.getAttribute("aria-expanded") === "true") {
      try {
        combobox.click();
      } catch {}
      await delay(40);
      try {
        combobox.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        }));
        combobox.dispatchEvent(new KeyboardEvent("keyup", {
          key: "Escape",
          bubbles: true
        }));
        combobox.blur();
      } catch {}
    }
  }
  await delay(80);
  return options;
}
function getInputLabel(input) {
  const ariaLabel = input.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  if (!input.id) return "";
  try {
    const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(input.id) : input.id.replace(/["\\]/g, "\\$&");
    const labelEl = document.querySelector(`label[for="${escapedId}"]`);
    return labelEl?.textContent ? normalizeText(labelEl.textContent) : "";
  } catch {
    return "";
  }
}
function findPrecedingQuestionText(element, maxSiblings = 5) {
  let sibling = element.previousElementSibling;
  for (let i = 0; i < maxSiblings && sibling; i++) {
    const role = sibling.getAttribute("role");
    const tagName = sibling.tagName.toLowerCase();
    if (role === "button" || tagName === "button") {
      sibling = sibling.previousElementSibling;
      continue;
    }
    const text = (sibling.textContent || "").trim();
    if (text.length < 8 || /^\s*\*?\s*required\s*$/i.test(text)) {
      sibling = sibling.previousElementSibling;
      continue;
    }
    const cleanedText = normalizeText(text).replace(/\s*\*+\s*$/, "").replace(/\s*required\s*$/i, "").trim();
    if (cleanedText.length >= 5) return cleanedText;
    sibling = sibling.previousElementSibling;
  }
  return "";
}
function isUninformativeLabel(label) {
  return !!(!label || label.length <= 2 || /^\d+$/.test(label));
}
function hasRequiredFieldMarker(element) {
  let node = element;
  while (node) {
    const previousSibling = node.previousElementSibling;
    if (previousSibling?.querySelector('[aria-label="required field"]') || node.querySelector('[aria-label="required field"]')) return true;
    node = node.parentElement;
  }
  return false;
}
function isComboboxRequired(combobox, container) {
  if (combobox.getAttribute("aria-required") === "true") return true;
  const labelElements = [];
  for (const attrName of ["aria-labelledby", "aria-describedby"]) for (const id of (combobox.getAttribute(attrName) || "").trim().split(/\s+/)) {
    if (!id) continue;
    const referencedEl = document.getElementById(id);
    if (referencedEl) labelElements.push(referencedEl);
  }
  if (container.querySelectorAll('[role="combobox"]').length === 1) {
    const containerLabel = container.querySelector('[jsname="V67aGc"]');
    if (containerLabel) labelElements.push(containerLabel);
  }
  return labelElements.some(labelEl => {
    const markers = [...(labelEl.matches('[aria-label="required field"]') ? [labelEl] : []), ...Array.from(labelEl.querySelectorAll('[aria-label="required field"]'))];
    return markers.some(marker => {
      if (!isVisible(marker)) return false;
      let node = marker;
      while (node) {
        const style = window.getComputedStyle(node);
        if (node.hasAttribute("hidden") || node.hasAttribute("inert") || style.display === "none" || style.visibility === "hidden") return false;
        node = node.parentElement;
      }
      return true;
    });
  });
}
function getComboboxLabel(combobox, container) {
  const labelledBy = combobox.getAttribute("aria-labelledby");
  if (labelledBy) for (const id of labelledBy.trim().split(/\s+/)) {
    const labelEl = document.getElementById(id);
    if (labelEl?.textContent) {
      const text = normalizeText(labelEl.textContent);
      if (text && text !== "required field") return text;
    }
  }
  const containerLabel = container.querySelector('[jsname="V67aGc"]');
  if (containerLabel?.textContent) return normalizeText(containerLabel.textContent);
  const valueDisplay = container.querySelector('[jsname="Fb0Bif"]');
  return valueDisplay?.innerText?.trim() || "";
}
function findCoverLetterSection(root = getFormRoot()) {
  const sections = root.querySelectorAll("div.PukFX");
  for (const section of sections) {
    const heading = section.querySelector("h2.yEACXb");
    const headingText = normalizeText(heading?.textContent || "").toLowerCase();
    if (headingText.includes("cover letter")) return section;
  }
  return null;
}
function findCoverLetterTextarea(root = getFormRoot()) {
  const section = findCoverLetterSection(root);
  return section ? section.querySelector('textarea[jsname="YPqjbf"][aria-label="Cover letter"]') ?? section.querySelector('textarea[jsname="YPqjbf"]') : null;
}
export function getCoverLetterStatus(root = getFormRoot()) {
  const textarea = findCoverLetterTextarea(root) as HTMLTextAreaElement;
  if (!textarea || !isVisible(textarea)) return "";
  const isRequired = textarea.required || textarea.getAttribute("aria-required") === "true" || hasRequiredFieldMarker(textarea);
  return isRequired ? "required" : "optional";
}
export function findHigherEducationSection(root) {
  const sections = root.querySelectorAll("div.PukFX");
  for (const section of sections) {
    const heading = section.querySelector("h2.yEACXb");
    if (heading && normalizeText(heading.textContent || "") === HIGHER_EDUCATION_TITLE) return section;
  }
  return null;
}
export function findWorkExperienceSection(root) {
  const sections = root.querySelectorAll("div.PukFX");
  for (const section of sections) {
    const heading = section.querySelector("h2.yEACXb");
    if (heading && normalizeText(heading.textContent || "") === WORK_EXPERIENCE_TITLE) return section;
  }
  return null;
}
async function extractEducationEntryRules(entry, getLabel, findListbox, readOptions, eagerSelectOptions = true) {
  const children = [];
  const addChild = rule => children.push(rule);
  const schoolInput = entry.querySelector('input[aria-label="School name"]');
  if (schoolInput && isVisible(schoolInput)) {
    const schoolContainer = schoolInput.closest('[jsname="vhZMvf"]') || schoolInput.closest(".Ufn6O") || schoolInput.parentElement;
    addChild({
      label: "School name",
      required: true,
      type: FIELD_TYPE.TEXT,
      $label: schoolContainer || schoolInput,
      $input: schoolInput
    });
  }
  const resolveListbox = combobox => {
    const controlledListbox = findListbox(combobox);
    if (controlledListbox) return controlledListbox;
    const container = combobox.closest('[jsname="wSASue"]');
    const containerListbox = container?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
    return containerListbox || findListboxByAriaLabel(combobox);
  };
  const degreeCombobox = entry.querySelector('[jsname="sFKGad"] [jsname="oYxtQd"]');
  if (degreeCombobox && isVisible(degreeCombobox)) {
    const degreeContainer = degreeCombobox.closest('[jsname="wSASue"]') || degreeCombobox.parentElement;
    const degreeListbox = resolveListbox(degreeCombobox);
    let degreeOptions = degreeListbox ? readOptions(degreeListbox) : [];
    if (eagerSelectOptions && degreeOptions.length === 0) degreeOptions = await openComboboxAndReadOptions(degreeCombobox, resolveListbox, readOptions);
    addChild({
      label: "Degree",
      required: true,
      type: FIELD_TYPE.SELECT,
      $label: degreeContainer || degreeCombobox,
      $input: degreeCombobox,
      options: degreeOptions
    });
  }
  const degreeStatusCombobox = entry.querySelector('[jsname="LrfOX"] [jsname="oYxtQd"]');
  if (degreeStatusCombobox && isVisible(degreeStatusCombobox)) {
    const statusContainer = degreeStatusCombobox.closest('[jsname="wSASue"]') || degreeStatusCombobox.parentElement;
    const statusListbox = resolveListbox(degreeStatusCombobox);
    let statusOptions = statusListbox ? readOptions(statusListbox) : [];
    if (eagerSelectOptions && statusOptions.length === 0) statusOptions = await openComboboxAndReadOptions(degreeStatusCombobox, resolveListbox, readOptions);
    addChild({
      label: "Degree Status",
      required: true,
      type: FIELD_TYPE.SELECT,
      $label: statusContainer || degreeStatusCombobox,
      $input: degreeStatusCombobox,
      options: statusOptions
    });
  }
  const majorInput = entry.querySelector('input[aria-label="Major / area of study"]');
  if (majorInput && isVisible(majorInput)) {
    const majorContainer = majorInput.closest('[jsname="vhZMvf"]') || majorInput.closest(".Ufn6O") || majorInput.parentElement;
    addChild({
      label: "Major / area of study",
      required: true,
      type: FIELD_TYPE.TEXT,
      $label: majorContainer || majorInput,
      $input: majorInput
    });
  }
  const countryCombobox = Array.from(entry.querySelectorAll('div[role="combobox"][jsname="oYxtQd"]')).find(candidate => {
    const candidateContainer = candidate.closest('[jsname="wSASue"]') || candidate.parentElement || entry;
    const candidateLabel = normalizeText(getLabel(candidate, candidateContainer));
    return isCountryCombobox(candidate, candidateContainer, candidateLabel);
  }) || null;
  const countryControl = countryCombobox || entry.querySelector('[jsname="HK7Vfc"] [jsname="oYxtQd"]');
  if (countryControl && isVisible(countryControl)) {
    const countryContainer = countryControl.closest('[jsname="wSASue"]') || countryControl.parentElement;
    addChild({
      label: "Country / Region",
      required: false,
      type: FIELD_TYPE.SELECT,
      $label: countryContainer || countryControl,
      $input: countryControl,
      options: []
    });
  }
  return children;
}
export async function getHigherEducationRules(eagerSelectOptions = true) {
  const formRoot = getFormRoot();
  const section = findHigherEducationSection(formRoot);
  if (!section) return [];
  const entries = Array.from(section.querySelectorAll("li.VdMCtc")).length ? Array.from(section.querySelectorAll("li.VdMCtc")) : section.querySelector('[jsname="ouDqDb"]') ? [section] : [];
  if (entries.length === 0) return [];
  const rules = [];
  const getLabel = (combobox, container) => getComboboxLabel(combobox, container);
  for (const entry of entries) {
    const children = await extractEducationEntryRules(entry, getLabel, getControlledListbox, getListboxOptions, eagerSelectOptions);
    if (children.length > 0) {
      const firstChild = children[0];
      rules.push({
        type: FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children,
        $input: firstChild?.$input
      });
    }
  }
  return rules;
}
function extractWorkExperienceEntryRules(entry, getLabel, findListbox, readOptions) {
  const children = [];
  const addChild = rule => children.push(rule);
  const employerInput = entry.querySelector('input[aria-label="Employer name"]');
  if (employerInput) {
    const employerContainer = employerInput.closest(".rbgmcb") || employerInput.parentElement;
    addChild({
      label: "Employer name",
      required: true,
      type: FIELD_TYPE.TEXT,
      $label: employerContainer || employerInput,
      $input: employerInput
    });
  }
  const jobTitleInput = entry.querySelector('input[aria-label="Job title"]');
  if (jobTitleInput) {
    const jobTitleContainer = jobTitleInput.closest(".rbgmcb") || jobTitleInput.parentElement;
    addChild({
      label: "Job title",
      required: true,
      type: FIELD_TYPE.TEXT,
      $label: jobTitleContainer || jobTitleInput,
      $input: jobTitleInput
    });
  }
  const comboboxes = Array.from(entry.querySelectorAll('div[role="combobox"][jsname="oYxtQd"], [role="combobox"]'));
  const labeledMonthComboboxes = comboboxes.filter(combobox => {
    const container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    return normalizeText(getLabel(combobox, container)) === "Month";
  });
  let monthComboboxes = [...labeledMonthComboboxes];
  if (monthComboboxes.length < 2) {
    const extraMonthComboboxes = [];
    const monthValueNodes = Array.from(entry.querySelectorAll('[jsname="nXb2Qb"] .VfPpkd-uusGie-fmcmS'));
    for (const monthValueNode of monthValueNodes) {
      const monthCombobox = monthValueNode.closest('[role="combobox"]');
      if (monthCombobox) extraMonthComboboxes.push(monthCombobox);
    }
    const selectedMonthOptions = Array.from(document.querySelectorAll('[aria-label="Month"] [aria-selected="true"] .VfPpkd-StrnGf-rymPhb-b9t22c'));
    for (const selectedOption of selectedMonthOptions) {
      const listbox = selectedOption.closest('[role="listbox"]');
      const listboxId = listbox?.id?.trim();
      if (listboxId) try {
        const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(listboxId) : listboxId;
        const controllingCombobox = entry.querySelector(`[role="combobox"][aria-controls="${escapedId}"]`);
        if (controllingCombobox) extraMonthComboboxes.push(controllingCombobox);
      } catch {
        const fallbackCombobox = entry.querySelector(`[role="combobox"][aria-controls="${listboxId}"]`);
        if (fallbackCombobox) extraMonthComboboxes.push(fallbackCombobox);
      }
    }
    if (extraMonthComboboxes.length > 0) {
      const uniqueComboboxes = new Set(monthComboboxes);
      for (const extraCombobox of extraMonthComboboxes) uniqueComboboxes.add(extraCombobox);
      monthComboboxes = Array.from(uniqueComboboxes).sort((first, second) => {
        const position = first.compareDocumentPosition(second);
        return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0;
      });
    }
  }
  const listboxes = Array.from(entry.querySelectorAll(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`));
  const startMonthCombobox = monthComboboxes[0];
  if (startMonthCombobox) {
    const startMonthListbox = findListbox(startMonthCombobox) || listboxes[0] || findListboxByAriaLabel(startMonthCombobox);
    const startMonthOptions = startMonthListbox ? readOptions(startMonthListbox) : [];
    const startMonthContainer = startMonthCombobox.closest('[jsname="wSASue"]') || startMonthCombobox.parentElement;
    addChild({
      label: "Start Month",
      required: true,
      type: FIELD_TYPE.SELECT,
      $label: startMonthContainer || startMonthCombobox,
      $input: startMonthCombobox,
      options: startMonthOptions
    });
  }
  const labeledYearInputs = Array.from(entry.querySelectorAll('input[type="number"][aria-label="Year"]'));
  const yearInputs = [...labeledYearInputs];
  if (yearInputs.length < 2) {
    const yearCandidates = Array.from(entry.querySelectorAll('[jsname="s08b9"] input[jsname="YPqjbf"]'));
    for (const yearCandidate of yearCandidates) {
      if (yearInputs.includes(yearCandidate)) continue;
      const ariaLabel = (yearCandidate.getAttribute("aria-label") || "").toLowerCase();
      if (yearCandidate.type === "number" || ariaLabel.includes("year")) yearInputs.push(yearCandidate);
    }
  }
  const startYearInput = yearInputs[0];
  if (startYearInput) {
    const startYearContainer = startYearInput.closest(".rbgmcb") || startYearInput.closest('[jsname="wSASue"]') || startYearInput.parentElement;
    addChild({
      label: "Start Year",
      required: true,
      type: FIELD_TYPE.TEXT,
      $label: startYearContainer || startYearInput,
      $input: startYearInput
    });
  }
  const currentJobContainer = entry.querySelector('div[jsname="Q4XxXe"]');
  const currentJobCheckbox = currentJobContainer?.querySelector('input[type="checkbox"]') || entry.querySelector('input[type="checkbox"][value="This is your current job"]');
  if (currentJobCheckbox) {
    const currentJobLabel = currentJobCheckbox.closest("label") || currentJobCheckbox.parentElement;
    addChild({
      label: "This is your current job",
      required: false,
      type: FIELD_TYPE.CHECKBOX,
      $label: currentJobLabel || currentJobCheckbox,
      $input: currentJobCheckbox,
      $checkboxs: [currentJobCheckbox],
      options: ["true", "false"]
    });
  }
  const endMonthCombobox = monthComboboxes[1];
  if (endMonthCombobox) {
    const endMonthListbox = findListbox(endMonthCombobox) || listboxes[1] || entry.querySelector('[jsname="QBGAS"] ul[jsname="rymPhb"]') || findListboxByAriaLabel(endMonthCombobox);
    const endMonthOptions = endMonthListbox ? readOptions(endMonthListbox) : [];
    const endMonthContainer = endMonthCombobox.closest('[jsname="wSASue"]') || endMonthCombobox.parentElement;
    addChild({
      label: "End Month",
      required: false,
      type: FIELD_TYPE.SELECT,
      $label: endMonthContainer || endMonthCombobox,
      $input: endMonthCombobox,
      options: endMonthOptions
    });
  }
  const endYearInput = yearInputs[1];
  if (endYearInput) {
    const endYearContainer = endYearInput.closest(".rbgmcb") || endYearInput.closest('[jsname="kjzUhc"]') || endYearInput.parentElement;
    addChild({
      label: "End Year",
      required: false,
      type: FIELD_TYPE.TEXT,
      $label: endYearContainer || endYearInput,
      $input: endYearInput
    });
  }
  const countryCombobox = comboboxes.find(combobox => {
    const container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement || entry;
    const label = normalizeText(getLabel(combobox, container));
    return isCountryCombobox(combobox, container, label);
  }) || entry.querySelector('[role="combobox"][aria-label="Country / Region"]') || comboboxes.find(combobox => {
    const container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    return normalizeText(getLabel(combobox, container)) === "Country / Region";
  });
  if (countryCombobox) {
    const countryContainer = countryCombobox.closest('[jsname="wSASue"]') || countryCombobox.parentElement;
    addChild({
      label: "Country / Region",
      required: false,
      type: FIELD_TYPE.SELECT,
      $label: countryContainer || countryCombobox,
      $input: countryCombobox,
      options: []
    });
  }
  const cityInput = entry.querySelector('input[aria-label="City"]');
  if (cityInput) {
    const cityContainer = cityInput.closest(".rbgmcb") || cityInput.parentElement;
    addChild({
      label: "City",
      required: false,
      type: FIELD_TYPE.TEXT,
      $label: cityContainer || cityInput,
      $input: cityInput
    });
  }
  const stateInput = entry.querySelector('input[aria-label="State"]');
  const stateCombobox = comboboxes.find(combobox => {
    if (combobox === startMonthCombobox || combobox === endMonthCombobox || combobox === countryCombobox) return false;
    const container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    const label = normalizeText(getLabel(combobox, container));
    return label === "State / province" || label === "State";
  });
  if (stateCombobox && isVisible(stateCombobox)) {
    const stateContainer = stateCombobox.closest('[jsname="wSASue"]') || stateCombobox.parentElement;
    const stateListbox = findListbox(stateCombobox) || findStateProvinceListbox(stateCombobox);
    const stateOptions = stateListbox ? readOptions(stateListbox) : [];
    addChild({
      label: "State / province",
      required: false,
      type: FIELD_TYPE.SELECT,
      $label: stateContainer || stateCombobox,
      $input: stateCombobox,
      options: stateOptions
    });
  } else if (stateInput && isVisible(stateInput)) {
    const stateInputContainer = stateInput.closest(".rbgmcb") || stateInput.parentElement;
    addChild({
      label: "State",
      required: false,
      type: FIELD_TYPE.TEXT,
      $label: stateInputContainer || stateInput,
      $input: stateInput
    });
  }
  return children;
}
function getWorkExperienceTemplateRules() {
  return [{
    label: "Employer name",
    required: true,
    type: FIELD_TYPE.TEXT
  }, {
    label: "Job title",
    required: true,
    type: FIELD_TYPE.TEXT
  }, {
    label: "Start Month",
    required: true,
    type: FIELD_TYPE.SELECT,
    options: []
  }, {
    label: "Start Year",
    required: true,
    type: FIELD_TYPE.TEXT
  }, {
    label: "This is your current job",
    required: false,
    type: FIELD_TYPE.CHECKBOX,
    options: ["true", "false"]
  }, {
    label: "End Month",
    required: false,
    type: FIELD_TYPE.SELECT,
    options: []
  }, {
    label: "End Year",
    required: false,
    type: FIELD_TYPE.TEXT
  }, {
    label: "Country / Region",
    required: false,
    type: FIELD_TYPE.SELECT,
    options: []
  }, {
    label: "City",
    required: false,
    type: FIELD_TYPE.TEXT
  }, {
    label: "State",
    required: false,
    type: FIELD_TYPE.TEXT
  }];
}
function getWorkExperienceEntries(section) {
  try {
    const entryList = section.querySelector(WORK_EXPERIENCE_LIST_SELECTOR);
    if (entryList) {
      const entries = Array.from(entryList.querySelectorAll(":scope > li"));
      if (entries.length > 0) return entries;
    }
  } catch {}
  const classEntries = Array.from(section.querySelectorAll("li.SQdjAf"));
  return classEntries.length > 0 ? classEntries : Array.from(section.querySelectorAll('li[jsname="xb1Cqe"]'));
}
export function getWorkExperienceRules() {
  const formRoot = getFormRoot();
  const section = findWorkExperienceSection(formRoot);
  if (!section) return [];
  const entries = getWorkExperienceEntries(section);
  if (entries.length === 0) return [];
  const rules = [];
  const getLabel = (combobox, container) => getComboboxLabel(combobox, container);
  for (const entry of entries) {
    const children = extractWorkExperienceEntryRules(entry, getLabel, getControlledListbox, getListboxOptions);
    if (children.length > 0) {
      const firstChild = children[0];
      rules.push({
        type: FIELD_TYPE.EMPLOYMENT,
        label: "Work experience",
        required: true,
        children,
        $input: firstChild?.$input
      });
    }
  }
  return rules;
}
function addTextInputRule(input, rules) {
  const label = getInputLabel(input);
  if (!label) return;
  const container = input.closest('[jsname="vhZMvf"]') || input.closest(".Ufn6O") || input.parentElement;
  const isRequired = input.hasAttribute("required") || input.getAttribute("aria-required") === "true";
  const description = getGoogleFieldDescription(label);
  rules.push({
    label,
    required: !!isRequired,
    type: FIELD_TYPE.TEXT,
    $label: container || input,
    $input: input,
    ...(description ? {
      description
    } : {})
  });
}
export async function extractRules(options: Record<string, any> = {}) {
  const eagerSelectOptions = options.eagerSelectOptions !== false;
  const silentLog = options.silentLog === true;
  await waitForGoogleContentReady();
  const formRoot = getFormRoot();
  const rules = [];
  const educationSection = findHigherEducationSection(formRoot);
  const workExperienceSection = findWorkExperienceSection(formRoot);
  const radioGroups = formRoot.querySelectorAll('[role="radiogroup"]');
  for (const radioGroupNode of radioGroups) {
    const radioGroup = radioGroupNode;
    if (!isVisible(radioGroup)) continue;
    const jsdata = radioGroup.getAttribute("jsdata");
    const groupAriaLabel = radioGroup.getAttribute("aria-label") || "";
    let questionLabel = normalizeText(jsdata || groupAriaLabel);
    if (!questionLabel && radioGroup.closest(".c62Bcc")) {
      const previousLabelEl = radioGroup.previousElementSibling;
      if (previousLabelEl?.classList.contains("DXNg3e")) questionLabel = normalizeText(previousLabelEl.textContent || "");
    }
    if (!questionLabel && radioGroup.closest('[jsname="GZu8wc"]')) {
      const previousHeadingEl = radioGroup.previousElementSibling;
      if (previousHeadingEl?.classList.contains("fqPzXd")) questionLabel = normalizeText(previousHeadingEl.textContent || "");
    }
    if (radioGroup.closest('[jsname="okRaaf"]') && (groupAriaLabel || "").toLowerCase().includes("alphabet")) questionLabel = "Have you worked at Alphabet before?";
    const normalizedAriaLabel = groupAriaLabel.trim().toLowerCase();
    if (normalizedAriaLabel === "gender radio input") questionLabel = "Gender";else if (normalizedAriaLabel === "veteran status radio input") questionLabel = "Veteran status";else if (normalizedAriaLabel === "disability radio input") questionLabel = "Disability";
    if (isUninformativeLabel(questionLabel)) {
      const precedingText = findPrecedingQuestionText(radioGroup);
      if (precedingText) questionLabel = precedingText;
    }
    if (!questionLabel) continue;
    const radios = radioGroup.querySelectorAll('input[type="radio"]');
    if (radios.length === 0) continue;
    const radioOptions = [];
    const radioInputs = [];
    radios.forEach(radioNode => {
      const radio = radioNode as HTMLInputElement;
      if (!isVisible(radio)) return;
      const radioValue = radio.value?.trim();
      const radioLabel = getInputLabel(radio);
      const optionText = radioLabel || radioValue || "";
      if (optionText) radioOptions.push(optionText);
      radioInputs.push(radio);
    });
    if (radioOptions.length === 0) continue;
    const isRadioRequired = radioGroup.getAttribute("aria-required") === "true";
    rules.push({
      label: questionLabel,
      required: isRadioRequired,
      type: FIELD_TYPE.RADIOGROUP,
      $label: radioGroup,
      $input: radioInputs[0],
      $radioParent: radioGroup,
      options: radioOptions
    });
  }
  const comboboxes = Array.from(formRoot.querySelectorAll<HTMLElement>('div[role="combobox"][jsname="oYxtQd"], [role="combobox"]'));
  for (let i = 0; i < comboboxes.length; i++) {
    const combobox = comboboxes[i];
    if (!isVisible(combobox) || educationSection && educationSection.contains(combobox) || workExperienceSection && workExperienceSection.contains(combobox)) continue;
    if (combobox.tagName === "INPUT" && combobox.getAttribute("aria-autocomplete") === "list") {
      const inputAriaLabel = (combobox.getAttribute("aria-label") ?? "").trim().toLowerCase();
      if (inputAriaLabel !== "state / province" && inputAriaLabel !== "state") {
        addTextInputRule(combobox, rules);
        continue;
      }
    }
    const comboboxContainer = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    if (!comboboxContainer) continue;
    let comboboxLabel = getComboboxLabel(combobox, comboboxContainer);
    if (combobox.closest('[jsname="hcMhFd"]')) comboboxLabel = "Preferred Location";
    const isCountry = isCountryCombobox(combobox, comboboxContainer, comboboxLabel);
    if (isCountryLabel(comboboxLabel) || isCountry) {
      const isCountryRequired = isComboboxRequired(combobox, comboboxContainer);
      const countryRule: Record<string, any> = {
        label: isCountryLabel(comboboxLabel) ? comboboxLabel : "Country / Region",
        required: !!isCountryRequired,
        type: FIELD_TYPE.SELECT,
        $label: comboboxContainer,
        $input: combobox,
        options: []
      };
      countryRule.scope = `country:${i}`;
      rules.push(countryRule);
      continue;
    }
    const ariaControls = combobox.getAttribute("aria-controls");
    let listbox = getControlledListbox(combobox);
    let selectOptions = listbox ? getListboxOptions(listbox) : [];
    if (selectOptions.length === 0) {
      const parentContainer = comboboxContainer.parentElement;
      const siblingListbox = parentContainer?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      if (siblingListbox) selectOptions = getListboxOptions(siblingListbox);
    }
    if ((!listbox || selectOptions.length === 0) && (comboboxLabel === "State / province" || normalizeText(comboboxLabel || "") === "state / province")) {
      const stateListbox = findStateProvinceListbox(combobox);
      if (stateListbox) selectOptions = getListboxOptions(listbox = stateListbox);
    }
    if (eagerSelectOptions && selectOptions.length === 0 && ariaControls) {
      try {
        combobox.focus();
        combobox.click();
        const isStateField = comboboxLabel === "State / province" || normalizeText(comboboxLabel || "") === "state / province";
        if (listbox = await getTargetOrTimeout(() => getControlledListbox(combobox) || (isStateField ? findStateProvinceListbox(combobox) : null), () => false, 25)) selectOptions = getListboxOptions(listbox);
      } catch {}
      try {
        combobox.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        }));
        combobox.dispatchEvent(new KeyboardEvent("keyup", {
          key: "Escape",
          bubbles: true
        }));
        const focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (focusedElement && focusedElement !== combobox) {
          focusedElement.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true
          }));
          focusedElement.dispatchEvent(new KeyboardEvent("keyup", {
            key: "Escape",
            bubbles: true
          }));
        }
        combobox.blur();
      } catch {}
      if (combobox.getAttribute("aria-expanded") === "true") {
        try {
          const rootElement = document.documentElement || document.body;
          rootElement.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true
          }));
          rootElement.dispatchEvent(new MouseEvent("mouseup", {
            bubbles: true
          }));
          rootElement.dispatchEvent(new MouseEvent("click", {
            bubbles: true
          }));
        } catch {}
        await delay(40);
        if (combobox.getAttribute("aria-expanded") === "true") {
          try {
            combobox.click();
          } catch {}
          await delay(40);
          try {
            combobox.dispatchEvent(new KeyboardEvent("keydown", {
              key: "Escape",
              bubbles: true
            }));
            combobox.dispatchEvent(new KeyboardEvent("keyup", {
              key: "Escape",
              bubbles: true
            }));
            combobox.blur();
          } catch {}
        }
      }
      await delay(80);
    }
    const isSelectRequired = isComboboxRequired(combobox, comboboxContainer);
    const selectDescription = getGoogleFieldDescription(comboboxLabel || "Combobox");
    rules.push({
      label: comboboxLabel || "Combobox",
      required: !!isSelectRequired,
      type: FIELD_TYPE.SELECT,
      $label: comboboxContainer,
      $input: combobox,
      options: selectOptions,
      ...(selectDescription ? {
        description: selectDescription
      } : {})
    });
  }
  const textInputs = formRoot.querySelectorAll('input[jsname="YPqjbf"]:not([type="radio"]):not([type="checkbox"]), textarea[jsname="YPqjbf"]');
  for (const inputNode of textInputs) {
    const input = inputNode;
    if (!isVisible(input) || educationSection && educationSection.contains(input) || workExperienceSection && workExperienceSection.contains(input)) continue;
    const inputLabel = getInputLabel(input);
    if (!inputLabel) continue;
    const inputContainer = input.closest('[jsname="vhZMvf"]') || input.closest(".Ufn6O") || input.parentElement;
    const isInputRequired = input.hasAttribute("required") || input.getAttribute("aria-required") === "true";
    const inputDescription = getGoogleFieldDescription(inputLabel);
    rules.push({
      label: inputLabel,
      required: !!isInputRequired,
      type: FIELD_TYPE.TEXT,
      $label: inputContainer || input,
      $input: input,
      ...(inputDescription ? {
        description: inputDescription
      } : {})
    });
  }
  const checkboxes = formRoot.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]');
  const additionalLocationsList = formRoot.querySelector('ul[jsname="qQ26Uc"][aria-multiselectable="true"]') || document.querySelector('ul[jsname="qQ26Uc"][aria-multiselectable="true"]');
  const raceEthnicityList = formRoot.querySelector('ul[jsname="zjZ4Tc"][aria-multiselectable="true"]') || document.querySelector('ul[jsname="zjZ4Tc"][aria-multiselectable="true"]');
  const locationCheckboxes = new Set();
  const raceCheckboxes = new Set();
  const groupedCheckboxes = new Set();
  const checkboxGroups = new Map();
  for (const checkboxNode of Array.from(checkboxes)) {
    const checkbox = checkboxNode;
    if (!isVisible(checkbox)) continue;
    const fullLabel = getInputLabel(checkbox);
    if (!fullLabel || !fullLabel.includes(" for question:")) continue;
    const separatorIndex = fullLabel.indexOf(" for question:");
    const optionLabel = fullLabel.slice(0, separatorIndex).trim();
    const questionText = normalizeText(fullLabel.slice(separatorIndex + 14));
    const hasRequiredSuffix = /\s*required\.?\s*$/i.test(questionText);
    const question = questionText.replace(/\s*required\.?\s*$/i, "").trim();
    if (!question || !optionLabel) continue;
    const existingGroup = checkboxGroups.get(question);
    if (existingGroup) {
      if (!existingGroup.options.includes(optionLabel)) existingGroup.options.push(optionLabel);
      existingGroup.inputs.push(checkbox);
      if (hasRequiredSuffix) existingGroup.requiredFromLabel = true;
    } else checkboxGroups.set(question, {
      options: [optionLabel],
      inputs: [checkbox],
      requiredFromLabel: hasRequiredSuffix || undefined
    });
    groupedCheckboxes.add(checkbox);
  }
  for (const [groupLabel, {
    options: groupOptions,
    inputs: groupInputs,
    requiredFromLabel
  }] of checkboxGroups) {
    if (groupInputs.length === 0) continue;
    const isGroupRequired = groupInputs.some(groupInput => groupInput.getAttribute("aria-required") === "true") || !!requiredFromLabel || hasRequiredFieldMarker(groupInputs[0]);
    rules.push({
      label: groupLabel,
      required: isGroupRequired,
      type: FIELD_TYPE.CHECKBOX,
      $label: groupInputs[0].closest("label") || groupInputs[0].parentElement,
      $input: groupInputs[0],
      $checkboxs: groupInputs,
      options: groupOptions
    });
  }
  for (const checkboxEl of checkboxes) {
    const checkboxInput = checkboxEl as HTMLInputElement;
    if (!isVisible(checkboxInput) || educationSection && educationSection.contains(checkboxInput) || workExperienceSection && workExperienceSection.contains(checkboxInput)) continue;
    if (additionalLocationsList?.contains(checkboxInput)) {
      locationCheckboxes.add(checkboxInput);
      continue;
    }
    if (raceEthnicityList?.contains(checkboxInput)) {
      raceCheckboxes.add(checkboxInput);
      continue;
    }
    if (groupedCheckboxes.has(checkboxInput)) continue;
    const section = checkboxInput.closest("div.PukFX");
    if (section) {
      const sectionHeading = section.querySelector("h2.yEACXb");
      if (sectionHeading && /r[e\u00e9]sum[e\u00e9]/i.test(normalizeText(sectionHeading.textContent || ""))) {
        const checkboxValue = (checkboxInput.value ?? "").trim().toLowerCase();
        const checkboxLabelLower = (getInputLabel(checkboxInput) ?? "").toLowerCase();
        if (checkboxValue === "autofill" || checkboxLabelLower.includes("fill out your application") || checkboxLabelLower.includes("résumé information")) continue;
      }
    }
    let checkboxLabel = getInputLabel(checkboxInput);
    if (!checkboxLabel) continue;
    const forLabelText = checkboxInput.id ? normalizeText(document.querySelector(`label[for="${typeof CSS !== "undefined" && CSS.escape ? CSS.escape(checkboxInput.id) : checkboxInput.id.replace(/["\\]/g, "\\$&")}"]`)?.textContent ?? "") : "";
    const combinedLabel = (checkboxLabel + " " + forLabelText).trim() || checkboxLabel;
    if (checkboxInput.closest("div.C9KZ4d")) {
      const consentText = combinedLabel.toLowerCase();
      if (consentText.includes("privacy") || consentText.includes("consent") || consentText.includes("applicant and candidate")) checkboxLabel = "Privacy policy consent";
    }
    if ((combinedLabel || "").toLowerCase().includes("consent") && ((combinedLabel || "").toLowerCase().includes("self-identification") || (combinedLabel || "").toLowerCase().includes("voluntary"))) checkboxLabel = "Consent terms";
    const lowerCombinedLabel = (combinedLabel || "").toLowerCase();
    const isConsentRequired = lowerCombinedLabel.includes("privacy") && lowerCombinedLabel.includes("consent") || lowerCombinedLabel.includes("applicant and candidate privacy") || lowerCombinedLabel.includes("hereby certify") && lowerCombinedLabel.includes("true and accurate") || lowerCombinedLabel.includes("consent") && (lowerCombinedLabel.includes("self-identification") || lowerCombinedLabel.includes("voluntary"));
    const checkboxContainer = checkboxInput.closest("label") || checkboxInput.parentElement;
    rules.push({
      label: checkboxLabel,
      required: isConsentRequired || hasRequiredFieldMarker(checkboxInput),
      type: FIELD_TYPE.CHECKBOX,
      $label: checkboxContainer || checkboxInput,
      $input: checkboxInput,
      $checkboxs: [checkboxInput],
      options: ["true", "false"]
    });
  }
  if (additionalLocationsList && (silentLog || locationCheckboxes.size === 0)) {
    const locationInputs = additionalLocationsList.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]');
    for (const locationNode of locationInputs) {
      const locationCheckbox = locationNode;
      if (silentLog || isVisible(locationCheckbox)) locationCheckboxes.add(locationCheckbox);
    }
  }
  if (raceEthnicityList && raceCheckboxes.size === 0) {
    const raceInputs = raceEthnicityList.querySelectorAll('input[type="checkbox"][jsname="YPqjbf"]');
    for (const raceNode of raceInputs) {
      const raceCheckbox = raceNode;
      if (isVisible(raceCheckbox)) raceCheckboxes.add(raceCheckbox);
    }
  }
  if (additionalLocationsList && locationCheckboxes.size > 0) {
    const locationCheckboxList = Array.from(locationCheckboxes);
    const locationOptions = [];
    for (const locationInput of locationCheckboxList) {
      const locationOption = locationInput.closest('li[role="option"]');
      const locationName = (locationOption?.getAttribute("data-display-name") || locationInput.value || "").trim() || (locationOption?.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`)?.textContent ?? "").trim();
      locationOptions.push(locationName || "Unknown");
    }
    rules.push({
      label: "Additional location(s)",
      required: false,
      type: FIELD_TYPE.CHECKBOX,
      $label: additionalLocationsList,
      $input: locationCheckboxList[0],
      $checkboxs: locationCheckboxList,
      options: locationOptions
    });
  }
  if (raceEthnicityList && raceCheckboxes.size > 0) {
    const raceCheckboxList = Array.from(raceCheckboxes);
    const raceOptions = [];
    for (const raceInput of raceCheckboxList) {
      const raceOption = raceInput.closest('li[role="option"]');
      const raceName = (raceOption?.querySelector(`[${JSNAME_ATTR}="${OPTION_LABEL_JSNAME}"]`)?.textContent ?? "").trim() || (raceOption?.getAttribute("aria-label") || raceInput.value || "").trim();
      raceOptions.push(raceName || "Unknown");
    }
    rules.push({
      label: "Race / ethnic group",
      required: true,
      type: FIELD_TYPE.CHECKBOX,
      $label: raceEthnicityList,
      $input: raceCheckboxList[0],
      $checkboxs: raceCheckboxList,
      options: raceOptions
    });
  }
  if (educationSection) {
    const educationEntry = educationSection.querySelector("li.VdMCtc") || educationSection.querySelector('li[jsname="lVns0"]') || (educationSection.querySelector('[jsname="ouDqDb"]') ? educationSection : null);
    if (educationEntry) {
      const educationChildren = await extractEducationEntryRules(educationEntry, (educationCombobox, educationContainer) => getComboboxLabel(educationCombobox, educationContainer), getControlledListbox, getListboxOptions, eagerSelectOptions);
      if (educationChildren.length > 0) rules.push({
        type: FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: educationChildren
      });
    }
  }
  if (workExperienceSection) {
    const workExperienceRules = getWorkExperienceRules();
    const templateChildren = getWorkExperienceTemplateRules();
    let workChildren = workExperienceRules[0]?.children ?? templateChildren;
    const childrenByLabel = new Map();
    templateChildren.forEach(templateChild => childrenByLabel.set(templateChild.label, {
      ...templateChild
    }));
    workChildren.forEach(workChild => childrenByLabel.set(workChild.label, workChild));
    workChildren = templateChildren.map(templateRule => childrenByLabel.get(templateRule.label) ?? templateRule);
    const resolveListbox = targetCombobox => {
      const controlledListbox = getControlledListbox(targetCombobox);
      if (controlledListbox) return controlledListbox;
      const wrapper = targetCombobox.closest('[jsname="wSASue"]');
      const wrapperListbox = wrapper?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      return wrapperListbox || findListboxByAriaLabel(targetCombobox);
    };
    const endMonthRule = workChildren.find(endMonthCandidate => endMonthCandidate.label === "End Month");
    if (endMonthRule?.$input && (!endMonthRule.options || endMonthRule.options.length === 0)) {
      const endMonthWrapper = endMonthRule.$input.closest('[jsname="QBGAS"]');
      const endMonthListbox = endMonthWrapper?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      if (endMonthListbox) {
        const endMonthOptions = getListboxOptions(endMonthListbox);
        if (endMonthOptions.length) endMonthRule.options = endMonthOptions;
      }
      if (eagerSelectOptions && !endMonthRule.options?.length) endMonthRule.options = await openComboboxAndReadOptions(endMonthRule.$input, resolveListbox, getListboxOptions);
    }
    const startMonthRule = workChildren.find(startMonthCandidate => startMonthCandidate.label === "Start Month");
    if (eagerSelectOptions && startMonthRule?.$input && (!startMonthRule.options || startMonthRule.options.length === 0)) startMonthRule.options = await openComboboxAndReadOptions(startMonthRule.$input, resolveListbox, getListboxOptions);
    if (endMonthRule && (!endMonthRule.options || endMonthRule.options.length === 0) && startMonthRule?.options?.length) endMonthRule.options = [...startMonthRule.options];
    const stateRule = workChildren.find(stateCandidate => stateCandidate.label === "State / province");
    if (eagerSelectOptions && stateRule?.$input && (!stateRule.options || stateRule.options.length === 0)) stateRule.options = await openComboboxAndReadOptions(stateRule.$input, resolveListbox, getListboxOptions);
    if (workChildren.length > 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Work experience",
      required: true,
      children: workChildren
    });
  }
  const seenKeys = new Set();
  const uniqueRules = rules.filter(rule => {
    const scope = rule.scope || "";
    const dedupeKey = `${rule.type}:${rule.label.toLowerCase()}:${scope}`;
    return !seenKeys.has(dedupeKey) && (seenKeys.add(dedupeKey), true);
  });
  return uniqueRules;
}
function readRuleValue(rule) {
  try {
    const fieldRule = rule;
    if (rule.type === FIELD_TYPE.TEXT && fieldRule.$input) {
      const input = fieldRule.$input;
      return input?.value ?? "";
    }
    if (rule.type === FIELD_TYPE.SELECT && fieldRule.$input) {
      const combobox = fieldRule.$input;
      const container = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
      const valueDisplay = combobox.querySelector('[jsname="Fb0Bif"]') || container?.querySelector('[jsname="Fb0Bif"]');
      const displayText = normalizeText(valueDisplay?.textContent ?? "");
      const displayLower = displayText.toLowerCase();
      const labelLower = normalizeText(rule.label ?? "").toLowerCase();
      if (!displayText) return "";
      return displayLower === labelLower ? "" : displayText;
    }
    if (rule.type === FIELD_TYPE.RADIOGROUP && fieldRule.$radioParent) {
      const radios = Array.from(fieldRule.$radioParent.querySelectorAll('input[type="radio"]'));
      const checkedRadio = radios.find(radio => radio.checked);
      if (!checkedRadio) return "";
      const options = rule.options;
      const checkedIndex = radios.indexOf(checkedRadio);
      if (options && checkedIndex >= 0 && checkedIndex < options.length) return options[checkedIndex];
      const radioLabel = getInputLabel(checkedRadio);
      if (radioLabel) return radioLabel;
      return checkedRadio.value ?? "";
    }
    if (rule.type === FIELD_TYPE.CHECKBOX && fieldRule.$checkboxs?.length) {
      const checkboxOptions = rule.options;
      if (checkboxOptions?.length && checkboxOptions[0] !== "true" && checkboxOptions[0] !== "false") {
        const selectedOptions = [];
        fieldRule.$checkboxs.forEach((checkboxNode, index) => {
          const checkbox = checkboxNode;
          const optionItem = checkbox.closest('li[role="option"]');
          const isChecked = checkbox.checked || checkbox.getAttribute("aria-checked") === "true" || optionItem?.getAttribute("aria-selected") === "true";
          if (isChecked && checkboxOptions[index]) selectedOptions.push(checkboxOptions[index]);
        });
        return selectedOptions.join(", ");
      }
      return fieldRule.$checkboxs[0].checked ? "true" : "false";
    }
  } catch {}
  return "";
}
export function isStructuredSectionFilled(snapshots, sectionRules) {
  if (snapshots.length === 0 || sectionRules.length === 0) return false;
  const isTruthy = value => {
    const normalized = String(value ?? "").trim().toLowerCase();
    return normalized === "true" || normalized === "yes" || normalized === "1" || normalized === "y";
  };
  const hasValue = fieldValue => String(fieldValue ?? "").trim() !== "";
  for (let i = 0; i < sectionRules.length; i++) {
    const sectionRule = sectionRules[i];
    const entrySnapshot = snapshots[i] ?? {};
    const children = (sectionRule.children ?? []).filter(child => !!child?.label);
    if (children.length === 0) return false;
    const requiredChildren = children.filter(candidateChild => candidateChild.required === true);
    const childrenToCheck = requiredChildren.length > 0 ? requiredChildren : children;
    const isCurrentJob = isTruthy(entrySnapshot["This is your current job"]);
    for (const childRule of childrenToCheck) {
      const label = childRule.label;
      if (label && (!isCurrentJob || label !== "End Month" && label !== "End Year")) {
        if (label === "State" || label === "State / province") {
          if (hasValue(entrySnapshot.State) || hasValue(entrySnapshot["State / province"])) continue;
          return false;
        }
        if (!hasValue(entrySnapshot[label])) return false;
      }
    }
  }
  return true;
}
export async function getStructuredEducationSnapshot(eagerSelectOptions = true) {
  const educationRules = await getHigherEducationRules(eagerSelectOptions);
  return educationRules.length ? educationRules.map(educationRule => {
    const snapshot = {};
    educationRule.children?.forEach(child => {
      snapshot[child.label] = readRuleValue(child);
    });
    return snapshot;
  }) : [];
}
export function getStructuredWorkExperienceSnapshot() {
  const workRules = getWorkExperienceRules();
  return workRules.length ? workRules.map(workRule => {
    const snapshot = {};
    workRule.children?.forEach(child => {
      snapshot[child.label] = readRuleValue(child);
    });
    return snapshot;
  }) : [];
}
export async function getFormSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) try {
    if (rule.type === FIELD_TYPE.EMPLOYMENT || rule.type === FIELD_TYPE.EDUCATION) continue;
    snapshot[rule.label] = readRuleValue(rule);
  } catch (error) {
    snapshot[rule.label] = "";
  }
  return snapshot;
}
function hasAdvanceButtonText(button) {
  const text = (button.textContent || "").trim().toLowerCase();
  const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return !!(text.includes("next") || ariaLabel.includes("next") || text.includes("continue") || ariaLabel.includes("continue") || text.includes("submit") || ariaLabel.includes("submit"));
}
function isAdvanceRoleButton(element) {
  if (element.tagName === "BUTTON") return hasAdvanceButtonText(element);
  if (element.getAttribute("role") === "button") {
    const jsname = (element.getAttribute("jsname") || "").toLowerCase();
    if (jsname === "ocpkoe" || jsname === "m2uyvd") return true;
    const text = (element.textContent || "").trim().toLowerCase();
    const ariaLabel = (element.getAttribute("aria-label") || "").toLowerCase();
    return text.includes("next") || text.includes("continue") || ariaLabel.includes("next") || ariaLabel.includes("continue") || text.includes("submit") || ariaLabel.includes("submit") || text === "apply" || ariaLabel === "apply";
  }
  return false;
}
export function getCurrentStepIndex() {
  return getGoogleVisibleStepState().idx;
}
function findAdvanceButtonInContainer(container) {
  const nextButton = container.querySelector('button[aria-label="Next"]') ?? container.querySelector('button[jsname="OCpkoe"]') ?? container.querySelector('div[role="button"][jsname="OCpkoe"]') ?? Array.from(container.querySelectorAll("button")).find(button => isVisible(button) && (button.textContent || "").trim().toLowerCase() === "next") ?? null;
  if (nextButton && isVisible(nextButton)) return nextButton;
  const submitProfileButton = container.querySelector('button[aria-label*="Submit profile"]') ?? container.querySelector('div[role="button"][aria-label*="Submit profile"]') ?? null;
  if (submitProfileButton && isVisible(submitProfileButton)) return submitProfileButton;
  const applyButton = container.querySelector('button[aria-label="Apply"]') ?? container.querySelector('div[role="button"][aria-label="Apply"]') ?? null;
  if (applyButton && isVisible(applyButton)) return applyButton;
  const submitButton = container.querySelector('button[jsname="M2UYVd"]') ?? container.querySelector('div[role="button"][jsname="M2UYVd"]') ?? Array.from(container.querySelectorAll("button")).find(button => {
    if (!isVisible(button) || button.getAttribute("jsname") === "gQ2Xie") return false;
    const text = (button.textContent || "").toLowerCase();
    const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return text.includes("submit") || ariaLabel.includes("submit") || text === "apply" || ariaLabel === "apply";
  }) ?? null;
  if (submitButton && isVisible(submitButton)) return submitButton;
  const fallbackSubmitButton = container.querySelector('div[role="button"][aria-label*="Submit"], div[role="button"][aria-label*="submit"]');
  return fallbackSubmitButton && isVisible(fallbackSubmitButton) ? fallbackSubmitButton : null;
}
function isInViewport(element) {
  const rect = element.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0;
}
function findAdvanceButtonByAriaLabel() {
  const advanceMatchers = [label => label === "next", label => label.includes("submit profile") || label.includes("submit profile & continue"), label => label === "apply"];
  const isExcludedLabel = label => label === "back" || label === "save" || label === "cancel" || label.includes("cancel editing") || label.includes("back to careers profile");
  const candidates = [];
  const buttons = document.querySelectorAll("button");
  const roleButtons = document.querySelectorAll('div[role="button"]');
  for (const button of [...Array.from(buttons), ...Array.from(roleButtons)]) {
    if (!isVisible(button)) continue;
    const rect = button.getBoundingClientRect();
    if (rect.top >= window.innerHeight || rect.bottom <= 0) continue;
    const ariaLabel = (button.getAttribute("aria-label") || "").trim().toLowerCase();
    if (!ariaLabel || isExcludedLabel(ariaLabel)) continue;
    const isMatch = advanceMatchers.some(matcher => matcher(ariaLabel));
    if (isMatch) candidates.push(button);
  }
  if (candidates.length === 0) return null;
  candidates.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  const isPreferredLabel = label => label === "next" || label.includes("submit profile") || label.includes("submit profile & continue");
  const preferredCandidates = candidates.filter(candidate => isPreferredLabel((candidate.getAttribute("aria-label") || "").trim().toLowerCase()));
  return preferredCandidates.length > 0 ? preferredCandidates[0] : candidates[0];
}
function findBottomActionBar() {
  const visibleBars = [];
  for (const selector of ACTION_BAR_SELECTORS) document.querySelectorAll(selector).forEach(bar => {
    if (isVisible(bar) && isInViewport(bar)) visibleBars.push(bar);
  });
  return visibleBars.length === 0 ? null : (visibleBars.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top), visibleBars[0]);
}
function hasNextButton(container) {
  const nextButton = container.querySelector('button[aria-label="Next"]') ?? container.querySelector('button[jsname="OCpkoe"]') ?? container.querySelector('div[role="button"][jsname="OCpkoe"]');
  return !!(nextButton && isVisible(nextButton));
}
function findActionBarWithNextButton() {
  const visibleBars = [];
  for (const selector of ACTION_BAR_SELECTORS) document.querySelectorAll(selector).forEach(bar => {
    if (isVisible(bar) && isInViewport(bar)) visibleBars.push(bar);
  });
  if (visibleBars.length === 0) return null;
  visibleBars.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  const barWithNext = visibleBars.find(bar => hasNextButton(bar));
  return barWithNext || visibleBars[0];
}
function isContinueLikeButton(button) {
  const text = (button.textContent || "").toLowerCase();
  const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return !!(text.includes("continue") || ariaLabel.includes("continue") || (text.includes("next") || ariaLabel.includes("next")) && !text.includes("submit") && !ariaLabel.includes("submit") || (text.includes("submit") || ariaLabel.includes("submit")) && (text.includes("continue") || ariaLabel.includes("continue")));
}
function findVisibleAdvanceButton() {
  const buttons = Array.from(document.querySelectorAll("button")).filter(button => isVisible(button) && hasAdvanceButtonText(button) && button.getAttribute("jsname") !== "gQ2Xie");
  const roleButtons = Array.from(document.querySelectorAll('div[role="button"]')).filter(roleButton => isVisible(roleButton) && isAdvanceRoleButton(roleButton) && (roleButton.getAttribute("jsname") || "").toLowerCase() !== "geghkb");
  const allButtons = [...buttons, ...roleButtons];
  const inViewButtons = allButtons.filter(button => {
    const rect = button.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0;
  });
  if (inViewButtons.length === 0) return null;
  inViewButtons.sort((first, second) => second.getBoundingClientRect().top - first.getBoundingClientRect().top);
  const preferredButtons = inViewButtons.filter(button => isContinueLikeButton(button));
  return preferredButtons.length > 0 ? preferredButtons[0] : inViewButtons[0];
}
function isReviewAndApplyStep(fingerprint) {
  const lowerFingerprint = fingerprint.toLowerCase();
  return /review\s*&\s*apply|review\s+and\s+apply/.test(lowerFingerprint) || lowerFingerprint.includes("review") && lowerFingerprint.includes("apply");
}
function guardApplyButton(button, allowApply) {
  return button && (allowApply || (button.getAttribute("aria-label") || "").trim().toLowerCase() !== "apply") ? button : null;
}
export function findStepAdvanceButton() {
  const fingerprint = getCurrentStepFingerprint();
  const isReviewStep = isReviewAndApplyStep(fingerprint);
  const ariaLabelButton = findAdvanceButtonByAriaLabel();
  const guardedAriaButton = guardApplyButton(ariaLabelButton, isReviewStep);
  if (guardedAriaButton) return guardedAriaButton;
  const actionBar = isReviewStep ? findBottomActionBar() : findActionBarWithNextButton();
  if (actionBar) {
    const barButton = findAdvanceButtonInContainer(actionBar);
    const guardedBarButton = guardApplyButton(barButton, isReviewStep);
    if (guardedBarButton) return guardedBarButton;
  }
  const visibleButton = findVisibleAdvanceButton();
  const guardedVisibleButton = guardApplyButton(visibleButton, isReviewStep);
  if (guardedVisibleButton) return guardedVisibleButton;
  const lowerFingerprint = fingerprint.toLowerCase();
  if (!lowerFingerprint.includes("careers profile")) {
    const primaryBars = document.querySelectorAll(".Rwgx2d");
    const secondaryBars = document.querySelectorAll(".dWXgBe");
    for (const bar of [...primaryBars, ...secondaryBars]) {
      if (!isVisible(bar)) continue;
      const containerButton = findAdvanceButtonInContainer(bar);
      const guardedContainerButton = guardApplyButton(containerButton, isReviewStep);
      if (guardedContainerButton) return guardedContainerButton;
    }
  }
  const submitProfileButtons = Array.from(document.querySelectorAll('button[jsname="M2UYVd"]')).concat(Array.from(document.querySelectorAll("button")).filter(button => (button.getAttribute("aria-label") || "").toLowerCase().includes("submit profile")));
  const visibleSubmitProfileButton = submitProfileButtons.find(button => isVisible(button));
  const guardedSubmitProfileButton = guardApplyButton(visibleSubmitProfileButton ?? null, isReviewStep);
  if (guardedSubmitProfileButton) return guardedSubmitProfileButton;
  const submitContainers = document.querySelectorAll(".wvIRqb");
  for (const submitContainer of submitContainers) {
    const containerSubmitButton = submitContainer.querySelector('button[jsname="M2UYVd"]') ?? submitContainer.querySelector('button[aria-label*="Submit profile"]');
    const guardedContainerSubmit = guardApplyButton(containerSubmitButton && isVisible(containerSubmitButton) ? containerSubmitButton : null, isReviewStep);
    if (guardedContainerSubmit) return guardedContainerSubmit;
  }
  const visibleButtons = Array.from(document.querySelectorAll("button")).filter(button => isVisible(button) && hasAdvanceButtonText(button) && button.getAttribute("jsname") !== "gQ2Xie");
  const nextButton = visibleButtons.find(button => {
    const text = (button.textContent || "").toLowerCase();
    const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return (text.includes("next") || text.includes("continue") || ariaLabel.includes("next") || ariaLabel.includes("continue")) && !text.includes("submit") && !ariaLabel.includes("submit");
  });
  const guardedNextButton = guardApplyButton(nextButton ?? null, isReviewStep);
  if (guardedNextButton) return guardedNextButton;
  const submitButton = visibleButtons.find(button => (button.getAttribute("aria-label") || "").toLowerCase().includes("submit") || (button.textContent || "").toLowerCase().includes("submit"));
  const fallbackButton = submitButton ?? visibleButtons[0] ?? null;
  return guardApplyButton(fallbackButton, isReviewStep);
}
export function isAdvanceButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const advanceButton = findStepAdvanceButton();
  if (advanceButton && (advanceButton === target || advanceButton.contains(target))) return true;
  const closestButton = target.closest?.("button");
  if (closestButton) return closestButton.getAttribute("jsname") !== "gQ2Xie" && hasAdvanceButtonText(closestButton);
  const closestRoleButton = target.closest?.('div[role="button"]');
  return !!closestRoleButton && closestRoleButton.getAttribute("jsname")?.toLowerCase() !== "geghkb" && isAdvanceRoleButton(closestRoleButton);
}
function getVisibleStepIndex() {
  return getGoogleVisibleStepState().idx;
}
export function getGoogleStepIndexFromVisibleContent() {
  return getVisibleStepIndex();
}
export function getCurrentStepFingerprint(root?) {
  const scopeRoot = root ?? document.body;
  const sections = scopeRoot.querySelectorAll("div.PukFX");
  for (const section of sections) {
    const sectionHeading = section.querySelector("h2.yEACXb");
    if (!sectionHeading) continue;
    const style = window.getComputedStyle(sectionHeading);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const rect = sectionHeading.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return (sectionHeading.textContent ?? "").replace(/\s+/g, " ").trim();
  }
  if (scopeRoot.querySelector("div.xBCDBe.kAZple") || scopeRoot.querySelector("div.xBCDBe")) return "EEO";
  const pageHeading = scopeRoot.querySelector("h1") || scopeRoot.querySelector("h2");
  const pageHeadingText = (pageHeading?.textContent ?? "").toLowerCase();
  if (/voluntary|self-identification/.test(pageHeadingText)) return "EEO";
  if (scopeRoot.querySelector("div.C9KZ4d")) return "Consent";
  const {
    selectedTab
  } = getGoogleVisibleStepState(scopeRoot);
  if (selectedTab) {
    const tabAriaLabel = (selectedTab.getAttribute("aria-label") ?? "").trim();
    const tabTitle = tabAriaLabel.replace(/^Step\s*\d+\s*-\s*/i, "").trim();
    if (tabTitle) return tabTitle;
    const tabLabelSpan = selectedTab.querySelector("span.JjWAne");
    const tabLabelText = (tabLabelSpan?.textContent ?? "").replace(/\s+/g, " ").trim();
    if (tabLabelText) return tabLabelText;
  }
  return "";
}
export async function waitForStepAdvanceButtonEnabled(button, timeoutMs, intervalMs) {
  const isEnabled = targetButton => !targetButton.disabled && targetButton.getAttribute("aria-disabled") !== "true";
  if (isEnabled(button)) return button;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && (await delay(intervalMs), button.isConnected)) if (isEnabled(button)) return button;
  return null;
}
export async function waitForStepTransition(previousFingerprint, timeoutMs, intervalMs) {
  await delay(800);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fingerprint = getCurrentStepFingerprint();
    if (fingerprint !== "" && fingerprint !== previousFingerprint) return true;
    await delay(intervalMs);
  }
  return false;
}
export function isGoogleFormsPage() {
  return window.location.hostname === "docs.google.com" && window.location.pathname.startsWith("/forms/");
}
export async function extractGoogleFormsRules() {
  const rules = [];
  await delay(500);
  const questionItems = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n');
  for (const itemNode of questionItems) {
    const item = itemNode;
    if (!isVisible(item)) continue;
    const titleEl = item.querySelector("span.M7eMe");
    const title = normalizeText(titleEl?.textContent || "");
    if (!title) continue;
    const isRequired = !!item.querySelector("span.vnumgf") || item.querySelector('[aria-required="true"]') !== null;
    const unsupportedWidget = item.querySelector("div.bj084d");
    if (unsupportedWidget) continue;
    const radioGroup = item.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      const radios = Array.from(radioGroup.querySelectorAll('[role="radio"]'));
      const radioOptions = [];
      for (const radio of radios) {
        const radioValue = (radio.getAttribute("aria-label") || radio.getAttribute("data-value") || "").trim();
        if (radioValue) radioOptions.push(radioValue);
      }
      rules.push({
        label: title,
        required: isRequired,
        type: FIELD_TYPE.RADIOGROUP,
        $label: titleEl || item,
        $input: radios[0] || radioGroup,
        $radioParent: radioGroup,
        options: radioOptions
      });
      continue;
    }
    const checkboxes = Array.from(item.querySelectorAll('[role="checkbox"]'));
    if (checkboxes.length > 0) {
      const checkboxOptions = [];
      for (const checkbox of checkboxes) {
        const checkboxValue = (checkbox.getAttribute("aria-label") || checkbox.getAttribute("data-value") || "").trim();
        if (checkboxValue) checkboxOptions.push(checkboxValue);
      }
      rules.push({
        label: title,
        required: isRequired,
        type: FIELD_TYPE.CHECKBOX,
        $label: titleEl || item,
        $input: checkboxes[0],
        $checkboxs: checkboxes,
        options: checkboxOptions
      });
      continue;
    }
    const listbox = item.querySelector('[role="listbox"]');
    if (listbox) {
      const optionNodes = Array.from(listbox.querySelectorAll('[role="option"], [data-value]'));
      const selectOptions = [];
      for (const optionNode of optionNodes) {
        const optionValue = (optionNode.getAttribute("data-value") || optionNode.textContent || "").trim();
        if (optionValue) selectOptions.push(optionValue);
      }
      rules.push({
        label: title,
        required: isRequired,
        type: FIELD_TYPE.SELECT,
        $label: titleEl || item,
        $input: listbox,
        options: selectOptions
      });
      continue;
    }
    const textInput = item.querySelector('input[type="text"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"]');
    const textarea = item.querySelector("textarea");
    const inputEl = textInput || textarea;
    if (inputEl) {
      rules.push({
        label: title,
        required: isRequired,
        type: FIELD_TYPE.TEXT,
        $label: titleEl || item,
        $input: inputEl
      });
      continue;
    }
  }
  return rules;
}
export function getFormsPageFingerprint() {
  const pageHistory = document.querySelector<HTMLInputElement>('input[name="pageHistory"]')?.value || "";
  const pageTitle = normalizeText(document.querySelector(".HZh16d")?.textContent || "");
  return `${pageHistory}|${pageTitle}`;
}
export function isFormsAdvanceButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const button = target.closest('div[role="button"]');
  if (!button) return false;
  const jsname = button.getAttribute("jsname") || "";
  if (jsname === "OCpkoe" || jsname === "M2UYVd") return true;
  const text = (button.textContent || "").trim().toLowerCase();
  return !!(text.includes("next") || text.includes("Next page" /*zh*/) || text.includes("submit") || text.includes("Submit" /*zh*/));
}
export function isFormsSubmitButton(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const button = target.closest('div[role="button"]');
  if (!button) return false;
  const jsname = button.getAttribute("jsname") || "";
  if (jsname === "M2UYVd") return true;
  const text = (button.textContent || "").trim().toLowerCase();
  const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
  return text.includes("submit") || text.includes("Submit" /*zh*/) || ariaLabel.includes("submit");
}
export async function waitForFormsPageTransition(previousFingerprint, timeoutMs = 6000, intervalMs = 250) {
  await delay(300);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fingerprint = getFormsPageFingerprint();
    if (fingerprint !== previousFingerprint) return true;
    await delay(intervalMs);
  }
  return false;
}
export function getGoogleFormsSnapshot() {
  const snapshot = {};
  const questionItems = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n');
  for (const item of questionItems) {
    const titleEl = item.querySelector("span.M7eMe");
    const title = normalizeText(titleEl?.textContent || "");
    if (!title) continue;
    const checkedRadio = item.querySelector('[role="radio"][aria-checked="true"]');
    if (checkedRadio) {
      snapshot[title] = (checkedRadio.getAttribute("aria-label") || checkedRadio.getAttribute("data-value") || "").trim();
      continue;
    }
    const checkedBoxes = Array.from(item.querySelectorAll('[role="checkbox"][aria-checked="true"]'));
    if (checkedBoxes.length > 0) {
      snapshot[title] = checkedBoxes.map(checkbox => (checkbox.getAttribute("aria-label") || checkbox.getAttribute("data-value") || "").trim()).join(", ");
      continue;
    }
    const textInput = item.querySelector<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], textarea');
    if (textInput) {
      snapshot[title] = (textInput.value || "").trim();
      continue;
    }
    const selectedOption = item.querySelector('[role="option"][aria-selected="true"]');
    if (selectedOption) snapshot[title] = (selectedOption.getAttribute("data-value") || selectedOption.textContent || "").trim();
  }
  return snapshot;
}
