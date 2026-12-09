import { postCoverLetterStatus } from "../fill/methods/dom";
import { BaseFiller } from "./base-filler";
import { formatAnswer } from "./polymer/answer";
import { fillTextField, fillReactSelect, findUploaderInput, getPolymerCoverLetterStatus, getPolymerResumeProgress, uploadResume, uploadCoverLetter } from "./polymer/operations";
import { getRules, getFormSnapshot, getSubmitButton } from "./polymer/rules";
import { FIELD_TYPE } from "../constants/core-enums";
export class Polymer extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillTextField(rule.$input, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => fillReactSelect(rule.$input, answers),
        options: {
          expectArray: true
        }
      }
    };
  }
  getSiteName() {
    return "polymer";
  }
  hasUploadOnlyForm() {
    return !!findUploaderInput("resume") || !!getPolymerCoverLetterStatus();
  }
  async extractFormRules() {
    return getRules();
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getPolymerCoverLetterStatus());
  }
  async handleResumeUpload() {
    const resumeInput = findUploaderInput("resume");
    const resumeProgress = getPolymerResumeProgress();
    if (resumeProgress) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeProgress.required
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    if (!this.disableUploadResume && this.resumeInfo?.id && resumeInput) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });else if (resumeProgress?.filled) this.progressTracker.updateFilledProgress("Resume/CV");
    const coverLetterStatus = getPolymerCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    const coverLetter = this.coverLetter;
    if (coverLetterStatus && coverLetter?.coverLetterId && coverLetter.coverLetterName) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter({
        coverLetterId: coverLetter.coverLetterId,
        coverLetterName: coverLetter.coverLetterName,
        markdown: coverLetter.markdown,
        useLegacyDownload: coverLetter.useLegacyDownload
      }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!(isUploaded || coverLetterStatus !== "required")) this.progressTracker.updateMissedProgress("Cover Letter");
    });else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return './/button[contains(@class, "ApplicationForm_Button")]';
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    (getSubmitButton() as HTMLButtonElement)?.click();
  }
}
