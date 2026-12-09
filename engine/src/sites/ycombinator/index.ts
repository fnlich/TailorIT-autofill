import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, getYCombinatorResumeUploadState, uploadResume } from "./operations";
import { extractRules, getYCombinatorFormSnapshotFromRules } from "./rules";
import { resolveYCombinatorSubmitButton, getYCombinatorSubmitButton } from "./submit-tracking";
export class YCombinator extends BaseFiller {
  declare disableUploadResume: any;
  declare snapshotRules: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillInputTextField(rule, answer, resolvePhoneCountryCodeAnswer(this.answer)),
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
      }
    };
  }
  getSiteName() {
    return "ycombinator";
  }
  async extractFormRules() {
    const rules = await extractRules();
    this.snapshotRules = rules;
    return rules;
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerResponse = await this.requestFormAnswers(rules, fromAgent);
    return typeof answerResponse === "string" ? answerResponse : (answerResponse && (this.answer = answerResponse), await this.fillRegularFields(rules), await this.handleResumeUpload(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await this.finalizeFillForm());
  }
  async handleResumeUpload() {
    const resumeUploadState = getYCombinatorResumeUploadState();
    if (resumeUploadState) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeUploadState.required,
        type: "file"
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
      if (!this.disableUploadResume) this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
    }
  }
  async getAutofillSnapshot(rules) {
    this.snapshotRules = rules;
    return getYCombinatorFormSnapshotFromRules(rules);
  }
  async getSubmitSnapshot() {
    return getYCombinatorFormSnapshotFromRules(this.snapshotRules);
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveYCombinatorSubmitButton(target);
  }
  submitApplication() {
    (getYCombinatorSubmitButton() as HTMLButtonElement)?.click();
  }
  cancelAutoFill() {
    this.taskQueue.clear();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.snapshotRules = [];
  }
}
