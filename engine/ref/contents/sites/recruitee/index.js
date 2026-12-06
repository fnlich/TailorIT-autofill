var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Recruitee", () => Recruitee);
var _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
let SUBMIT_BUTTON_XPATH = '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]';
class Recruitee extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => "number" === rule.__recruiteePhoneField
          ? (0, _operations.fillRecruiteePhoneNumberField)(rule, answer)
          : (0, _operations.fillInputTextField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => "country" === rule.__recruiteePhoneField
          ? (0, _operations.fillRecruiteePhoneCountryField)(rule, this.answer)
          : (0, _operations.fillSelectField)(rule, answer),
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
  getSiteName() {
    return "recruitee"
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  formatAnswer(answer) {
    return (0, _answer.formatAnswer)(answer, this.rules)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.hasCoverLetterSlot)() ? (0, _operations.isCoverLetterRequired)() ? "required" : "optional" : "")
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.rules = rules,
      this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answerError
      ? answerError
      : (this.bindLegacySubmitStatus(),
        await this.fillRegularFields(rules),
        await (0, _operations.agreementCheckboxField)(),
        await this.handleResumeUpload(),
        await this.handleFileCoverLetterUpload(),
        await this.taskQueue.run(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        this.finalizeFillForm())
  }
  bindLegacySubmitStatus() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(SUBMIT_BUTTON_XPATH, document.body);
    this.legacySubmitStatusAbortController?.abort(),
      this.legacySubmitStatusAbortController = null,
      submitButton
        && (this.legacySubmitStatusAbortController = new AbortController,
          (0, _track.bindSubmitButton)(
            submitButton.textContent || "Submit",
            this.progressTracker.fieldStatus,
            this.timeTrace,
            this.legacySubmitStatusAbortController.signal
          ))
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    this.taskQueue.add(async() => {
      await (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      )
    })
  }
  async handleFileCoverLetterUpload() {
    if (!(0, _operations.hasCoverLetterSlot)()) return;
    let isRequired = (0, _operations.isCoverLetterRequired)();
    this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: isRequired, type: "file" }),
      this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
        ? this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          !isUploaded && isRequired && this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : isRequired && this.progressTracker.updateMissedProgress("Cover Letter")
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH
  }
  async getAutofillSnapshot(rules) {
    return this.rules = rules, (0, _rules.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)(this.rules)
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(SUBMIT_BUTTON_XPATH, document.body);
    submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.rules = [],
      this.legacySubmitStatusAbortController = null
  }
}
