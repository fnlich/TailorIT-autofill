import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { getEducationOperations, getEmploymentOperations, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { postCoverLetterStatus, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { formatDate, withFreshteamEmploymentTitle } from "./answer";
import { fillFreshteamReadonlyDatepicker } from "./datepicker";
import { addEducation, getRule, addEmployment } from "./rules";
import { COVER_LETTER_INPUT_SELECTOR } from "../../constants/sites/freshteam";
import { COVER_LETTER_LABEL } from "../../constants/sites/shared";
function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
}
function getCoverLetterElements() {
  const coverLetterInput = document.querySelector(COVER_LETTER_INPUT_SELECTOR);
  const fileField = coverLetterInput?.closest(".file-field");
  return coverLetterInput && fileField && normalizeText(fileField.textContent).includes("cover letter") ? {
    container: fileField,
    input: coverLetterInput,
    uploadedName: fileField.querySelector("#sanitizedCoverLetterName"),
    deleteButton: fileField.querySelector("#cover-letter-delete")
  } : {
    container: null,
    input: null,
    uploadedName: null,
    deleteButton: null
  };
}
export function getFreshteamCoverLetterStatus() {
  const {
    input,
    uploadedName,
    deleteButton
  } = getCoverLetterElements();
  return input && uploadedName && deleteButton ? "required" : "";
}
export function checkCoverLetter() {
  postCoverLetterStatus(getFreshteamCoverLetterStatus());
}
function getUploadedCoverLetterName() {
  return getCoverLetterElements().uploadedName?.textContent?.trim() || "";
}
async function waitForCoverLetterRemoved(observeTarget) {
  return await waitForCondition(() => !getUploadedCoverLetterName(), {
    timeout: 3000,
    interval: 100,
    observeTarget: observeTarget || document.body
  });
}
async function waitForCoverLetterUploaded(observeTarget) {
  return await waitForCondition(() => !!getUploadedCoverLetterName(), {
    timeout: 4000,
    interval: 100,
    observeTarget: observeTarget || document.body
  });
}
function isEditableInput(input) {
  return !!input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
}
export async function fillInputTextField(input, value) {
  return !!(isEditableInput(input) && value?.trim()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !!isEditableInput(input) && (await fillDefaultInputField(input, value), await delay(100), isEditableInput(input) && input.value === value && input.checkValidity()));
}
export async function fillSelectField(rule, answers) {
  const answerText = answers?.[0]?.trim();
  const select = rule.$input;
  if (!answerText || !select?.isConnected || select.disabled) return false;
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const matchedOption = Array.from(select.options).find(option => !option.disabled && !option.closest?.("optgroup[disabled]") && (option.textContent?.trim().toLowerCase() === answerText.toLowerCase() || option.value.toLowerCase() === answerText.toLowerCase()));
  return !!matchedOption && !!matchedOption.value && (select.value = matchedOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), select.isConnected && !select.disabled && select.value === matchedOption.value && select.checkValidity());
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = rule.$checkboxs || [];
  const answerValues = [...new Set((answers || []).map(answer => String(answer).trim()).filter(Boolean))];
  if (!checkboxes.length || !answerValues.length) return false;
  const checkboxEntries = checkboxes.map(checkbox => {
    const labelElement = checkbox.closest("label");
    let optionText = "";
    if (labelElement) {
      const labelClone = labelElement.cloneNode(true);
      labelClone.querySelector('input[type="checkbox"]')?.remove();
      optionText = labelClone.textContent?.trim() || "";
    } else if (checkbox.nextElementSibling?.tagName === "SPAN") optionText = checkbox.nextElementSibling.textContent?.trim() || "";
    return {
      input: checkbox,
      text: optionText
    };
  });
  const targetCheckboxes = new Set();
  const isCurrentlyWorking = checkboxes.length === 1 && checkboxes[0].closest(".employer-group") && rule.label.replace(/\s+/g, " ").trim().toLowerCase() === "i currently work here" && answerValues.length === 1 && /^(yes|no|true|false)$/i.test(answerValues[0]) ? /^(yes|true)$/i.test(answerValues[0]) : undefined;
  if (isCurrentlyWorking !== undefined) {
    if (isCurrentlyWorking) targetCheckboxes.add(checkboxes[0]);
  } else for (const answerValue of answerValues) {
    const matchedEntries = checkboxEntries.filter(entry => isExactChoiceMatch(entry.text, answerValue));
    if (matchedEntries.length !== 1) return false;
    targetCheckboxes.add(matchedEntries[0].input);
  }
  for (const {
    input
  } of checkboxEntries) if (!input.isConnected || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input)) && (input.disabled || input.matches(":disabled"))) return false;
  for (const {
    input
  } of (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), checkboxEntries)) {
    if (!input.isConnected || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input)) && (input.disabled || input.matches(":disabled"))) return false;
    if (input.checked !== targetCheckboxes.has(input)) input.click();
  }
  await delay(100);
  return checkboxEntries.every(({
    input
  }) => input.isConnected && (!targetCheckboxes.has(input) || !input.disabled && !input.matches(":disabled")) && input.checked === targetCheckboxes.has(input));
}
export async function fillRadioGroupField(rule, answers) {
  rule.label;
  const answerText = answers?.[0];
  if (!answerText) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  let matchedRadio = null;
  for (const radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    const labelElement = radio.closest("label");
    let optionText = "";
    const radioTextSpan = labelElement?.querySelector("span.radio-text");
    if (radioTextSpan) optionText = radioTextSpan.textContent?.trim() || "";else if (labelElement) {
      const labelClone = labelElement.cloneNode(true);
      const clonedRadio = labelClone.querySelector('input[type="radio"]');
      if (clonedRadio) clonedRadio.remove();
      optionText = labelClone.textContent?.trim() || "";
    }
    if (optionText.toLowerCase().trim() === answerText.toLowerCase().trim()) {
      matchedRadio = radio;
      break;
    }
  }
  if (matchedRadio) {
    const matchedLabel = matchedRadio.closest("label");
    if (matchedLabel) (matchedLabel.textContent || "").trim();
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
      if (matchedLabel) matchedLabel.click();
    }
    await delay(100);
    return matchedRadio.isConnected && !matchedRadio.disabled && !matchedRadio.matches(":disabled") && matchedRadio.checked;
  }
  return false;
}
export async function fillDateField(input, dateValue) {
  if (input instanceof HTMLInputElement && input.readOnly && input.getAttribute("data-provide") === "datepicker") return await fillFreshteamReadonlyDatepicker(input, dateValue);
  if (!isEditableInput(input) || !dateValue?.trim() || (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !isEditableInput(input))) return false;
  const formattedDate = formatDate(dateValue);
  return !!formattedDate && (await fillDefaultInputField(input, formattedDate), await delay(100), isEditableInput(input) && input.value === formattedDate && input.checkValidity());
}
export async function fillEducationFields(rules, educations, operationConfig, taskQueue, updateFilledProgress, progressTracker) {
  const educationRules = rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
  if (educationRules.length === 0) {
    console.warn("No education rule found");
    return false;
  }
  const groupSections = getOrderedNodesSafe('//div[contains(@class, "form-group") and .//div[contains(@class, "group-field")]]', document.body);
  let educationSection = null;
  for (const section of groupSections) {
    const titleElement = getFirstOrderedNodeSafe('.//div[contains(@class, "link-label-title")]', section);
    if (titleElement) {
      const titleText = titleElement.textContent?.trim().toLowerCase() || "";
      if (titleText.includes("education")) {
        educationSection = section;
        break;
      }
    }
  }
  if (!educationSection) {
    console.warn("No education section found");
    return false;
  }
  const educationRule = educationRules[0];
  const childRules = educationRule.children || [];
  let hasFilled = false;
  const groupRecordIndexes = new Map();
  const resultReporter = progressTracker ? createSequentialSectionResultReporter("education", progressTracker, "Education") : undefined;
  for (let i = 0; i < educations.length; i++) {
    const education = educations[i];
    if (i > 0) {
      await addEducation();
      await delay(200);
    }
    const educationGroups = getOrderedNodesSafe('.//div[contains(@class, "education-group")]', educationSection);
    if (educationGroups.length === 0) continue;
    const educationGroup = educationGroups[i] || educationGroups[educationGroups.length - 1];
    const groupRules = [];
    for (const childRule of childRules) {
      const formGroups = getOrderedNodesSafe('.//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]', educationGroup);
      for (const formGroup of formGroups) {
        const fieldRule = getRule(formGroup);
        if (fieldRule && fieldRule.label && fieldRule.label.trim() !== "" && fieldRule.label === childRule.label) {
          groupRules.push(fieldRule);
          break;
        }
      }
    }
    if (groupRules.length > 0) {
      const sectionRules = [{
        type: FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: groupRules
      }];
      const previousRecordIndex = groupRecordIndexes.get(educationGroup);
      if (previousRecordIndex !== undefined && previousRecordIndex !== i) resultReporter?.clearRecordFocus(previousRecordIndex);
      groupRecordIndexes.set(educationGroup, i);
      const operations = getEducationOperations(sectionRules, [education], operationConfig, undefined, resultReporter?.forRecord(i, sectionRules));
      for (const operation of operations) taskQueue.add(operation);
      await taskQueue.run();
      if (education?.isCurrent === true) {
        const currentCheckbox = getFirstOrderedNodeSafe('.//input[@type="checkbox"]', educationGroup) as HTMLInputElement;
        if (currentCheckbox && !currentCheckbox.checked) {
          currentCheckbox.scrollIntoView({
            behavior: "smooth",
            block: "center"
          });
          await delay(100);
          currentCheckbox.click();
          await delay(100);
        }
      }
      hasFilled = true;
    }
  }
  if (hasFilled) updateFilledProgress("Education");
  return hasFilled;
}
export async function fillEmploymentFields(rules, workExperiences, operationConfig, taskQueue, updateFilledProgress, progressTracker) {
  const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
  if (employmentRules.length === 0) {
    console.warn("No employment rule found");
    return false;
  }
  const groupSections = getOrderedNodesSafe('//div[contains(@class, "form-group") and .//div[contains(@class, "group-field")]]', document.body);
  let employmentSection = null;
  for (const section of groupSections) {
    const titleElement = getFirstOrderedNodeSafe('.//div[contains(@class, "link-label-title")]', section);
    if (titleElement) {
      const titleText = titleElement.textContent?.trim().toLowerCase() || "";
      if (titleText.includes("employer") || titleText.includes("employment")) {
        employmentSection = section;
        break;
      }
    }
  }
  if (!employmentSection) {
    console.warn("No employment section found");
    return false;
  }
  let hasFilled = false;
  const groupRecordIndexes = new Map();
  const resultReporter = progressTracker ? createSequentialSectionResultReporter("employment", progressTracker, "Employment") : undefined;
  for (let i = 0; i < workExperiences.length; i++) {
    let workExperience = withFreshteamEmploymentTitle(workExperiences[i]);
    if (i > 0) {
      await addEmployment();
      await delay(200);
    }
    const employerGroups = getOrderedNodesSafe('.//div[contains(@class, "employer-group")]', employmentSection);
    if (employerGroups.length === 0) continue;
    const employerGroup = employerGroups[i] || employerGroups[employerGroups.length - 1];
    {
      const currentJobFormGroup = getOrderedNodesSafe('.//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]', employerGroup).find(formGroup => {
        const fieldRule = getRule(formGroup);
        return fieldRule?.type === FIELD_TYPE.CHECKBOX && fieldRule.label.replace(/\s+/g, " ").trim().toLowerCase() === "i currently work here" && fieldRule.$checkboxs?.length === 1;
      });
      const currentJobRule = currentJobFormGroup ? getRule(currentJobFormGroup) : null;
      if (currentJobRule?.type === FIELD_TYPE.CHECKBOX && currentJobRule.options?.[0] && (typeof workExperience?.isCurrent === "boolean" || Object.prototype.hasOwnProperty.call(workExperience, currentJobRule.label))) {
        const currentJobAnswer = Object.prototype.hasOwnProperty.call(workExperience, currentJobRule.label) ? workExperience[currentJobRule.label] : [workExperience.isCurrent ? currentJobRule.options[0] : "No"];
        workExperience = {
          ...workExperience,
          [currentJobRule.label]: currentJobAnswer
        };
        let wasSkipped = false;
        for (const currentJobOperation of getEmploymentOperations([{
          type: FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          children: [currentJobRule]
        }], [workExperience], operationConfig, undefined, {
          onSkipped: () => {
            wasSkipped = true;
          }
        })) taskQueue.add(currentJobOperation);
        await taskQueue.run();
        if (wasSkipped) return false;
      }
    }
    const groupRules = getOrderedNodesSafe('.//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]', employerGroup).map(getRule).filter(groupRule => !!groupRule?.label?.trim());
    if (groupRules.length > 0) {
      const sectionRules = [{
        type: FIELD_TYPE.EMPLOYMENT,
        label: "Employment",
        required: true,
        children: groupRules
      }];
      const previousRecordIndex = groupRecordIndexes.get(employerGroup);
      if (previousRecordIndex !== undefined && previousRecordIndex !== i) resultReporter?.clearRecordFocus(previousRecordIndex);
      groupRecordIndexes.set(employerGroup, i);
      const operations = getEmploymentOperations(sectionRules, [workExperience], operationConfig, undefined, resultReporter?.forRecord(i, sectionRules));
      for (const operation of operations) taskQueue.add(operation);
      await taskQueue.run();
      hasFilled = true;
    }
  }
  if (hasFilled) updateFilledProgress("Employment");
  return hasFilled;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getFirstOrderedNodeSafe('//input[@type="file"]', document.body);
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const {
    container,
    input,
    uploadedName,
    deleteButton
  } = getCoverLetterElements();
  if (!input || !uploadedName || !deleteButton || !coverLetter?.coverLetterId) return false;
  try {
    if (uploadedName.textContent?.trim()) {
      (deleteButton as HTMLButtonElement).click();
      const isRemoved = await waitForCoverLetterRemoved(container);
      if (!isRemoved) {
        console.warn("[Freshteam] Existing cover letter was not removed");
        return false;
      }
    }
    const currentInput = getCoverLetterElements().input as HTMLInputElement;
    if (!currentInput) return false;
    currentInput.files = (await fetchCoverLetterPdfAsBlob(coverLetter)).files;
    currentInput.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    const isUploaded = await waitForCoverLetterUploaded(container);
    if (!isUploaded) {
      console.warn("[Freshteam] Cover letter upload was not confirmed");
      return false;
    }
    updateFieldRequiredStatus({
      label: COVER_LETTER_LABEL,
      required: true,
      type: "file"
    });
    updateFilledProgress(COVER_LETTER_LABEL);
    return true;
  } catch (error) {
    console.error("[Freshteam] Error uploading cover letter:", error);
    return false;
  }
}
