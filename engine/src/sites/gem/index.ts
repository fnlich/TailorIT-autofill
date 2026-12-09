import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { requestGemAnswers } from "./answer";
import { fillInputTextField, fillRadioGroupFiled, fillCheckboxGroupField, fillSelectField, preFillForm, getGemCoverLetterStatus, removeResume, uploadResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
export class Gem extends BaseFiller {
  declare disableUploadResume: any;
  async requestFormAnswers(rules, fromAgent, options = {}) {
    return requestGemAnswers(rules, requestRules => super.requestFormAnswers(requestRules, fromAgent, options));
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const answerText = answers?.[0];
        if (!answerText) return;
        const isFileInput = rule.$input.type === "file";
        return isFileInput ? Promise.resolve() : fillInputTextField(rule.$input, String(answerText ?? ""));
      },
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupFiled(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxGroupField(rule, answers),
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers)
    };
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "gem";
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getGemCoverLetterStatus());
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterStatus = getGemCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    const coverLetter = this.coverLetter;
    if (coverLetter?.coverLetterId && coverLetter.coverLetterName) {
      this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: coverLetter.coverLetterId,
          coverLetterName: coverLetter.coverLetterName,
          markdown: coverLetter.markdown,
          useLegacyDownload: coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!(isUploaded || coverLetterStatus !== "required")) this.progressTracker.updateMissedProgress("Cover Letter");
      });
      await this.taskQueue.run();
    } else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.tagName === "BUTTON" ? target : target.closest("button");
    if (!button) return null;
    const buttonText = button.textContent?.trim() || "";
    const isSubmitButton = button.getAttribute("type") === "submit" || buttonText.includes("Apply and save") || buttonText.includes("Apply without saving") || buttonText === "Apply";
    return isSubmitButton ? button : null;
  }
  submitApplication() {
    const submitButtons = Array.from(document.querySelectorAll('button[type="submit"]'));
    if (submitButtons.length === 0) return;
    let submitButton: any = submitButtons.find(button => button.textContent?.trim().includes("Apply and save"));
    if (!submitButton) submitButton = submitButtons.find(button => button.textContent?.trim().includes("Apply without saving"));
    if (!submitButton) submitButton = submitButtons.find(button => button.textContent?.trim().includes("Apply"));
    if (!submitButton) submitButton = submitButtons[0];
    if (submitButton && !submitButton.disabled) submitButton.click();
  }
}
