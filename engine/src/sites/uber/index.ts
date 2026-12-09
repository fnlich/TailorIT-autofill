import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, isLinkField, createLinksFieldOperationHandler, isDescriptionField, createDescriptionFieldOperationHandler, preFillForm, fillConditionalAccommodationsQuestion, fillEducationAndEmploymentSections, reapplyFirstLastNameFromRecord, checkConditionalAccommodationsRequirement, validateRequiredRadioGroups, removeResume, uploadResume, scrollToField } from "./operations";
import { extractRules, findMainForm, getEducationRules, getEmploymentRules, sortEducationFields, sortEmploymentFields, getFormSnapshotFromRules, getFormSnapshotWithEducationAndEmployment } from "./rules";
import { formatAnswer, buildEmploymentRecordsFromRegular, buildEducationRecordsFromRegular } from "./answer";
export class Uber extends BaseFiller {
  declare disableUploadResume: any;
  declare lastRules: any;
  constructor() {
    super();
    this.lastRules = [];
    const originalUpdateFilledProgress = this.progressTracker.updateFilledProgress;
    this.progressTracker.updateFilledProgress = label => {
      if (!this.progressTracker.fieldStatus.filledFields.includes(label)) originalUpdateFilledProgress.call(this.progressTracker, label);
    };
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, values) => {
        const value = values?.[0];
        return value != null && (await fillInputTextField(rule.$input, String(value ?? ""), rule));
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values)
    };
  }
  buildOperationConfig() {
    const operationConfig = super.buildOperationConfig();
    const defaultTextHandler = operationConfig[FIELD_TYPE.TEXT];
    if (defaultTextHandler) operationConfig[FIELD_TYPE.TEXT] = async (rule, record, shouldTrackProgress = true) => {
      if (isLinkField(rule.label)) {
        const linksFieldHandler = createLinksFieldOperationHandler(this.progressTracker.updateFilledProgress.bind(this.progressTracker), this.progressTracker.updateMissedProgress.bind(this.progressTracker));
        return linksFieldHandler(rule, record, shouldTrackProgress);
      }
      if (isDescriptionField(rule.label)) {
        const descriptionFieldHandler = createDescriptionFieldOperationHandler(this.progressTracker.updateFilledProgress.bind(this.progressTracker), this.progressTracker.updateMissedProgress.bind(this.progressTracker));
        return descriptionFieldHandler(rule, record, shouldTrackProgress);
      }
      return defaultTextHandler(rule, record, shouldTrackProgress);
    };
    return operationConfig;
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "uber";
  }
  async fillRegularFields(rules) {
    const connectedRules = rules.filter(rule => {
      const input = rule.$input;
      if (!input) return false;
      const isLink = isLinkField(rule.label);
      if (isLink) {
        if (input.isConnected) return true;
        const mainForm = findMainForm();
        if (mainForm && input.name) {
          const matchingInput = mainForm.querySelector<HTMLInputElement>(`input[name="${input.name}"]`);
          if (matchingInput && (matchingInput === input || matchingInput.name === input.name && matchingInput.type === input.type && matchingInput.id === input.id)) return true;
        }
        return false;
      }
      return !!input.isConnected;
    });
    return await super.fillRegularFields(connectedRules);
  }
  async executeSiteSpecificSteps(rules) {
    await fillConditionalAccommodationsQuestion(this.answer);
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.lastRules = rules;
    const connectedRules = rules.filter(rule => {
      const input = rule.$input;
      return !!input && !!input.isConnected;
    });
    for (const rule of connectedRules) if (rule.type === FIELD_TYPE.RADIOGROUP) rule.required = true;
    const fieldsStatus = connectedRules.map(rule => ({
      label: rule.label,
      required: rule.required === true,
      type: rule.type === FIELD_TYPE.RADIOGROUP ? "radio" : rule.type === FIELD_TYPE.CHECKBOX ? "checkbox" : rule.type === FIELD_TYPE.SELECT ? "select" : rule.type === FIELD_TYPE.TEXT ? "text" : undefined,
      options: rule.options
    }));
    this.progressTracker.setFieldsRequiredStatus(fieldsStatus);
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    try {
      this.answer = formatAnswer(this.answer);
    } catch (error) {}
    try {
      const hasWorkExperience = Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0;
      if (!hasWorkExperience) {
        const employmentRecords = buildEmploymentRecordsFromRegular(this.answer?.regular);
        if (employmentRecords.length > 0) {
          this.answer.workExperience = employmentRecords;
          this.answer = formatAnswer(this.answer);
        }
      }
    } catch (error) {}
    try {
      const hasEducation = Array.isArray(this.answer?.education) && this.answer.education.length > 0;
      if (!hasEducation) {
        const educationRecords = buildEducationRecordsFromRegular(this.answer?.regular);
        if (educationRecords.length > 0) {
          this.answer.education = educationRecords;
          this.answer = formatAnswer(this.answer);
        }
      }
    } catch (error) {}
    await this.handleResumeUpload();
    try {
      await this.fillRegularFields(rules);
    } catch (error) {}
    try {
      await fillEducationAndEmploymentSections(this.answer, this.taskQueue, this.operationConfig, getEducationRules, getEmploymentRules, sortEducationFields, sortEmploymentFields, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onEducationCompleted: () => this.progressTracker.updateFilledProgress("Education"),
        onEmploymentCompleted: () => this.progressTracker.updateFilledProgress("Employment")
      });
    } catch (error) {}
    try {
      await this.executeSiteSpecificSteps(connectedRules);
    } catch (error) {}
    try {
      await reapplyFirstLastNameFromRecord(findMainForm(), this.answer?.regular);
    } catch (error) {}
    checkConditionalAccommodationsRequirement(this.progressTracker);
    validateRequiredRadioGroups(this.progressTracker);
    await this.fillCoverLetterFields();
    await super.executeSiteSpecificSteps(connectedRules);
    return this.finalizeFillForm();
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
  async fillEducationAndEmployment(_formRules) {}
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(normalize-space(.), "Submit application")]';
  }
  async getAutofillSnapshot(rules) {
    this.lastRules = rules;
    return await getFormSnapshotFromRules(rules);
  }
  async getSubmitSnapshot() {
    return this.lastRules.length > 0 ? await getFormSnapshotFromRules(this.lastRules) : await getFormSnapshotWithEducationAndEmployment();
  }
  submitApplication() {
    const submitSelector = this.getSubmitButtonSelector();
    const submitButton = getFirstOrderedNode(submitSelector) as HTMLButtonElement;
    submitButton?.click();
  }
  async initializeFillForm() {
    await super.initializeFillForm();
    window.uberScrollToField = scrollToField;
  }
}
