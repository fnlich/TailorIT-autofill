import { sendToBackground } from "../../platform/messaging";
import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { FillError } from "../../fill/shared/filler";
import { getCountryByIso2, resolvePhoneCountryIso2, PHONE_COUNTRY_CODE_LABEL, findPhoneCountryOption } from "../../core/phone-country-code/index";
import { getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { isAdpCountryOptionMatch } from "../adp-shared/country";
import { querySelectorDeep } from "./deep-query";
import { isSdfRadioAvailable, getSdfRadioButtonText } from "./radio-options";
import { expandAdpMyJobsCollapsedSection, getAdpMyJobsEducationSections } from "./sections";
import { RESUME_GROUP_SELECTOR, RESUME_UPLOAD_BUTTON_SELECTOR, RESUME_PREVIEW_BUTTON_SELECTOR, FOCUS_PANE_SELECTOR, SAVE_BUTTON_SELECTOR, SCROLL_STALL_TIMEOUT_MS, SCROLL_SEARCH_TIMEOUT_MS, FILTER_SELECTOR, CLEAR_BUTTON_SELECTOR } from "../../constants/sites/adp-myjobs";
import { LOWERCASE_MONTH_ABBREVIATIONS, FILE_INPUT_SELECTOR } from "../../constants/sites/shared";
export { expandAdpMyJobsCollapsedSection } from "./sections";
async function setInputValueWithEvents(input, value) {
  triggerEvents(input, ["focus", "mousedown", "mouseup"]);
  input.value = value;
  triggerEvents(input, ["input", "change"]);
  await delay(300);
}
function getOwnerWindow(target) {
  const node = target;
  return node?.ownerDocument?.defaultView || window;
}
function createEvent(target, eventType, eventInit) {
  const ownerWindow = getOwnerWindow(target);
  return new ownerWindow.Event(eventType, eventInit);
}
function createCustomEvent(target, eventType, eventInit) {
  const ownerWindow = getOwnerWindow(target);
  return new ownerWindow.CustomEvent(eventType, eventInit);
}
export async function preFillForm(retryCount = 0) {
  await delay(200);
  if (retryCount > 0 && document.querySelector('.page-content-container[aria-label="Education History"]') && getAdpMyJobsEducationSections().length === 0) await ensureEducationSectionCount(1);
  const employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (employmentContainer) {
    const repeatingForm = employmentContainer.querySelector("rm-repeating-form");
    const hasEmployerFields = !!repeatingForm?.querySelector("sdf-input, sdf-select-simple, sdf-radio-group, sdf-checkbox") && !!repeatingForm?.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
    if (!hasEmployerFields) {
      const addEmployerButton = repeatingForm?.querySelector('sdf-button[aria-label*="Add employer" i], sdf-button[aria-label*="Add Employer" i]') || Array.from(repeatingForm?.querySelectorAll("sdf-button") || []).find(button => (button.textContent || "").toLowerCase().includes("add employer")) || null;
      if (addEmployerButton) {
        await clickSdfButton(addEmployerButton);
        const startTime = Date.now();
        while (Date.now() - startTime < 3000) {
          const hasVisibleLabel = !!repeatingForm?.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
          if (hasVisibleLabel) break;
          await delay(150);
        }
      }
    }
  }
}
export async function ensureEducationSectionCount(targetCount) {
  if (!Number.isSafeInteger(targetCount) || targetCount <= 0) return;
  const educationContainer = document.querySelector('.page-content-container[aria-label="Education History"]');
  if (educationContainer) while (getAdpMyJobsEducationSections().length < targetCount) {
    const countBefore = getAdpMyJobsEducationSections().length;
    const addEducationButton = Array.from(educationContainer.querySelectorAll("sdf-button")).find(button => /^add (?:education|school)$/i.test((button.getAttribute("aria-label") || button.textContent || "").trim()));
    if (!addEducationButton) return;
    await clickSdfButton(addEducationButton);
    for (let i = 0; i < 30 && !(getAdpMyJobsEducationSections().length > countBefore); i++) await delay(100);
    if (getAdpMyJobsEducationSections().length <= countBefore) return;
  }
}
export async function ensureEmploymentEmployerCount(targetCount) {
  if (!targetCount || targetCount <= 0) return;
  const employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return;
  const repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return;
  const countEmployerBoxes = () => {
    const expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box"));
    const employerBoxes = expandableBoxes.filter(box => {
      const headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
      return headerText.includes("employer");
    });
    return employerBoxes.length;
  };
  const getMaxEmployerIndex = () => {
    const formGroups = Array.from(repeatingForm.querySelectorAll("adp-form-group[data-name]"));
    let maxIndex = 0;
    for (const formGroup of formGroups) {
      const dataName = formGroup.getAttribute("data-name") || "";
      const indexMatch = dataName.match(/_(\d+)\s*$/);
      if (indexMatch) {
        const employerIndex = parseInt(indexMatch[1], 10);
        if (!Number.isNaN(employerIndex)) maxIndex = Math.max(maxIndex, employerIndex);
      }
    }
    return maxIndex;
  };
  const getEmployerCount = () => {
    const boxCount = countEmployerBoxes();
    if (boxCount > 0) return boxCount;
    const maxEmployerIndex = getMaxEmployerIndex();
    if (maxEmployerIndex > 0) return maxEmployerIndex;
    const removeButtons = Array.from(repeatingForm.querySelectorAll<HTMLElement>("sdf-button")).filter(button => ((button.getAttribute("aria-label") || "").toLowerCase().includes("remove") || (button.textContent || "").toLowerCase().includes("remove")) && button.hidden !== true);
    return removeButtons.length > 0 ? removeButtons.length : repeatingForm.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)") ? 1 : 0;
  };
  let currentCount = getEmployerCount();
  const missingCount = Math.max(0, targetCount - currentCount);
  if (missingCount !== 0) for (let i = 0; i < missingCount; i++) {
    const addEmployerButton = findAddEmployerButton(repeatingForm);
    if (!addEmployerButton) break;
    const countBefore = getEmployerCount();
    await clickSdfButton(addEmployerButton);
    const startTime = Date.now();
    while (Date.now() - startTime < 5000) {
      const countNow = getEmployerCount();
      if (countNow > countBefore) break;
      await delay(150);
    }
    if ((currentCount = getEmployerCount()) <= countBefore) {
      const retryButton = findAddEmployerButton(repeatingForm);
      if (retryButton) {
        await clickSdfButton(retryButton);
        const retryStartTime = Date.now();
        while (Date.now() - retryStartTime < 5000) {
          const countAfterRetry = getEmployerCount();
          if (countAfterRetry > countBefore) break;
          await delay(150);
        }
        currentCount = getEmployerCount();
      }
    }
    if (currentCount >= targetCount) break;
  }
}
function findAddEmployerButton(repeatingForm) {
  const addEmployerButton = repeatingForm.querySelector('sdf-button[aria-label*="Add employer" i], sdf-button[aria-label*="Add Employer" i]') || Array.from(repeatingForm.querySelectorAll("sdf-button")).find(button => (button.textContent || "").toLowerCase().includes("add employer")) || null;
  return addEmployerButton;
}
function isElementEnabled(element) {
  return !!(element?.isConnected && !element.hasAttribute("disabled") && !element.matches(":disabled") && !element.closest('fieldset[disabled], [aria-disabled="true"]'));
}
async function clickSdfButton(sdfButton) {
  if (!isElementEnabled(sdfButton)) return;
  try {
    sdfButton.scrollIntoView?.({
      block: "center",
      inline: "center"
    });
  } catch {}
  await delay(80);
  const innerButton = sdfButton.shadowRoot?.querySelector("button, [role='button']");
  const clickTarget = innerButton || sdfButton;
  if (isElementEnabled(sdfButton) && isElementEnabled(clickTarget)) {
    triggerEvents(sdfButton, ["mousedown", "mouseup"]);
    if (isElementEnabled(sdfButton) && isElementEnabled(clickTarget)) {
      clickTarget.click();
      await delay(120);
    }
  }
}
export async function uploadResume(resumeUrl, onFieldFound, onFieldFilled) {
  let uploadDom = getAdpMyJobsResumeUploadDom();
  console.debug("[ADP MyJobs][ResumeUpload] surface resolved", {
    hasGroup: !!uploadDom.group,
    hasInput: !!uploadDom.input,
    hasUploadButton: !!uploadDom.uploadButton
  });
  if (!uploadDom.input && uploadDom.uploadButton) {
    clickResumeUploadButton(uploadDom.uploadButton);
    await delay(300);
  }
  if (!uploadDom.input) {
    const resolvedDom = await getTargetOrTimeout(() => {
      const currentDom = getAdpMyJobsResumeUploadDom();
      return currentDom.input ? currentDom : null;
    }, () => false, 80);
    uploadDom = resolvedDom || getAdpMyJobsResumeUploadDom();
  }
  const fileInput = uploadDom.input;
  if (!fileInput) {
    console.warn("[ADP MyJobs][ResumeUpload] input not found", {
      hasGroup: !!uploadDom.group,
      hasUploadButton: !!uploadDom.uploadButton
    });
    return false;
  }
  try {
    const pdfBlob = await fetchPdfAsBlob(resumeUrl);
    await uploadFiles(fileInput, pdfBlob, () => {}, () => {}, "Resume/CV");
  } catch (error) {
    console.error("[ADP MyJobs][ResumeUpload] file assignment failed", {
      reason: error instanceof Error ? error.message : "unknown"
    });
    return false;
  }
  const hasAttachedFile = (fileInput.files?.length || 0) > 0;
  if (!hasAttachedFile) {
    console.warn("[ADP MyJobs][ResumeUpload] input did not retain a file");
    return false;
  }
  const saveButton = findEnabledSaveButton(fileInput);
  console.debug("[ADP MyJobs][ResumeUpload] save action resolved", {
    hasEnabledSaveButton: !!saveButton
  });
  if (saveButton) {
    clickResumeSaveButton(saveButton);
    await delay(300);
  }
  let readbackState = {
    hasGroup: false,
    hasCurrentInput: false,
    hasEnabledPreview: false
  };
  const uploaded = !!(await getTargetOrTimeout(() => {
    const latestDom = getAdpMyJobsResumeUploadDom();
    return !!(readbackState = readResumeUploadState(latestDom, hasAttachedFile)).hasEnabledPreview || null;
  }, () => false, 100));
  console.debug("[ADP MyJobs][ResumeUpload] ADP readback", {
    uploaded,
    hasAttachedFile,
    ...readbackState
  });
  return !!uploaded && (onFieldFound({
    label: "Resume/CV",
    required: true
  }), onFieldFilled("Resume/CV"), true);
}
export function getAdpMyJobsResumeUploadDom(root = document) {
  const group = querySelectorDeep(RESUME_GROUP_SELECTOR, root);
  const searchRoot = group || root;
  const uploadButton = querySelectorDeep(RESUME_UPLOAD_BUTTON_SELECTOR, searchRoot);
  const groupInput = group ? querySelectorDeep(FILE_INPUT_SELECTOR, group) : null;
  const fileInputs = querySelectorAllDeep(FILE_INPUT_SELECTOR, root);
  return {
    group,
    input: groupInput || (group || fileInputs.length !== 1 ? null : fileInputs[0]),
    uploadButton: uploadButton && isElementVisible(uploadButton) ? uploadButton : null
  };
}
export function hasAdpMyJobsResumeUploadUI() {
  const {
    input,
    uploadButton
  } = getAdpMyJobsResumeUploadDom();
  return !!(input || uploadButton);
}
function clickResumeUploadButton(uploadButton) {
  const innerButton = querySelectorDeep("button, [role='button']", uploadButton);
  const clickTarget = innerButton || uploadButton;
  triggerEvents(clickTarget, ["mousedown", "mouseup", "click"]);
  try {
    const ownerWindow = getOwnerWindow(clickTarget);
    clickTarget.dispatchEvent(new ownerWindow.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      composed: true
    }));
  } catch {}
  try {
    clickTarget.click?.();
  } catch {}
}
function clickResumeSaveButton(saveButton) {
  const innerButton = querySelectorDeep("button, [role='button']", saveButton);
  const clickTarget = innerButton || saveButton;
  triggerEvents(clickTarget, ["mousedown", "mouseup"]);
  try {
    clickTarget.click?.();
  } catch {}
}
function findEnabledSaveButton(fileInput) {
  const focusPane = querySelectorAllDeep(FOCUS_PANE_SELECTOR, document).find(pane => isElementVisible(pane) && querySelectorDeep(FILE_INPUT_SELECTOR, pane) === fileInput);
  if (!focusPane) return null;
  const saveButton = querySelectorDeep(SAVE_BUTTON_SELECTOR, focusPane);
  return saveButton && isElementVisible(saveButton) && !saveButton.hasAttribute("disabled") && saveButton.getAttribute("aria-disabled") !== "true" ? saveButton : null;
}
function readResumeUploadState({
  group,
  input
}, hasAttachedFile) {
  if (!group || !hasAttachedFile) return {
    hasGroup: !!group,
    hasCurrentInput: !!input,
    hasEnabledPreview: false
  };
  const previewButton = querySelectorDeep(RESUME_PREVIEW_BUTTON_SELECTOR, group);
  const hasEnabledPreview = !!(previewButton && !previewButton.hasAttribute("disabled") && previewButton.getAttribute("aria-disabled") !== "true");
  return {
    hasGroup: true,
    hasCurrentInput: !!input,
    hasEnabledPreview
  };
}
export async function removeResume() {
  const {
    group
  } = getAdpMyJobsResumeUploadDom();
  const removeButton = group && querySelectorAllDeep('button[aria-label*="Delete"], button[aria-label*="Remove"], button[class*="delete"], button[class*="remove"], sdf-button[aria-label*="Delete"], sdf-button[aria-label*="Remove"]', group).find(button => !button.hasAttribute("disabled") && button.getAttribute("aria-disabled") !== "true") || null;
  if (removeButton) {
    removeButton.click();
    await delay(500);
    const confirmButton = (document.querySelector('button[class*="confirm"]') || Array.from(document.querySelectorAll("button")).find(button => {
      const buttonText = (button.textContent || "").trim().toLowerCase();
      return buttonText === "confirm" || buttonText === "yes" || buttonText === "ok";
    }) || null) as HTMLButtonElement;
    if (confirmButton) {
      confirmButton.click();
      await delay(500);
    }
  }
}
export async function fillInputTextField(input, value) {
  if (!input || input.isConnected === false || input.disabled || input.readOnly || input.getAttribute?.("aria-disabled") === "true") return false;
  if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLTextAreaElement)) {
    const host = input;
    (host.tagName || "").toLowerCase();
    const innerInput = querySelectorDeep("input, textarea", host);
    if (innerInput) return await fillInputTextField(innerInput, value);
    try {
      host.click();
    } catch {}
    await delay(50);
    const revealedInput = querySelectorDeep("input, textarea", host);
    if (revealedInput) {
      await setInputValueWithEvents(revealedInput, value);
      blurField(revealedInput);
      await delay(80);
      return revealedInput.isConnected !== false && revealedInput.value === value;
    }
    const wasValueSet = setSdfHostValue(host, value);
    dispatchInputAndChange(host, value);
    host.dispatchEvent(createCustomEvent(host, "sdfInput", {
      bubbles: true,
      composed: true,
      detail: {
        value
      }
    }));
    host.dispatchEvent(createCustomEvent(host, "sdfChange", {
      bubbles: true,
      composed: true,
      detail: {
        value
      }
    }));
    host.dispatchEvent(createCustomEvent(host, "valueChange", {
      bubbles: true,
      composed: true,
      detail: value
    }));
    const ownerWindow = getOwnerWindow(host);
    host.dispatchEvent(new ownerWindow.KeyboardEvent("keydown", {
      bubbles: true,
      composed: true
    }));
    host.dispatchEvent(new ownerWindow.KeyboardEvent("keyup", {
      bubbles: true,
      composed: true
    }));
    host.dispatchEvent(new ownerWindow.FocusEvent("focusout", {
      bubbles: true,
      composed: true
    }));
    try {
      host.blur?.();
    } catch {}
    await delay(wasValueSet ? 120 : 200);
    return wasValueSet && host.isConnected !== false && typeof host.value === "string" && host.value === value;
  }
  return (await setInputValueWithEvents(input, value), blurField(input), await delay(80), input.getAttribute?.("aria-invalid") === "true" && input.value) ? (await setInputValueWithEvents(input, ""), blurField(input), console.debug("[ADP MyJobs][Text] value rejected by ADP validation", {
    cleared: input.value === ""
  }), false) : (input.isConnected as any) !== false && input.value === value;
}
export async function fillDateField(dateField, answer) {
  const rawDate = Array.isArray(answer) ? String(answer[0] ?? "") : String(answer ?? "");
  if (!rawDate) return false;
  const isUnavailable = element => !element?.isConnected || element.matches(":disabled") || element.disabled === true || element.closest('[aria-disabled="true"], [aria-readonly="true"]') !== null || element.readOnly === true;
  if (isUnavailable(dateField)) return false;
  const formattedDate = normalizeDateToMDY(rawDate);
  if (!formattedDate) return false;
  try {
    dateField.click();
  } catch {}
  await delay(50);
  const innerInput = querySelectorDeep("input", dateField);
  if (innerInput) return !isUnavailable(innerInput) && (triggerEvents(innerInput, ["focus", "mousedown", "mouseup"]), !(isUnavailable(dateField) || isUnavailable(innerInput)) && (innerInput.value = formattedDate, triggerEvents(innerInput, ["input", "change"]), await delay(300), blurField(innerInput), !isUnavailable(dateField) && !isUnavailable(innerInput) && innerInput.value === formattedDate && innerInput.checkValidity() && innerInput.getAttribute("aria-invalid") !== "true"));
  if (isUnavailable(dateField)) return false;
  try {
    dateField.value = formattedDate;
  } catch {}
  try {
    dateField.setAttribute("value", formattedDate);
  } catch {}
  triggerEvents(dateField, ["input", "change"]);
  blurField(dateField);
  await delay(200);
  return !isUnavailable(dateField) && dateField.value === formattedDate && dateField.getAttribute("aria-invalid") !== "true";
}
export function normalizeDateToMDY(dateText) {
  let year;
  let month;
  const trimmedDate = dateText.trim().replace(/T.*$/, "");
  let day = 1;
  const isoMatch = trimmedDate.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?$/);
  const mdyMatch = trimmedDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const monthYearMatch = trimmedDate.match(/^(\d{1,2})[-/](\d{4})$/);
  const monthNameMatch = trimmedDate.match(/^([a-z]{3,})\.?\s+(\d{4})$/i);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    if (isoMatch[3]) day = Number(isoMatch[3]);
  } else if (mdyMatch) {
    year = Number(mdyMatch[3]);
    month = Number(mdyMatch[1]);
    day = Number(mdyMatch[2]);
  } else if (monthYearMatch) {
    year = Number(monthYearMatch[2]);
    month = Number(monthYearMatch[1]);
  } else {
    if (!monthNameMatch) {
      console.debug("[ADP MyJobs][Date] unsupported answer format", {
        shape: trimmedDate.replace(/\d/g, "d").replace(/[a-z]/gi, "a")
      });
      return "";
    }
    year = Number(monthNameMatch[2]);
    month = LOWERCASE_MONTH_ABBREVIATIONS.indexOf(monthNameMatch[1].slice(0, 3).toLowerCase()) + 1;
  }
  const date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day), date.setUTCHours(0, 0, 0, 0), year < 1 || month < 1 || month > 12 || day < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) ? "" : `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}`;
}
function setSdfHostValue(host, value) {
  let wasSet = false;
  try {
    if ("value" in host) {
      host.value = value;
      wasSet = true;
    }
  } catch {}
  try {
    host.setAttribute("value", value);
    wasSet = true;
  } catch {}
  try {
    const sdfHost = host;
    if (typeof sdfHost.setValue === "function") {
      sdfHost.setValue(value);
      wasSet = true;
    }
    if (typeof sdfHost.setAttributeValue === "function") {
      sdfHost.setAttributeValue(value);
      wasSet = true;
    }
  } catch {}
  return wasSet;
}
function dispatchInputAndChange(element, value) {
  const ownerWindow = getOwnerWindow(element);
  try {
    element.dispatchEvent(new ownerWindow.InputEvent("input", {
      bubbles: true,
      composed: true,
      data: value,
      inputType: "insertText"
    }));
  } catch {
    element.dispatchEvent(createEvent(element, "input", {
      bubbles: true,
      composed: true
    }));
  }
  element.dispatchEvent(createEvent(element, "change", {
    bubbles: true,
    composed: true
  }));
}
function blurField(element) {
  const ownerWindow = getOwnerWindow(element);
  try {
    element.dispatchEvent(new ownerWindow.FocusEvent("focusout", {
      bubbles: true,
      composed: true
    }));
  } catch {}
  try {
    element.blur?.();
  } catch {}
}
export async function fillSelectField(field, values) {
  const label = field.label;
  const targetValue = (values?.[0] ?? "").trim();
  if (!targetValue) throw new FillError(`(Select) No value to select for label: "${label}" (backend may not have returned this field)`);
  const selectElement = resolveSelectElement(field.$input, label);
  if (!selectElement) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (typeof selectElement.tagName === "string" && String(selectElement.tagName).toLowerCase() === "sdf-select-simple") {
    await selectSdfOption(selectElement, targetValue);
    return;
  }
  if (selectElement instanceof HTMLSelectElement) {
    if (!selectElement.isConnected || selectElement.matches(":disabled") || selectElement.getAttribute("aria-disabled") === "true") return false;
    selectElement.focus();
    await delay(100);
    const matchedOption = Array.from(selectElement.options).find(option => option.textContent?.trim().toLowerCase() === targetValue.toLowerCase() || option.value.toLowerCase() === targetValue.toLowerCase());
    if (matchedOption) {
      if (matchedOption.disabled || matchedOption.parentElement instanceof HTMLOptGroupElement && matchedOption.parentElement.disabled) return false;
      selectElement.value = matchedOption.value;
      selectElement.dispatchEvent(createEvent(selectElement, "input", {
        bubbles: true
      }));
      selectElement.dispatchEvent(createEvent(selectElement, "change", {
        bubbles: true
      }));
      await delay(100);
      selectElement.blur();
      await delay(100);
    } else throw new FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    return selectElement.isConnected && !selectElement.matches(":disabled") && selectElement.getAttribute("aria-invalid") !== "true" && selectElement.validity.valid && selectElement.value === matchedOption.value && selectElement.selectedOptions[0] === matchedOption;
  }
  if (selectElement instanceof HTMLInputElement) {
    selectElement.focus();
    await delay(150);
    const dropdownButton = selectElement.parentElement?.querySelector<HTMLButtonElement>('button[aria-label*="Open"], button[class*="dropdown"], button[class*="arrow"]');
    if (dropdownButton) {
      dropdownButton.click();
      await delay(300);
    }
    selectElement.value = targetValue;
    selectElement.dispatchEvent(createEvent(selectElement, "input", {
      bubbles: true
    }));
    await delay(300);
    const listboxIds = (selectElement.getAttribute("aria-controls") || selectElement.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean);
    const ownerDocument = selectElement.ownerDocument;
    const listbox = listboxIds.length ? listboxIds.map(listboxId => ownerDocument.getElementById(listboxId)).find(candidate => candidate?.getAttribute("role") === "listbox") : (() => {
      const visibleListboxes = Array.from(ownerDocument.querySelectorAll('[role="listbox"]')).filter(listboxElement => !listboxElement.closest('[hidden], [aria-hidden="true"], [inert]') && ownerDocument.defaultView?.getComputedStyle(listboxElement).display !== "none");
      return visibleListboxes.length === 1 ? visibleListboxes[0] : null;
    })();
    if (listbox) {
      const optionNodes = getOrderedNodesSafe('.//*[@role="option"]', listbox);
      const matchedOptionNode = optionNodes.find(optionNode => {
        const optionText = optionNode.textContent?.trim().toLowerCase() || "";
        return isExactChoiceMatch(optionText, targetValue.toLowerCase());
      });
      if (matchedOptionNode) {
        matchedOptionNode.click();
        await delay(200);
      }
    }
    selectElement.blur();
    await delay(100);
  }
}
function getPhoneFormGroup(input) {
  const rootNode = input.getRootNode?.();
  const shadowHost = rootNode?.host;
  const phoneGroup = shadowHost?.closest?.("adp-form-group[data-name='phone']");
  return phoneGroup || (typeof document !== "undefined" ? document.querySelector("adp-form-group[data-name='phone']") : null);
}
function getPhoneCountrySelect(input) {
  const phoneGroup = getPhoneFormGroup(input);
  const phoneNumberInput = phoneGroup?.querySelector("sdf-phone-number-input");
  return phoneNumberInput ? querySelectorDeep('sdf-select-simple[embedded-context="phone-number"]', phoneNumberInput) : input;
}
export function getCurrentAdpMyJobsPhoneInput(input) {
  const phoneGroup = getPhoneFormGroup(input);
  const phoneNumberInput = phoneGroup?.querySelector("sdf-phone-number-input");
  const telInput = phoneNumberInput ? querySelectorDeep('input[type="tel"], input', phoneNumberInput) : null;
  return telInput || input;
}
function getPhoneCountryOptions(countrySelect) {
  return getSelectOptions(countrySelect).map(item => {
    const countryName = item.getAttribute("aria-label")?.trim() || item.textContent?.replace(/\s+/g, " ").trim() || "";
    const iso2 = item.getAttribute("value")?.trim().toLowerCase() || "";
    const country = getCountryByIso2(iso2);
    return {
      countryName,
      dialCode: country?.dialCode || "",
      iso2,
      label: countryName,
      element: item
    };
  }).filter(countryOption => countryOption.countryName && countryOption.dialCode);
}
function createPhoneCountryMatcher(targetCountry) {
  const normalizedName = normalizeText(targetCountry.countryName);
  const normalizedIso2 = normalizeText(targetCountry.iso2 || "");
  return (text, ariaLabel, optionValue) => [text, ariaLabel, optionValue].some(candidate => {
    const normalizedCandidate = normalizeText(candidate);
    return normalizedCandidate === normalizedName || normalizedCandidate === normalizedIso2;
  });
}
function resolveFallbackPhoneCountry(answer) {
  const iso2 = resolvePhoneCountryIso2({
    answer
  });
  const country = getCountryByIso2(iso2);
  return country ? {
    countryName: country.name,
    dialCode: country.dialCode,
    iso2: country.iso2,
    label: country.name,
    element: null
  } : null;
}
export async function fillAdpMyJobsPhoneCountryCode(field, values) {
  if (field.label !== PHONE_COUNTRY_CODE_LABEL) return false;
  const answer = String(values?.[0] ?? "").trim();
  const countrySelect = getPhoneCountrySelect(field.$input);
  const countryOptions = countrySelect ? getPhoneCountryOptions(countrySelect) : [];
  const matchedOption = findPhoneCountryOption(answer, countryOptions, {
    bareDialPolicy: "reject-shared"
  });
  const fallbackOption = matchedOption ? null : resolveFallbackPhoneCountry(answer);
  const targetOption = matchedOption || fallbackOption;
  const matcher = targetOption ? createPhoneCountryMatcher(targetOption) : undefined;
  const currentMatches = !!(countrySelect && targetOption && matcher && isSdfSelectValueSelected(countrySelect, targetOption.countryName, matcher));
  console.debug("[ADP MyJobs][PhoneCountryCode] selection resolved", {
    hasAnswer: !!answer,
    optionCount: countryOptions.length,
    targetFound: !!matchedOption,
    fallbackTargetFound: !!fallbackOption,
    currentMatches
  });
  if (!countrySelect || !targetOption || !matcher) return false;
  if (currentMatches) return true;
  await selectSdfOption(countrySelect, targetOption.countryName, matcher);
  const committed = isSdfSelectValueSelected(countrySelect, targetOption.countryName, matcher);
  console.debug("[ADP MyJobs][PhoneCountryCode] selection committed", {
    committed
  });
  return committed;
}
export async function commitAdpMyJobsSdfHostValue(host, value) {
  const marker = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  host.setAttribute("data-ti-sdf-target", marker);
  try {
    const response = await sendToBackground({
      name: "setAdpSdfValue",
      body: {
        marker,
        value
      }
    });
    return response?.success ? String(response.value ?? "") : "";
  } catch (error) {
    console.warn("[ADP MyJobs][SdfValue] main world write failed", {
      error: String(error)
    });
    return "";
  } finally {
    host.removeAttribute("data-ti-sdf-target");
  }
}
export async function fillAdpMyJobsPhoneNumber(input, phoneNumber, commitValue = commitAdpMyJobsSdfHostValue) {
  const phoneInput = getCurrentAdpMyJobsPhoneInput(input);
  const phoneHost = phoneInput.getRootNode?.()?.host;
  const expectedDigits = phoneNumber.replace(/\D/g, "");
  if (!expectedDigits || phoneHost?.tagName?.toLowerCase() !== "sdf-phone-number-input") return false;
  const actualDigits = (await commitValue(phoneHost, expectedDigits)).replace(/\D/g, "");
  const committed = actualDigits.endsWith(expectedDigits) && actualDigits.length - expectedDigits.length <= 3;
  console.debug("[ADP MyJobs][PhoneCountryCode] national phone readback", {
    expectedLength: expectedDigits.length,
    actualLength: actualDigits.length,
    committed
  });
  return committed;
}
async function selectCountryWithRollback(countrySelect, country) {
  const previousCountry = getSelectedOptionText(countrySelect);
  try {
    await selectSdfOption(countrySelect, country, createCountryOptionMatcher(country));
  } catch (error) {
    await restoreContactCountry(countrySelect, previousCountry, createCountryOptionMatcher(previousCountry));
    throw error;
  }
}
export async function fillAutofillInfoContactLocationSelects(contactLocation) {
  const result = {
    country: false,
    state: false
  };
  const {
    country,
    state
  } = contactLocation;
  if (!country && !state) return result;
  const countrySelect = getContactLocationSelect("country");
  if (country && countrySelect && !isSdfSelectValueSelected(countrySelect, country, createCountryOptionMatcher(country))) {
    try {
      await selectCountryWithRollback(countrySelect, country);
    } catch (error) {
      console.warn("[ADP MyJobs] Failed to fill contact country:", error);
    }
    await delay(600);
  }
  result.country = !!(country && countrySelect && isSdfSelectValueSelected(countrySelect, country, createCountryOptionMatcher(country)));
  const stateSelect = getContactLocationSelect("state");
  const isCountryReady = !country || result.country;
  if (state && stateSelect && isCountryReady && !isSdfSelectValueSelected(stateSelect, state)) try {
    await selectSdfOption(stateSelect, state);
  } catch (stateError) {
    console.warn("[ADP MyJobs] Failed to fill contact state:", stateError);
  }
  result.state = !!(state && stateSelect && isSdfSelectValueSelected(stateSelect, state));
  return result;
}
function getContactLocationSelect(groupName) {
  return findSelectByGroupName(groupName);
}
function findSelectByGroupName(groupName) {
  const normalizedName = groupName.toLowerCase();
  const formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]")).filter(formGroup => formGroup.getAttribute("data-name")?.toLowerCase() === normalizedName);
  const selects = formGroups.flatMap(matchedGroup => Array.from(matchedGroup.querySelectorAll("sdf-select-simple")));
  return selects.find(select => isElementVisible(select)) || selects.find(connectedSelect => connectedSelect.isConnected) || null;
}
function isInFormGroup(element, groupName) {
  return element?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() === groupName;
}
function isVisibleSelectInGroup(element, groupName) {
  return element && isInFormGroup(element, groupName) && isElementVisible(element);
}
function isSdfSelectValueSelected(select, expectedValue, matcher?) {
  const normalizedExpected = normalizeText(expectedValue);
  if (!normalizedExpected) return false;
  const matchesExpected = (text, ariaLabel = "", optionValue = "") => matcher ? matcher(text, ariaLabel, optionValue) : [text, ariaLabel, optionValue].some(candidate => normalizeText(candidate) === normalizedExpected);
  const shadowRoot = select.shadowRoot;
  const selectedLabel = shadowRoot?.querySelector?.("#selected-label span, [part='selected-label'] span, #selected-label")?.textContent || "";
  if (matchesExpected(selectedLabel)) return true;
  const selectedItems = Array.from(select.querySelectorAll('sdf-select-item[aria-selected="true"], sdf-select-item[selected]'));
  return selectedItems.some(item => matchesExpected(item.textContent || "", item.getAttribute("aria-label") || "", item.getAttribute("value") || ""));
}
function createCountryOptionMatcher(country) {
  return (text, ariaLabel, optionValue) => [text, ariaLabel, optionValue].some(candidate => isAdpCountryOptionMatch(country, candidate));
}
function getSelectedOptionText(select) {
  const shadowRoot = select.shadowRoot;
  const selectedLabel = shadowRoot?.querySelector?.("#selected-label span, [part='selected-label'] span, #selected-label")?.textContent?.replace(/\s+/g, " ").trim() || "";
  if (selectedLabel) return selectedLabel;
  const selectedItem = shadowRoot?.querySelector?.('sdf-select-item[aria-selected="true"], sdf-select-item[selected]') || select.querySelector('sdf-select-item[aria-selected="true"], sdf-select-item[selected]');
  return selectedItem?.textContent?.replace(/\s+/g, " ").trim() || selectedItem?.getAttribute("aria-label")?.trim() || selectedItem?.getAttribute("value")?.trim() || "";
}
async function restoreContactCountry(select, previousCountry, matcher) {
  if (!(!previousCountry || isSdfSelectValueSelected(select, previousCountry, matcher))) try {
    await selectSdfOption(select, previousCountry, matcher);
  } catch (error) {
    console.warn("[ADP MyJobs] Failed to restore contact country:", error);
  }
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
function resolveSelectElement(input, label) {
  const labelGroupName = getGroupNameFromLabel(label);
  const inputGroupName = input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "";
  const groupName = isMatchingGroupName(inputGroupName, labelGroupName) ? inputGroupName : labelGroupName || inputGroupName;
  if (!groupName || isVisibleSelectInGroup(input, groupName)) return input;
  const groupSelect = findSelectByGroupName(groupName);
  return groupSelect || input;
}
function isMatchingGroupName(inputGroupName, labelGroupName) {
  return !!inputGroupName && (!labelGroupName || inputGroupName === labelGroupName || labelGroupName === "phonetype" && /^phone\d*type$/.test(inputGroupName));
}
function getGroupNameFromLabel(label) {
  const normalizedLabel = label.replace(/\u00a0/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return normalizedLabel === "country" ? "country" : normalizedLabel === "phone type" ? "phonetype" : normalizedLabel === "state" || normalizedLabel === "province" || normalizedLabel === "state/province" || normalizedLabel === "state / province" || normalizedLabel === "province/state" || normalizedLabel === "province / state" ? "state" : "";
}
export async function fillCheckboxField(field, values) {
  const label = field.label;
  if (!values || values.length === 0) return;
  const checkboxes = field.$checkboxs || [];
  if (checkboxes.length !== 0) for (const checkbox of checkboxes) {
    if (checkbox instanceof HTMLInputElement) {
      const inputCheckbox = checkbox;
      const labelElement = findCheckboxLabel(inputCheckbox);
      const labelText = labelElement?.textContent?.trim().toLowerCase() || "";
      const shouldCheck = values.some(answer => {
        const normalizedAnswer = String(answer).toLowerCase();
        return isExactChoiceMatch(labelText, normalizedAnswer) || checkboxes.length === 1 && ["true", "yes", "y", "on", "1"].includes(normalizedAnswer);
      });
      if (inputCheckbox.checked !== shouldCheck) {
        inputCheckbox.click();
        await delay(100);
      }
      continue;
    }
    const sdfCheckbox = checkbox;
    const isChecked = sdfCheckbox.getAttribute("aria-checked") === "true";
    const checkboxLabel = sdfCheckbox.getAttribute("label") || sdfCheckbox.textContent || (checkboxes.length === 1 ? label : "");
    const shouldBeChecked = values.some(answerValue => isExactChoiceMatch(checkboxLabel, answerValue) || checkboxes.length === 1 && ["true", "yes", "y", "on", "1"].includes(String(answerValue).toLowerCase().trim()));
    if (isChecked !== shouldBeChecked) {
      sdfCheckbox.click();
      await delay(100);
    }
  }
}
export async function fillRadioGroupFiled(field, values) {
  const label = field.label;
  const answer = values?.[0];
  if (!answer) return;
  const radios = (field.$radios || []).filter(isSdfRadioAvailable);
  if (radios.length === 0) return;
  const normalizedAnswer = String(answer).trim().toLowerCase();
  const matchedRadio = findExactChoice(radios, normalizedAnswer, getSdfRadioButtonText, radio => radio.getAttribute("value"));
  if (!matchedRadio) throw new FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  const targetRadio = matchedRadio;
  const radioGroup = field.$radioParent || targetRadio.closest("sdf-radio-group") || targetRadio;
  const otherRadios = radios.filter(candidateRadio => candidateRadio !== targetRadio);
  await clickSdfRadio(targetRadio);
  const startTime = Date.now();
  while (Date.now() - startTime < 1200) {
    const isTargetChecked = targetRadio.getAttribute("aria-checked") === "true";
    const areOthersUnchecked = otherRadios.every(otherRadio => otherRadio.getAttribute("aria-checked") !== "true");
    const groupValue = radioGroup?.value;
    if (isTargetChecked && (areOthersUnchecked || groupValue)) break;
    await delay(60);
  }
  blurField(radioGroup);
  await delay(200);
}
function findCheckboxLabel(checkbox) {
  const associatedLabel = checkbox.labels?.[0];
  if (associatedLabel) return associatedLabel;
  const wrappingLabel = checkbox.closest("label");
  if (wrappingLabel) return wrappingLabel;
  if (checkbox.id) {
    const labelForId = document.querySelector(`label[for="${checkbox.id}"]`);
    if (labelForId) return labelForId;
  }
  const container = checkbox.closest("label, div, fieldset");
  if (container) {
    const nestedLabel = container.querySelector("label");
    if (nestedLabel) return nestedLabel;
  }
  return null;
}
async function clickSdfRadio(radio) {
  const shadowRoot = radio.shadowRoot;
  const innerControl = shadowRoot?.querySelector('[role="radio"]') || shadowRoot?.querySelector("button") || shadowRoot?.querySelector("input") || null;
  const clickTarget = innerControl || radio;
  triggerEvents(clickTarget, ["focus", "mousedown", "mouseup"]);
  try {
    const ownerWindow = getOwnerWindow(clickTarget);
    clickTarget.dispatchEvent(new ownerWindow.MouseEvent("click", {
      bubbles: true,
      composed: true,
      cancelable: true
    }));
  } catch {}
  try {
    clickTarget.click();
  } catch {}
  if (clickTarget !== radio) {
    try {
      const radioWindow = getOwnerWindow(radio);
      radio.dispatchEvent(new radioWindow.MouseEvent("click", {
        bubbles: true,
        composed: true,
        cancelable: true
      }));
    } catch {}
    try {
      radio.click();
    } catch {}
  }
  triggerEvents(clickTarget, ["click", "change"]);
  await delay(120);
}
function findListbox(root, select) {
  const selectListbox = querySelectorDeep("sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content [role='listbox'], sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content #listbox, sdf-floating-pane:not(.floating-pane-hidden) .list.floating-pane-content [role='listbox'], [role='listbox'], #listbox", select);
  if (selectListbox) return selectListbox;
  const rootListbox = querySelectorDeep("sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content [role='listbox'], sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content #listbox, .floating-pane-content [role='listbox'], .floating-pane-content #listbox, .list.floating-pane-content [role='listbox']", root);
  if (rootListbox) return rootListbox;
  const floatingPane = querySelectorDeep("sdf-floating-pane", select);
  if (floatingPane) {
    const paneListbox = querySelectorDeep("[role='listbox'], #listbox", floatingPane);
    if (paneListbox) return paneListbox;
  }
  return root.querySelector(".floating-pane-content #listbox") || root.querySelector(".list.floating-pane-content [role='listbox']") || root.querySelector(".floating-pane-content [role='listbox']") || root.querySelector("[role='listbox']") || querySelectorDeep("[role='listbox']", select);
}
function findVisibleFilterInput(select) {
  const selectFilterInputs = select ? querySelectorAllDeep(FILTER_SELECTOR, select) : [];
  const documentFilterInputs = querySelectorAllDeep(`sdf-floating-pane:not(.floating-pane-hidden) ${FILTER_SELECTOR}, ${FILTER_SELECTOR}`, document);
  const uniqueFilterInputs = [...selectFilterInputs, ...documentFilterInputs].filter((filterInput, index, allInputs) => allInputs.indexOf(filterInput) === index);
  return uniqueFilterInputs.find(candidateInput => isElementVisible(candidateInput)) || null;
}
function clearFilterInput(filterInput) {
  try {
    filterInput.select?.();
  } catch {}
  try {
    filterInput.ownerDocument.execCommand?.("delete");
  } catch {}
  setNativeInputValue(filterInput, "");
}
function setNativeInputValue(input, value) {
  const ownerWindow = getOwnerWindow(input);
  const valueDescriptor = Object.getOwnPropertyDescriptor(ownerWindow.HTMLInputElement.prototype, "value");
  valueDescriptor?.set?.call(input, value);
}
function dispatchFilterInputEvents(filterInput, filterText, select, eventOptions: Record<string, any> = {}) {
  const ownerWindow = getOwnerWindow(filterInput);
  const inputData = eventOptions.data ?? filterText;
  const key = eventOptions.key ?? (inputData.length === 1 ? inputData : "Unidentified");
  const code = eventOptions.code ?? getKeyboardCode(key);
  filterInput.dispatchEvent(new ownerWindow.KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    composed: true,
    key,
    code
  }));
  if (inputData) filterInput.dispatchEvent(new ownerWindow.KeyboardEvent("keypress", {
    bubbles: true,
    cancelable: true,
    composed: true,
    key,
    code
  }));
  try {
    filterInput.dispatchEvent(new ownerWindow.InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      data: inputData,
      inputType: eventOptions.inputType || (inputData ? "insertText" : "deleteContentBackward")
    }));
  } catch {}
  filterInput.dispatchEvent(new ownerWindow.InputEvent("input", {
    bubbles: true,
    cancelable: true,
    composed: true,
    data: inputData,
    inputType: eventOptions.inputType || (inputData ? "insertText" : "deleteContentBackward")
  }));
  filterInput.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: filterText
  }));
  filterInput.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: {
      value: filterText,
      filterText,
      search: filterText
    }
  }));
  try {
    select?.setAttribute("search", filterText);
  } catch {}
  select?.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: filterText
  }));
  select?.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
    bubbles: true,
    cancelable: true,
    composed: true,
    detail: {
      value: filterText,
      filterText,
      search: filterText
    }
  }));
  filterInput.dispatchEvent(new ownerWindow.KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    composed: true,
    key,
    code
  }));
  filterInput.dispatchEvent(new ownerWindow.Event("change", {
    bubbles: true,
    cancelable: true,
    composed: true
  }));
}
function getKeyboardCode(key) {
  return /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^[0-9]$/.test(key) ? `Digit${key}` : key === " " ? "Space" : key === "Backspace" ? "Backspace" : "";
}
function getSelectItemsInViewport() {
  const selectItems = querySelectorAllDeep("sdf-select-item", document.body);
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  return selectItems.filter(item => {
    const rect = item.getBoundingClientRect?.();
    return !!rect && !(rect.width <= 0) && !(rect.height <= 0) && rect.top < viewportHeight && rect.left < viewportWidth && rect.bottom > 0 && rect.right > 0;
  });
}
function getSelectOptions(select) {
  const shadowRoot = select.shadowRoot;
  const shadowOptions = shadowRoot ? Array.from(shadowRoot.querySelectorAll("sdf-select-item, [role='option']")) : [];
  return shadowOptions.length > 0 ? shadowOptions.filter(option => {
    const optionText = option.textContent?.replace(/\s+/g, " ").trim() || option.getAttribute("aria-label")?.trim() || option.getAttribute("value")?.trim() || "";
    return !!optionText;
  }) : querySelectorAllDeep("sdf-select-item, [role='option']", select);
}
function getListboxOptions(listbox) {
  const selectItems = Array.from(listbox.querySelectorAll("sdf-select-item"));
  const roleOptions = Array.from(listbox.querySelectorAll("[role='option']"));
  return selectItems.length > 0 ? selectItems : roleOptions;
}
function isElementVisible(element) {
  if (!element) return false;
  const computedStyle = window.getComputedStyle(element);
  if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect?.();
  return !!rect && rect.width > 0 && rect.height > 0;
}
function getVisibleSelectOptions(select) {
  const listbox = findListbox(document, select);
  if (isElementVisible(listbox)) {
    const listboxOptions = getListboxOptions(listbox);
    if (listboxOptions.length > 0) return listboxOptions;
  }
  const visibleOptions = getSelectOptions(select).filter(option => isElementVisible(option));
  return visibleOptions.length > 0 ? visibleOptions : getSelectItemsInViewport();
}
async function selectSdfOption(select, optionText, matcher?) {
  const trimmedText = optionText.trim();
  const lowerText = trimmedText.toLowerCase();
  await expandAdpMyJobsCollapsedSection(select);
  const selectInput = getVisibleSelectInput(select);
  const triggerElement = querySelectorDeep(".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded], [part='input-container'], .select-input, sdf-icon.expansion-control, [part='expansion-trigger-control']", select);
  const trigger = selectInput || (triggerElement && isElementVisible(triggerElement) ? triggerElement : null) || Array.from(select.querySelectorAll("button")).find(button => {
    const buttonId = (button.id || "").toLowerCase();
    const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return !buttonId.includes("clear") && !ariaLabel.includes("clear");
  }) || select;
  if (selectInput) {
    selectInput.focus();
    await delay(80);
  }
  await dispatchPointerClick(trigger);
  await delay(350);
  const listbox = findListbox(document, select);
  if (!isElementVisible(listbox)) {
    await dispatchPointerClick(select);
    await delay(350);
  }
  let options = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    const visibleOptions = getVisibleSelectOptions(select);
    if (visibleOptions.length > 0) {
      options = visibleOptions;
      break;
    }
    const currentListbox = findListbox(document, select);
    const isListboxVisible = isElementVisible(currentListbox);
    if (currentListbox && isListboxVisible) {
      const selectItems = Array.from(currentListbox.querySelectorAll("sdf-select-item"));
      const roleOptions = Array.from(currentListbox.querySelectorAll("[role='option']"));
      const listboxOptions = selectItems.length > 0 ? selectItems : roleOptions;
      if (listboxOptions.length > 0) {
        options = listboxOptions;
        break;
      }
    }
    await delay(100);
  }
  if (options.length === 0) options = getSelectItemsInViewport();
  if (options.length === 0) throw new FillError(`(Select) No options found for: "${trimmedText}"`);
  let matchIndex = findMatchingOptionIndex(options, trimmedText, lowerText, matcher);
  if (matchIndex < 0) {
    await resetSelectFilter(select);
    const scrolledOption = await findOptionByScrollingToIndex(select, trimmedText, lowerText, matcher);
    if (scrolledOption) {
      options = [scrolledOption];
      matchIndex = 0;
    }
  }
  if (matchIndex < 0) {
    const lazyLoadedOption = await findOptionByScrollingList(select, trimmedText, lowerText, matcher);
    if (lazyLoadedOption) {
      options = [lazyLoadedOption];
      matchIndex = 0;
    }
  }
  if (matchIndex < 0) for (let retryAttempt = 0; retryAttempt < 35; retryAttempt++) {
    const retryListbox = findListbox(document, select);
    const retryOptions = getVisibleSelectOptions(select);
    if (retryOptions.length === 0 && retryListbox && isElementVisible(retryListbox)) retryOptions.push(...Array.from(retryListbox.querySelectorAll("sdf-select-item, [role='option']")));
    if (retryOptions.length === 0) retryOptions.push(...getSelectItemsInViewport());
    if (retryOptions.length > 0 && (matchIndex = findMatchingOptionIndex(options = retryOptions, trimmedText, lowerText, matcher)) >= 0) break;
    await delay(100);
  }
  if (matchIndex < 0) {
    document.body.click();
    throw new FillError(`(Select) Option "${optionText}" not found in list`);
  }
  const targetOption = options[matchIndex];
  const optionValue = targetOption.getAttribute("value");
  await clickSelectOption(targetOption, select, optionValue);
  await delay(400);
  if (!isSdfSelectValueSelected(select, trimmedText, matcher)) throw new FillError(`(Select) Option "${optionText}" was not selected`);
  closeSelectDropdown(select);
  blurField(select);
}
async function dispatchPointerClick(element) {
  try {
    element.scrollIntoView?.({
      block: "center",
      inline: "nearest"
    });
  } catch {}
  await delay(50);
  const ownerWindow = getOwnerWindow(element);
  const eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: ownerWindow
  };
  try {
    element.dispatchEvent(new ownerWindow.PointerEvent("pointerdown", eventInit));
    element.dispatchEvent(new ownerWindow.PointerEvent("pointerup", eventInit));
  } catch {}
  try {
    element.dispatchEvent(new ownerWindow.MouseEvent("mousedown", eventInit));
    element.dispatchEvent(new ownerWindow.MouseEvent("mouseup", eventInit));
    element.dispatchEvent(new ownerWindow.MouseEvent("click", eventInit));
  } catch {
    triggerEvents(element, ["mousedown", "mouseup", "click"]);
  }
}
async function resetSelectFilter(select) {
  const filterInput = findVisibleFilterInput(select);
  if (!filterInput?.value) return;
  const clearButton = findFilterClearButton(select);
  if (clearButton) {
    await dispatchPointerClick(clearButton);
    await delay(250);
  }
  if (filterInput.value) {
    clearFilterInput(filterInput);
    dispatchFilterInputEvents(filterInput, "", select, {
      inputType: "deleteContentBackward"
    });
    await delay(250);
  }
  closeSelectDropdown(select);
  await delay(150);
  await dispatchPointerClick(select);
  await delay(350);
}
function findFilterClearButton(select) {
  const clearButtons = querySelectorAllDeep(CLEAR_BUTTON_SELECTOR, select);
  return clearButtons.find(button => isElementVisible(button)) || null;
}
function getVisibleSelectInput(select) {
  const input = querySelectorDeep("input", select);
  return input && isElementVisible(input) ? input : null;
}
async function findOptionByScrollingToIndex(select, optionText, lowerText, matcher) {
  const allOptions = getSelectOptions(select);
  const optionIndex = findMatchingOptionIndex(allOptions, optionText, lowerText, matcher);
  if (optionIndex < 0) return null;
  try {
    allOptions[optionIndex].scrollIntoView({
      block: "center",
      inline: "nearest"
    });
  } catch {}
  await scrollListboxToIndex(select, optionIndex);
  await delay(350);
  const visibleOptions = getVisibleSelectOptions(select);
  const visibleIndex = findMatchingOptionIndex(visibleOptions, optionText, lowerText, matcher);
  if (visibleIndex >= 0) return visibleOptions[visibleIndex];
  const targetOption = allOptions[optionIndex];
  return isElementVisible(targetOption) ? targetOption : null;
}
async function scrollListboxToIndex(select, optionIndex) {
  const listbox = findListbox(document, select);
  const visibleOptions = getVisibleSelectOptions(select);
  const scrollContainer = findScrollableAncestor(listbox, visibleOptions);
  const scrollTarget = scrollContainer || listbox;
  if (!scrollTarget || optionIndex < 0) return;
  const optionHeights = visibleOptions.map(option => option.getBoundingClientRect?.().height || 0).filter(height => height > 0);
  const optionHeight = optionHeights[0] || 40;
  const viewportHeight = scrollContainer?.clientHeight || listbox?.clientHeight || 6 * optionHeight;
  const scrollTop = Math.max(0, optionIndex * optionHeight - Math.floor(viewportHeight / 2));
  try {
    scrollTarget.scrollTop = scrollTop;
    const ownerWindow = getOwnerWindow(scrollTarget);
    scrollTarget.dispatchEvent(new ownerWindow.WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      composed: true,
      deltaY: scrollTop
    }));
    scrollTarget.dispatchEvent(createEvent(scrollTarget, "scroll", {
      bubbles: true
    }));
  } catch {}
  await delay(250);
}
async function findOptionByScrollingList(select, optionText, lowerText, matcher) {
  clearFilterValue(select);
  await delay(250);
  const startTime = Date.now();
  let lastChangeTime = startTime;
  let lastSignature = "";
  for (let attempt = 0; attempt < 80; attempt++) {
    const visibleOptions = getVisibleSelectOptions(select);
    const matchIndex = findMatchingOptionIndex(visibleOptions, optionText, lowerText, matcher);
    if (matchIndex >= 0) return visibleOptions[matchIndex];
    const signature = getOptionsSignature(visibleOptions);
    if (signature !== lastSignature) {
      lastSignature = signature;
      lastChangeTime = Date.now();
    } else if (Date.now() - lastChangeTime >= SCROLL_STALL_TIMEOUT_MS) break;
    if (Date.now() - startTime >= SCROLL_SEARCH_TIMEOUT_MS) break;
    await scrollListboxDown(select, visibleOptions);
  }
  return null;
}
function clearFilterValue(select) {
  const filterInput = querySelectorDeep('input[part="filter-input"], input#select-filter-input, input.filter, input[aria-label*="filter" i], input[placeholder*="Filter" i]', select);
  if (filterInput && filterInput.value) {
    setNativeInputValue(filterInput, "");
    dispatchFilterInputEvents(filterInput, "", select, {
      inputType: "deleteContentBackward"
    });
  }
}
async function scrollListboxDown(select, options) {
  const listbox = findListbox(document, select);
  const scrollContainer = findScrollableAncestor(listbox, options);
  const wheelTarget = scrollContainer || listbox || options[options.length - 1] || select;
  const lastOption = options[options.length - 1];
  try {
    lastOption?.scrollIntoView({
      block: "end",
      inline: "nearest"
    });
  } catch {}
  try {
    if (scrollContainer) {
      const ownerWindow = getOwnerWindow(scrollContainer);
      scrollContainer.scrollTop = Math.min(scrollContainer.scrollHeight, scrollContainer.scrollTop + Math.max(360, scrollContainer.clientHeight));
      scrollContainer.dispatchEvent(new ownerWindow.WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        composed: true,
        deltaY: 900
      }));
      scrollContainer.dispatchEvent(createEvent(scrollContainer, "scroll", {
        bubbles: true
      }));
    } else if (listbox) {
      listbox.scrollTop = listbox.scrollHeight;
      listbox.dispatchEvent(createEvent(listbox, "scroll", {
        bubbles: true
      }));
    }
  } catch {}
  try {
    const wheelWindow = getOwnerWindow(wheelTarget);
    wheelTarget.dispatchEvent(new wheelWindow.WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      composed: true,
      deltaY: 900
    }));
  } catch {}
  await delay(350);
}
function findScrollableAncestor(listbox, options) {
  let ancestor = (listbox || options[options.length - 1])?.parentElement || null;
  while (ancestor && ancestor !== document.body) {
    const computedStyle = window.getComputedStyle(ancestor);
    const isScrollable = ancestor.scrollHeight > ancestor.clientHeight && ["auto", "scroll", "overlay"].includes(computedStyle.overflowY);
    if (isScrollable) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getOptionsSignature(options) {
  const lastOptionTexts = options.slice(-3).map(option => (option.textContent || option.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());
  return `${options.length}:${lastOptionTexts.join("|")}`;
}
function closeSelectDropdown(select) {
  const ownerWindow = getOwnerWindow(select || document.body);
  try {
    document.dispatchEvent(new ownerWindow.KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      composed: true,
      key: "Escape",
      code: "Escape"
    }));
    document.dispatchEvent(new ownerWindow.KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      composed: true,
      key: "Escape",
      code: "Escape"
    }));
  } catch {}
  try {
    document.body.click();
  } catch {}
  const openSelects = Array.from(document.querySelectorAll("sdf-select-simple.open"));
  for (const openSelect of openSelects) {
    openSelect.classList.remove("open");
    hideFloatingPanes(openSelect);
    blurField(openSelect);
  }
  select?.classList.remove("open");
  if (select) hideFloatingPanes(select);
}
function hideFloatingPanes(select) {
  const floatingPanes = querySelectorAllDeep("sdf-floating-pane", select);
  for (const pane of floatingPanes) {
    pane.classList.add("floating-pane-hidden");
    pane.setAttribute("aria-hidden", "true");
  }
}
async function clickSelectOption(option, _select, _optionValue) {
  try {
    option.scrollIntoView({
      block: "nearest",
      inline: "nearest"
    });
    await delay(80);
    const innerSpan = option.querySelector("span");
    const clickTarget = innerSpan || option;
    const ownerWindow = getOwnerWindow(clickTarget);
    const eventInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: ownerWindow
    };
    try {
      clickTarget.dispatchEvent(new ownerWindow.PointerEvent("pointerdown", eventInit));
      clickTarget.dispatchEvent(new ownerWindow.PointerEvent("pointerup", eventInit));
    } catch {}
    try {
      clickTarget.dispatchEvent(new ownerWindow.MouseEvent("mousedown", eventInit));
      clickTarget.dispatchEvent(new ownerWindow.MouseEvent("mouseup", eventInit));
    } catch {
      triggerEvents(clickTarget, ["mousedown", "mouseup"]);
    }
    await delay(50);
    try {
      clickTarget.dispatchEvent(new ownerWindow.MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: ownerWindow
      }));
    } catch {}
    try {
      clickTarget.click();
    } catch {}
    if (innerSpan) {
      const optionWindow = getOwnerWindow(option);
      try {
        option.dispatchEvent(new optionWindow.MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: optionWindow
        }));
        option.dispatchEvent(new optionWindow.MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: optionWindow
        }));
      } catch {
        triggerEvents(option, ["mousedown", "click"]);
      }
      option.click();
    }
    await delay(150);
  } catch {}
}
function findMatchingOptionIndex(options, optionText, lowerText, matcher) {
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    const text = (option.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    const ariaLabel = (option.getAttribute("aria-label") || "").trim().toLowerCase();
    const lowerValue = (option.getAttribute("value") || "").trim().toLowerCase();
    const rawValue = (option.getAttribute("value") || "").trim();
    if (matcher?.(option.textContent || "", option.getAttribute("aria-label") || "", rawValue) || !matcher && (text && isExactChoiceMatch(text, lowerText) || ariaLabel && isExactChoiceMatch(ariaLabel, lowerText) || lowerValue && (lowerValue === lowerText || rawValue === optionText || isExactChoiceMatch(lowerValue, lowerText)))) return i;
  }
  return -1;
}
function querySelectorAllDeep(selector, root: ParentNode = document) {
  const rootNode = root;
  const matches = [];
  const collectMatches = node => {
    matches.push(...Array.from(node.querySelectorAll(selector)));
  };
  collectMatches(rootNode);
  const queue = [];
  const enqueueChildren = element => {
    if (element instanceof ShadowRoot) {
      queue.push(...Array.from(element.children));
      return;
    }
    if (element.shadowRoot) queue.push(element.shadowRoot);
    queue.push(...Array.from(element.children));
  };
  if (rootNode instanceof Document) queue.push(...Array.from(rootNode.documentElement.children));else {
    if (rootNode instanceof HTMLElement && rootNode.shadowRoot) queue.push(rootNode.shadowRoot);
    queue.push(...Array.from(rootNode.children));
  }
  while (queue.length) {
    const currentNode = queue.shift();
    collectMatches(currentNode);
    enqueueChildren(currentNode);
  }
  return Array.from(new Set(matches));
}
