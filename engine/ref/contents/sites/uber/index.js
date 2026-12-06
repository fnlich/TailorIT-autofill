var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Uber", () => Uber);
var _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _answer = require("./answer");
class Uber extends _baseFiller.BaseFiller {
  constructor() {
    super(), this.lastRules = [];
    let originalUpdateFilledProgress = this.progressTracker.updateFilledProgress;
    this.progressTracker.updateFilledProgress = label => {
      this.progressTracker.fieldStatus.filledFields.includes(label)
        || originalUpdateFilledProgress.call(this.progressTracker, label)
    }
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, values) => {
        let value = values?.[0];
        return null != value && await (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""), rule)
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values)
    }
  }
  buildOperationConfig() {
    let operationConfig = super.buildOperationConfig(),
      defaultTextHandler = operationConfig[_enums.FIELD_TYPE.TEXT];
    return defaultTextHandler
      && (operationConfig[_enums.FIELD_TYPE.TEXT] = async(rule, record, shouldTrackProgress = true) => {
        if ((0, _operations.isLinkField)(rule.label)) {
          let linksFieldHandler = (0, _operations.createLinksFieldOperationHandler)(
            this.progressTracker.updateFilledProgress.bind(this.progressTracker),
            this.progressTracker.updateMissedProgress.bind(this.progressTracker)
          );
          return linksFieldHandler(rule, record, shouldTrackProgress)
        }
        if ((0, _operations.isDescriptionField)(rule.label)) {
          let descriptionFieldHandler = (0, _operations.createDescriptionFieldOperationHandler)(
            this.progressTracker.updateFilledProgress.bind(this.progressTracker),
            this.progressTracker.updateMissedProgress.bind(this.progressTracker)
          );
          return descriptionFieldHandler(rule, record, shouldTrackProgress)
        }
        return defaultTextHandler(rule, record, shouldTrackProgress)
      }),
      operationConfig
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "uber"
  }
  async fillRegularFields(rules) {
    let connectedRules = rules.filter(rule => {
      let input = rule.$input;
      if (!input) return false;
      let isLink = (0, _operations.isLinkField)(rule.label);
      if (isLink) {
        if (input.isConnected) return true;
        let mainForm = (0, _rules.findMainForm)();
        if (mainForm && input.name) {
          let matchingInput = mainForm.querySelector(`input[name="${input.name}"]`);
          if (matchingInput
            && (matchingInput === input
              || matchingInput.name === input.name && matchingInput.type === input.type && matchingInput.id === input.id)) return true
        }
        return false
      }
      return !!input.isConnected
    });
    return await super.fillRegularFields(connectedRules)
  }
  async executeSiteSpecificSteps(rules) {
    await (0, _operations.fillConditionalAccommodationsQuestion)(this.answer)
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.lastRules = rules;
    let connectedRules = rules.filter(rule => {
      let input = rule.$input;
      return !!input && !!input.isConnected
    });
    for (let rule of connectedRules)
      rule.type === _enums.FIELD_TYPE.RADIOGROUP && (rule.required = true);
    let fieldsStatus = connectedRules.map(rule => ({
      label: rule.label,
      required: true === rule.required,
      type: rule.type === _enums.FIELD_TYPE.RADIOGROUP
        ? "radio"
        : rule.type === _enums.FIELD_TYPE.CHECKBOX
          ? "checkbox"
          : rule.type === _enums.FIELD_TYPE.SELECT ? "select" : rule.type === _enums.FIELD_TYPE.TEXT ? "text" : undefined,
      options: rule.options
    }));
    this.progressTracker.setFieldsRequiredStatus(fieldsStatus);
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    try {
      this.answer = (0, _answer.formatAnswer)(this.answer)
    } catch (error) {}
    try {
      let hasWorkExperience = Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0;
      if (!hasWorkExperience) {
        let employmentRecords = (0, _answer.buildEmploymentRecordsFromRegular)(this.answer?.regular);
        employmentRecords.length > 0
          && (this.answer.workExperience = employmentRecords,
            this.answer = (0, _answer.formatAnswer)(this.answer))
      }
    } catch (error) {}
    try {
      let hasEducation = Array.isArray(this.answer?.education) && this.answer.education.length > 0;
      if (!hasEducation) {
        let educationRecords = (0, _answer.buildEducationRecordsFromRegular)(this.answer?.regular);
        educationRecords.length > 0
          && (this.answer.education = educationRecords,
            this.answer = (0, _answer.formatAnswer)(this.answer))
      }
    } catch (error) {}
    await this.handleResumeUpload();
    try {
      await this.fillRegularFields(rules)
    } catch (error) {}
    try {
      await (0, _operations.fillEducationAndEmploymentSections)(
        this.answer,
        this.taskQueue,
        this.operationConfig,
        _rules.getEducationRules,
        _rules.getEmploymentRules,
        _rules.sortEducationFields,
        _rules.sortEmploymentFields,
        {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onEducationCompleted: () => this.progressTracker.updateFilledProgress("Education"),
          onEmploymentCompleted: () => this.progressTracker.updateFilledProgress("Employment")
        }
      )
    } catch (error) {}
    try {
      await this.executeSiteSpecificSteps(connectedRules)
    } catch (error) {}
    try {
      await (0, _operations.reapplyFirstLastNameFromRecord)(
        (0, _rules.findMainForm)(),
        this.answer?.regular
      )
    } catch (error) {}
    return (0, _operations.checkConditionalAccommodationsRequirement)(this.progressTracker),
      (0, _operations.validateRequiredRadioGroups)(this.progressTracker),
      await this.fillCoverLetterFields(),
      await super.executeSiteSpecificSteps(connectedRules),
      this.finalizeFillForm()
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
  async fillEducationAndEmployment(_formRules) {}
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(normalize-space(.), "Submit application")]'
  }
  async getAutofillSnapshot(rules) {
    return this.lastRules = rules,
      await (0, _rules.getFormSnapshotFromRules)(rules)
  }
  async getSubmitSnapshot() {
    return this.lastRules.length > 0
      ? await (0, _rules.getFormSnapshotFromRules)(this.lastRules)
      : await (0, _rules.getFormSnapshotWithEducationAndEmployment)()
  }
  submitApplication() {
    let submitSelector = this.getSubmitButtonSelector(),
      submitButton = (0, _xpath.getFirstOrderedNode)(submitSelector);
    submitButton?.click()
  }
  async initializeFillForm() {
    await super.initializeFillForm(),
      window.uberScrollToField = _operations.scrollToField
  }
}
