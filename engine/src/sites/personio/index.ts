import { CancelledError } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, getPersonioCoverLetterStatus, getPersonioResumeStatus, uploadResume, hasUploadedPersonioResume, uploadCoverLetter } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_SELECTOR } from "../../constants/sites/personio";
export class Personio extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputTextField(rule, value, resolvePhoneCountryCodeAnswer(this.answer)),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => fillSelectField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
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
        handler: (rule, values) => fillRadioGroupField(rule, values),
        options: {
          expectArray: true
        }
      }
    };
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getPersonioCoverLetterStatus());
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answersResult === "string" ? answersResult : (this.bindSubmitStatusTracking(), await this.fillRegularFields(rules), await this.handleDocumentUploads(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await this.finalizeFillForm());
  }
  bindSubmitStatusTracking() {
    const submitButton = getFirstOrderedNodeSafe('//button[contains(@type, "submit")] | //button[contains(@class, "submit")]', document.body);
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace);
  }
  async handleDocumentUploads() {
    const resumeStatus = getPersonioResumeStatus();
    if (resumeStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: resumeStatus === "required",
      type: "file"
    });
    const coverLetterStatus = getPersonioCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (resumeStatus && !this.disableUploadResume && this.resumeInfo) this.taskQueue.add(async () => {
      try {
        const uploadResult = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (uploadResult === false) this.progressTracker.updateMissedProgress("Resume/CV");
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        console.warn("Personio resume upload failed");
        this.progressTracker.updateMissedProgress("Resume/CV");
      }
    });else if (resumeStatus) if (hasUploadedPersonioResume()) this.progressTracker.updateFilledProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
    const coverLetterPayload = this.getCoverLetterFilePayload();
    if (coverLetterStatus && coverLetterPayload) this.taskQueue.add(async () => {
      try {
        await uploadCoverLetter(coverLetterPayload, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, coverLetterStatus === "required" ? this.progressTracker.updateMissedProgress : () => {}, coverLetterStatus === "required");
      } catch (error) {
        console.error("Error uploading Personio cover letter:", error);
        if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
      }
    });else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
    await this.taskQueue.run();
  }
  getCoverLetterFilePayload() {
    const coverLetter = this.coverLetter;
    return coverLetter?.coverLetterId && coverLetter.coverLetterName ? {
      coverLetterId: coverLetter.coverLetterId,
      coverLetterName: coverLetter.coverLetterName,
      markdown: coverLetter.markdown,
      useLegacyDownload: coverLetter.useLegacyDownload
    } : null;
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "personio";
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = this.getSubmitButton() as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  getSubmitButton() {
    return document.querySelector(SUBMIT_BUTTON_SELECTOR) || getFirstOrderedNodeSafe('//button[contains(@type, "submit")] | //button[contains(@class, "submit")]', document.body);
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.closest("button");
    return button instanceof HTMLButtonElement ? button.matches(SUBMIT_BUTTON_SELECTOR) ? button : this.getSubmitButton() === button ? button : null : null;
  }
}
