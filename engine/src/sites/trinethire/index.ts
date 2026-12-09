import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { fillInputTextField, fillSelectField, fillSalaryAmountField, fillCheckboxField, fillRadioGroupField, getTrinethireCoverLetterStatus, uploadResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/trinethire";
export class Trinethire extends BaseFiller {
  declare disableUploadResume: any;
  declare legacySubmitStatusAbortController: any;
  declare rules: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillInputTextField(rule.$input, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => fillSelectField(rule, answers),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, answer) => fillSalaryAmountField(rule, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => fillCheckboxField(rule, answers),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answers) => fillRadioGroupField(rule, answers),
        options: {
          expectArray: true
        }
      }
    };
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getTrinethireCoverLetterStatus());
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.rules = rules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerError === "string" ? answerError : (this.bindLegacySubmitStatus(), await this.fillRegularFields(rules), await this.handleResumeUpload(), await this.handleFileCoverLetterUpload(), await this.taskQueue.run(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await this.finalizeFillForm());
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "trinethire";
  }
  formatAnswer(answers) {
    return formatAnswer(answers);
  }
  bindLegacySubmitStatus() {
    this.legacySubmitStatusAbortController?.abort();
    this.legacySubmitStatusAbortController = new AbortController();
    const submitButton = this.getSubmitButton();
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace, this.legacySubmitStatusAbortController.signal);
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
  }
  async handleFileCoverLetterUpload() {
    const coverLetterStatus = getTrinethireCoverLetterStatus();
    const isCoverLetterRequired = coverLetterStatus === "required";
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: isCoverLetterRequired,
      type: "file"
    });
    if (coverLetterStatus && this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded && isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
    });else if (isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH;
  }
  async getAutofillSnapshot(rules) {
    this.rules = rules;
    return getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    return getFormSnapshot(this.rules);
  }
  submitApplication() {
    (this.getSubmitButton() as HTMLButtonElement)?.click();
  }
  getSubmitButton() {
    return getFirstOrderedNodeSafe(SUBMIT_BUTTON_XPATH, document.body);
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.rules = [];
    this.legacySubmitStatusAbortController = null;
  }
}
