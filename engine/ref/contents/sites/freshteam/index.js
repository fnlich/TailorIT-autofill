var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Freshteam", () => Freshteam);
var _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules");
let SUBMIT_BUTTON_XPATH = '//input[@id="submit-button" and @type="submit"] | //input[@type="submit" and @value="Submit Application"] | //button[contains(@type, "submit")] | //button[contains(@class, "submit")]';
class Freshteam extends _baseFiller.BaseFiller {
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
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answers) => (0, _operations.fillRadioGroupField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, answer) => (0, _operations.fillDateField)(rule.$input, answer),
        options: { expectArray: false }
      }
    }
  }
  getSiteName() {
    return "freshteam"
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  checkCoverLetter() {
    (0, _operations.checkCoverLetter)()
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm(),
      await (0, _rules.clearExistingEntries)();
    let rules = await this.extractAndPrepareFormRules();
    this.rules = rules,
      this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers((0, _rules.buildFreshteamRequestRules)(rules), fromAgent);
    return "string" == typeof answerError
      ? answerError
      : (this.bindLegacySubmitStatus(),
        await this.fillRegularFields(rules),
        await this.fillStructuredSections(),
        await this.handleResumeUpload(),
        await this.handleFileCoverLetterUpload(),
        await this.taskQueue.run(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        this.finalizeFillForm())
  }
  bindLegacySubmitStatus() {
    this.legacySubmitStatusAbortController?.abort(),
      this.legacySubmitStatusAbortController = new AbortController;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(SUBMIT_BUTTON_XPATH, document.body);
    submitButton
      && (0, _track.bindSubmitButton)(
        submitButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace,
        this.legacySubmitStatusAbortController.signal
      )
  }
  async fillStructuredSections() {
    this.answer.education?.length > 0
      && await (0, _operations.fillEducationFields)(
        this.rules,
        this.answer.education,
        this.operationConfig,
        this.taskQueue,
        this.progressTracker.updateFilledProgress.bind(this.progressTracker),
        this.progressTracker
      ),
      this.answer.workExperience?.length > 0
        && await (0, _operations.fillEmploymentFields)(
          this.rules,
          this.answer.workExperience,
          this.operationConfig,
          this.taskQueue,
          this.progressTracker.updateFilledProgress.bind(this.progressTracker),
          this.progressTracker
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
    let coverLetterStatus = (0, _operations.getFreshteamCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
      this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
        ? this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          isUploaded || "required" !== coverLetterStatus || this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter")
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
