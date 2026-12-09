import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { formatPhoneNumber } from "./answer";
import { formatPersonioSalary } from "./salary";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isCoverLetterText(text) {
  const normalizedText = normalizeText(text);
  return normalizedText.includes("anschreiben") || normalizedText.includes("cover letter");
}
function getNormalizedDocumentLabel(wrapper) {
  const labelledById = wrapper.getAttribute("aria-labelledby")?.trim();
  const labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return normalizeText(labelElement?.textContent?.replace(/\(\s*optional\s*\)/gi, ""));
}
function getRawDocumentLabel(wrapper) {
  const labelledById = wrapper.getAttribute("aria-labelledby")?.trim();
  const labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return labelElement?.textContent || "";
}
function getUploadFieldDom(container) {
  if (!container) return {
    container: null,
    input: null,
    uploadButton: null,
    uploadedList: null,
    uploadedFileName: null,
    deleteButton: null,
    labelText: ""
  };
  const fileInput = container.querySelector('input[type="file"]');
  const uploadButton = container.querySelector("button.add-file-button, button[class*='addFileButton']");
  const uploadedList = container.querySelector("[class*='uploadedFilesList'], [role='list'][aria-label*='Uploaded files']");
  const uploadedFileName = uploadedList?.querySelector("[class*='uploadedFileName']");
  const deleteButton = uploadedList?.querySelector("button[class*='removeFilePillButton'], button[aria-label^='Remove ']");
  return {
    container,
    input: fileInput,
    uploadButton,
    uploadedList,
    uploadedFileName,
    deleteButton,
    labelText: getNormalizedDocumentLabel(container)
  };
}
function findUploadFieldDom(predicate) {
  const wrappers = Array.from(document.querySelectorAll(".document-field-wrapper"));
  for (const wrapper of wrappers) {
    const fieldDom = getUploadFieldDom(wrapper);
    if (predicate(fieldDom)) return fieldDom;
  }
  return getUploadFieldDom(null);
}
function isCoverLetterFieldDom(fieldDom) {
  const inputName = normalizeText(fieldDom.input?.name);
  const inputId = normalizeText(fieldDom.input?.id);
  const ariaLabel = normalizeText(fieldDom.input?.getAttribute("aria-label"));
  const labelText = fieldDom.labelText;
  return inputName.includes("cover-letter") || inputId.includes("cover-letter") || isCoverLetterText(ariaLabel) || ariaLabel.includes("cover") || isCoverLetterText(labelText);
}
function isResumeFieldDom(fieldDom) {
  const inputName = normalizeText(fieldDom.input?.name);
  const inputId = normalizeText(fieldDom.input?.id);
  const ariaLabel = normalizeText(fieldDom.input?.getAttribute("aria-label"));
  const labelText = fieldDom.labelText;
  return !isCoverLetterFieldDom(fieldDom) && (inputName.includes("cv") || inputName.includes("resume") || inputName.includes("lebenslauf") || inputId.includes("cv") || inputId.includes("resume") || inputId.includes("lebenslauf") || ariaLabel.includes("cv") || ariaLabel.includes("resume") || ariaLabel.includes("lebenslauf") || labelText.includes("cv") || labelText.includes("resume") || labelText.includes("lebenslauf"));
}
function isValidUploadFieldDom(fieldDom) {
  return !!fieldDom.container && !!fieldDom.input && fieldDom.input.type === "file" && !!fieldDom.uploadButton && fieldDom.container.classList.contains("document-field-wrapper");
}
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true") return false;
    if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
      const computedStyle = window.getComputedStyle(node);
      if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    }
  }
  return true;
}
function hasUploadedFile(fieldDom, expectedFileName?) {
  const uploadedFileName = normalizeText(fieldDom.uploadedFileName?.textContent);
  const hasVisibleMatch = (selector, requireText = false) => Array.from(fieldDom.container?.querySelectorAll?.(selector) || []).some(matchedElement => isElementVisible(matchedElement) && (!requireText || !!matchedElement.textContent?.trim()));
  return !(fieldDom.container?.getAttribute("aria-busy") === "true" || fieldDom.input?.getAttribute("aria-invalid") === "true" || hasVisibleMatch('[aria-busy="true"], [role="progressbar"], [class*="uploading"]') || hasVisibleMatch('[role="alert"], [class*="uploadError"]', true)) && !!fieldDom.uploadedList && !!uploadedFileName && !!fieldDom.deleteButton && (!expectedFileName || uploadedFileName === normalizeText(expectedFileName));
}
function getUploadedFileName(fieldDom) {
  return fieldDom.uploadedFileName?.textContent?.trim() || "";
}
export function getPersonioCoverLetterUploadDom() {
  const coverLetterInput = document.querySelector('input[type="file"]#doc-input-cover-letter[name="documents.cover-letter"]');
  const coverLetterWrapper = coverLetterInput?.closest(".document-field-wrapper") || document.querySelector('.document-field-wrapper[aria-labelledby="doc-label-cover-letter"]');
  return coverLetterWrapper ? getUploadFieldDom(coverLetterWrapper) : findUploadFieldDom(isCoverLetterFieldDom);
}
function getPersonioResumeUploadDom() {
  return findUploadFieldDom(isResumeFieldDom);
}
function isUploadFieldRequired(fieldDom) {
  const labelText = getRawDocumentLabel(fieldDom.container);
  const isOptional = /\(\s*optional\s*\)/i.test(labelText);
  return !isOptional && !!(/\*|\(\s*(required|erforderlich)\s*\)/i.test(labelText) || fieldDom.input?.required || fieldDom.input?.getAttribute("aria-required") === "true" || fieldDom.container?.classList.contains("required") || fieldDom.container?.closest(".required, .mandatory, .must-fill"));
}
export function getPersonioResumeStatus() {
  const resumeDom = getPersonioResumeUploadDom();
  return resumeDom.container && (resumeDom.input?.type === "file" || resumeDom.uploadedList) ? isUploadFieldRequired(resumeDom) ? "required" : "optional" : "";
}
export function hasUploadedPersonioResume() {
  return hasUploadedFile(getPersonioResumeUploadDom());
}
export function getPersonioCoverLetterStatus() {
  const coverLetterDom = getPersonioCoverLetterUploadDom();
  const isCoverLetterField = coverLetterDom.container?.getAttribute("aria-labelledby") === "doc-label-cover-letter" && coverLetterDom.input?.id === "doc-input-cover-letter" && coverLetterDom.input?.name === "documents.cover-letter" && isCoverLetterText(coverLetterDom.input?.getAttribute("aria-label")) && isCoverLetterText(coverLetterDom.labelText);
  if (!isCoverLetterField || !isValidUploadFieldDom(coverLetterDom)) return "";
  const resumeDom = getPersonioResumeUploadDom();
  return resumeDom.container && !isValidUploadFieldDom(resumeDom) ? "" : isUploadFieldRequired(coverLetterDom) ? "required" : "optional";
}
function isChoiceMatch(optionText, answer) {
  return isExactChoiceMatch(optionText, answer);
}
export async function fillInputTextField(rule, value, countryCodeAnswer) {
  const input = rule.$input;
  if (!input) return;
  if (input.id === "field-salary_expectations") {
    const formattedSalary = formatPersonioSalary(value);
    if (formattedSalary === null) return false;
    value = formattedSalary;
  }
  if (!value || value.trim() === "") return;
  if (/phone|telefon/i.test(rule.label)) value = formatPhoneNumber(value, countryCodeAnswer);
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  if (probeInput.value !== value || !probeInput.checkValidity() || input.maxLength >= 0 && value.length > input.maxLength || input.minLength > 0 && value.length < input.minLength) return false;
  await fillDefaultInputField(input, value);
}
export async function fillSelectField(rule, values) {
  if (!Array.isArray(values) || !values.length || values.some(value => typeof value !== "string" || !value.trim())) return false;
  values = [...new Set(values.map(value => value.trim()))];
  const targetValue = values[0];
  const select = rule.$input;
  if (!select || !select.isConnected || select.disabled || select.matches(":disabled") || !select.multiple && values.length !== 1) return false;
  if (select.multiple) {
    if (select.matches(":disabled")) return false;
    const allOptions = Array.from(select.options);
    const isSelectableOption = option => !option.disabled && !option.closest("optgroup[disabled]");
    const matchedOptions = values.map(value => findExactChoice(allOptions.filter(isSelectableOption), value, option => option.textContent, option => option.value));
    if (matchedOptions.some(matchedOption => !matchedOption)) return false;
    const selectedOptions = new Set(matchedOptions);
    if (allOptions.some(option => !isSelectableOption(option) && option.selected !== selectedOptions.has(option))) return false;
    for (const option of allOptions) option.selected = selectedOptions.has(option);
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
    return select.isConnected && !select.disabled && !select.matches(":disabled") && select.checkValidity() && allOptions.every(option => option.isConnected && option.closest("select") === select && option.selected === selectedOptions.has(option) && (!selectedOptions.has(option) || isSelectableOption(option))) && select.options.length === allOptions.length;
  }
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  if (!select.isConnected || select.disabled || select.matches(":disabled")) return false;
  const options = Array.from(select.options);
  const matchedOption = findExactChoice(options.filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled)), targetValue, option => option.textContent, option => option.value);
  return !!matchedOption && !!matchedOption.value && !!matchedOption && (select.value = matchedOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), select.isConnected && !select.disabled && select.value === matchedOption.value && (typeof select.checkValidity !== "function" || select.checkValidity()));
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length) return false;
  const checkedBoxes = [];
  for (const value of (checkboxes[0] && (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100)), values)) {
    let isMatched = false;
    for (const checkbox of checkboxes) {
      if (!checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled")) continue;
      const label = checkbox.labels?.[0] || checkbox.closest("label");
      if (label) {
        const labelClone = label.cloneNode(true);
        const nestedCheckbox = labelClone.querySelector('input[type="checkbox"]');
        if (nestedCheckbox) nestedCheckbox.remove();
        const labelText = labelClone.textContent?.trim() || "";
        if (isChoiceMatch(labelText, value)) {
          if (!checkbox.checked) checkbox.click();
          checkedBoxes.push(checkbox);
          isMatched = true;
          break;
        }
      }
    }
    if (!isMatched) return false;
  }
  await delay(100);
  return checkedBoxes.every(checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && checkbox.checked);
}
export async function fillRadioGroupField(rule, values) {
  const targetValue = values?.[0];
  if (!targetValue) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent || !radioParent.isConnected) return false;
  radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const groupName = rule.$input?.name;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')).filter(radio => !groupName || radio.name === groupName);
  const radioOptions = [];
  for (const radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    let labelText = "";
    const forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";else {
      const wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        const labelClone = wrappingLabel.cloneNode(true);
        const nestedRadio = labelClone.querySelector('input[type="radio"]');
        if (nestedRadio) nestedRadio.remove();
        labelText = labelClone.textContent?.trim() || "";
      } else {
        const siblingLabel = radio.nextElementSibling;
        if (siblingLabel && siblingLabel.tagName === "LABEL") labelText = siblingLabel.textContent?.trim() || "";
      }
    }
    radioOptions.push({
      radio,
      label: labelText
    });
  }
  const matchedRadio = findExactChoice(radioOptions, targetValue, radioOption => radioOption.label, radioOption => radioOption.radio.value)?.radio;
  if (matchedRadio) {
    const forLabel = radioParent.querySelector(`label[for="${matchedRadio.id}"]`);
    const clickableLabel = forLabel || matchedRadio.closest("label");
    if (!matchedRadio.checked) {
      matchedRadio.checked = true;
      matchedRadio.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      matchedRadio.dispatchEvent(new Event("click", {
        bubbles: true
      }));
      matchedRadio.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      if (clickableLabel) {
        clickableLabel.click();
        await delay(50);
      }
    }
  }
  await delay(100);
  return !!matchedRadio && matchedRadio.isConnected && !matchedRadio.disabled && !matchedRadio.matches(":disabled") && matchedRadio.checked;
}
function isUploadFieldInteractive(fieldDom) {
  const fileInput = fieldDom.input;
  const uploadButton = fieldDom.uploadButton;
  return isValidUploadFieldDom(fieldDom) && !!fileInput?.isConnected && !fileInput.disabled && !fileInput.matches(":disabled") && fileInput.getAttribute("aria-disabled") !== "true" && !!uploadButton?.isConnected && !uploadButton.disabled && !uploadButton.matches(":disabled") && uploadButton.getAttribute("aria-disabled") !== "true";
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeDom = getPersonioResumeUploadDom();
  if (!isUploadFieldInteractive(resumeDom)) return false;
  if (hasUploadedFile(resumeDom)) {
    const deleteButton = resumeDom.deleteButton;
    if (!deleteButton?.isConnected || deleteButton.disabled || deleteButton.matches(":disabled") || deleteButton.getAttribute("aria-disabled") === "true") return false;
    deleteButton.click();
    const isRemoved = await waitForCondition(() => !hasUploadedFile(getPersonioResumeUploadDom()), {
      timeout: 5000,
      interval: 200
    });
    if (!isRemoved) return false;
  }
  if (!isUploadFieldInteractive(resumeDom = getPersonioResumeUploadDom())) return false;
  const resumeBlob = await fetchPdfAsBlob(resumeInfo);
  const fileName = resumeBlob.files[0]?.name;
  if (!fileName || !isUploadFieldInteractive(resumeDom = getPersonioResumeUploadDom())) return false;
  await uploadFiles(resumeDom.input, resumeBlob, updateFieldRequiredStatus, () => {}, "Resume/CV", isUploadFieldRequired(resumeDom));
  const isUploaded = await waitForCondition(() => hasUploadedFile(getPersonioResumeUploadDom(), fileName), {
    timeout: 10000,
    interval: 200
  });
  return !!isUploaded && (updateFilledProgress("Resume/CV"), true);
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress, required = true) {
  let coverLetterDom = getPersonioCoverLetterUploadDom();
  if (!isUploadFieldInteractive(coverLetterDom)) {
    if (isValidUploadFieldDom(coverLetterDom)) updateMissedProgress("Cover Letter");
    return false;
  }
  updateFieldRequiredStatus({
    label: "Cover Letter",
    required,
    type: "file"
  });
  if (hasUploadedFile(coverLetterDom)) {
    if (!coverLetterDom.deleteButton?.isConnected || coverLetterDom.deleteButton.disabled || coverLetterDom.deleteButton.matches(":disabled")) {
      updateMissedProgress("Cover Letter");
      return false;
    }
    coverLetterDom.deleteButton.click();
    const isRemoved = await waitForCondition(() => !hasUploadedFile(getPersonioCoverLetterUploadDom()), {
      timeout: 5000,
      interval: 200
    });
    if (!isRemoved) {
      updateMissedProgress("Cover Letter");
      return false;
    }
    coverLetterDom = getPersonioCoverLetterUploadDom();
  }
  if (!isUploadFieldInteractive(coverLetterDom)) {
    updateMissedProgress("Cover Letter");
    return false;
  }
  const coverLetterBlob = await fetchCoverLetterPdfAsBlob(coverLetterInfo);
  const fileName = coverLetterBlob.files[0]?.name;
  coverLetterDom = getPersonioCoverLetterUploadDom();
  if (!fileName || !isUploadFieldInteractive(coverLetterDom)) {
    updateMissedProgress("Cover Letter");
    return false;
  }
  coverLetterDom.input.files = coverLetterBlob.files;
  coverLetterDom.input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const isUploaded = await waitForCondition(() => hasUploadedFile(getPersonioCoverLetterUploadDom(), fileName), {
    timeout: 10000,
    interval: 200
  });
  if (!isUploaded) {
    const currentFileName = getUploadedFileName(getPersonioCoverLetterUploadDom());
    console.warn("Personio cover letter upload did not reach expected success state", {
      expectedFileName: fileName,
      currentFileName
    });
    updateMissedProgress("Cover Letter");
    return false;
  }
  updateFilledProgress("Cover Letter");
  return true;
}
