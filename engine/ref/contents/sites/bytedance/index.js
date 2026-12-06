var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ByteDance", () => ByteDance);
var _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/bytedance/answer"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _experienceRouting = require("./experience-routing"),
  _operations = require("./operations"),
  _rules = require("./rules");
class ByteDance extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let value = values?.[0];
        if (!value) return;
        let country = this.answer?.country;
        if (rule.label?.trim().toLowerCase() === "mobile") {
          let mobileAreaCode = this.answer?.regular?.__mobileAreaCode || "";
          return (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""), mobileAreaCode, country)
        }
        return (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""), undefined, country)
      },
      [_enums.FIELD_TYPE.DATE]: { handler: (_rule, _values) => {}, options: { expectArray: false } },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values)
    }
  }
  buildOperationConfig() {
    let operationConfig = super.buildOperationConfig();
    return operationConfig[_enums.FIELD_TYPE.DATE] = (0, _answer2.createDateFillHandler)({
      fillInputTextField: _operations.fillInputTextField,
      updateFilledProgress: this.progressTracker.updateFilledProgress.bind(this.progressTracker),
      updateMissedProgress: this.progressTracker.updateMissedProgress.bind(this.progressTracker)
    }),
      operationConfig
  }
  dedupeSectionRulesForBackend(rules) {
    let seenSectionTypes = new Set, dedupedRules = [];
    for (let rule of rules) {
      if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
        let sectionType = String(rule.type);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType)
      }
      dedupedRules.push(rule)
    }
    return dedupedRules
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      fieldsRequiredStatus = [],
      seenSectionTypes = new Set;
    for (let rule of rules) {
      let ruleType = rule.type;
      if (ruleType === _enums.FIELD_TYPE.EDUCATION || ruleType === _enums.FIELD_TYPE.EMPLOYMENT) {
        let sectionType = String(ruleType);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType)
      }
      fieldsRequiredStatus.push({
        label: rule.label,
        required: rule.required ?? null,
        options: rule.options,
        type: rule.type
      })
    }
    this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus),
      await this.handleResumeUpload();
    let backendRules = this.dedupeSectionRulesForBackend(rules),
      answersResult = await this.fetchFormAnswers(backendRules, fromAgent);
    return "string" == typeof answersResult
      ? answersResult
      : (this.answer = (0, _answer2.formatAnswer)(this.answer),
        await this.fillRegularFields(rules),
        await this.executeSiteSpecificSteps(rules),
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
    return "bytedance"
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
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer?.education) && this.answer.education.length > 0) {
      await (0, _operations.addEducationSection)(this.answer.education.length);
      let educationRules = (0, _rules.getEducationRules)();
      (0, _dom.setSectionResultFocusRules)(_enums.FIELD_TYPE.EDUCATION, educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(
        educationRules,
        this.answer.education,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Education", this.progressTracker)
      );
      for (let operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      let experienceByKind = (0, _experienceRouting.splitByteDanceExperience)(this.answer.workExperience),
        employmentRules = [],
        employmentAnswers = [],
        sectionLabels = [],
        partialSectionLabels = new Set;
      for (let kind of ["work", "internship"]) {
        let experiences = experienceByKind[kind];
        if (!experiences.length) continue;
        await (0, _operations.addEmploymentSection)(experiences.length, kind);
        let experienceRules = (0, _rules.getExperienceRules)(kind),
          sectionLabel = experienceRules[0]?.label || ("internship" === kind ? "Internship Experience" : "Work Experience");
        if (!experienceRules.length) {
          this.progressTracker.updateMissedProgress(sectionLabel);
          continue
        }
        sectionLabels.push(sectionLabel),
          experienceRules.length < experiences.length && partialSectionLabels.add(sectionLabel),
          employmentRules.push(...experienceRules.slice(0, experiences.length)),
          employmentAnswers.push(...experiences.slice(0, experienceRules.length))
      }
      (0, _dom.setSectionResultFocusRules)(_enums.FIELD_TYPE.EMPLOYMENT, employmentRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(employmentRules, employmentAnswers, this.operationConfig, undefined, {
        onCompleted: () => sectionLabels.forEach(label => {
          partialSectionLabels.has(label)
            ? this.progressTracker.updateMissedProgress(label)
            : this.progressTracker.updateFilledProgress(label)
        }),
        onSkipped: () => sectionLabels.forEach(label => this.progressTracker.updateMissedProgress(label)),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      for (let operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.fillEducationAndEmployment(rules),
      await (0, _operations.ensurePrivacyPolicyChecked)(),
      await this.fillCoverLetterFields(),
      await super.executeSiteSpecificSteps(rules)
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(normalize-space(.), "Submit")]'
  }
  async getAutofillSnapshot(rules) {
    this._lastRules = rules;
    let snapshot = await (0, _rules.getFormSnapshot)(rules),
      { education: education, employment: employment, ...regularSnapshot } = snapshot;
    return this._lastEducation = Array.isArray(education) ? education : [],
      this._lastEmployment = Array.isArray(employment) ? employment : [],
      regularSnapshot
  }
  async getSubmitSnapshot() {
    let snapshot = await (0, _rules.getFormSnapshot)(this._lastRules),
      { education: education, employment: employment, ...regularSnapshot } = snapshot;
    return this._lastEducation = Array.isArray(education) ? education : [],
      this._lastEmployment = Array.isArray(employment) ? employment : [],
      regularSnapshot
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return { education: this._lastEducation, employment: this._lastEmployment }
  }
  getAdditionalSubmitSnapshotData() {
    return { education: this._lastEducation, employment: this._lastEmployment }
  }
  submitApplication() {
    let submitButtonXPath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXPath);
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this._lastRules = [],
      this._lastEducation = [],
      this._lastEmployment = []
  }
}
