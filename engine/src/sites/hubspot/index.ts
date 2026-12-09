import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillSearchField, fillCheckboxField, fillRadioField, getUploadSlotDom, hasCoverLetterSlot, uploadResume, removeUploadedFile, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
export class HubSpot extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: (rule, value) => fillSelectField(rule, value),
      [FIELD_TYPE.SEARCH]: (rule, value) => fillSearchField(rule, value),
      [FIELD_TYPE.CHECKBOX]: (rule, value) => fillCheckboxField(rule, value),
      [FIELD_TYPE.RADIO]: (rule, value) => fillRadioField(rule, value)
    };
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "hubspot";
  }
  hasUploadOnlyForm() {
    return !!getUploadSlotDom("resume").input || hasCoverLetterSlot();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(hasCoverLetterSlot() ? "required" : "");
  }
  async handleResumeUpload() {
    const resumeInput = getUploadSlotDom("resume").input;
    if (!this.disableUploadResume && this.resumeInfo?.id && resumeInput) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });else if (resumeInput) {
      if (this.disableUploadResume) await removeUploadedFile("resume");
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    await this.taskQueue.run();
  }
  async executeSiteSpecificSteps(rules) {
    if (hasCoverLetterSlot()) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: true,
      type: "file"
    });
    if (this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) {
      this.taskQueue.add(async () => {
        await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
    } else if (hasCoverLetterSlot()) this.progressTracker.updateMissedProgress("Cover Letter");
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitButtonSelector() {
    return '//button[@type="submit" and contains(normalize-space(.), "Submit Your Application")]';
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(this.getSubmitButtonSelector()) as HTMLButtonElement;
    if (submitButton && !submitButton.disabled) submitButton.click();
  }
}
