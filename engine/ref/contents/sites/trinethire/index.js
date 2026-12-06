var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Trinethire", () => Trinethire);
var _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
let SUBMIT_BUTTON_XPATH = '//input[@id="apply_candidate" and @type="submit"] | //button[contains(@type, "submit")] | //button[contains(@class, "submit")]';
class Trinethire extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, answer) => (0, _operations.fillSalaryAmountField)(rule, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answers) => (0, _operations.fillRadioGroupField)(rule, answers),
        options: { expectArray: true }
      }
    }
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getTrinethireCoverLetterStatus)())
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
        await this.handleResumeUpload(),
        await this.handleFileCoverLetterUpload(),
        await this.taskQueue.run(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await this.finalizeFillForm())
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "trinethire"
  }
  formatAnswer(answers) {
    return (0, _answer.formatAnswer)(answers)
  }
  bindLegacySubmitStatus() {
    this.legacySubmitStatusAbortController?.abort(),
      this.legacySubmitStatusAbortController = new AbortController;
    let submitButton = this.getSubmitButton();
    submitButton
      && (0, _track.bindSubmitButton)(
        submitButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace,
        this.legacySubmitStatusAbortController.signal
      )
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
    let coverLetterStatus = (0, _operations.getTrinethireCoverLetterStatus)(),
      isCoverLetterRequired = "required" === coverLetterStatus;
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: isCoverLetterRequired, type: "file" }),
      coverLetterStatus && this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
        ? this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          !isUploaded && isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter")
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
    this.getSubmitButton()?.click()
  }
  getSubmitButton() {
    return (0, _xpath.getFirstOrderedNodeSafe)(SUBMIT_BUTTON_XPATH, document.body)
  }
  constructor(...args) {
    super(...args),
      this.rules = [],
      this.legacySubmitStatusAbortController = null
  }
}
