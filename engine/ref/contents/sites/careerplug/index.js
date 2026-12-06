var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CareerPlug", () => CareerPlug);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _operations = require("./operations"),
  _rules = require("./rules");
class CareerPlug extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(
          rule.$input,
          answer,
          rule.description?.includes(_rules.EMPLOYMENT_APPLICATION_PHONE_FORMAT)
        ),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.COVER_LETTER]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _operations.fillSelectField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => (0, _operations.fillRadioGroupField)(rule, answer),
        options: { expectArray: true }
      }
    }
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answersResult
      ? answersResult
      : (await this.handleResumeUpload(),
        await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "careerplug"
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
      await this.taskQueue.run()
  }
  async fillCoverLetterFields() {
    if (await super.fillCoverLetterFields(),
      this.hasUploadedCoverLetter || !this.coverLetter?.coverLetterId)
      return;
    let coverLetter = this.coverLetter;
    this.hasUploadedCoverLetter = await (0, _operations.uploadCoverLetter)(
      {
        coverLetterId: coverLetter.coverLetterId,
        coverLetterName: coverLetter.coverLetterName || "Cover Letter",
        markdown: coverLetter.markdown
      },
      this.progressTracker.updateFieldRequiredStatus,
      this.progressTracker.updateFilledProgress
    )
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getCareerPlugCoverLetterStatus)())
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return './/input[@type="submit"] | .//button[@type="submit"]'
  }
  submitApplication() {
    let submitButton = document.querySelector('input[type="submit"]') || document.querySelector('button[type="submit"]');
    submitButton?.click()
  }
  constructor(...args) {
    super(...args), this.hasUploadedCoverLetter = false
  }
}
