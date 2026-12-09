import { sendToBackground } from "../../platform/messaging";
import { getEducationOperations, sectionProgressCallbacks, getRegularOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { fillMetaCurrentLocation, getMetaCareersEducationReplayRules } from "./current-location";
import { isMetaCurrentLocationRule } from "./location-operation";
import { fillInputTextField, triggerMetaCurrentLocationSearch, fillResolvedCurrentLocation, fillSelectField, fillCheckboxField, fillRadioFiled, fillMultiSelectField, addExpOrEduSection, fillWorkExperience, fillSkills, preFillForm, removeResume, uploadResume } from "./operations";
import { getFormSnapshot, getAllExpOrEduRulesInFill, extractRules } from "./rules";
export class MetaCareers extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const value = values;
        if (!isMetaCurrentLocationRule(rule)) {
          if (!value) return;
          return fillInputTextField(rule.$input, String(value ?? ""), rule.label);
        }
        return fillMetaCurrentLocation({
          answer: this.answer,
          rule,
          regularValue: value
        }, {
          prepareCapture: async expectedValue => await sendToBackground({
            name: "prepareMetaCareersLocationCapture",
            body: {
              expectedValue
            }
          }),
          triggerNativeSearch: triggerMetaCurrentLocationSearch,
          resolveCaptured: async captureId => await sendToBackground({
            name: "resolveCapturedMetaCareersLocation",
            body: {
              captureId
            }
          }),
          fillResolvedLocation: fillResolvedCurrentLocation
        });
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIO]: (rule, values) => fillRadioFiled(rule, values),
      [FIELD_TYPE.MULTI_SELECT]: (rule, values) => fillMultiSelectField(rule, values)
    };
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerResult === "string" ? answerResult : (this.answer = formatAnswer(this.answer, rules), await this.fillRegularFields(rules), await this.executeSiteSpecificSteps(rules), await this.handleResumeUpload(), await getFormSnapshot(), this.finalizeFillForm());
  }
  async executeSiteSpecificSteps(rules) {
    let operations = [];
    if (this.answer.education.length > 0) {
      await addExpOrEduSection(this.answer.education.length - 1);
      const educationRules = await getAllExpOrEduRulesInFill(true);
      setSectionResultFocusRules("education", educationRules);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, sectionProgressCallbacks("Education", this.progressTracker));
      operations = [...getRegularOperations(getMetaCareersEducationReplayRules(rules), this.answer.regular, this.operationConfig), ...educationOperations];
    }
    if (this.answer.workExperience.length > 0) {
      let sectionsToAdd = this.answer.workExperience.length - 1;
      if (this.answer.workExperience.length > 6) sectionsToAdd = 5;
      await addExpOrEduSection(sectionsToAdd);
      this.taskQueue.add(async () => {
        await fillWorkExperience(this.answer.workExperience.length > 6 ? this.answer.workExperience.slice(0, 6) : this.answer.workExperience, {
          onSectionResultChanged: this.progressTracker.updateSectionResult
        });
      });
      this.taskQueue.add(async () => {
        await fillSkills(this.answer.skills);
      });
    }
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    if (this.answer.workExperience.length > 0) this.progressTracker.updateFilledProgress("Employment");
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "metacareers";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return "//div[@role='button' and .//span[text()='Submit']]";
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  submitApplication() {
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNodeSafe(submitButtonSelector) as HTMLButtonElement;
    if (!submitButton) {
      console.warn("[submitApplication] No submit button found");
      return;
    }
    if (submitButton) submitButton.click();
  }
}
