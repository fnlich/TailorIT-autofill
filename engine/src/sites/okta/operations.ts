import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { waitForCondition } from "../../fill/methods/observer";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
function getManagedFileDom(field) {
  if (!field) return {
    field: null,
    manager: null,
    input: null,
    hiddenFids: null,
    uploadButton: null,
    uploadedState: null,
    uploadedFileName: null,
    deleteButton: null,
    labelText: ""
  };
  const manager = field.querySelector(".js-form-managed-file");
  const fileInput = manager?.querySelector('input[type="file"]');
  const hiddenFids = manager?.querySelector('input[type="hidden"][name$="[fids]"], input[type="hidden"][data-drupal-selector$="-fids"]');
  const uploadButton = manager?.querySelector('input[type="submit"][name$="_upload_button"], input[type="submit"][data-drupal-selector$="-upload-button"]');
  const uploadedState = manager?.querySelector("span.file");
  const uploadedFileName = uploadedState?.querySelector("a");
  const deleteButton = manager?.querySelector('input[type="submit"][name$="_remove_button"], input[type="submit"][data-drupal-selector$="-remove-button"], button[name$="_remove_button"]');
  return {
    field,
    manager,
    input: fileInput,
    hiddenFids,
    uploadButton,
    uploadedState,
    uploadedFileName,
    deleteButton,
    labelText: field.querySelector("label")?.textContent?.trim().toLowerCase() || ""
  };
}
function isValidManagedFileDom(dom) {
  return !!dom.field && !!dom.manager && !!dom.hiddenFids && (!!dom.input || !!dom.uploadedState) && (!!dom.uploadButton || !!dom.deleteButton) && (dom.input?.type === "file" || !!dom.uploadedState);
}
function hasUploadedFile(dom) {
  return !!(dom.uploadedState && dom.uploadedFileName?.textContent?.trim() && dom.deleteButton);
}
function isUploadConfirmed(dom, expectedFileName?) {
  const uploadedFileName = dom.uploadedFileName?.textContent?.trim() || "";
  const {
    field,
    manager,
    hiddenFids
  } = dom;
  const fileIds = hiddenFids?.value.trim().split(/\s+/) || [];
  if (!hasUploadedFile(dom) || !field?.isConnected || !manager?.isConnected || !hiddenFids?.isConnected || !field.contains(manager) || !manager.contains(hiddenFids) || !fileIds.length || !fileIds.every(fileId => /^[1-9]\d*$/.test(fileId))) return false;
  if (!expectedFileName) return true;
  const normalizedUploaded = normalizeText(uploadedFileName);
  const normalizedExpected = normalizeText(expectedFileName);
  return !!(normalizedUploaded === normalizedExpected || normalizedUploaded.includes(normalizedExpected) || normalizedExpected.includes(normalizedUploaded));
}
function findManagedFileField(fileKind) {
  const selectors = fileKind === "resume" ? [".js-form-type-managed-file.form-item-resume", ".js-form-item-resume", '[data-drupal-selector="edit-resume"]', 'input[type="hidden"][name="resume[fids]"]', 'input[type="file"][name="files[resume]"]'] : [".js-form-type-managed-file.form-item-cover-letter", ".js-form-item-cover-letter", '[data-drupal-selector="edit-cover-letter"]', 'input[type="hidden"][name="cover_letter[fids]"]', 'input[type="file"][name="files[cover_letter]"]'];
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    const managedField = element?.closest(".js-form-type-managed-file");
    if (managedField) return managedField;
    if (element?.classList.contains("js-form-type-managed-file")) return element;
  }
  return null;
}
function getOktaResumeUploadDom() {
  return getManagedFileDom(findManagedFileField("resume"));
}
export function getOktaCoverLetterUploadDom() {
  return getManagedFileDom(findManagedFileField("coverLetter"));
}
function findCoverLetterTextInput() {
  const containers = Array.from(document.querySelectorAll("fieldset, .js-form-item, .form-item"));
  for (const container of containers) {
    const containerText = container.textContent?.toLowerCase() || "";
    if (!containerText.includes("cover letter")) continue;
    const textInput = container.querySelector("textarea, input[type='text']");
    if (textInput) return textInput;
  }
  return null;
}
function getCoverLetterFormat() {
  const formatFieldset = document.querySelector('fieldset[data-drupal-selector="edit-cover-format"]');
  const checkedFormat = document.querySelector<HTMLInputElement>('input[name="cover_format"]:checked');
  if (!formatFieldset && !checkedFormat) return "";
  if (checkedFormat?.value === "upload_pdf") return "file";
  if (checkedFormat?.value === "paste") return "text";
  if (formatFieldset) {
    const uploadOption = formatFieldset.querySelector('input[name="cover_format"][value="upload_pdf"]');
    const pasteOption = formatFieldset.querySelector('input[name="cover_format"][value="paste"]');
    if (uploadOption) return "file";
    if (pasteOption) return "text";
  }
  return getOktaCoverLetterUploadDom().input ? "file" : findCoverLetterTextInput() ? "text" : "";
}
export function getOktaCoverLetterStatus() {
  const coverLetterFormat = getCoverLetterFormat();
  return coverLetterFormat === "text" ? "optional" : coverLetterFormat !== "file" ? "" : "required";
}
function isCoverLetterUploadField() {
  const dom = getOktaCoverLetterUploadDom();
  const isCoverLetterField = dom.hiddenFids?.name === "cover_letter[fids]" && dom.labelText.includes("cover letter") && (dom.input?.name === "files[cover_letter]" || dom.input?.id === "edit-cover-letter-upload" || dom.uploadButton?.getAttribute("name") === "cover_letter_upload_button" || dom.deleteButton?.getAttribute("name") === "cover_letter_remove_button" || !!dom.uploadedState);
  return !!(isCoverLetterField && isValidManagedFileDom(dom));
}
function isResumeUploadField() {
  const dom = getOktaResumeUploadDom();
  const isResumeField = dom.hiddenFids?.name === "resume[fids]" && (dom.labelText.includes("resume") || dom.labelText.includes("cv")) && (dom.input?.name === "files[resume]" || dom.uploadButton?.getAttribute("name") === "resume_upload_button" || dom.deleteButton?.getAttribute("name") === "resume_remove_button" || !!dom.uploadedState);
  return !!(isResumeField && isValidManagedFileDom(dom));
}
async function setInputFiles(fileInput, dataTransfer) {
  fileInput.files = dataTransfer.files;
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
}
async function removeUploadedFile(dom, getDom) {
  return !hasUploadedFile(dom) || !dom.deleteButton || (dom.deleteButton.click(), await waitForCondition(() => {
    const currentDom = getDom();
    return !hasUploadedFile(currentDom) && !!currentDom.input;
  }, {
    timeout: 5000,
    interval: 100,
    observeTarget: dom.field || document.body
  }));
}
export async function fillInputTextField(input, value) {
  if (!input || typeof value !== "string" || !value.trim()) return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  const isLengthValid = () => (input.maxLength < 0 || value.length <= input.maxLength) && (input.minLength < 0 || value.length >= input.minLength);
  return !!(probeInput.value === value && probeInput.checkValidity() && isLengthValid()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !!isEditable() && (await fillDefaultInputField(input, value)) !== false && isEditable() && input.value === value && input.checkValidity() && isLengthValid() && input.getAttribute("aria-invalid") !== "true");
}
function isInteractive(element) {
  return element.isConnected && !element.matches(":disabled") && element.getAttribute("aria-disabled") !== "true";
}
function getChoiceLabel(input, container?) {
  const labels = Array.from(input.labels || []).filter(label => !container || container.contains(label));
  return labels[0]?.textContent?.trim() || input.closest("label")?.textContent?.trim() || (input.nextElementSibling?.tagName === "LABEL" ? input.nextElementSibling.textContent?.trim() : "") || input.value;
}
export async function fillSelectField(rule, answers) {
  const select = rule.$input;
  const answerText = answers?.[0]?.trim();
  if (!select || !answerText || select.multiple || !isInteractive(select)) return false;
  const matchingOptions = Array.from(select.options).filter(option => isExactChoiceMatch(option.textContent || "", answerText) || isExactChoiceMatch(option.value, answerText));
  if (matchingOptions.length !== 1) return false;
  const targetOption = matchingOptions[0];
  const isOptionSelectable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled && Array.from(select.options).filter(option => option.value === targetOption.value).length === 1;
  return !!isOptionSelectable() && (select.value = targetOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), isInteractive(select) && isOptionSelectable() && targetOption.selected && select.value === targetOption.value && select.checkValidity());
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !answers?.length || checkboxes.some(checkbox => !isInteractive(checkbox))) return false;
  const targetCheckboxes = new Set();
  for (const answer of answers) {
    const matchingCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getChoiceLabel(checkbox), answer));
    if (matchingCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchingCheckboxes[0]);
  }
  for (const checkbox of checkboxes) {
    if (!isInteractive(checkbox)) return false;
    if (checkbox.checked !== targetCheckboxes.has(checkbox)) checkbox.click();
  }
  await delay(100);
  return checkboxes.every(checkbox => isInteractive(checkbox) && checkbox.checked === targetCheckboxes.has(checkbox));
}
export async function fillRadioGroupField(rule, answers) {
  const radioParent = rule.$radioParent;
  const answer = answers?.[0];
  if (!radioParent?.isConnected || !answer?.trim()) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const targetRadio = findExactChoice(radios, answer, radio => getChoiceLabel(radio, radioParent), radio => radio.value);
  return !!(targetRadio && isInteractive(targetRadio)) && (targetRadio.checked || targetRadio.click(), await delay(100), radioParent.isConnected && radioParent.contains(targetRadio) && isInteractive(targetRadio) && targetRadio.checked && radios.every(radio => radio === targetRadio || !radio.checked));
}
export async function agreementCheckboxField() {
  const acknowledgeSpan = getFirstOrderedNodeSafe('.//label/span[contains(text(),"I acknowledge")]', document.body) as HTMLElement;
  if (!acknowledgeSpan) return;
  const label = acknowledgeSpan.closest("label");
  const checkboxId = label?.getAttribute("for");
  const checkbox = document.getElementById(checkboxId) as HTMLInputElement;
  if (checkbox && !checkbox.checked) {
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("click", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(50);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeDom = getOktaResumeUploadDom();
  if (!isResumeUploadField() || !isValidManagedFileDom(resumeDom)) return false;
  const isCleared = await removeUploadedFile(resumeDom, getOktaResumeUploadDom);
  if (!isCleared) return false;
  resumeDom = getOktaResumeUploadDom();
  const fileInput = resumeDom.input;
  if (!fileInput) return false;
  const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: true,
    type: "file"
  });
  await setInputFiles(fileInput, resumeDataTransfer);
  const isUploaded = await waitForCondition(() => isUploadConfirmed(getOktaResumeUploadDom()), {
    timeout: 10000,
    interval: 100,
    observeTarget: resumeDom.field || document.body
  });
  return !!isUploaded && (updateFilledProgress("Resume/CV"), true);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterDom = getOktaCoverLetterUploadDom();
  if (getOktaCoverLetterStatus() !== "required" || !isCoverLetterUploadField() || !isValidManagedFileDom(coverLetterDom)) return false;
  const isCleared = await removeUploadedFile(coverLetterDom, getOktaCoverLetterUploadDom);
  return !!isCleared && !!(coverLetterDom = getOktaCoverLetterUploadDom()).input && (updateFieldRequiredStatus({
    label: "Cover Letter",
    required: true,
    type: "file"
  }), await setInputFiles(coverLetterDom.input, await fetchCoverLetterPdfAsBlob(coverLetter)), waitForCondition(() => isUploadConfirmed(getOktaCoverLetterUploadDom()), {
    timeout: 10000,
    interval: 100,
    observeTarget: coverLetterDom.field || document.body
  }).then(isUploaded => {
    if (isUploaded) updateFilledProgress("Cover Letter");
    return isUploaded;
  }));
}
