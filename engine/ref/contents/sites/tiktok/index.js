var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Tiktok", () => Tiktok);
var _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/tiktok/answer"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules");
function normalizeKey(value) {
  return String(value || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
function hasAnswerForKey(regularAnswers, normalizedKey) {
  return !!regularAnswers
    && Object.entries(regularAnswers)
      .some(([key, value]) => normalizeKey(key) === normalizedKey
        && (Array.isArray(value) ? value.some(item => null != item && String(item).trim()) : null != value && String(value).trim()))
}
function isRuleForKey(rule, normalizedKey) {
  return normalizeKey(rule.label) === normalizedKey
}
function isInputFilledForKey(rules, normalizedKey) {
  let matchedRule = rules.find(rule => isRuleForKey(rule, normalizedKey));
  if (!matchedRule?.$input) return false;
  let inputValue = matchedRule.$input.value;
  return "string" == typeof inputValue && inputValue.trim().length > 0
}
function isSelectFilledForKey(rules, normalizedKey) {
  let matchedRule = rules.find(rule => isRuleForKey(rule, normalizedKey)),
    selectContainer = matchedRule?.$input?.closest?.(".ud__select");
  if (selectContainer) return !!selectContainer.querySelector(".ud__select__selector__selectItem")?.textContent?.trim();
  let phoneContainer = matchedRule?.$input?.closest?.(".atsx-phone");
  return !!(phoneContainer?.querySelector('[data-cy="selectedValue"] [data-cy-value]')
      ?.getAttribute("data-cy-value")
    || phoneContainer?.querySelector('[data-cy="selectedValue"]')?.textContent?.trim())
}
class Tiktok extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let textValue = values?.[0];
        if (textValue) return (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? ""))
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
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      normalRuleCount = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT).length;
    console.debug(`[tiktok][rules] fill request total=${rules.length}, normal=${normalRuleCount}, name=${rules.some(rule => isRuleForKey(rule, "name"))}, email=${rules.some(rule => isRuleForKey(rule, "email"))}, phoneCountryCode=${rules.some(rule => isRuleForKey(rule, "phonecountrycode"))}, mobile=${rules.some(rule => isRuleForKey(rule, "mobile"))}, education=${rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION).length}, employment=${rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT).length}`);
    let requiredStatusFields = [], seenSectionTypes = new Set;
    for (let rule of rules) {
      let ruleType = rule.type;
      if (ruleType === _enums.FIELD_TYPE.EDUCATION || ruleType === _enums.FIELD_TYPE.EMPLOYMENT) {
        let sectionType = String(ruleType);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType)
      }
      requiredStatusFields.push({
        label: rule.label,
        required: rule.required ?? null,
        options: rule.options,
        type: rule.type
      })
    }
    this.progressTracker.setFieldsRequiredStatus(requiredStatusFields),
      await this.handleResumeUpload();
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    this.answer = (0, _answer2.formatAnswer)(this.answer);
    let regularAnswers = this.answer?.regular;
    return console.debug(`[tiktok][answers] regularKeys=${Object.keys(regularAnswers || {}).length}, name=${hasAnswerForKey(regularAnswers, "name")}, email=${hasAnswerForKey(regularAnswers, "email")}, phoneCountryCode=${hasAnswerForKey(regularAnswers, "phonecountrycode")}, mobile=${hasAnswerForKey(regularAnswers, "mobile")}, education=${this.answer?.education?.length || 0}, employment=${this.answer?.workExperience?.length || 0}`),
      await this.fillRegularFields(rules),
      console.debug(`[tiktok][regular-fill] name=${isInputFilledForKey(rules, "name")}, email=${isInputFilledForKey(rules, "email")}, phoneCountryCode=${isSelectFilledForKey(rules, "phonecountrycode")}, mobile=${isInputFilledForKey(rules, "mobile")}`),
      await this.executeSiteSpecificSteps(rules),
      this.finalizeFillForm()
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "tiktok"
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
      for (let educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run()
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      await (0, _operations.addEmploymentSection)(this.answer.workExperience.length);
      let experienceRules = (0, _rules.getExperienceRules)();
      (0, _dom.setSectionResultFocusRules)(_enums.FIELD_TYPE.EMPLOYMENT, experienceRules);
      let sectionLabel = experienceRules?.[0]?.label || "Work Experience",
        employmentOperations = (0, _answer.getEmploymentOperations)(
          experienceRules,
          this.answer.workExperience,
          this.operationConfig,
          undefined,
          (0, _answer.sectionProgressCallbacks)(sectionLabel, this.progressTracker)
        );
      for (let employmentOperation of employmentOperations)
        this.taskQueue.add(employmentOperation);
      await this.taskQueue.run()
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.fillEducationAndEmployment(rules),
      await (0, _operations.fillOthersConditionalFields)(this.answer?.regular ?? {}),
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
  getAdditionalAutofillSnapshotData(_formRules) {
    return { education: this._lastEducation, employment: this._lastEmployment }
  }
  getAdditionalSubmitSnapshotData() {
    return { education: this._lastEducation, employment: this._lastEmployment }
  }
  submitApplication() {
    let submitButtonXpath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXpath);
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this._lastRules = [],
      this._lastEducation = [],
      this._lastEmployment = []
  }
}
