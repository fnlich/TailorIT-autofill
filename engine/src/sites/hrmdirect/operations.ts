import { isHrmdirectReferenceSection } from "./reference-fields";
import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { formatDate } from "./answer";
import { MAX_RETRIES } from "../../constants/sites/hrmdirect";
function normalizeText(text) {
  return (text || "").trim().replace(/\s+/g, " ").toLowerCase();
}
function buildUploadDom(field) {
  if (!field) return {
    field: null,
    labelText: "",
    input: null,
    uploadedList: null,
    uploadedRow: null,
    uploadedFileName: null,
    deleteButton: null
  };
  const uploadedList = field.querySelector("tbody.file-list.single-file-list");
  const uploadedRow = uploadedList?.querySelector("tr.file-row");
  const uploadedFileName = uploadedRow?.querySelector(".file-name");
  const deleteButton = uploadedRow?.querySelector(".remove-button");
  return {
    field,
    labelText: normalizeText(field.querySelector(".control-label.field-title")?.textContent),
    input: field.querySelector('input[type="file"].file-upload'),
    uploadedList,
    uploadedRow,
    uploadedFileName,
    deleteButton
  };
}
function isElementVisible(element) {
  if (element.closest(".hidden, [hidden], [aria-hidden='true'], .tab-pane:not(.active), .collapse:not(.in), .panel-collapse:not(.in)")) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || "1") !== 0 && (typeof element.checkVisibility === "function" ? element.checkVisibility() : !!element.offsetParent || style.position === "fixed");
}
function getVisibleUploadFields() {
  return Array.from(document.querySelectorAll("div.form-field.qa-resume-upload")).filter(field => isElementVisible(field));
}
function findUploadDom(predicate) {
  for (const field of getVisibleUploadFields()) {
    const uploadDom = buildUploadDom(field);
    if (predicate(uploadDom)) return uploadDom;
  }
  return buildUploadDom(null);
}
function isResumeUploadDom(uploadDom) {
  return !uploadDom.field?.classList.contains("coverletter") && (uploadDom.labelText.includes("resume") || uploadDom.labelText.includes("cv"));
}
function isCoverLetterUploadDom(uploadDom) {
  return !!uploadDom.field?.classList.contains("coverletter") || uploadDom.labelText.includes("cover letter");
}
function isSupportedUploadDom(uploadDom) {
  return !!uploadDom.field && !!uploadDom.input && uploadDom.input.type === "file" && !!uploadDom.uploadedList;
}
function hasUploadedFile(uploadDom, expectedFileName?) {
  const uploadedName = uploadDom.uploadedFileName?.textContent?.trim() || "";
  return !!uploadDom.uploadedRow && !!uploadedName && (!expectedFileName || normalizeText(uploadedName) === normalizeText(expectedFileName));
}
function haveSameUploadStructure(resumeDom, coverLetterDom) {
  if (!isSupportedUploadDom(resumeDom) || !isSupportedUploadDom(coverLetterDom)) return false;
  const getStructureSignature = uploadDom => [uploadDom.input?.className || "", uploadDom.uploadedList?.className || "", !!uploadDom.field?.querySelector("table.table.table-condensed.table-hover"), !!uploadDom.field?.querySelector(".fileupload-buttonbar"), !!uploadDom.field?.querySelector(".fileinput-button")].join("|");
  return getStructureSignature(resumeDom) === getStructureSignature(coverLetterDom);
}
export function getHrmdirectResumeUploadDom() {
  return findUploadDom(isResumeUploadDom);
}
export function hasHrmdirectUploadedResume() {
  return hasUploadedFile(getHrmdirectResumeUploadDom());
}
export function getHrmdirectCoverLetterUploadDom() {
  return findUploadDom(isCoverLetterUploadDom);
}
export function isHrmdirectUploadRequired(uploadDom) {
  const {
    field,
    input
  } = uploadDom;
  return !!field && !!(input?.required || input?.getAttribute("aria-required") === "true" || input?.getAttribute("tooltiptext") === "This field is required." || field.getAttribute("aria-required") === "true" || field.classList.contains("required") || field.querySelector(".control-label.field-title")?.textContent?.includes("*"));
}
export function getHrmdirectCoverLetterStatus() {
  const resumeDom = getHrmdirectResumeUploadDom();
  const coverLetterDom = getHrmdirectCoverLetterUploadDom();
  return isSupportedUploadDom(resumeDom) && isSupportedUploadDom(coverLetterDom) && haveSameUploadStructure(resumeDom, coverLetterDom) ? isHrmdirectUploadRequired(coverLetterDom) ? "required" : "optional" : "";
}
async function setInputFiles(input, dataTransfer) {
  input.files = dataTransfer.files;
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
}
async function removeUploadedFile(uploadDom) {
  if (hasUploadedFile(uploadDom) && uploadDom.deleteButton) {
    uploadDom.deleteButton.click();
    await waitForCondition(() => {
      const currentDom = isCoverLetterUploadDom(uploadDom) ? getHrmdirectCoverLetterUploadDom() : getHrmdirectResumeUploadDom();
      return !currentDom.uploadedRow;
    }, {
      timeout: 5000,
      interval: 100,
      observeTarget: uploadDom.field || document.body
    });
  }
}
function normalizeLabel(text) {
  return String(text ?? "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getFormFieldLabel(field) {
  return normalizeLabel(field.querySelector(".control-label.field-title, label.control-label, label")?.textContent);
}
function resolveTextInput(rule) {
  const input = rule?.$input;
  if (input?.isConnected) return input;
  const form = document.querySelector("form.section-form");
  if (!form) return null;
  const label = normalizeLabel(rule.label);
  const candidates = Array.from(form.querySelectorAll(".form-field")).filter(field => getFormFieldLabel(field) === label).map(field => field.querySelector("input[type='text'], input[type='email'], input[type='tel'], input[type='number'], input:not([type]), textarea")).filter(input => !!input?.isConnected);
  return candidates.length === 1 ? candidates[0] : null;
}
export async function fillInputTextField(rule, value) {
  if (rule.label.toLowerCase().includes("position applying for")) {
    const positionNode = getFirstOrderedNodeSafe('//*[@id="main-app-row"]/div/div[1]/div[2]/p');
    value = positionNode.textContent?.trim() || value;
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let input = resolveTextInput(rule);
    if (!input || input.readOnly || input.disabled || input.matches?.(":disabled")) {
      console.warn("[HRMDirect Text] current input not found", {
        label: rule?.label
      });
      return false;
    }
    if (typeof input.cloneNode === "function") {
      const probeInput = input.cloneNode(true);
      probeInput.value = value;
      if (!probeInput.checkValidity() || probeInput.value !== value) return false;
    }
    input.focus();
    await delay(100);
    if (!input.isConnected || input.readOnly || input.disabled || input.matches?.(":disabled") || (input.value = "", input.dispatchEvent(new Event("input", {
      bubbles: true
    })), await delay(100), !(input = resolveTextInput(rule)) || input.readOnly || input.disabled || input.matches?.(":disabled"))) return false;
    input.value = value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.blur();
    await delay(100);
    const readbackInput = resolveTextInput(rule);
    if (readbackInput?.value === value && !readbackInput.readOnly && !readbackInput.disabled && !readbackInput.matches?.(":disabled") && (typeof readbackInput.checkValidity !== "function" || readbackInput.checkValidity()) && readbackInput.getAttribute?.("aria-invalid") !== "true") return true;
  }
  console.warn("[HRMDirect Text] commit readback failed", {
    label: rule.label
  });
  return false;
}
function isEditable(element) {
  return element.isConnected && !element.matches(":disabled") && !element.readOnly;
}
export async function fillDateField(input, value) {
  const dateValue = Array.isArray(value) ? value.length === 1 ? value[0] : null : value;
  if (!(input instanceof HTMLInputElement) || !input.isConnected || typeof dateValue !== "string" || !dateValue.trim()) return false;
  if (dateValue.trim().toLowerCase() === "current") {
    const nextContainer = input.parentElement?.nextElementSibling;
    const currentCheckbox = nextContainer?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    return !!(currentCheckbox && isEditable(currentCheckbox)) && (currentCheckbox.checked || (currentCheckbox.click(), currentCheckbox.dispatchEvent(new Event("change", {
      bubbles: true
    })), currentCheckbox.dispatchEvent(new Event("input", {
      bubbles: true
    }))), await delay(100), isEditable(currentCheckbox) && currentCheckbox.checked);
  }
  if (!isEditable(input)) return false;
  const formattedDate = formatDate(dateValue);
  const dateMatch = formattedDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!dateMatch) return false;
  const [, month, day, year] = dateMatch;
  const utcDate = new Date(0);
  utcDate.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  if (utcDate.getUTCFullYear() !== Number(year) || utcDate.getUTCMonth() !== Number(month) - 1 || utcDate.getUTCDate() !== Number(day)) return false;
  const inputValue = input.type === "date" ? `${year}-${month}-${day}` : formattedDate;
  const probeInput = input.cloneNode(false) as HTMLInputElement;
  probeInput.value = inputValue;
  return !!(probeInput.value === inputValue && probeInput.checkValidity()) && (input.focus(), !!isEditable(input) && (input.value = inputValue, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), await delay(100), isEditable(input) && input.value === inputValue && input.checkValidity()));
}
function normalizeOptionText(value) {
  return value ? value.toString().toLowerCase().replace(/[^a-z0-9]/g, "") : "";
}
export async function fillSelectField(rule, value) {
  const select = rule.$input;
  const isSelectUsable = () => select?.isConnected && select.tagName === "SELECT" && !select.multiple && !select.matches(":disabled") && !select.closest('[aria-disabled="true"]');
  if (!isSelectUsable()) return false;
  const answerValue = Array.isArray(value) ? value.length === 1 ? value[0] : null : value;
  if (answerValue == null || !String(answerValue).trim()) return false;
  const options = Array.from(select.options);
  const textMatches = options.filter(option => isExactChoiceMatch(option.textContent?.trim(), String(answerValue)));
  const matches = textMatches.length ? textMatches : options.filter(option => isExactChoiceMatch(option.value, String(answerValue)));
  if (matches.length !== 1) return false;
  const targetOption = matches[0];
  const isOptionUsable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionUsable() && (select.selectedIndex = Array.from(select.options).indexOf(targetOption), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), isSelectUsable() && isOptionUsable() && select.value === targetOption.value && select.options[select.selectedIndex] === targetOption && select.checkValidity() && select.getAttribute("aria-invalid") !== "true");
}
export async function fillRadioGroupFiled(rule, value) {
  const answerValue = Array.isArray(value) ? value.length === 1 ? value[0] : null : value;
  if (answerValue == null || !String(answerValue).trim()) return false;
  const radioInput = rule.$input;
  if (!radioInput) {
    console.warn("fillRadioGroupFiled: Radio group input element missing");
    return false;
  }
  const container = radioInput.closest(".form-group.radio-group, .form-field") || radioInput.closest("form") || document.body;
  const groupName = radioInput.name;
  const allRadios = Array.from(container.querySelectorAll('input[type="radio"]'));
  const radios = groupName ? allRadios.filter(radio => radio.name === groupName) : allRadios;
  if (radios.length === 0) {
    console.warn("fillRadioGroupFiled: No radios found for group:", groupName);
    return false;
  }
  const getRadioLabel = radio => {
    let labelText = "";
    const parentLabel = radio.closest("label");
    if (parentLabel) labelText = parentLabel.textContent?.trim() || "";
    if (!labelText && radio.id) {
      const forLabel = container.querySelector(`label[for="${radio.id}"]`);
      if (forLabel) labelText = forLabel.textContent?.trim() || "";
    }
    if (!(labelText || radio.parentElement?.tagName !== "LABEL")) labelText = radio.parentElement.textContent?.trim() || "";
    if (!labelText) labelText = radio.nextElementSibling?.textContent?.trim() || "";
    if (!labelText) labelText = radio.parentElement?.nextElementSibling?.textContent?.trim() || "";
    return labelText || "";
  };
  normalizeOptionText(answerValue);
  const matchers = [(label, _value) => isExactChoiceMatch(label, typeof answerValue === "boolean" ? String(answerValue) : answerValue), (_label, value) => isExactChoiceMatch(value, typeof answerValue === "boolean" ? String(answerValue) : answerValue)];
  const isRadioUsable = radio => radio.isConnected && radio.form === radioInput.form && !radio.matches(":disabled") && !radio.readOnly && radio.getAttribute("aria-disabled") !== "true";
  for (const matcher of matchers) {
    const matchedRadios = radios.filter(radio => matcher(getRadioLabel(radio), radio.value));
    if (!matchedRadios.length) continue;
    if (matchedRadios.length !== 1 || !isRadioUsable(matchedRadios[0])) return false;
    const targetRadio = matchedRadios[0];
    if (!targetRadio.checked) {
      const labelButton = targetRadio.closest("label.btn");
      const buttonGroup = labelButton?.closest('.btn-group[data-toggle="buttons"]');
      const isContactPreferenceToggle = targetRadio.classList.contains("sr-only") && !!buttonGroup?.closest(".contact-preferences .form-group.radio-group");
      const wasActive = labelButton?.classList.contains("active");
      targetRadio.click();
      if (!targetRadio.checked && isRadioUsable(targetRadio) && isContactPreferenceToggle && !wasActive && labelButton?.classList.contains("active")) {
        targetRadio.checked = true;
        targetRadio.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        targetRadio.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      }
      await delay(100);
      if (!isRadioUsable(targetRadio) || !targetRadio.checked) return false;
      targetRadio.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      targetRadio.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    }
    await delay(100);
    return isRadioUsable(targetRadio) && targetRadio.checked && targetRadio.validity.valid && targetRadio.getAttribute("aria-invalid") !== "true" && radios.every(radio => radio === targetRadio || !radio.checked);
  }
  const availableOptions = radios.map(radio => {
    const labelText = getRadioLabel(radio);
    return `"${labelText || radio.value}"`;
  }).join(", ");
  console.warn(`fillRadioGroupFiled: No matching radio option found for value "${answerValue}". Total radios in group: ${radios.length}. Available options: ${availableOptions}`);
  return false;
}
export async function fillCheckboxField(rule, value) {
  const checkboxInput = rule.$input;
  let checkboxes = rule.$checkboxs?.length ? rule.$checkboxs : [];
  if (!checkboxes.length && checkboxInput) {
    if (checkboxInput.name && checkboxInput.form) checkboxes = Array.from(checkboxInput.form.elements).filter(element => element instanceof HTMLInputElement && element.type === "checkbox" && element.name === checkboxInput.name);else {
      const formField = checkboxInput.closest(".form-field");
      checkboxes = formField ? Array.from(formField.querySelectorAll('input[type="checkbox"]')).filter(checkbox => checkbox.form === checkboxInput.form && (!checkboxInput.name || checkbox.name === checkboxInput.name)) : [checkboxInput];
    }
  }
  if (!checkboxes.length || checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  const getCheckboxLabel = checkbox => (checkbox.id ? checkbox.labels?.[0]?.textContent?.trim() : "") || checkbox.closest("label")?.textContent?.trim() || checkbox.value;
  const values = Array.isArray(value) ? value : [value];
  if (!values.length) return false;
  const checkboxesToCheck = new Set();
  if (checkboxes.length === 1 && values.length === 1 && /^(yes|true|1|no|false|0)$/i.test(String(values[0]).trim())) {
    if (/^(yes|true|1)$/i.test(String(values[0]).trim())) checkboxesToCheck.add(checkboxes[0]);
  } else for (const targetValue of values) {
    if (typeof targetValue !== "string" || !targetValue.trim()) return false;
    const matched = checkboxes.filter(checkbox => isExactChoiceMatch(getCheckboxLabel(checkbox), targetValue));
    if (matched.length !== 1) return false;
    checkboxesToCheck.add(matched[0]);
  }
  for (const checkbox of checkboxes) {
    if (!isEditable(checkbox)) return false;
    if (checkbox.checked !== checkboxesToCheck.has(checkbox)) checkbox.click();
  }
  await delay(150);
  return checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadDom = getHrmdirectResumeUploadDom();
  if (!isSupportedUploadDom(uploadDom) || !uploadDom.input) {
    console.warn("No resume field found");
    return;
  }
  await removeUploadedFile(uploadDom);
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: isHrmdirectUploadRequired(uploadDom)
  });
  const dataTransfer = await fetchPdfAsBlob(resumeInfo);
  const fileName = dataTransfer.files?.[0]?.name || "";
  await setInputFiles(uploadDom.input, dataTransfer);
  const uploaded = await waitForCondition(() => {
    const currentDom = getHrmdirectResumeUploadDom();
    return hasUploadedFile(currentDom, fileName);
  }, {
    timeout: 10000,
    interval: 100,
    observeTarget: uploadDom.field || document.body
  });
  if (uploaded) updateFilledProgress("Resume/CV");
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadDom = getHrmdirectCoverLetterUploadDom();
  if (!getHrmdirectCoverLetterStatus() || !isSupportedUploadDom(uploadDom) || !uploadDom.input) return false;
  await removeUploadedFile(uploadDom);
  updateFieldRequiredStatus({
    label: "Cover Letter",
    required: isHrmdirectUploadRequired(uploadDom),
    type: "file"
  });
  const fileName = `${coverLetter.coverLetterName}.pdf`;
  await setInputFiles(uploadDom.input, await fetchCoverLetterPdfAsBlob(coverLetter));
  return await waitForCondition(() => {
    const currentDom = getHrmdirectCoverLetterUploadDom();
    return hasUploadedFile(currentDom, fileName);
  }, {
    timeout: 10000,
    interval: 100,
    observeTarget: uploadDom.field || document.body
  }).then(uploaded => {
    if (uploaded) updateFilledProgress("Cover Letter");
    return uploaded;
  });
}
export async function removeResume() {
  const removeLink = document.querySelector<HTMLAnchorElement>('a[data-localized-key="forms.application.file-remove"]');
  if (removeLink) {
    removeLink.click();
    await delay(500);
  }
}
export async function reinitializeEducationAndEmployment() {
  const sectionContainers = getOrderedNodesSafe('.//a[@class="btn btn-block-xs btn-default add-row-button" and ancestor::div[@class="section-container"]]/ancestor::div[@class="section-container"]');
  if (sectionContainers.length !== 0) for (const sectionContainer of sectionContainers) if (!isHrmdirectReferenceSection(sectionContainer)) await deleteEduOrExpSections(sectionContainer);
}
export function countEduOrExpSections(container) {
  return getOrderedNodesSafe('.//div[@class="section-repeatable"]', container).length;
}
export async function deleteEduOrExpSections(container) {
  const removeButtons = getOrderedNodesSafe('.//a[@class="btn btn-xs btn-default hidden-print remove-row-button"]', container);
  if (removeButtons.length !== 1) for (const removeButton of removeButtons) {
    removeButton.click();
    await delay(500);
    const confirmButton = getFirstOrderedNodeSafe("//button[@data-bb-handler='confirm' and text()='Remove']") as HTMLButtonElement;
    if (!confirmButton) return;
    confirmButton.click();
    await delay(200);
  }
}
export async function addEduOrExpSection(container) {
  const addButton = getFirstOrderedNodeSafe('.//a[@class="btn btn-block-xs btn-default add-row-button"]', container) as HTMLAnchorElement;
  if (!addButton) {
    console.warn("[addEduOrExpSection] Add button not found");
    return;
  }
  const previousCount = countEduOrExpSections(container);
  addButton.click();
  await delay(200);
  let currentCount = countEduOrExpSections(container);
  let retries = 0;
  while (currentCount === previousCount && retries < MAX_RETRIES) {
    await delay(100);
    currentCount = countEduOrExpSections(container);
    retries++;
  }
  if (currentCount <= previousCount) console.warn(`[addEduOrExpSection] ✗ Failed to add section. Count remained: ${currentCount}`);
  await delay(300);
}
export async function preFillForm() {
  await delay(500);
}
