var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "YCombinator", () => YCombinator);
var _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _submitTracking = require("./submit-tracking");
class YCombinator extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(
          rule,
          answer,
          (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(this.answer)
        ),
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
      }
    }
  }
  getSiteName() {
    return "ycombinator"
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return this.snapshotRules = rules, rules
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerResponse = await this.requestFormAnswers(rules, fromAgent);
    return "string" == typeof answerResponse
      ? answerResponse
      : (answerResponse && (this.answer = answerResponse),
        await this.fillRegularFields(rules),
        await this.handleResumeUpload(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await this.finalizeFillForm())
  }
  async handleResumeUpload() {
    let resumeUploadState = (0, _operations.getYCombinatorResumeUploadState)();
    resumeUploadState
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeUploadState.required, type: "file" }),
        this.progressTracker.updateMissedProgress("Resume/CV"),
        this.disableUploadResume
          || this.taskQueue.add(async() => {
            await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            )
          }),
        await this.taskQueue.run())
  }
  async getAutofillSnapshot(rules) {
    return this.snapshotRules = rules,
      (0, _rules.getYCombinatorFormSnapshotFromRules)(rules)
  }
  async getSubmitSnapshot() {
    return (0, _rules.getYCombinatorFormSnapshotFromRules)(this.snapshotRules)
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _submitTracking.resolveYCombinatorSubmitButton)(target)
  }
  submitApplication() {
    _submitTracking.getYCombinatorSubmitButton()?.click()
  }
  cancelAutoFill() {
    this.taskQueue.clear()
  }
  constructor(...args) {
    super(...args), this.snapshotRules = []
  }
}
