import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, fillDateField, checkCoverLetter, fillEducationFields, fillEmploymentFields, uploadResume, getFreshteamCoverLetterStatus, uploadCoverLetter } from "./operations";
import { extractRules, clearExistingEntries, buildFreshteamRequestRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/freshteam";
export class Freshteam extends BaseFiller {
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
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, answer) => fillDateField(rule.$input, answer),
        options: {
          expectArray: false
        }
      }
    };
  }
  getSiteName() {
    return "freshteam";
  }
  async extractFormRules() {
    return extractRules();
  }
  checkCoverLetter(): any {
    checkCoverLetter();
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    await clearExistingEntries();
    const rules = await this.extractAndPrepareFormRules();
    this.rules = rules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(buildFreshteamRequestRules(rules), fromAgent);
    return typeof answerError === "string" ? answerError : (this.bindLegacySubmitStatus(), await this.fillRegularFields(rules), await this.fillStructuredSections(), await this.handleResumeUpload(), await this.handleFileCoverLetterUpload(), await this.taskQueue.run(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), this.finalizeFillForm());
  }
  bindLegacySubmitStatus() {
    this.legacySubmitStatusAbortController?.abort();
    this.legacySubmitStatusAbortController = new AbortController();
    const submitButton = getFirstOrderedNodeSafe(SUBMIT_BUTTON_XPATH, document.body);
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace, this.legacySubmitStatusAbortController.signal);
  }
  async fillStructuredSections() {
    if (this.answer.education?.length > 0) await fillEducationFields(this.rules, this.answer.education, this.operationConfig, this.taskQueue, this.progressTracker.updateFilledProgress.bind(this.progressTracker), this.progressTracker);
    if (this.answer.workExperience?.length > 0) await fillEmploymentFields(this.rules, this.answer.workExperience, this.operationConfig, this.taskQueue, this.progressTracker.updateFilledProgress.bind(this.progressTracker), this.progressTracker);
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
    const coverLetterStatus = getFreshteamCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!(isUploaded || coverLetterStatus !== "required")) this.progressTracker.updateMissedProgress("Cover Letter");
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
