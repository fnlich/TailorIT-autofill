import { fetchPdfAsBlob, getRegularOperations } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { getEduRules, getExpRules } from "./rules";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { createZohoRecordResult } from "../zohorecruit/section-results";
import { FILE_NAME_PATTERN as FILE_NAME_PATTERN_2 } from "../../constants/sites/zohorecruit-v2";
export async function preExpandForm() {
  await removeEducationSections();
  if (getEducationSectionCount() === 0) {
    await addEducationSection();
    await delay(100);
  }
  await removeExperienceSections();
  if (getExperienceSectionCount() === 0) {
    await addExperienceSection();
    await delay(100);
  }
}
async function removeEducationSections() {
  const deleteButtons = document.querySelectorAll<HTMLAnchorElement>('a[title="Delete Educational Details"]');
  for (const deleteButton of Array.from(deleteButtons)) {
    deleteButton.click();
    await delay(100);
  }
}
async function removeExperienceSections() {
  const deleteButtons = document.querySelectorAll<HTMLAnchorElement>('a[title="Delete Experience Details"]');
  for (const deleteButton of Array.from(deleteButtons)) {
    deleteButton.click();
    await new Promise(resolve => setTimeout(resolve, 300));
  }
}
export async function expandForm(answer) {
  for (let educationIndex = getEducationSectionCount(); educationIndex < answer.education.length; educationIndex++) await addEducationSection();
  for (let experienceIndex = getExperienceSectionCount(); experienceIndex < answer.workExperience.length; experienceIndex++) await addExperienceSection();
}
export async function addEducationSection() {
  const addButton = document.querySelector<HTMLAnchorElement>('a[title="Add Educational Details"]');
  if (addButton) {
    addButton.click();
    await delay(100);
  }
}
export async function addExperienceSection() {
  const addButton = document.querySelector<HTMLAnchorElement>('a[title="Add Experience Details"]');
  if (addButton) {
    addButton.click();
    await delay(100);
  }
}
function getEducationSectionCount() {
  const educationContainer = document.querySelector('.TD-twocol[data-l*="Educational"]');
  return educationContainer ? Array.from(educationContainer.querySelectorAll<HTMLElement>(".innerElem")).filter(section => !section.hidden && section.style.display !== "none").length : 0;
}
function getExperienceSectionCount() {
  const experienceContainer = document.querySelector('.TD-twocol[data-l*="Experience"]');
  return experienceContainer ? Array.from(experienceContainer.querySelectorAll<HTMLElement>(".innerElem")).filter(section => !section.hidden && section.style.display !== "none").length : 0;
}
export function getZohoV2ResumeUploadState() {
  const resumeInput = document.querySelector<HTMLInputElement>('input[name*="Resume"][type="file"]');
  const resumeContent = document.getElementById("theFile_content(Resume)");
  const isVisible = element => !element.hidden && !element.closest('[hidden], [aria-hidden="true"]') && getComputedStyle(element).display !== "none" && getComputedStyle(element).visibility !== "hidden" && element.getClientRects().length > 0;
  const hasUploadError = resumeInput?.getAttribute("aria-invalid") === "true" || resumeInput?.getAttribute("aria-busy") === "true" || !!resumeContent && (resumeContent.getAttribute("aria-busy") === "true" || resumeContent.getAttribute("aria-invalid") === "true" || Array.from(resumeContent.querySelectorAll('[aria-busy="true"], [role="progressbar"], .spinner, .uploading, [role="alert"], .error, .error-message')).some(statusElement => isVisible(statusElement) && (statusElement.matches('[aria-busy="true"], [role="progressbar"], .spinner, .uploading') || !!statusElement.textContent?.trim())));
  const hasFileName = !!resumeContent && [resumeContent, ...Array.from(resumeContent.querySelectorAll("*"))].filter(isVisible).some(element => [element.getAttribute("download"), element.getAttribute("data-filename"), element.getAttribute("title"), Array.from(element.childNodes).filter(childNode => childNode.nodeType === Node.TEXT_NODE).map(textNode => textNode.textContent || "").join(" ")].some(candidate => typeof candidate === "string" && FILE_NAME_PATTERN_2.test(candidate)));
  const isFilled = !!resumeContent && resumeContent.children.length > 0 && hasFileName && !hasUploadError;
  if (!resumeInput && !resumeContent) return null;
  const labelText = Array.from(resumeInput?.labels || []).map(label => label.textContent || "").join(" ");
  return {
    input: resumeInput,
    filled: isFilled,
    required: !!resumeInput && (resumeInput.required || resumeInput.getAttribute("aria-required") === "true" || labelText.includes("*"))
  };
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadState = getZohoV2ResumeUploadState();
  if (uploadState?.filled) {
    updateFilledProgress("Resume/CV");
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: uploadState.required
    });
    return;
  }
  if (uploadState?.input && resumeInfo) await uploadFiles(uploadState.input, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", uploadState.required);
  const coverLetterInput = document.querySelector('input[name*="Cover Letter"][type="file"]');
  if (coverLetterInput) updateFieldRequiredStatus({
    label: "Cover Letter",
    required: false,
    type: "file"
  });
}
export async function addEducationRow() {
  const addButton = document.querySelector<HTMLAnchorElement>('a[title="Add Educational Details"]');
  if (addButton) {
    addButton.click();
    await delay(100);
  }
}
export async function addExperienceRow() {
  const addButton = document.querySelector<HTMLAnchorElement>('a[title="Add Experience Details"]');
  if (addButton) {
    addButton.click();
    await delay(100);
  }
}
export async function fillSelect(select, value) {
  if (!select || !value || !select.isConnected || select.disabled || select.multiple || select.matches(":disabled")) return false;
  const targetValue = value.toString().trim();
  const options = Array.from(select.options);
  const matchedOptions = options.filter(option => !option.disabled && !option.closest("optgroup")?.disabled && (option.value === targetValue || option.textContent?.trim() === targetValue));
  const matchedOption = matchedOptions.length === 1 ? matchedOptions[0] : null;
  return matchedOption ? (select.value = matchedOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), select.isConnected && !select.matches(":disabled") && !matchedOption.disabled && select.value === matchedOption.value && matchedOption.selected && select.checkValidity()) : (console.info("[ZohoRecruit-V2][section-field] dropdown-option-missing"), false);
}
export async function fillEducation(educationList, operationConfig, progressTracker = {}) {
  const educationRules = await getEduRules();
  const sectionReporter = createSequentialSectionResultReporter("education", progressTracker);
  for (let index = 0; index < educationList.length; index++) {
    const education = educationList[index];
    const educationRule = educationRules[index];
    if (!educationRule || !educationRule.children) continue;
    const childRules = educationRule.children;
    const recordResult = createZohoRecordResult("education", index, educationRule, education, sectionReporter);
    const textRules = childRules.filter(rule => rule.type === FIELD_TYPE.TEXT);
    const operations = getRegularOperations(textRules, education, recordResult.operationConfig(operationConfig));
    for (const operation of operations) {
      await operation();
      await delay(100);
    }
    const selectRules = childRules.filter(rule => rule.type === FIELD_TYPE.SELECT);
    for (const selectRule of selectRules) {
      const selectValue = education[selectRule.name] || education[selectRule.label];
      if (selectValue && selectRule.$input instanceof HTMLSelectElement) await recordResult.run(selectRule, selectValue, () => fillSelect(selectRule.$input, selectValue));
    }
    if (education.isCurrent) {
      const currentlyPursuingRule = childRules.find(rule => rule.label.toLowerCase().includes("currently pursuing"));
      if (currentlyPursuingRule && currentlyPursuingRule.$input) await recordResult.run(currentlyPursuingRule, true, async () => {
        const checkbox = currentlyPursuingRule.$input;
        return !(!(checkbox instanceof HTMLInputElement) || !checkbox.isConnected || checkbox.matches(":disabled")) && (checkbox.checked || checkbox.click(), await delay(200), checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked);
      });
    }
  }
}
export async function fillExperience(experienceList, operationConfig, progressTracker = {}) {
  const experienceRules = await getExpRules();
  const sectionReporter = createSequentialSectionResultReporter("employment", progressTracker);
  for (let index = 0; index < experienceList.length; index++) {
    const experience = experienceList[index];
    const experienceRule = experienceRules[index];
    if (!experienceRule || !experienceRule.children) continue;
    const childRules = experienceRule.children;
    const recordResult = createZohoRecordResult("employment", index, experienceRule, experience, sectionReporter);
    const textRules = childRules.filter(rule => rule.type === FIELD_TYPE.TEXT);
    const operations = getRegularOperations(textRules, experience, recordResult.operationConfig(operationConfig));
    for (const operation of operations) {
      await operation();
      await delay(100);
    }
    const selectRules = childRules.filter(rule => rule.type === FIELD_TYPE.SELECT);
    for (const selectRule of selectRules) {
      const selectValue = experience[selectRule.name] || experience[selectRule.label];
      if (selectValue && selectRule.$input instanceof HTMLSelectElement) await recordResult.run(selectRule, selectValue, () => fillSelect(selectRule.$input, selectValue));
    }
    if (experience.isCurrent || experience["End date"] && experience["End date"].toLowerCase().includes("present")) {
      const currentlyWorkRule = childRules.find(rule => rule.label.toLowerCase().includes("currently work"));
      if (currentlyWorkRule && currentlyWorkRule.$input) await recordResult.run(currentlyWorkRule, true, async () => {
        const checkbox = currentlyWorkRule.$input;
        return !(!(checkbox instanceof HTMLInputElement) || !checkbox.isConnected || checkbox.matches(":disabled")) && (checkbox.checked || checkbox.click(), await delay(200), checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked);
      });
    }
  }
}
