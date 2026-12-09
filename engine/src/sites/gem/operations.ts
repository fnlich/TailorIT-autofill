import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { uploadFiles } from "../../fill/methods/dom";
import { FillError } from "../../fill/shared/filler";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe, escapeXPath } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { isGemResumeUploadLabel, isGemCoverLetterUploadLabel } from "./rules";
import { MENU_SELECTOR } from "../../constants/sites/gem";
export async function preFillForm() {
  await delay(500);
}
function stripRequiredAsterisk(label) {
  return label.replace(/\s*\*\s*$/, "").trim();
}
function getFieldLabelText(container) {
  const labelNode = getFirstOrderedNodeSafe('.//*[contains(@class, "bodyImportant-")]', container);
  return labelNode && stripRequiredAsterisk(labelNode.textContent || "") || null;
}
function findGemFileInput(uploadType) {
  const isUploadLabel = uploadType === "resume" ? isGemResumeUploadLabel : isGemCoverLetterUploadLabel;
  const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  for (const fileInput of fileInputs) {
    let ancestor = fileInput.parentElement;
    let depth = 0;
    while (ancestor && depth < 10) {
      const hasSingleFileInput = ancestor.querySelectorAll('input[type="file"]').length === 1;
      const labelText = hasSingleFileInput ? getFieldLabelText(ancestor) : null;
      if (labelText && isUploadLabel(labelText)) return fileInput;
      ancestor = ancestor.parentElement;
      depth += 1;
    }
  }
  return null;
}
export function getGemCoverLetterStatus() {
  const coverLetterInput = findGemFileInput("coverLetter") as HTMLInputElement;
  return coverLetterInput ? coverLetterInput.required || coverLetterInput.getAttribute("aria-required") === "true" || /\*/.test(getFirstOrderedNodeSafe('.//*[contains(@class, "bodyImportant-")]', coverLetterInput.parentElement)?.textContent || "") ? "required" : "optional" : "";
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  console.log("[ResumeUploadDebug] gem:uploadResume:start", {
    resumeId: resumeInfo?.id,
    diagnoseId: resumeInfo?.diagnoseId,
    tailorId: resumeInfo?.tailorId,
    hasTailor: !!resumeInfo?.tailor,
    hasTailorResume: !!resumeInfo?.tailorResume,
    resumeName: resumeInfo?.resumeName,
    useOriginalResume: resumeInfo?.useOriginalResume
  });
  const resumeInput = (findGemFileInput("resume") || document.querySelector('input[type="file"][accept*=".pdf"], input[type="file"][accept*=".doc"]')) as HTMLInputElement;
  if (resumeInput) {
    console.log("[ResumeUploadDebug] gem:uploadResume:input-found", {
      accept: resumeInput.accept,
      id: resumeInput.id,
      name: resumeInput.name
    });
    await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
    await getTargetOrTimeout(() => {
      const uploadContainer = resumeInput?.closest(".container-107");
      if (uploadContainer) {
        const hasFileName = uploadContainer.textContent?.includes(".");
        if (hasFileName && resumeInput?.files && resumeInput.files.length > 0) return uploadContainer;
      }
      return null;
    }, () => false, 50);
  } else throw new FillError("(Resume) Could not find resume upload input");
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = findGemFileInput("coverLetter");
  if (!coverLetterInput) return false;
  let isUploaded = false;
  await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, fieldLabel => {
    updateFilledProgress(fieldLabel);
    isUploaded = true;
  }, "Cover Letter", getGemCoverLetterStatus() === "required");
  return isUploaded;
}
export async function removeResume() {
  await delay(100);
}
export async function fillInputTextField(input, value) {
  if (!value || input.matches(":disabled") || input.readOnly || !input.isConnected) return false;
  const probeInput = input.cloneNode();
  probeInput.value = value;
  if (probeInput.value !== value || !probeInput.checkValidity() || input.maxLength >= 0 && value.length > input.maxLength || input.minLength > 0 && value.length < input.minLength) return false;
  input.focus();
  const elementPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
  return input.isConnected && !input.matches(":disabled") && !input.readOnly && input.value === value && input.checkValidity();
}
export async function fillRadioGroupFiled(rule, values) {
  if (!Array.isArray(values) || values.some(value => typeof value !== "string" || !value.trim())) return false;
  const uniqueValues = [...new Set(values.map(value => value.trim()))];
  if (uniqueValues.length !== 1) return false;
  const targetValue = uniqueValues[0];
  let targetRadio = null;
  if (rule.$radioParent) {
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', rule.$radioParent);
    targetRadio = findExactChoice(radios, targetValue, radio => {
      const radioLabel = getFirstOrderedNodeSafe(`.//label[@for="${radio.id}"]`, rule.$radioParent);
      const labelTextNode = radioLabel ? getFirstOrderedNodeSafe('.//div[contains(@class, "body-52")]', radioLabel) || radioLabel : null;
      const optionText = labelTextNode?.textContent?.trim() || radio.value || "";
      return optionText;
    }, radio => radio.value) || null;
  }
  if (!targetRadio && !rule.$radioParent) {
    const radioXPath = `.//input[@type='radio'][
      @value=${escapeXPath(targetValue)} or
      following-sibling::*[normalize-space()=${escapeXPath(targetValue)}] or
      parent::label[normalize-space()=${escapeXPath(targetValue)}]
    ]`;
    targetRadio = getFirstOrderedNodeSafe(radioXPath);
  }
  return !!targetRadio && !targetRadio.disabled && targetRadio.isConnected !== false && (targetRadio && !targetRadio.checked && (targetRadio.focus(), await delay(50), targetRadio.click(), await delay(100), targetRadio.blur(), await delay(50)), targetRadio.checked && !targetRadio.disabled && targetRadio.isConnected !== false);
}
function getCheckboxLabelText(checkbox, root) {
  const label = checkbox.id && (root || document).querySelector(`label[for="${CSS.escape(checkbox.id)}"]`) || checkbox.closest("label");
  if (!label) return checkbox.value || "";
  const labelBody = label.querySelector('div[class*="body-"]');
  return labelBody?.textContent?.trim() || label.textContent?.trim() || checkbox.value || "";
}
function normalizeChoiceText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isSameChoice(optionText, targetText) {
  const normalizedOption = normalizeChoiceText(optionText);
  const normalizedTarget = normalizeChoiceText(targetText);
  return !!normalizedOption && !!normalizedTarget && isExactChoiceMatch(normalizedOption, normalizedTarget);
}
export async function fillCheckboxGroupField(rule, values) {
  const targetValues = (Array.isArray(values) ? values : [values]).map(value => String(value || "").trim()).filter(Boolean);
  if (!targetValues.length) return false;
  const checkboxes = rule.$checkboxs || [];
  const groupRoot = rule.$radioParent || rule.$input?.parentElement;
  const targetCheckboxes = new Set();
  for (const targetValue of targetValues) {
    const matchedCheckboxes = checkboxes.filter(checkbox => isSameChoice(getCheckboxLabelText(checkbox, groupRoot), targetValue));
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  if (checkboxes.some(checkbox => checkbox.isConnected === false || checkbox.checked !== targetCheckboxes.has(checkbox) && checkbox.disabled)) return false;
  for (const checkbox of checkboxes) {
    if (checkbox.checked === targetCheckboxes.has(checkbox)) continue;
    const checkboxLabel = checkbox.id ? (groupRoot || document).querySelector(`label[for="${CSS.escape(checkbox.id)}"]`) : null;
    (checkboxLabel || checkbox).click();
    await delay(100);
  }
  return checkboxes.every(checkbox => checkbox.isConnected !== false && checkbox.checked === targetCheckboxes.has(checkbox));
}
function isElementVisible(element) {
  if (!element.isConnected || element.getClientRects().length === 0) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true") return false;
    const style = getComputedStyle(ancestor);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}
function findSelectMenu(trigger) {
  const controlledIds = [trigger.getAttribute("aria-controls"), trigger.getAttribute("aria-owns")].filter(Boolean).join(" ").trim().split(/\s+/).filter(Boolean);
  if (controlledIds.length) {
    const controlledMenus = Array.from(new Set(controlledIds)).map(id => trigger.ownerDocument.getElementById(id)).filter(menu => !!menu && menu.matches(MENU_SELECTOR) && isElementVisible(menu));
    return controlledMenus.length === 1 ? controlledMenus[0] : null;
  }
  const fieldContainer = trigger.closest('div[class*="input-"], div[class*="flex-"]');
  const containerMenus = fieldContainer ? Array.from(fieldContainer.querySelectorAll(MENU_SELECTOR)).filter(isElementVisible) : [];
  if (containerMenus.length) return containerMenus.length === 1 ? containerMenus[0] : null;
  const visibleMenus = Array.from(trigger.ownerDocument.querySelectorAll(MENU_SELECTOR)).filter(isElementVisible);
  return visibleMenus.length === 1 ? visibleMenus[0] : null;
}
export async function fillSelectField(rule, values) {
  const targetValue = values?.[0];
  const selectButton = rule.$input;
  const isSelectButtonEnabled = () => selectButton?.isConnected && !selectButton.matches(':disabled, [aria-disabled="true"]');
  if (!targetValue || !isSelectButtonEnabled() || (document.body.click(), await delay(200), !isSelectButtonEnabled()) || (selectButton.focus(), await delay(100), !isSelectButtonEnabled())) return false;
  selectButton.click();
  let menu = null;
  for (let attempt = 0; attempt < 20 && !menu; attempt++) {
    await delay(50);
    if (!isSelectButtonEnabled()) return false;
    menu = findSelectMenu(selectButton);
  }
  const closeMenu = () => {
    selectButton.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true
    }));
    selectButton.blur();
  };
  if (!menu) {
    closeMenu();
    return false;
  }
  const isOptionSelectable = option => menu.contains(option) && isElementVisible(option) && !option.closest('[aria-disabled="true"], [disabled]');
  const matchedOptions = Array.from(menu.querySelectorAll('li[role="menuitem"], li[role="option"], [role="option"], button[role="option"]')).filter(option => {
    const optionTextNode = option.querySelector('div[class*="text-"], div[class*="mainContent-"]') || option;
    return isOptionSelectable(option) && isExactChoiceMatch(optionTextNode.textContent?.trim() || "", targetValue);
  });
  if (matchedOptions.length !== 1) {
    closeMenu();
    return false;
  }
  const targetOption = matchedOptions[0];
  targetOption.focus();
  await delay(50);
  if (!isSelectButtonEnabled() || !isOptionSelectable(targetOption)) {
    closeMenu();
    return false;
  }
  targetOption.click();
  await delay(200);
  selectButton.blur();
  await delay(100);
  const selectedText = selectButton.querySelector('[class*="buttonContentContainer-"]')?.textContent?.trim() || "";
  return !!isSelectButtonEnabled() && isExactChoiceMatch(selectedText, targetValue);
}
