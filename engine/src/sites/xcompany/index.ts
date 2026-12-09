import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { fillTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, preFillForm, getCoverLetterInput, isCoverLetterRequired, getResumeInput, isResumeRequired, uploadResume, fillConsentCheckbox, fillAcknowledgeCheckbox, fillNestedAcknowledgeCheckbox, uploadCoverLetter } from "./operations";
import { getFormSnapshot, extractRules } from "./rules";
export class XCompany extends BaseFiller {
  declare cachedRulesForSnapshot: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillTextField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillSelectField(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => fillCheckboxField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => fillRadioGroupField(rule, value),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "xcompany";
  }
  async runPreFillForm() {
    await preFillForm();
  }
  async checkCoverLetter() {
    await preFillForm();
    const coverLetterInput = getCoverLetterInput();
    let coverLetterStatus = "";
    if (coverLetterInput) coverLetterStatus = isCoverLetterRequired() ? "required" : "optional";
    postCoverLetterStatus(coverLetterStatus);
  }
  async getAutofillSnapshot(rules) {
    return await getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot(this.cachedRulesForSnapshot);
  }
  getSubmitButtonSelector() {
    return '//*[@id="main"]//x-island//form//button[@type="submit"]';
  }
  async extractFormRules() {
    const rules = await extractRules();
    this.cachedRulesForSnapshot = rules;
    return rules;
  }
  async handleResumeUpload() {
    const resumeInput = getResumeInput();
    if (!resumeInput) return;
    const isRequired = isResumeRequired();
    this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: isRequired
    });
    this.progressTracker.updateMissedProgress("Resume/CV");
    if (!this.disableUploadResume) {
      this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
    }
  }
  async fillRegularFields(rules) {
    this.taskQueue.add(async () => {
      await fillConsentCheckbox();
    });
    await this.taskQueue.run();
    const fillableRules = rules.filter(rule => {
      if (rule.type !== FIELD_TYPE.TEXT) return true;
      const input = rule.$input;
      return input?.type !== "file";
    });
    const unwrapValue = value => Array.isArray(value) ? value[0] : value;
    const normalizeValue = value => String(unwrapValue(value) ?? "").trim().toLowerCase();
    const fillDataList = this.answer.fillDataList ?? [];
    const labelCounts = new Map();
    for (const rule of fillableRules) labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1);
    const duplicateSelectLabels = new Set();
    for (const [label, count] of labelCounts) if (count > 1) {
      const hasSelect = fillableRules.some(candidate => candidate.label === label && candidate.type === FIELD_TYPE.SELECT);
      if (hasSelect) duplicateSelectLabels.add(label);
    }
    const answerQueues = new Map();
    for (const fillData of fillDataList) if (fillData?.name && duplicateSelectLabels.has(fillData.name)) {
      const values = answerQueues.get(fillData.name) ?? [];
      values.push(fillData.value);
      answerQueues.set(fillData.name, values);
    }
    for (const rule of fillableRules) {
      const handler = this.operationConfig[rule.type];
      if (handler) {
        if (duplicateSelectLabels.has(rule.label) && rule.type === FIELD_TYPE.SELECT) {
          this.taskQueue.add(async () => {
            const queuedAnswers = answerQueues.get(rule.label) ?? [];
            const selectRule = rule;
            const matchIndex = queuedAnswers.findIndex(queuedAnswer => (selectRule.options ?? []).some(option => normalizeValue(option) === normalizeValue(queuedAnswer)));
            if (matchIndex >= 0) {
              const answerValue = unwrapValue(queuedAnswers.splice(matchIndex, 1)[0]);
              const isFilled = await fillSelectField(selectRule, typeof answerValue === "string" ? answerValue : String(answerValue ?? ""));
              if (isFilled) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
            } else await handler(rule, this.answer.regular);
          });
          continue;
        }
        this.taskQueue.add(async () => {
          await handler(rule, this.answer.regular);
        });
      }
    }
    await this.taskQueue.run();
  }
  async executeSiteSpecificSteps(rules) {
    this.taskQueue.add(async () => {
      await fillAcknowledgeCheckbox();
      await fillNestedAcknowledgeCheckbox();
    });
    if (this.coverLetter?.coverLetterId) this.taskQueue.add(async () => {
      await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
    await this.bindSubmitButtonTracking(rules);
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    await this.handleResumeUpload();
    const rules = await this.extractAndPrepareFormRules();
    const requiredStatusFields = [...rules];
    const resumeInput = getResumeInput();
    if (resumeInput) requiredStatusFields.push({
      label: "Resume/CV",
      required: isResumeRequired()
    });
    this.progressTracker.setFieldsRequiredStatus(requiredStatusFields);
    const answers = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answers === "string" ? answers : (await this.fillRegularFields(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe('//*[@id="main"]//x-island//form//button[@type="submit"]') as HTMLButtonElement;
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.cachedRulesForSnapshot = [];
    this.formatAnswer = formatAnswer;
  }
}
