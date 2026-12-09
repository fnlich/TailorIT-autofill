import { BaseFiller } from "../base-filler";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioField, getResumeInput, getCoverLetterInput, getCoverLetterStatus, uploadResume, hasAttachedTrakstarResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
const isElementVisible = element => {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  let currentElement = element;
  while (currentElement) {
    const computedStyle = window.getComputedStyle(currentElement);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    currentElement = currentElement.parentElement;
  }
  return true;
};
export class Trakstar extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillInputTextField(rule.$input, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIO]: (rule, answers) => fillRadioField(rule, answers)
    };
  }
  async runPreFillForm() {
    const applicationForm = document.querySelector("form#job_application_form");
    if (!applicationForm) return;
    const firstField = applicationForm.querySelector('input:not([type="hidden"]), textarea, select');
    if (isElementVisible(firstField)) return;
    const applyButton = (document.querySelector(".js-apply-for-job, #div_apply_to_job a.btn-apply, a.btn-apply") || Array.from(document.querySelectorAll("button, a, input[type='button']")).find(button => {
      const buttonText = button.textContent || button.getAttribute("value") || "";
      return /apply/i.test(buttonText) && !/indeed/i.test(buttonText);
    })) as HTMLButtonElement;
    applyButton?.click();
    await delay(500);
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "trakstar";
  }
  hasUploadOnlyForm() {
    return !!getResumeInput() || !!getCoverLetterInput();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCoverLetterStatus());
  }
  async handleResumeUpload() {
    const resumeInput = getResumeInput() as HTMLInputElement;
    if (resumeInput) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeInput.required
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    if (!this.disableUploadResume && this.resumeInfo?.id && resumeInput) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });else if (resumeInput && hasAttachedTrakstarResume(resumeInput)) this.progressTracker.updateFilledProgress("Resume/CV");
    await this.taskQueue.run();
    const coverLetterInput = getCoverLetterInput() as HTMLInputElement;
    if (coverLetterInput) if (this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName) {
      this.taskQueue.add(async () => {
        await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
    } else if (coverLetterInput.required) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: true,
        type: "file"
      });
      this.progressTracker.updateMissedProgress("Cover Letter");
    }
  }
  getSubmitButtonSelector() {
    return '//form[@id="job_application_form"]//input[@type="submit"] | //form[@id="job_application_form"]//button[@type="submit"]';
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(this.getSubmitButtonSelector()) as HTMLButtonElement;
    if (submitButton && !submitButton.disabled) submitButton.click();
  }
}
