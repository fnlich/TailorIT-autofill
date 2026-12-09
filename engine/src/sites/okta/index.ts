import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, getOktaCoverLetterStatus, agreementCheckboxField, uploadResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/shared";
export class Okta extends BaseFiller {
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
        handler: (rule, answer) => fillSelectField(rule, answer),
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
    return "okta";
  }
  async extractFormRules() {
    return extractRules();
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getOktaCoverLetterStatus());
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.rules = rules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answersResult === "string" ? answersResult : (this.bindLegacySubmitStatus(), await this.fillRegularFields(rules), await agreementCheckboxField(), await this.handleResumeUpload(), await this.handleFileCoverLetterUpload(), await this.taskQueue.run(), this.progressTracker.updateFilledProgress("Country"), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), this.finalizeFillForm());
  }
  bindLegacySubmitStatus() {
    this.legacySubmitStatusAbortController?.abort();
    this.legacySubmitStatusAbortController = new AbortController();
    const submitButton = getFirstOrderedNodeSafe(SUBMIT_BUTTON_XPATH, document.body);
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace, this.legacySubmitStatusAbortController.signal);
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      try {
        const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      } catch (error) {
        console.error("Error uploading Okta resume:", error);
        this.progressTracker.updateMissedProgress("Resume/CV");
      }
    });
  }
  async handleFileCoverLetterUpload() {
    const coverLetterStatus = getOktaCoverLetterStatus();
    if (coverLetterStatus === "required") this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: true,
      type: "file"
    });
    if (coverLetterStatus === "required" && this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) this.taskQueue.add(async () => {
      try {
        const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      } catch (error) {
        console.error("Error uploading Okta cover letter:", error);
        this.progressTracker.updateMissedProgress("Cover Letter");
      }
    });else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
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
