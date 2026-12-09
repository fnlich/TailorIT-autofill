import { isMatched } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { handleLocationInput, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { autocheck, locationField, resume, submit } from "./rules-contract";
function normalizeCheckboxText(text) {
  return String(text ?? "").toLowerCase().replace(autocheck.textStripRegExp(), " ").replace(/\s+/g, " ").trim();
}
function isAutocheckCheckbox(rule) {
  const checkboxCount = rule.$checkboxs?.length ?? (rule.$input ? 1 : 0);
  if (checkboxCount !== 1) return false;
  const checkboxInput = rule.$checkboxs?.[0] || rule.$input;
  const checkboxText = [rule.label, ...(rule.options || []), checkboxInput?.name, checkboxInput?.id].map(normalizeCheckboxText).join(" ");
  return autocheck.keywords().some(keyword => checkboxText.includes(keyword));
}
export class Lever extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, values) => {
          const value = values?.[0];
          return value != null && String(value).trim() !== "" && (rule.$input && rule.$input.matches(locationField.inputCss()) ? handleLocationInput(rule, value) : fillInputTextField(rule.$input, String(value ?? "")));
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => fillSelectField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => fillRadioGroupFiled(rule, values),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "lever";
  }
  ensureAutocheckCheckboxAnswers(rules) {
    if (!this.answer.regular || typeof this.answer.regular !== "object" || Array.isArray(this.answer.regular)) this.answer.regular = {};
    const regularAnswers = this.answer.regular;
    const hasAnswerForLabel = label => Object.keys(regularAnswers).some(answerKey => isMatched(label, answerKey));
    for (const rule of rules) if (rule.type === FIELD_TYPE.CHECKBOX && isAutocheckCheckbox(rule) && !hasAnswerForLabel(rule.label)) regularAnswers[rule.label] = rule.options?.[0] || rule.label || autocheck.defaultValue();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return extractRules();
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerResult = await this.requestFormAnswers(rules, fromAgent);
    return typeof answerResult === "string" ? answerResult : (answerResult && (this.answer = answerResult), this.ensureAutocheckCheckboxAnswers(rules), await this.fillRegularFields(rules), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await this.handleResumeUpload(), this.watchManualFieldProgress(rules), await this.finalizeFillForm());
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress(resume.fieldLabel());
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return submit.buttonXp();
  }
  getSubmitSuccessSelectors() {
    return submit.successXpList();
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButtonXpath = submit.exactButtonXp();
    const submitButton = getFirstOrderedNodeSafe(submitButtonXpath) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
}
