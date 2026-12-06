var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Intuit", () => Intuit);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _answer2 = require("./answer");
class Intuit extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let textValue = answers?.[0];
        if (textValue) return (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, answers) => (0, _operations.fillMultiselectField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupFiled)(rule, answers)
    }
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules),
      await this.handleResumeUpload();
    let fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof fetchResult
      ? fetchResult
      : (await this.checkSpecificFields(),
        await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm())
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "intuit"
  }
  async handleResumeUpload() {
    let fileMethodButton = document.querySelector("#methodButton--file"),
      resumeInput = document.querySelector('input[type="file"][accept*=".pdf"]');
    fileMethodButton
      && resumeInput
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateMissedProgress("Resume/CV"),
        this.disableUploadResume
          || (this.taskQueue.add(async() => {
            let fileFieldsetContainer = document.querySelector("#methodButton--fileFieldSetContainer");
            fileFieldsetContainer && (fileFieldsetContainer.style.display = ""),
              await (0, _dom.uploadFiles)(
                resumeInput,
                await (0, _answer.fetchPdfAsBlob)(this.resumeInfo),
                this.progressTracker.updateFieldRequiredStatus,
                this.progressTracker.updateFilledProgress,
                "Resume/CV"
              )
          }),
            await this.taskQueue.run()))
  }
  async checkSpecificFields() {
    return await (0, _operations.prefillRegularFields)(this.answer)
  }
  getSubmitButtonSelector() {
    return '//*[@id="complete-questionsscreen-btn"]'
  }
  async getAutofillSnapshot() {
    let snapshot = await (0, _rules.getFormSnapshot)();
    return snapshot
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitXpath = '//*[@id="complete-questionsscreen-btn"]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitXpath);
    submitButton && submitButton?.click()
  }
  constructor(...args) {
    super(...args), this.formatAnswer = _answer2.formatAnswer
  }
}
