var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Gusto", () => Gusto);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
class Gusto extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let answer = answers?.[0];
        if (null != answer && "" !== answer) return (0, _operations.fillInputTextField)(rule.$input, String(answer ?? ""))
      },
      [_enums.FIELD_TYPE.DATE]: { handler: () => {}, options: { expectArray: false } },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupFiled)(rule, answers)
    }
  }
  buildOperationConfig() {
    let operationConfig = super.buildOperationConfig();
    return operationConfig[_enums.FIELD_TYPE.DATE] = (0, _answer.createDateFillHandler)({
      fillInputTextField: _operations.fillInputTextField,
      updateFilledProgress: this.progressTracker.updateFilledProgress.bind(this.progressTracker),
      updateMissedProgress: this.progressTracker.updateMissedProgress.bind(this.progressTracker)
    }),
      operationConfig
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let formRules = await this.extractAndPrepareFormRules(),
      fieldsRequiredStatus = [];
    for (let rule of formRules)
      fieldsRequiredStatus.push({
        label: rule.label,
        required: rule.required ?? null,
        options: rule.options,
        type: rule.type
      });
    this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus),
      await this.handleResumeUpload();
    let answersResult = await this.fetchFormAnswers((0, _rules.buildGustoRequestRules)(formRules), fromAgent);
    return "string" == typeof answersResult
      ? answersResult
      : (await this.fillRegularFields(formRules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(formRules),
        this.finalizeFillForm())
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "gusto"
  }
  async checkCoverLetter() {
    let coverLetterInput = document.querySelector("#job_applicant_cover_letter"),
      coverLetterStatus = "";
    coverLetterInput && (coverLetterStatus = coverLetterInput.getAttribute("required") ? "required" : "optional"),
      (0, _dom.postCoverLetterStatus)(coverLetterStatus)
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)();
        let isUploaded = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || this.progressTracker.updateMissedProgress("Resume/CV")
      }),
      await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(formRules) {
    this.coverLetter?.coverLetterId
      && this.taskQueue.add(async() => {
        let isUploaded = await (0, _operations.uploadCoverLetter)(
          this.coverLetter,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
      }),
      await this.taskQueue.run(),
      await super.executeSiteSpecificSteps(formRules)
  }
  async getAutofillSnapshot(_options) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return './/form[@id="job-applicant-form"]//input[@type="submit" and (@name="commit" or contains(@value, "Submit your application") or contains(@data-disable-with, "Submit your application"))] | .//form[@id="job-applicant-form"]//button[@type="submit" or contains(normalize-space(.), "Submit your application") or contains(normalize-space(.), "Apply")]'
  }
  submitApplication() {
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
    submitButton && !submitButton.disabled && submitButton.click()
  }
}
