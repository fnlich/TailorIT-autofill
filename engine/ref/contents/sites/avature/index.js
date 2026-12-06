var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Avature", () => Avature);
var _salary = require("./salary"),
  _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _dom2 = require("~core/dom"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _workdaySignupInfo = require("~store/workday-signup-info"),
  _answer2 = require("./answer"),
  _passwordFields = require("./password-fields"),
  _comboQuestions = require("./combo-questions"),
  _country = require("./country"),
  _operations = require("./operations"),
  _educationOperation = require("./education-operation"),
  _optionResolveRollout = require("../option-resolve-rollout"),
  _rule = require("./rule"),
  _submitButton = require("./submit-button");
let MAX_COMBO_REFILL_ROUNDS = 3,
  AVATURE_INSTITUTION_SEARCH_ADAPTER = {
    requestStep: async body => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: body }),
    captureCandidates: _operations.captureAvatureInstitutionCandidates,
    closeCandidates: _operations.closeAvatureSelect2Search,
    commitCandidate: _operations.fillResolvedAvatureInstitutionField
  };
class Avature extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.rules = [],
      this.avatureEducationResolveFailed = false,
      this.avatureEducationResolvedFields = new WeakSet,
      this.avatureEducationFailedFields = new WeakSet,
      this.currentRunCountryCommitted = false,
      this.formatAnswer = answer => (0, _answer2.formatAnswer)(answer, this.rules),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 300
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => {
          let normalizedValue = (0, _salary.normalizeAvatureSalaryValue)(rule, answer);
          return undefined !== normalizedValue && (0, _operations.fillInputTextField)(rule.$input, normalizedValue)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _operations.fillSelectField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, answer) => (0, _operations.fillMultiSelectField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => (0, _operations.fillRadioGroupField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, answer) => (0, _operations.fillDateField)(rule.$input, answer),
        options: { expectArray: false }
      }
    }
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.hasAvatureCoverLetterSlot)() ? "required" : "")
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false;
    let countryPrefillResult = await (0, _country.runAvatureCountryPrefill)({
      preFillForm: async() => {
        await (0, _rule.clearEduExp)(),
          this.avatureEducationResolveFailed = false,
          this.avatureEducationResolvedFields = new WeakSet,
          this.avatureEducationFailedFields = new WeakSet
      },
      fetchAutofillInfo: () => (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      fillCountry: async country => {
        let countrySelects = (0, _country.getAvatureGeographicCountrySelects)();
        return 1 !== countrySelects.length
          ? (console.warn("[Avature][Country] control-not-unique", { count: countrySelects.length }),
            false)
          : (0, _operations.fillAvatureGeographicCountryField)(
            countrySelects[0],
            country,
            (0, _country.getAvatureCountryAliases)(country)
          )
      },
      waitForDependentFields: async() => !(0, _operations.hasAvatureStateField)() || await (0, _operations.waitForAvatureStateOptions)([])
    });
    this.currentRunCountryCommitted = countryPrefillResult.committed,
      countryPrefillResult.committed
        && !countryPrefillResult.dependentSettled
        && console.warn("[Avature][Country] dependent-options-timeout", { dependent: "State/Province" })
  }
  async extractFormRules() {
    let rules = await (0, _rule.extractRules)();
    return this.rules = rules, rules
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      { regularRules: regularRules } = (0, _country.partitionAvatureCountryRules)(rules);
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      await (0, _passwordFields.fillAvaturePasswordFields)(
        _workdaySignupInfo.getWorkdaySignupInformation,
        _operations.fillInputTextField
      ),
      this.reconcilePasswordFields(),
      (0, _country.reconcileAvatureCountryProgress)(rules, this.currentRunCountryCommitted, {
        updateFilledProgress: this.progressTracker.updateFilledProgress,
        updateMissedProgress: this.progressTracker.updateMissedProgress
      }),
      0 === rules.length && !this.disableUploadResume && (0, _operations.getAvatureResumeUploadDom)().input)
      return console.info("[Avature][ResumeUpload] resume-only-page"),
        await this.uploadResumeOnly();
    let fetchAnswersResult = await this.fetchFormAnswers(regularRules, fromAgent);
    if ("string" == typeof fetchAnswersResult) return fetchAnswersResult;
    await this.handleResumeUpload(),
      await this.fillRegularFields(regularRules),
      await this.fillEducationAndEmployment(rules),
      await this.fillCoverLetterFields();
    let comboRefillResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboRefillResult
      ? comboRefillResult
      : (rules = comboRefillResult,
        await (0, _passwordFields.fillAvaturePasswordFields)(
          _workdaySignupInfo.getWorkdaySignupInformation,
          _operations.fillInputTextField
        ),
        this.reconcilePasswordFields(),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  reconcilePasswordFields() {
    for (let passwordField of (0, _passwordFields.getAvaturePasswordFields)())
      this.progressTracker.updateFieldRequiredStatus({ label: passwordField.label, required: passwordField.required }),
        (0, _dom2.updateFieldFocusRuleTarget)(
          passwordField.label,
          passwordField.input,
          { $label: passwordField.labelElement }
        ),
        passwordField.input.value.length > 0
          ? this.progressTracker.updateFilledProgress(passwordField.label)
          : this.progressTracker.updateMissedProgress(passwordField.label)
  }
  async uploadResumeOnly() {
    this.progressTracker.setFieldsRequiredStatus([{ label: "Resume/CV", required: true }]);
    try {
      let isUploaded = await (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      );
      isUploaded
        || (this.progressTracker.updateMissedProgress("Resume/CV"),
          console.warn(
            "[Avature][ResumeUpload] resume-only-upload-failed",
            { reason: "file-not-selected" }
          ))
    } catch (error) {
      if (error instanceof _cancellation.CancelledError) throw error;
      this.progressTracker.updateMissedProgress("Resume/CV"),
        console.error(
          "[Avature][ResumeUpload] resume-only-upload-failed",
          { reason: error instanceof Error ? error.message : String(error) }
        )
    }
    return await this.finalizeFillForm()
  }
  async fetchFormAnswers(rules, fromAgent) {
    let fetchResult = await super.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof fetchResult
      ? fetchResult
      : this.answer ? void this.bindAvatureClickSubmitTelemetry() : "Failed to get answer"
  }
  getSiteName() {
    return "avature"
  }
  bindAvatureClickSubmitTelemetry() {
    let trackingButton = (0, _xpath.getFirstOrderedNodeSafe)(
      _submitButton.AVATURE_TRACKING_BUTTON_XPATH,
      document.body
    );
    trackingButton
      && (0, _track.bindSubmitButton)(
        trackingButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace
      )
  }
  async fillRegularFields(rules) {
    let operations = rules.flatMap(rule => (0, _answer.getRegularOperations)(
      [rule],
      (0, _answer2.getAvatureRegularRecordForRule)(rule, rules, this.answer),
      this.operationConfig
    ));
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    let hasCountrySelect = rules.some(rule => rule.type === _enums.FIELD_TYPE.SELECT && rule.$input?.classList?.contains("countryFieldSelect"));
    hasCountrySelect && await (0, _operations.waitForAvatureStateOptions)(rules)
  }
  async fillEducationAndEmployment(rules) {
    this.answer.workExperience?.length > 0
      && await (0, _operations.fillEmploymentFields)(
        rules,
        this.answer.workExperience,
        this.operationConfig,
        this.taskQueue,
        this.progressTracker.updateFilledProgress.bind(this.progressTracker),
        this.progressTracker.updateSectionResult
      ),
      this.answer.education?.length > 0
        && await (0, _operations.fillEducationFields)(
          rules,
          this.answer.education,
          this.operationConfig,
          this.taskQueue,
          label => {
            if (this.avatureEducationResolveFailed) {
              this.progressTracker.updateMissedProgress("Education");
              return
            }
            this.progressTracker.updateFilledProgress(label)
          },
          async(rule, educationRecord, recordIndex) => this.resolveAvatureEducationField(rule, educationRecord, recordIndex),
          this.progressTracker.updateSectionResult
        )
  }
  async resolveAvatureEducationField(rule, educationRecord, recordIndex) {
    let fieldType = (0,
        _educationOperation.classifyAvatureEducationClientSearchField)(rule),
      answerKeys = Object.keys(educationRecord)
        .filter(key => /rawmajor|rawdegree|major|speciali|field of study|area of study|discipline|study/i.test(key)),
      answerSourceKeys = answerKeys.filter(key => {
        let answerValue = educationRecord[key];
        return Array.isArray(answerValue)
          ? answerValue.some(item => "string" == typeof item && item.trim().length > 0)
          : "string" == typeof answerValue && answerValue.trim().length > 0
      }),
      input = rule.$input;
    if (console.info(
      "[Avature][Education] resolve-check",
      JSON.stringify({
        recordIndex: recordIndex,
        label: rule.label,
        ruleType: rule.type,
        fieldType: fieldType,
        inputId: input?.id || null,
        multiple: input?.multiple === true,
        className: String(input?.className || ""),
        answerKeys: answerKeys,
        answerSourceKeys: answerSourceKeys,
        regularAnswerKeys: Object.keys(this.answer.regular || {})
          .filter(key => /rawmajor|rawdegree|major|speciali|field of study|area of study|discipline|study/i.test(key))
      })
    ),
      !_optionResolveRollout.V119_OPTION_RESOLVE_ROLLOUT.avatureEducationInstitution || !fieldType)
      return "continue";
    if (!input) return this.avatureEducationResolveFailed = true, "handled";
    if (this.avatureEducationResolvedFields.has(input) || this.avatureEducationFailedFields.has(input))
      return "handled";
    let resolveResult = await (0, _educationOperation.resolveAvatureInstitutionClientSearch)(
      input,
      educationRecord,
      rule.label,
      AVATURE_INSTITUTION_SEARCH_ADAPTER,
      fieldType
    );
    return resolveResult.success && resolveResult.selected
      ? (educationRecord[rule.label] = resolveResult.selected.text,
        this.avatureEducationResolvedFields.add(input),
        console.info("[Avature][Education] client-search-committed", {
          recordIndex: recordIndex,
          fieldType: fieldType,
          label: rule.label,
          roundCount: resolveResult.rounds.length
        }))
      : (this.avatureEducationResolveFailed = true,
        this.avatureEducationFailedFields.add(input),
        (0, _operations.clearAvatureInstitutionField)(input),
        console.warn(
          "[Avature][Education] client-search-failed",
          JSON.stringify({
            recordIndex: recordIndex,
            fieldType: fieldType,
            label: rule.label,
            reason: resolveResult.failureReason || "unknown-error",
            roundCount: resolveResult.rounds.length
          })
        )),
      "handled"
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    return (0, _comboQuestions.getNewAvatureComboRules)(previousRules, currentRules)
      .filter(rule => !(0, _country.isAvatureGeographicCountryRule)(rule))
  }
  mergeComboQuestionAnswer(comboAnswer) {
    this.answer = (0, _comboQuestions.mergeAvatureComboAnswer)(this.answer, comboAnswer)
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    let currentRules = rules;
    try {
      for (let round = 0; round < MAX_COMBO_REFILL_ROUNDS; round++) {
        let refilledRules = await super.runComboQuestionAutofillIfNeeded(currentRules, fromAgent);
        if ("string" == typeof refilledRules) {
          console.warn("[Avature] skip combo refill:", refilledRules);
          break
        }
        if (refilledRules.length === currentRules.length) break;
        currentRules = refilledRules, this.rules = refilledRules
      }
      return currentRules
    } catch (error) {
      if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
      return console.warn("[Avature] combo refill failed, continue normal flow:", error),
        currentRules
    }
  }
  async executeSiteSpecificSteps(rules) {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      });
    let hasCoverLetterSlot = (0, _operations.hasAvatureCoverLetterSlot)();
    hasCoverLetterSlot
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: true, type: "file" }),
      hasCoverLetterSlot && this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
        ? this.taskQueue.add(async() => {
          let isUploaded = await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
          isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : hasCoverLetterSlot && this.progressTracker.updateMissedProgress("Cover Letter"),
      this.taskQueue.add(async() => await (0, _operations.fillAgreementField)(this.rules, this.answer.regular || {})),
      await this.taskQueue.run(),
      await this.bindSubmitButtonTracking(rules)
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(
      _submitButton.AVATURE_FINAL_SUBMIT_BUTTON_XPATH,
      document.body
    );
    submitButton && submitButton.click()
  }
  cancelAutoFill() {
    this.taskQueue.clear()
  }
  async getAutofillSnapshot() {
    return (0, _rule.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rule.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    return (0, _rule.getAdditionalFormSnapshotData)()
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rule.getAdditionalFormSnapshotData)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(eventTarget) {
    return (0, _submitButton.getAvatureSubmitButtonFromEventTarget)(eventTarget)
  }
}
