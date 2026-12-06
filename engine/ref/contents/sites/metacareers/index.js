var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "MetaCareers", () => MetaCareers);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer2 = require("./answer"),
  _currentLocation = require("./current-location"),
  _locationOperation = require("./location-operation"),
  _operations = require("./operations"),
  _rules = require("./rules");
class MetaCareers extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let value = values;
        if (!(0, _locationOperation.isMetaCurrentLocationRule)(rule)) {
          if (!value) return;
          return (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""), rule.label)
        }
        return (0, _currentLocation.fillMetaCurrentLocation)({ answer: this.answer, rule: rule, regularValue: value }, {
          prepareCapture: async expectedValue => await (0, _messaging.sendToBackground)({
            name: "prepareMetaCareersLocationCapture",
            body: { expectedValue: expectedValue }
          }),
          triggerNativeSearch: _operations.triggerMetaCurrentLocationSearch,
          resolveCaptured: async captureId => await (0, _messaging.sendToBackground)({ name: "resolveCapturedMetaCareersLocation", body: { captureId: captureId } }),
          fillResolvedLocation: _operations.fillResolvedCurrentLocation
        })
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIO]: (rule, values) => (0, _operations.fillRadioFiled)(rule, values),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, values) => (0, _operations.fillMultiSelectField)(rule, values)
    }
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answerResult
      ? answerResult
      : (this.answer = (0, _answer2.formatAnswer)(this.answer, rules),
        await this.fillRegularFields(rules),
        await this.executeSiteSpecificSteps(rules),
        await this.handleResumeUpload(),
        await (0, _rules.getFormSnapshot)(),
        this.finalizeFillForm())
  }
  async executeSiteSpecificSteps(rules) {
    let operations = [];
    if (this.answer.education.length > 0) {
      await (0, _operations.addExpOrEduSection)(this.answer.education.length - 1);
      let educationRules = await (0, _rules.getAllExpOrEduRulesInFill)(true);
      (0, _dom.setSectionResultFocusRules)("education", educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(
        educationRules,
        this.answer.education,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Education", this.progressTracker)
      );
      operations = [
        ...(0, _answer.getRegularOperations)(
          (0, _currentLocation.getMetaCareersEducationReplayRules)(rules),
          this.answer.regular,
          this.operationConfig
        ),
        ...educationOperations
      ]
    }
    if (this.answer.workExperience.length > 0) {
      let sectionsToAdd = this.answer.workExperience.length - 1;
      this.answer.workExperience.length > 6 && (sectionsToAdd = 5),
        await (0, _operations.addExpOrEduSection)(sectionsToAdd),
        this.taskQueue.add(async() => {
          await (0, _operations.fillWorkExperience)(
            this.answer.workExperience.length > 6 ? this.answer.workExperience.slice(0, 6) : this.answer.workExperience,
            { onSectionResultChanged: this.progressTracker.updateSectionResult }
          )
        }),
        this.taskQueue.add(async() => {
          await (0, _operations.fillSkills)(this.answer.skills)
        })
    }
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      this.answer.workExperience.length > 0 && this.progressTracker.updateFilledProgress("Employment"),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules)
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "metacareers"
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
    return "//div[@role='button' and .//span[text()='Submit']]"
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
    if (!submitButton) {
      console.warn("[submitApplication] No submit button found");
      return
    }
    submitButton && submitButton.click()
  }
}
