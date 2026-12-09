import { findExactChoice } from "../../fill/methods/choice-match";
import { delay } from "../../utils/delay";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { postCoverLetterStatus, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { normalizeComeetLabelText, isComeetRequiredField } from "./answer";
import { formatComeetPhoneValue, parseComeetPhoneCountryOption, findComeetPhoneCountryOption } from "./phone-country-code";
function getFormGroupLabelText(formGroup) {
  return normalizeComeetLabelText(formGroup?.querySelector("label.control-label.left")?.textContent);
}
function getFormGroupLabel(formGroup) {
  return formGroup?.querySelector("label.control-label.left") || null;
}
function buildUploadDom(container) {
  if (!container) return {
    container: null,
    input: null,
    statusRoot: null,
    uploadedState: null,
    deleteButton: null
  };
  const fileInput = container.querySelector('input[type="file"]');
  const describedById = fileInput?.getAttribute("aria-describedby")?.trim();
  const statusRoot = describedById ? container.querySelector(`#${CSS.escape(describedById)}`) : container.querySelector('[id$="aria-desc"]');
  const uploadedState = statusRoot?.querySelector("span.secondary");
  const deleteButton = uploadedState?.querySelector("i.removeButton, .removeButton");
  return {
    container,
    input: fileInput,
    statusRoot,
    uploadedState,
    deleteButton
  };
}
function getComeetResumeUploadDom() {
  const formGroups = Array.from(document.querySelectorAll(".form-group"));
  const resumeFormGroup = formGroups.find(formGroup => {
    const fileInput = formGroup.querySelector<HTMLInputElement>('input[type="file"]');
    if (!fileInput || fileInput.id === "coverLetter" || fileInput.name === "coverLetter") return false;
    const labelText = getFormGroupLabelText(formGroup).toLowerCase();
    return labelText.includes("resume") || labelText.includes("cv");
  }) || formGroups.find(formGroup => {
    const fileInput = formGroup.querySelector<HTMLInputElement>('input[type="file"]');
    return !!fileInput && fileInput.id !== "coverLetter" && fileInput.name !== "coverLetter";
  }) || null;
  return buildUploadDom(resumeFormGroup);
}
export function getComeetCoverLetterUploadDom() {
  const coverLetterFormGroup = document.querySelector(".form-group.field-cover-letter");
  return buildUploadDom(coverLetterFormGroup);
}
function isValidUploadDom(uploadDom) {
  return !!uploadDom.container && !!uploadDom.input && uploadDom.input.type === "file" && uploadDom.input.classList.contains("inputFiles") && !!uploadDom.statusRoot && uploadDom.input.getAttribute("aria-describedby") === uploadDom.statusRoot.id;
}
function isComeetUploadFormSupported() {
  const resumeDom = getComeetResumeUploadDom();
  const coverLetterDom = getComeetCoverLetterUploadDom();
  return isValidUploadDom(resumeDom) && isValidUploadDom(coverLetterDom) && !!coverLetterDom.input?.id && !!coverLetterDom.input?.name && coverLetterDom.input.id === "coverLetter" && coverLetterDom.input.name === "coverLetter" && resumeDom.input?.hasAttribute("data-file") === true && coverLetterDom.input.hasAttribute("data-file");
}
function isCoverLetterRequired() {
  const {
    container,
    input
  } = getComeetCoverLetterUploadDom();
  return isComeetRequiredField(input, getFormGroupLabel(container));
}
function getUploadedFileName(uploadDom) {
  const fileName = Array.from(uploadDom.uploadedState?.childNodes || []).filter(node => node.nodeType === Node.TEXT_NODE).map(textNode => textNode.textContent || "").join(" ").replace(/\s+/g, " ").trim();
  return fileName;
}
export function getComeetCoverLetterStatus() {
  return isComeetUploadFormSupported() ? isCoverLetterRequired() ? "required" : "optional" : "";
}
export function getComeetCoverLetterRequiredField() {
  const status = getComeetCoverLetterStatus();
  return status ? {
    label: "Cover Letter",
    required: status === "required",
    type: "file"
  } : null;
}
export function checkCoverLetter() {
  postCoverLetterStatus(getComeetCoverLetterStatus());
}
export async function fillInputTextField(input, value, phoneCountryCode, _label) {
  if (!input || typeof value !== "string" || !value.trim()) return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isEditable()) return false;
  const isPhoneInput = input.type === "tel" || input.classList.contains("iti__tel-input") || input.id?.toLowerCase().includes("phone") || input.id?.toLowerCase().includes("tel");
  const fillValue = isPhoneInput ? formatComeetPhoneValue(value, phoneCountryCode) : value;
  const probeInput = input.cloneNode();
  probeInput.value = fillValue;
  if (probeInput.value !== fillValue || !probeInput.checkValidity() || (input.focus(), await delay(100), !isEditable()) || (input.value = "", input.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), !isEditable())) return false;
  input.value = fillValue;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
  const normalizePhone = phone => phone.replace(/[\s().-]/g, "").replace(/^\+/, "");
  const expectedDigits = isPhoneInput ? normalizePhone(fillValue) : "";
  const isValueApplied = isPhoneInput ? /^\d+$/.test(expectedDigits) && normalizePhone(input.value) === expectedDigits : input.value === fillValue;
  return isEditable() && isValueApplied && input.checkValidity();
}
export async function fillPhoneCountryCode(phoneInput, countryCode) {
  try {
    if (!countryCode) return;
    const itiContainer = phoneInput.closest(".iti");
    if (!itiContainer) return;
    const selectedCountryButton = itiContainer.querySelector("button.iti__selected-country");
    if (!selectedCountryButton) return;
    const simulateClick = target => {
      target.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
      target.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
      target.dispatchEvent(new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
    };
    selectedCountryButton.focus();
    await delay(50);
    simulateClick(selectedCountryButton);
    await delay(300);
    let dropdownContent = itiContainer.querySelector(".iti__dropdown-content");
    let attempts = 0;
    while ((!dropdownContent || dropdownContent.classList.contains("iti__hide")) && attempts < 15) {
      await delay(100);
      dropdownContent = itiContainer.querySelector(".iti__dropdown-content");
      attempts++;
    }
    if (!dropdownContent || dropdownContent.classList.contains("iti__hide")) {
      simulateClick(selectedCountryButton);
      await delay(500);
      dropdownContent = itiContainer.querySelector(".iti__dropdown-content");
    }
    if (!dropdownContent || dropdownContent.classList.contains("iti__hide")) return;
    const countryList = dropdownContent.querySelector("ul.iti__country-list");
    if (!countryList) {
      simulateClick(selectedCountryButton);
      return;
    }
    const countryEntries = Array.from(countryList.querySelectorAll("li.iti__country")).map(countryItem => ({
      element: countryItem,
      option: parseComeetPhoneCountryOption(countryItem)
    }));
    const matchedOption = findComeetPhoneCountryOption(countryCode, countryEntries.map(({
      option
    }) => option));
    const matchedElement = countryEntries.find(({
      option
    }) => option === matchedOption)?.element;
    if (!matchedOption || !matchedElement) {
      simulateClick(selectedCountryButton);
      return;
    }
    const currentTitle = selectedCountryButton.getAttribute("title") || "";
    if (currentTitle.includes(matchedOption.countryName)) {
      simulateClick(selectedCountryButton);
      return;
    }
    matchedElement.scrollIntoView({
      block: "center"
    });
    await delay(150);
    matchedElement.focus();
    simulateClick(matchedElement);
    await delay(300);
    await delay(100);
    const updatedTitle = selectedCountryButton.getAttribute("title") || "";
    if (!updatedTitle.includes(matchedOption.countryName)) {
      matchedElement.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        bubbles: true
      }));
      await delay(200);
    }
  } catch (error) {}
}
export async function fillTextareaField(textarea, _value) {
  textarea.focus();
  await delay(100);
  textarea.value = "";
  textarea.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  textarea.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  textarea.blur();
  await delay(100);
}
export async function fillSelectField(rule, answer) {
  const input = rule.$input;
  const value = Array.isArray(answer) ? answer.length === 1 ? answer[0] : null : answer;
  const isEnabled = element => !!element?.isConnected && !element.matches(":disabled") && !element.hasAttribute("disabled") && element.getAttribute("aria-disabled") !== "true";
  if (!isEnabled(input) || typeof value !== "string" || !value.trim()) return false;
  if (input instanceof HTMLSelectElement) {
    if (input.multiple) return false;
    const options = Array.from(input.options);
    let matchedOptions = options.filter(option => (option.textContent?.trim() || option.value) === value);
    if (!matchedOptions.length) matchedOptions = options.filter(option => option.value === value);
    if (matchedOptions.length !== 1) return false;
    const targetOption = matchedOptions[0];
    const isTargetSelectable = () => isEnabled(input) && targetOption.closest("select") === input && !targetOption.disabled && !(targetOption.parentElement instanceof HTMLOptGroupElement && targetOption.parentElement.disabled);
    return !!isTargetSelectable() && options.filter(option => option.value === targetOption.value).length === 1 && (input.selectedIndex = options.indexOf(targetOption), input.dispatchEvent(new Event("input", {
      bubbles: true
    })), input.dispatchEvent(new Event("change", {
      bubbles: true
    })), await delay(100), isTargetSelectable() && targetOption.selected && input.value === targetOption.value && input.validity.valid && input.getAttribute("aria-invalid") !== "true");
  }
  if (!input.classList.contains("dropdown-toggle")) return false;
  const dropdown = input.closest("div.dropdown");
  if (!dropdown || (input.click(), await delay(300), !isEnabled(input))) return false;
  const menuItems = Array.from(dropdown.querySelectorAll("ul.dropdown-menu li"));
  const matchedItems = menuItems.filter(item => item.querySelector(".option-title")?.textContent?.trim() === value);
  const targetItem = matchedItems.length === 1 ? matchedItems[0] : null;
  const targetLink = targetItem?.querySelector("a");
  if (!targetItem || !targetLink || !isEnabled(targetItem) || !isEnabled(targetLink) || targetItem.classList.contains("disabled")) {
    input.click();
    return false;
  }
  targetLink.click();
  await delay(200);
  const selectedText = input.querySelector(".option-title")?.textContent?.trim() || input.textContent?.trim();
  return isEnabled(input) && isEnabled(targetItem) && isEnabled(targetLink) && selectedText === value && input.getAttribute("aria-invalid") !== "true";
}
export async function fillCheckboxField(rule, answer) {
  let targetCheckboxes;
  const input = rule.$input;
  if (!(input instanceof HTMLInputElement) || input.type !== "checkbox") return false;
  const isEditable = element => element.isConnected && !element.matches(":disabled") && !element.readOnly && element.getAttribute("aria-disabled") !== "true";
  const values = Array.isArray(answer) ? answer : [answer];
  if (!values.length || values.some(value => value == null || !String(value).trim())) return false;
  let checkboxes = [input];
  if (rule.options?.length) {
    const fieldset = input.closest("fieldset");
    if (!fieldset) return false;
    for (const answerValue of (checkboxes = Array.from(fieldset.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter(candidate => candidate.form === input.form), targetCheckboxes = [], values)) {
      const optionText = String(answerValue).trim();
      let matches = checkboxes.filter(candidate => {
        const label = candidate.labels?.[0] || candidate.closest("label");
        return (label?.querySelector(".option-title")?.textContent?.trim() || label?.textContent?.trim()) === optionText;
      });
      if (!matches.length) matches = checkboxes.filter(candidate => candidate.value === optionText);
      if (matches.length !== 1) return false;
      if (!targetCheckboxes.includes(matches[0])) targetCheckboxes.push(matches[0]);
    }
  } else {
    if (values.length !== 1) return false;
    const normalizedValue = String(values[0]).trim().toLowerCase();
    if (!["yes", "no", "true", "false"].includes(normalizedValue)) return false;
    targetCheckboxes = ["yes", "true"].includes(normalizedValue) ? [input] : [];
  }
  if (!checkboxes.length || checkboxes.some(item => !isEditable(item))) return false;
  for (const checkbox of checkboxes) {
    if (!checkboxes.every(isEditable)) return false;
    if (checkbox.checked !== targetCheckboxes.includes(checkbox)) checkbox.click();
  }
  await delay(100);
  return checkboxes.every(item => isEditable(item) && item.checked === targetCheckboxes.includes(item) && item.validity.valid && item.getAttribute("aria-invalid") !== "true");
}
export async function fillRadioGroupFiled(rule, answer) {
  const input = rule.$input;
  const value = Array.isArray(answer) ? answer[0] : answer;
  if (!input?.isConnected || typeof value !== "string" || !value.trim()) return false;
  const groupName = input.getAttribute("name") || "";
  const scope = input.form || input.closest("fieldset, .form-group") || input.parentElement;
  if (!scope) return false;
  const radios = (input.form ? Array.from(input.form.elements).filter(element => element instanceof HTMLInputElement && element.type === "radio") : Array.from(scope.querySelectorAll('input[type="radio"]'))).filter(radio => (radio.getAttribute("name") || "") === groupName);
  const getRadioLabel = radio => {
    const label = radio.labels?.[0] || radio.closest("label");
    const labelText = label?.querySelector(".option-title")?.textContent?.trim() || label?.textContent?.trim() || "";
    return labelText || (radio.value !== "on" && radio.value !== "[object Object]" ? radio.value : "");
  };
  const matchedRadio = findExactChoice(radios, value, getRadioLabel);
  const isMatchedRadioEnabled = () => matchedRadio?.isConnected && !matchedRadio.matches(":disabled");
  return !!(matchedRadio && isMatchedRadioEnabled()) && (matchedRadio.checked || matchedRadio.click(), await delay(100), !!(isMatchedRadioEnabled() && matchedRadio.checked));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getComeetResumeUploadDom().input;
  if (!fileInput) return;
  const pdfBlob = await fetchPdfAsBlob(resumeInfo);
  await uploadFiles(fileInput, pdfBlob, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  await getTargetOrTimeout(() => {
    const uploadDom = getComeetResumeUploadDom();
    return uploadDom.uploadedState && uploadDom.deleteButton ? uploadDom.uploadedState : null;
  }, () => false, 100);
}
export async function removeResume() {
  const {
    deleteButton,
    uploadedState
  } = getComeetResumeUploadDom();
  if (deleteButton && getUploadedFileName({
    uploadedState
  })) {
    deleteButton.click();
    await delay(500);
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  if (!isComeetUploadFormSupported()) return false;
  let uploadDom = getComeetCoverLetterUploadDom();
  const existingFileName = getUploadedFileName(uploadDom);
  if (existingFileName) {
    if (!uploadDom.deleteButton) return false;
    uploadDom.deleteButton.click();
    const isRemoved = await waitForCondition(() => {
      const currentDom = getComeetCoverLetterUploadDom();
      return !getUploadedFileName(currentDom) && !currentDom.deleteButton;
    }, {
      timeout: 5000,
      interval: 100,
      observeTarget: uploadDom.container || document.body
    });
    if (!isRemoved) return false;
    uploadDom = getComeetCoverLetterUploadDom();
  }
  if (!uploadDom.input) return false;
  await uploadFiles(uploadDom.input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
  const expectedFileName = `${coverLetter.coverLetterName}.pdf`.toLowerCase();
  return await waitForCondition(() => {
    const currentDom = getComeetCoverLetterUploadDom();
    const uploadedFileName = getUploadedFileName(currentDom).toLowerCase();
    return !!currentDom.uploadedState && !!currentDom.deleteButton && !!uploadedFileName && uploadedFileName.includes(expectedFileName);
  }, {
    timeout: 5000,
    interval: 100,
    observeTarget: uploadDom.container || document.body
  });
}
export async function preFillForm() {
  await delay(500);
}
export function sanitizeElementIds() {
  const originalIds = new Map();
  const elementsWithId = document.querySelectorAll("input[id], select[id], textarea[id], label[id], legend[id], fieldset[id]");
  for (const node of elementsWithId) {
    const element = node;
    const originalId = element.id;
    if (!originalId) continue;
    const hasSpecialChars = /["[\]':\n\r\t]/.test(originalId);
    const hasLineBreak = originalId.includes("\n") || originalId.includes("\r");
    const isLongWithWhitespace = /\s/.test(originalId) && originalId.length > 50;
    if (hasSpecialChars || hasLineBreak || isLongWithWhitespace) {
      originalIds.set(element, originalId);
      try {
        const sanitizedId = `__sanitized_${Date.now()}_${btoa(encodeURIComponent(originalId.substring(0, 100)))}`;
        element.id = sanitizedId;
      } catch (error) {
        element.id = `__sanitized_${Date.now()}_${Math.random().toString(36).substring(2)}`;
      }
    }
  }
  return originalIds;
}
export function restoreElementIds(originalIds) {
  for (const [element, originalId] of originalIds) element.id = originalId;
}
