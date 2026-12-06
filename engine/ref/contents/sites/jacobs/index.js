var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Jacobs", () => Jacobs);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer2 = require("./answer"),
  _educationClientSearch = require("./education-client-search"),
  _operations = require("./operations"),
  _rules = require("./rules");
function getNormalizedRuleLabel(rule) {
  return String(rule.label || "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isCountryRule(rule) {
  let label = getNormalizedRuleLabel(rule);
  return "country" === label || label.startsWith("country/")
}
function isStateRule(rule) {
  let label = getNormalizedRuleLabel(rule);
  return "state" === label || label.startsWith("state/") || label.startsWith("state /") || label.startsWith("state ")
}
function moveCountryRulesBeforeState(rules) {
  let countryRules = rules.filter(isCountryRule);
  if (!countryRules.length) return rules;
  let otherRules = rules.filter(rule => !isCountryRule(rule)),
    stateIndex = otherRules.findIndex(isStateRule);
  return stateIndex < 0 ? rules : [...otherRules.slice(0, stateIndex), ...countryRules, ...otherRules.slice(stateIndex)]
}
let JACOBS_EDUCATION_CLIENT_SEARCH_ADAPTER = {
  requestStep: async body => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: body }),
  captureCandidates: _operations.captureJacobsEducationSelect2Candidates,
  commitCandidate: _operations.fillResolvedJacobsEducationSelect2Candidate
};
class Jacobs extends _baseFiller.BaseFiller {
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let textValue = answers?.[0];
        if (null != textValue) return (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupFiled)(rule, answers),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, answers) => (0, _operations.fillMultiSelectField)(rule, answers)
    }
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      autofillRules = (0, _rules.getAutofillRules)(rules),
      localOnlyRules = (0, _rules.getLocalOnlyAutofillRules)(rules);
    this.progressTracker.setFieldsRequiredStatus([...autofillRules, ...localOnlyRules]),
      await this.handleResumeUpload();
    let fetchAnswersResult = await this.fetchFormAnswers(autofillRules, fromAgent);
    if ("string" == typeof fetchAnswersResult) return fetchAnswersResult;
    await this.fillRegularFields(autofillRules),
      await this.fillEducationAndEmployment(autofillRules);
    let comboRefillResult = await this.runComboQuestionAutofillIfNeeded(autofillRules, fromAgent);
    if ("string" == typeof comboRefillResult) return comboRefillResult;
    let finalRules = comboRefillResult;
    return console.info(
      "[Jacobs][Combo] rescan-complete",
      { initialRuleCount: autofillRules.length, totalRuleCount: finalRules.length }
    ),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(localOnlyRules),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(finalRules),
      this.finalizeFillForm()
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  async extractComboQuestionRules() {
    let fillableRules = (0, _rules.getAutofillRules)(await this.extractFormRules());
    return console.info("[Jacobs][Combo] extracted-fillable-rules", { ruleCount: fillableRules.length }),
      fillableRules
  }
  getSiteName() {
    return "jacobs"
  }
  async fillRegularFields(rules) {
    let orderedRules = moveCountryRulesBeforeState(rules),
      operations = (0, _answer.getRegularOperations)(orderedRules, this.answer.regular, this.operationConfig);
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async fillJacobsEducationSelectField(rule, answers) {
    let selectElement = rule.$input,
      fieldType = (0,
        _educationClientSearch.getJacobsEducationClientSearchFieldType)(selectElement);
    if (!fieldType) return await this.operationConfig[_enums.FIELD_TYPE.SELECT]?.(rule, answers, false) ?? false;
    if (!await (0, _operations.waitForJacobsSelectFieldEnabled)(selectElement))
      return this.jacobsEducationClientSearchFailed = true,
        console.info("[Jacobs][Education] client-search", {
          fieldType: fieldType,
          success: false,
          roundCount: 0,
          candidateCounts: [],
          failureReason: "disabled"
        }),
        false;
    let searchResult = await (0, _educationClientSearch.resolveJacobsEducationClientSearch)(
      selectElement,
      answers,
      fieldType,
      JACOBS_EDUCATION_CLIENT_SEARCH_ADAPTER
    );
    if (searchResult.success)
      return console.info("[Jacobs][Education] client-search", {
        fieldType: fieldType,
        success: true,
        roundCount: searchResult.rounds.length,
        candidateCounts: searchResult.rounds.map(round => round.options.length)
      }),
        true;
    let originalAnswer = (0,
        _educationClientSearch.getJacobsEducationClientSearchOriginalAnswer)(answers, fieldType),
      isOtherFallbackFilled = "school" === fieldType
        && "return-empty" === searchResult.failureReason
        && !!originalAnswer
        && await (0, _operations.fillJacobsSchoolOtherFallback)(selectElement, originalAnswer);
    return isOtherFallbackFilled || (this.jacobsEducationClientSearchFailed = true),
      await (0, _operations.closeJacobsEducationSelect2Search)(),
      console.info("[Jacobs][Education] client-search", {
        fieldType: fieldType,
        success: isOtherFallbackFilled,
        roundCount: searchResult.rounds.length,
        candidateCounts: searchResult.rounds.map(round => round.options.length),
        failureReason: isOtherFallbackFilled ? "return-empty-school-other" : searchResult.failureReason
      }),
      isOtherFallbackFilled
  }
  getJacobsEducationOperationConfig() {
    return {
      ...this.operationConfig,
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => this.fillJacobsEducationSelectField(rule, answers)
    }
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
    let hasEducationRules = rules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
    if (hasEducationRules && Array.isArray(this.answer?.education) && this.answer.education.length) {
      let educationCount = this.answer.education.length;
      await (0, _operations.adaptEducationSectionCount)(educationCount);
      let educationRules = await (0, _rules.getEducationRules)(),
        educationValidation = (0, _rules.validateEducationSection)(educationCount);
      if (educationValidation.countMatched && educationRules.length === educationCount) {
        this.jacobsEducationClientSearchFailed = false,
          (0, _dom.setSectionResultFocusRules)(_enums.FIELD_TYPE.EDUCATION, educationRules);
        let educationOperations = (0, _answer.getEducationOperations)(
          educationRules,
          this.answer.education,
          this.getJacobsEducationOperationConfig(),
          undefined,
          {
            onCompleted: () => {
              if (this.jacobsEducationClientSearchFailed) {
                this.progressTracker.updateMissedProgress("Education");
                return
              }
              this.progressTracker.updateFilledProgress("Education")
            },
            onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
            onSectionResultChanged: this.progressTracker.updateSectionResult
          }
        );
        for (let operation of educationOperations) this.taskQueue.add(operation);
        await this.taskQueue.run()
      } else this.progressTracker.updateMissedProgress("Education")
    }
    let hasEmploymentRules = rules.some(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    if (hasEmploymentRules && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length) {
      let employmentCount = this.answer.workExperience.length;
      await (0, _operations.adaptEmploymentSectionCount)(employmentCount);
      let experienceRules = await (0, _rules.getExperienceRules)(),
        experienceValidation = (0, _rules.validateExperienceSection)(employmentCount);
      if (!experienceValidation.countMatched || experienceRules.length !== employmentCount) {
        this.progressTracker.updateMissedProgress("Employment");
        return
      }
      (0, _dom.setSectionResultFocusRules)(_enums.FIELD_TYPE.EMPLOYMENT, experienceRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(
        experienceRules,
        this.answer.workExperience,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Employment", this.progressTracker)
      );
      for (let operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  async executeSiteSpecificSteps(localOnlyRules) {
    for (let rule of localOnlyRules)
      rule.type === _enums.FIELD_TYPE.CHECKBOX
        && this.taskQueue.add(async() => {
          await (0, _operations.fillCheckboxField)(rule, true),
            this.progressTracker.updateFilledProgress(rule.label)
        });
    await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return _rules.jacobsXpaths.submitButton
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _operations.resolveJacobsSubmitButtonFromTarget)(target)
  }
  async getAutofillSnapshot(_fillableRules) {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    let{ education: _education, employment: _employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  async getSubmitSnapshot() {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    let{ education: _education, employment: _employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  getEducationEmploymentSnapshotData(snapshot) {
    return {
      education: Array.isArray(snapshot?.education) ? snapshot?.education : [],
      employment: Array.isArray(snapshot?.employment) ? snapshot?.employment : []
    }
  }
  getAdditionalAutofillSnapshotData() {
    return this.getEducationEmploymentSnapshotData(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.getEducationEmploymentSnapshotData(this.lastFullSubmitSnapshot)
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(_rules.jacobsXpaths.submitButton);
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.lastFullAutofillSnapshot = null,
      this.lastFullSubmitSnapshot = null,
      this.jacobsEducationClientSearchFailed = false
  }
}
