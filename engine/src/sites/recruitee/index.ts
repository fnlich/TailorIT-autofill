import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { fillRecruiteePhoneNumberField, fillInputTextField, fillRecruiteePhoneCountryField, fillSelectField, fillCheckboxField, fillRadioGroupField, hasCoverLetterSlot, isCoverLetterRequired, agreementCheckboxField, uploadResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/shared";
export class Recruitee extends BaseFiller {
  declare disableUploadResume: any;
  declare legacySubmitStatusAbortController: any;
  declare rules: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => rule.__recruiteePhoneField === "number" ? fillRecruiteePhoneNumberField(rule, answer) : fillInputTextField(rule.$input, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => rule.__recruiteePhoneField === "country" ? fillRecruiteePhoneCountryField(rule, this.answer) : fillSelectField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => fillCheckboxField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => fillRadioGroupField(rule, answer),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "recruitee";
  }
  async extractFormRules() {
    return extractRules();
  }
  formatAnswer(answer) {
    return formatAnswer(answer, this.rules);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(hasCoverLetterSlot() ? isCoverLetterRequired() ? "required" : "optional" : "");
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.rules = rules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerError === "string" ? answerError : (this.bindLegacySubmitStatus(), await this.fillRegularFields(rules), await agreementCheckboxField(), await this.handleResumeUpload(), await this.handleFileCoverLetterUpload(), await this.taskQueue.run(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), this.finalizeFillForm());
  }
  bindLegacySubmitStatus() {
    const submitButton = getFirstOrderedNodeSafe(SUBMIT_BUTTON_XPATH, document.body);
    this.legacySubmitStatusAbortController?.abort();
    this.legacySubmitStatusAbortController = null;
    if (submitButton) {
      this.legacySubmitStatusAbortController = new AbortController();
      bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace, this.legacySubmitStatusAbortController.signal);
    }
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
    if (!hasCoverLetterSlot()) return;
    const isRequired = isCoverLetterRequired();
    this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: isRequired,
      type: "file"
    });
    if (this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded && isRequired) this.progressTracker.updateMissedProgress("Cover Letter");
    });else if (isRequired) this.progressTracker.updateMissedProgress("Cover Letter");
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
    const submitButton = getFirstOrderedNodeSafe(SUBMIT_BUTTON_XPATH, document.body) as HTMLButtonElement;
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.rules = [];
    this.legacySubmitStatusAbortController = null;
  }
}
