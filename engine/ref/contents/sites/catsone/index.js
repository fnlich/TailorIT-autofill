var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Catsone", () => Catsone);
var _salary = require("./salary"),
  _autofillInfo = require("~store/autofillInfo"),
  _socialMedia = require("./social-media"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _answer = require("./answer"),
  _dom = require("~contents/methods/dom");
let SUBMIT_BUTTON_XPATH = './/button[@type="submit"] | .//input[@type="submit"] | .//button[.//span[normalize-space()="Submit Application"]] | .//button[contains(@class, "submit")] | .//button[contains(normalize-space(.), "Submit")] | .//button[contains(normalize-space(.), "Apply")] | .//button[contains(normalize-space(.), "Send")] | .//input[contains(@value, "Submit")] | .//input[contains(@value, "Apply")]';
class Catsone extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let value = answers?.[0];
        if (value) return (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""))
      },
      [_enums.FIELD_TYPE.NUMBER]: async(rule, answers) => {
        let salaryAmount = (0, _salary.getCatsoneSalaryAmount)(answers);
        return null !== salaryAmount
          && !!rule.$input
          && !rule.$input.disabled
          && !rule.$input.readOnly
          && (await (0, _operations.fillInputTextField)(rule.$input, salaryAmount),
            rule.$input.isConnected && rule.$input.value === salaryAmount && rule.$input.validity.valid)
      },
      [_enums.FIELD_TYPE.DATE]: (rule, answers) => {
        let value = answers?.[0];
        return !!value && (0, _operations.fillDateField)(rule.$input, String(value ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIO]: (rule, answers) => (0, _operations.fillRadioFiled)(rule, answers),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, answers) => (0, _operations.fillMultiSelectField)(rule, answers)
    }
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules),
      await this.handleResumeUpload(),
      rules = await this.extractAndPrepareFormRules(),
      this.progressTracker.setFieldsRequiredStatus(rules);
    let answerResult = await this.fetchFormAnswers(rules, isRefill);
    if ("string" == typeof answerResult) return answerResult;
    let autofillInfo = null;
    if (rules.some(rule => (0, _socialMedia.isCatsoneSocialMediaLabel)(rule.label)))
      try {
        autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(true)
      } catch {
        console.warn("[Catsone] Social Media profile source unavailable")
      }
    return this.answer = (0, _answer.formatAnswer)(this.answer, autofillInfo),
      await this.fillRegularFields(rules.filter(rule => !(0, _socialMedia.isCatsoneSocialMediaLabel)(rule.label))),
      await (0, _socialMedia.fillCatsoneSocialMediaFromProfile)(
        rules,
        autofillInfo,
        _operations.fillInputTextField,
        this.progressTracker
      ),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      this.finalizeFillForm()
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterStatus = (0, _operations.getCatsoneCoverLetterStatus)();
    if (coverLetterStatus) {
      if (this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
        this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
        let isUploaded = await (0, _operations.uploadCoverLetter)(
          {
            coverLetterId: this.coverLetter.coverLetterId,
            coverLetterName: this.coverLetter.coverLetterName,
            markdown: this.coverLetter.markdown,
            useLegacyDownload: this.coverLetter.useLegacyDownload
          },
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || "required" !== coverLetterStatus || this.progressTracker.updateMissedProgress("Cover Letter")
      } else
        "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter")
    }
    await this.bindSubmitButtonTracking(rules)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getCatsoneCoverLetterStatus)())
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "catsone"
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
      }),
      await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNode)(SUBMIT_BUTTON_XPATH);
    submitButton ? submitButton.click() : console.warn("[submitApplication] No submit button found")
  }
}
