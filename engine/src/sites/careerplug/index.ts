import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupField, uploadResume, uploadCoverLetter, getCareerPlugCoverLetterStatus } from "./operations";
import { EMPLOYMENT_APPLICATION_PHONE_FORMAT, extractRules, getFormSnapshot } from "./rules";
export class CareerPlug extends BaseFiller {
  declare disableUploadResume: any;
  declare hasUploadedCoverLetter: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => fillInputTextField(rule.$input, answer, rule.description?.includes(EMPLOYMENT_APPLICATION_PHONE_FORMAT)),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.COVER_LETTER]: {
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
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answersResult === "string" ? answersResult : (await this.handleResumeUpload(), await this.fillRegularFields(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "careerplug";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillCoverLetterFields() {
    await super.fillCoverLetterFields();
    if (this.hasUploadedCoverLetter || !this.coverLetter?.coverLetterId) return;
    const coverLetter = this.coverLetter;
    this.hasUploadedCoverLetter = await uploadCoverLetter({
      coverLetterId: coverLetter.coverLetterId,
      coverLetterName: coverLetter.coverLetterName || "Cover Letter",
      markdown: coverLetter.markdown
    }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCareerPlugCoverLetterStatus());
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getSubmitButtonSelector() {
    return './/input[@type="submit"] | .//button[@type="submit"]';
  }
  submitApplication() {
    const submitButton = (document.querySelector('input[type="submit"]') || document.querySelector('button[type="submit"]')) as HTMLButtonElement;
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasUploadedCoverLetter = false;
  }
}
