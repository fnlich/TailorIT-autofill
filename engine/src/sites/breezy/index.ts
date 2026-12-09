import { getEducationOperations, sectionProgressCallbacks, getEmploymentOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { formatAnswer } from "./answer";
import { fillInputField, fillNumberField, fillCheckboxField, fillRadioField, fillSelectField, fillDateField, preFillForm, uploadResume, clickAddItemButton, blurPage, getSnapshot, stabilizeBreezyAngularLocation, ensureEducationAndWorkExperienceContainers, submitObserver } from "./operations";
import { findCoverLetterTextarea, getRules, findAndRemoveRule, processEduOrWorkExpRules, getBreezySubmitButtonXpath, hardCodeConfig, HARDCODE_KEY } from "./rules";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useUrlStore } from "../../store/url";
import { BaseFiller } from "../base-filler";
function hasRequiredMarker(element) {
  return !!element && (element.classList.contains("required") || element.getAttribute("data-required") === "true" || element.getAttribute("aria-required") === "true" || !!element.querySelector(".required, [data-required='true']"));
}
function isSectionRequired(textarea) {
  const section = textarea.closest(".section");
  if (!section) return false;
  const sectionHeader = section.querySelector('h3, label, .section-header, [role="heading"]');
  return hasRequiredMarker(sectionHeader);
}
function isFieldContainerRequired(textarea) {
  const fieldContainer = textarea.closest(".field, .form-group, .input, .textarea") ?? textarea.parentElement;
  return hasRequiredMarker(fieldContainer);
}
function isCoverLetterRequired(textarea) {
  return isSectionRequired(textarea) || isFieldContainerRequired(textarea) || textarea.required || textarea.getAttribute("aria-required") === "true" || hasRequiredMarker(textarea);
}
export class Breezy extends BaseFiller {
  declare breezyAutofillRequestUrl: any;
  declare disableUploadResume: any;
  getSiteName() {
    return "breezy";
  }
  getElementRulesRequestUrl() {
    return this.breezyAutofillRequestUrl;
  }
  async checkCoverLetter() {
    const coverLetterTextarea = findCoverLetterTextarea();
    let coverLetterStatus = "";
    if (coverLetterTextarea) coverLetterStatus = isCoverLetterRequired(coverLetterTextarea) ? "required" : "optional";
    postCoverLetterStatus(coverLetterStatus);
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answer) => fillInputField(rule.$input, answer),
      [FIELD_TYPE.NUMBER]: (rule, answer) => fillNumberField(rule.$input, answer),
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => fillCheckboxField(rule.$checkboxs, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIO]: (rule, answer) => fillRadioField(rule.$input, answer),
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => fillSelectField(rule.$input, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: (rule, answer) => fillDateField(rule.$input, answer)
    };
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async extractFormRules() {
    const rules = await getRules();
    findAndRemoveRule(rules, "Resume");
    return rules;
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume");else {
      this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo);
      });
      await this.taskQueue.run();
    }
  }
  async fillEducationAndEmployment(_formRules) {
    await clickAddItemButton(document, hardCodeConfig[HARDCODE_KEY.education].addButton, this.answer.education.length - 1);
    await clickAddItemButton(document, hardCodeConfig[HARDCODE_KEY.workExperience].addButton, this.answer.workExperience.length - 1);
    if (this.answer.education.length > 0) {
      const educationRules = processEduOrWorkExpRules(true) || [];
      setSectionResultFocusRules("education", educationRules);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, sectionProgressCallbacks("Education", this.progressTracker));
      for (const operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    if (this.answer.workExperience.length > 0) {
      const employmentRules = processEduOrWorkExpRules(false) || [];
      setSectionResultFocusRules("employment", employmentRules);
      const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, undefined, sectionProgressCallbacks("Employment", this.progressTracker));
      for (const operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    this.taskQueue.add(() => {
      blurPage();
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return getBreezySubmitButtonXpath();
  }
  async getAutofillSnapshot(rules) {
    return getSnapshot(rules);
  }
  async getSubmitSnapshot() {
    const rules = await this.extractFormRules();
    return getSnapshot(rules);
  }
  async doFillForm(fromAgent = false) {
    this.breezyAutofillRequestUrl = undefined;
    const stabilizedLocation = stabilizeBreezyAngularLocation();
    this.breezyAutofillRequestUrl = stabilizedLocation?.preservedAutofillUrl || useUrlStore.getState().currentTabUrl || undefined;
    await this.initializeFillForm();
    await this.handleResumeUpload();
    await ensureEducationAndWorkExperienceContainers();
    const formRules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(formRules);
    const abortReason = await this.fetchFormAnswers(formRules, fromAgent);
    return typeof abortReason === "string" ? abortReason : (await this.fillRegularFields(formRules), await this.fillEducationAndEmployment(formRules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(formRules), await this.finalizeFillForm());
  }
  submitApplication() {
    const submitButton = document.querySelector<HTMLButtonElement | HTMLInputElement>('button[type="submit"], input[type="submit"]');
    submitObserver(submitButton);
    if (submitButton) submitButton.click();
  }
}
