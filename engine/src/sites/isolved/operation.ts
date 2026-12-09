import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { checkpoint, CancelledError } from "../../fill/methods/cancellation";
import { prepareInlineAuthEmail, hasInlineAuthUI } from "./inline-auth";
import { isNonApplicationElement, isElementDisabled, getAddEducationButton, getAddEmploymentButton } from "./rules";
import { SUBMIT_EDUCATION_SECTION_SUBMIT_SELECTOR, SUBMIT_EMPLOYMENT_SECTION_SUBMIT_SELECTOR } from "../../constants/sites/isolved";
function isSourceSelect(select) {
  return select.id === "source_id" || select.name === "source_id";
}
export async function preFillForm() {
  await delay(500);
  await prepareInlineAuthEmail();
  if (!hasInlineAuthUI()) await checkInfoUseConsent();
}
async function checkInfoUseConsent() {
  const consentCheckbox = document.querySelector<HTMLInputElement>('input[type="checkbox"]#info_use_consent, input[type="checkbox"][name="info_use_consent"]');
  if (!(!consentCheckbox || isNonApplicationElement(consentCheckbox) || consentCheckbox.checked || isElementDisabled(consentCheckbox))) {
    consentCheckbox.focus();
    consentCheckbox.click();
    await delay(50);
    consentCheckbox.blur();
  }
}
export async function fillInputTextField(input, text) {
  if (isElementDisabled(input)) return;
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(100);
  const valueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(50);
  if (valueSetter) valueSetter.call(input, text);else input.value = text;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  await delay(100);
  input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
}
export async function fillSelectField(rule, answer) {
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!answerValue) return;
  const input = rule.$input;
  if (input instanceof HTMLSelectElement) {
    if (isElementDisabled(input)) return;
    input.focus();
    await delay(100);
    const options = Array.from(input.options);
    const matchedOption = options.find(option => option.textContent?.trim().toLowerCase() === String(answerValue).toLowerCase()) || options.find(option => option.value.toLowerCase() === String(answerValue).toLowerCase());
    if (matchedOption) {
      if ((input.id === "source_type_id" || input.name === "source_type_id" || input.id === "country_id" || input.name === "country_id") && input.value === matchedOption.value) {
        input.blur();
        return;
      }
      if (isSourceSelect(input)) {
        const optionIndex = options.indexOf(matchedOption);
        const selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set;
        const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
        input.selectedIndex = optionIndex;
        selectedIndexSetter?.call(input, optionIndex);
        valueSetter?.call(input, matchedOption.value);
        matchedOption.selected = true;
      } else input.value = matchedOption.value;
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
    }
    input.blur();
    await delay(100);
    return;
  }
  if (input instanceof HTMLElement) {
    if (isElementDisabled(input)) return;
    input.click();
    await delay(300);
    const dropdown = document.querySelector('[role="listbox"], [class*="dropdown"], [class*="options"]');
    if (dropdown) {
      const optionElements = Array.from(dropdown.querySelectorAll<HTMLLIElement>('[role="option"], li, [class*="option"]'));
      const matchedOptionElement = optionElements.find(optionElement => optionElement.textContent?.trim().toLowerCase() === String(answerValue).toLowerCase());
      if (matchedOptionElement) {
        matchedOptionElement.click();
        await delay(200);
      } else {
        document.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        }));
        await delay(100);
      }
    }
  }
}
export async function fillCheckboxField(rule, answers) {
  if (!answers || answers.length === 0) return;
  const checkboxes = rule.$checkboxs || [rule.$input];
  for (const answer of answers) {
    if (checkboxes.length === 1) {
      const singleCheckbox = checkboxes[0];
      if (isElementDisabled(singleCheckbox)) return;
      const singleLabelElement = document.querySelector(`label[for="${singleCheckbox.id}"]`);
      const singleLabelText = singleLabelElement?.textContent?.trim() || singleCheckbox.closest("label")?.textContent?.trim() || singleCheckbox.value || "";
      const normalizedAnswer = String(answer).toLowerCase().trim();
      const shouldCheck = normalizedAnswer === "yes" || normalizedAnswer === "true" || normalizedAnswer === "1" || normalizedAnswer === singleLabelText.toLowerCase().trim() || normalizedAnswer === singleCheckbox.value.toLowerCase().trim();
      if (singleCheckbox.checked !== shouldCheck) {
        singleCheckbox.focus();
        await delay(50);
        singleCheckbox.click();
        await delay(100);
        singleCheckbox.blur();
        await delay(50);
      }
      return;
    }
    for (const checkbox of checkboxes) {
      if (isElementDisabled(checkbox)) continue;
      const labelElement = document.querySelector(`label[for="${checkbox.id}"]`);
      const labelText = labelElement?.textContent?.trim() || checkbox.closest("label")?.textContent?.trim() || checkbox.value || "";
      if (labelText.toLowerCase() === String(answer).toLowerCase() || checkbox.value.toLowerCase() === String(answer).toLowerCase()) {
        if (!checkbox.checked) {
          checkbox.focus();
          await delay(50);
          checkbox.click();
          await delay(100);
          checkbox.blur();
          await delay(50);
        }
        break;
      }
    }
  }
}
export async function fillRadioGroupFiled(rule, answer) {
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!answerValue) return;
  const radioParent = rule.$radioParent;
  const radios = radioParent ? Array.from(radioParent.querySelectorAll('input[type="radio"]')) : [];
  let matchedRadio = null;
  for (const radio of radios) {
    if (isElementDisabled(radio)) continue;
    const labelElement = document.querySelector(`label[for="${radio.id}"]`);
    const labelText = labelElement?.textContent?.trim() || radio.closest("label")?.textContent?.trim() || radio.value || "";
    if (labelText.toLowerCase() === String(answerValue).toLowerCase() || radio.value.toLowerCase() === String(answerValue).toLowerCase()) {
      matchedRadio = radio;
      break;
    }
  }
  if (matchedRadio && !matchedRadio.checked) {
    matchedRadio.focus();
    await delay(50);
    matchedRadio.click();
    await delay(100);
    matchedRadio.blur();
    await delay(50);
  }
}
export async function uploadResume(resumeInfo) {
  let resumeDataTransfer;
  checkpoint();
  const resumeRequest = resumeInfo.tailor || resumeInfo.useOriginalResume || resumeInfo.diagnoseId || !resumeInfo.id ? resumeInfo : {
    ...resumeInfo,
    useOriginalResume: true
  };
  const fileInput = getResumeFileInput() as HTMLInputElement;
  const form = fileInput?.form;
  if (!fileInput || !form) return false;
  const pageContext = capturePageContext(form);
  try {
    resumeDataTransfer = await fetchPdfAsBlob(resumeRequest);
  } catch (error) {
    checkpoint();
    if (error instanceof CancelledError) throw error;
    console.error("[isolved:uploadResume] failed to prepare resume file", error);
    return false;
  }
  try {
    checkpoint();
    if (!isPageContextCurrent(pageContext) || !fileInput.isConnected || fileInput.files == null) return false;
    fileInput.files = resumeDataTransfer.files;
    fileInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  } catch (error) {
    checkpoint();
    if (error instanceof CancelledError) throw error;
    console.error("[isolved:uploadResume] failed to attach resume file", error);
    return false;
  }
  const uploadButton = await getTargetOrTimeout(() => getUploadButton(), () => false, 300);
  if (!uploadButton || (await delay(100), checkpoint(), !isPageContextCurrent(pageContext) || !fileInput.isConnected)) return false;
  const targetFrame = getFormTargetFrame(form);
  const uploadBaseline = captureUploadBaseline(pageContext.scope, targetFrame);
  form.requestSubmit(uploadButton.form === form && uploadButton.type === "submit" ? uploadButton : undefined);
  const isUploaded = await getTargetOrTimeout(() => !!hasUploadCompleted(pageContext.scope, targetFrame, uploadBaseline) || null, () => !isPageContextCurrent(pageContext), 300);
  return !!isUploaded;
}
function getUploadButton() {
  const uploadButton = document.querySelector<HTMLButtonElement>("#new_upload_button");
  if (!uploadButton || uploadButton.disabled) return null;
  const style = window.getComputedStyle(uploadButton);
  return style.display === "none" || style.visibility === "hidden" ? null : uploadButton;
}
function getResumeFileInput() {
  const uploadResumeInput = Array.from(document.querySelectorAll('#upload_resume input[type="file"]')).find(input => !isNonApplicationElement(input));
  return uploadResumeInput || Array.from(document.querySelectorAll('input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"], input[type="file"]')).find(input => !isNonApplicationElement(input));
}
function getCurrentStepKey() {
  const currentStep = document.querySelector("#steps .step.current");
  return `${currentStep?.getAttribute("data-file") || ""}:${currentStep?.textContent?.trim() || ""}`;
}
function capturePageContext(form) {
  return {
    scope: form.closest("#landingStrip") || form,
    url: window.location.href,
    step: getCurrentStepKey()
  };
}
function isPageContextCurrent(pageContext) {
  return pageContext.scope.isConnected && window.location.href === pageContext.url && getCurrentStepKey() === pageContext.step;
}
function getUploadedResumeFiles(scope) {
  return Array.from(scope.querySelectorAll(".uploaded-resumes-container .file")).filter(file => !isNonApplicationElement(file));
}
function getUploadedResumeIds(scope) {
  return new Set(getUploadedResumeFiles(scope).flatMap(file => {
    const dataId = file.querySelector("button.delete[data-id]")?.getAttribute("data-id");
    return dataId ? [dataId] : [];
  }));
}
function getUploadIndicators(scope) {
  return Array.from(scope.querySelectorAll('[class*="file-name"], [class*="upload-success"], [class*="resume-name"], [class*="upload"] [class*="complete"]')).filter(indicator => !isNonApplicationElement(indicator) && !indicator.closest(".uploaded-resumes-container"));
}
function getFrameDocument(frame) {
  try {
    return frame?.contentDocument || null;
  } catch {
    return null;
  }
}
function captureUploadBaseline(scope, frame) {
  return {
    ids: getUploadedResumeIds(scope),
    indicators: new Map(getUploadIndicators(scope).map(indicator => [indicator, indicator.textContent?.trim() || ""])),
    frameDocument: getFrameDocument(frame),
    frameText: getFrameText(frame)
  };
}
function getFormTargetFrame(form) {
  const targetName = form?.target?.trim();
  return targetName ? document.querySelector(`iframe[name="${targetName}"]`) || document.querySelector(`iframe#${targetName}`) : null;
}
function getFrameText(frame) {
  try {
    return frame?.contentDocument?.body?.textContent?.trim().toLowerCase() || "";
  } catch {
    return "";
  }
}
function hasUploadCompleted(scope, frame, baseline) {
  if (Array.from(getUploadedResumeIds(scope)).some(id => !baseline.ids.has(id)) || getUploadIndicators(scope).some(indicator => {
    const indicatorText = indicator.textContent?.trim() || "";
    return !!(indicatorText && (!baseline.indicators.has(indicator) || baseline.indicators.get(indicator) !== indicatorText));
  })) return true;
  const frameText = getFrameText(frame);
  return !!frameText && (getFrameDocument(frame) !== baseline.frameDocument || frameText !== baseline.frameText) && !frameText.includes("error") && !frameText.includes("failed") && (frameText.includes("success") || frameText.includes("uploaded") || frameText.includes("complete"));
}
export async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  const educationForms = document.querySelectorAll("#education_form");
  const missingCount = targetCount - educationForms.length;
  if (!(missingCount <= 0)) {
    for (let i = 0; i < missingCount; i++) {
      const addButton = (getAddEducationButton() || document.querySelector('a[id*="add_education"], button[id*="add_education"]') || document.querySelector('a[class*="add-another"], button[class*="add-another"]') || Array.from(document.querySelectorAll("a, button")).find(button => button.textContent?.toLowerCase().includes("add") && button.textContent?.toLowerCase().includes("education"))) as HTMLButtonElement;
      if (addButton) {
        addButton.click();
        await delay(300);
      } else break;
    }
    await delay(200);
  }
}
export function hasResumeUploadUI() {
  return Array.from(document.querySelectorAll('#upload_resume input[type="file"], input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"]')).some(input => !isNonApplicationElement(input));
}
export async function clickButtonAndWait(selector, isDone, timeout = 50) {
  const button = document.querySelector(selector);
  if (!button) return false;
  button.click();
  const isCompleted = await getTargetOrTimeout(() => !!isDone() || null, () => false, timeout);
  return !!isCompleted;
}
export async function submitEducationSection(shouldWaitForClose) {
  return await clickButtonAndWait(SUBMIT_EDUCATION_SECTION_SUBMIT_SELECTOR, shouldWaitForClose ? () => !document.querySelector(SUBMIT_EDUCATION_SECTION_SUBMIT_SELECTOR) : () => true, 50);
}
export async function submitEmploymentSection(shouldWaitForClose) {
  return await clickButtonAndWait(SUBMIT_EMPLOYMENT_SECTION_SUBMIT_SELECTOR, shouldWaitForClose ? () => !document.querySelector(SUBMIT_EMPLOYMENT_SECTION_SUBMIT_SELECTOR) : () => true, 50);
}
export async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  const employmentContainer = document.querySelector('[id^="employment"]');
  const scope = employmentContainer || document.querySelector("#landingStrip") || document.body;
  if (!scope) return;
  const employmentForms = scope.querySelectorAll('[class*="employment"][class*="form"]:not([class*="container"]):not([class*="section"]), [class*="experience"][class*="form"]:not([class*="container"]):not([class*="section"])');
  const missingCount = targetCount - employmentForms.length;
  if (!(missingCount <= 0)) {
    for (let i = 0; i < missingCount; i++) {
      const addButton = (getAddEmploymentButton() || scope.querySelector('a[id*="add_employment"], button[id*="add_employment"], a[id*="add_experience"], button[id*="add_experience"]') || scope.querySelector('a[class*="add-another"], button[class*="add-another"]') || Array.from(scope.querySelectorAll("a, button")).find(button => button.textContent?.toLowerCase().includes("add") && (button.textContent?.toLowerCase().includes("employment") || button.textContent?.toLowerCase().includes("experience")))) as HTMLButtonElement;
      if (addButton) {
        addButton.click();
        await delay(300);
      } else break;
    }
    await delay(200);
  }
}
export async function removeResume() {
  checkpoint();
  const form = (getResumeFileInput() as HTMLInputElement)?.form;
  if (!form) return false;
  const pageContext = capturePageContext(form);
  const uploadedFiles = getUploadedResumeFiles(pageContext.scope);
  if (uploadedFiles.length === 0) return true;
  if (uploadedFiles.length !== 1) return false;
  const deleteButton = uploadedFiles[0].querySelector("button.delete[data-id]");
  if (!deleteButton || isElementDisabled(deleteButton) || !deleteButton.getAttribute("data-id")) return false;
  checkpoint();
  deleteButton.click();
  const isRemoved = await getTargetOrTimeout(() => {
    const currentForm = (getResumeFileInput() as HTMLInputElement)?.form;
    return !!(getUploadedResumeFiles(pageContext.scope).length === 0 && currentForm && pageContext.scope.contains(currentForm)) || null;
  }, () => !isPageContextCurrent(pageContext), 50);
  return !!isRemoved;
}
