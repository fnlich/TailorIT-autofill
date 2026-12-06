var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Tesla", () => Tesla);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _date = require("./date"),
  _navigation = require("./navigation"),
  _rules = require("./rules");
class Tesla extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let textValue = values?.[0];
        if (!textValue || !rule.$input || !(0, _rules.isTeslaActiveFormControl)(rule.$input)) return;
        let country = this.answer?.country;
        return (0, _operations.fillInputTextField)(
          rule,
          String(textValue ?? ""),
          country,
          (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(this.answer)
        )
      },
      [_enums.FIELD_TYPE.DATE]: (rule, values) => {
        let dateValue = values?.[0];
        if (dateValue && rule.$input && (0, _rules.isTeslaActiveFormControl)(rule.$input))
          return (0, _date.fillTeslaDateField)(rule, String(dateValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => {
        if (rule.$input && (0, _rules.isTeslaActiveFormControl)(rule.$input)) return (0, _operations.fillSelectField)(rule, values)
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => {
        let activeCheckboxes = rule.$checkboxs.filter(_rules.isTeslaActiveFormControl);
        if (activeCheckboxes.length) return (0, _operations.fillCheckboxField)({ ...rule, $checkboxs: activeCheckboxes }, values)
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values)
    }
  }
  async doFillForm(fromAgent = false) {
    try {
      await this.initializeFillForm();
      let rules = await this.extractAndPrepareFormRules();
      this.progressTracker.setFieldsRequiredStatus(rules);
      let answerResult = await this.fetchFormAnswers(rules, fromAgent);
      if ("string" == typeof answerResult) return answerResult;
      await this.handleResumeUpload();
      let operations = [...(0, _answer.getRegularOperations)(rules, this.answer.regular, this.operationConfig)];
      for (let operation of operations)
        try {
          let operationResult = operation();
          operationResult && "function" == typeof operationResult.then && await operationResult
        } catch (error) {
          console.error("Operation execution error:", error)
        }
      return await (0, _operations.scrollTeslaEeoDisclosurePanel)(),
        this.finalizeFillForm()
    } catch (error) {
      return console.error("fillForm error:", error),
        this.taskQueue.clear(),
        this.finalizeFillForm()
    }
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "tesla"
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async finalizeFillForm() {
    await this.fillCoverLetterFields();
    let autofillSnapshot = (0, _rules.getFormSnapshot)();
    this.nextButtonHandler
      && this.nextTrackingButton
      && this.nextTrackingButton.removeEventListener("click", this.nextButtonHandler),
      this.nextButtonHandler = null,
      this.nextTrackingButton = null;
    let nextButton = (0, _navigation.getTeslaNextTrackingButton)();
    return nextButton
      && (this.nextButtonHandler = (0, _operations.submitHandler).bind(
        null,
        autofillSnapshot,
        (0, _autofillFieldReporting.snapshotAutofillReportingFields)(this.progressTracker.fieldStatus.fieldRequiredStatus)
      ),
        this.nextTrackingButton = nextButton,
        nextButton.addEventListener("click", this.nextButtonHandler)),
      await super.finalizeFillForm()
  }
  submitApplication() {
    let submitButtonXpath = ".//button[@name='submit']",
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXpath);
    submitButton && submitButton?.click()
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    let resumeInput = document.querySelector('input[type="file"][name="personal.resume"]');
    if (!resumeInput) {
      console.warn("[Tesla] Resume input not found"),
        this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    await (0, _operations.uploadResume)(
      this.resumeInfo,
      this.progressTracker.updateFieldRequiredStatus,
      this.progressTracker.updateFilledProgress
    )
  }
  constructor(...args) {
    super(...args),
      this.nextButtonHandler = null,
      this.nextTrackingButton = null
  }
}
