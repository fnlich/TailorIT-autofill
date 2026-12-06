var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Bamboohr", () => Bamboohr);
var _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/bamboohr/answer"),
  _operations = require("~contents/sites/bamboohr/operations"),
  _formSettle = require("~contents/methods/form-settle"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _rules = require("./rules");
class Bamboohr extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillInputField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => (0, _operations.fillCustomCheckboxField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => (0, _operations.fillCustomSelectField)(rule.$input, answers),
        options: { expectArray: true }
      }
    }
  }
  async doFillForm(forceRefresh = false) {
    await this.initializeFillForm();
    let rules = [];
    (0, _operations.injectStyle)();
    try {
      rules = await this.extractAndPrepareFormRules();
      let fetchResult = await this.fetchFormAnswers(rules, forceRefresh);
      if ("string" == typeof fetchResult) return fetchResult
    } finally {
      (0, _operations.removeStyle)()
    }
    return await this.fillRegularFields(rules),
      await this.handleResumeUpload(),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      await this.finalizeFillForm()
  }
  async runPreFillForm() {
    await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run();
    let applyButton = Array.from(document.querySelectorAll("button"))
      .find(button => button.textContent?.trim() === "Apply for This Job");
    applyButton && applyButton.click(),
      await this.waitForApplicationForm(),
      (0, _autofillInfo.useAutofillInfoStore).getState().country
        && await this.fillCountryField({ allowFallback: false, refreshRule: true, useAnswer: false })
  }
  async extractFormRules() {
    let allRules = await (0, _rules.getRules)();
    (0, _rules.findAndRemoveRule)(allRules, "Resume"),
      this.progressTracker.setFieldsRequiredStatus(allRules);
    let fillableRules = allRules.filter(rule => rule.type !== _enums.FIELD_TYPE.BAMBOOHR_SPECIAL);
    return this.countryRule = (0, _rules.findAndRemoveRule)(fillableRules, "Country"),
      fillableRules
  }
  getSiteName() {
    return "bamboohr"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async getCountryRule(shouldRefresh, allowFallback = true) {
    return !shouldRefresh && this.countryRule?.$input?.isConnected
      || (this.countryRule = this.getLiveCountryRule(),
        !this.countryRule
          && allowFallback
          && (this.countryRule = (0, _rules.findAndRemoveRule)(await (0, _rules.getRules)(), "Country"))),
      this.countryRule
  }
  async waitForApplicationForm() {
    for (let attempt = 0; attempt < 20; attempt++) {
      let applicationForm = document.querySelector("#careerApplicationForm") || document.querySelector("form#job-application-form");
      if (applicationForm) {
        await (0, _formSettle.waitForFormToSettle)(applicationForm);
        return
      }
      await (0, _delay.delay)(250)
    }
  }
  getLiveCountryRule() {
    let formRows = Array.from(document.querySelectorAll(`#careerApplicationForm div.fab-FormRow,
        form#job-application-form .MuiFormControl-root`));
    for (let formRow of formRows) {
      let labelElement = formRow.querySelector("label"),
        labelText = labelElement?.textContent?.replaceAll("*", "").trim();
      if ("Country" !== labelText) continue;
      let selectToggle = formRow.querySelector(".fab-Select .fab-SelectToggle");
      if (!selectToggle) break;
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: "Country",
        required: labelElement.classList.contains("fab-Label--required") || !!labelElement.querySelector(".MuiFormLabel-asterisk"),
        options: [],
        $input: selectToggle,
        $label: labelElement
      }
    }
    return null
  }
  isCountrySelected(countryRule, targetCountry) {
    let selectedCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
    return selectedCountry === targetCountry
  }
  async fillCountryField(options = {}) {
    let countryRule = await this.getCountryRule(!!options.refreshRule, false !== options.allowFallback);
    countryRule
      && (this.taskQueue.add(async() => {
        try {
          let targetCountry = (0, _answer2.getBamboohrCountryFillValue)(
              false === options.useAnswer ? null : this.answer,
              (0, _autofillInfo.useAutofillInfoStore).getState().country
            ),
            currentCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
          if (console.debug(
            "[BambooHR][Country] prefill-start",
            { currentCountry: currentCountry, targetCountry: targetCountry }
          ),
            this.isCountrySelected(countryRule, targetCountry)) {
            console.debug("[BambooHR][Country] prefill-skip-already-selected"),
              false !== options.updateProgress && this.progressTracker.updateFilledProgress("Country");
            return
          }
          let isFilled = await (0, _operations.fillCustomSelectField)(countryRule.$input, [targetCountry]),
            selectedCountry = countryRule.$input.querySelector(".fab-SelectToggle__content")?.textContent?.trim();
          console.debug("[BambooHR][Country] prefill-result", {
            committed: selectedCountry === targetCountry,
            selectedCountry: selectedCountry,
            targetCountry: targetCountry
          }),
            false !== options.updateProgress
              && (isFilled
                ? this.progressTracker.updateFilledProgress("Country")
                : this.progressTracker.updateMissedProgress("Country"))
        } catch (error) {
          console.error("An unexpected error occurred:", error),
            false !== options.updateProgress && this.progressTracker.updateMissedProgress("Country")
        }
      }),
        await this.taskQueue.run())
  }
  async fillRegularFields(rules) {
    let veteranRule = (0, _rules.findAndRemoveRule)(rules, "Veteran Status"),
      operations = [...(0, _answer.getRegularOperations)(rules, this.answer.regular, this.operationConfig)];
    for (let operation of (veteranRule
      && operations.push(async() => {
        let veteranAnswers = (0, _answer.ensureArray)(this.answer.regular["Veteran Status"]),
          isFilled = await (0, _operations.fillVeteranField)(veteranRule, veteranAnswers);
        isFilled
          ? this.progressTracker.updateFilledProgress("Veteran Status")
          : this.progressTracker.updateMissedProgress("Veteran Status")
      }),
      operations))
      this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        let isUploaded = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || this.progressTracker.updateMissedProgress("Resume/CV")
      })
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getBamboohrCoverLetterStatus)())
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterStatus = (0, _operations.getBamboohrCoverLetterStatus)();
    coverLetterStatus
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" }),
        this.coverLetter?.coverLetterId
          && this.coverLetter?.coverLetterName
          && this.taskQueue.add(async() => {
            let isUploaded = await (0, _operations.uploadCoverLetter)(
              this.coverLetter,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
          })),
      this.taskQueue.add(() => {
        (0, _operations.blurPage)()
      }),
      await this.taskQueue.run(),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitButtonSelector() {
    return './/*[child::span[contains(text(), "Submit Application")]]'
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _answer2.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _answer2.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)('.//button[child::span[text()="Submit Application"]]');
    (0, _operations.submitObserver)(submitButton),
      submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args), this.countryRule = null
  }
}
