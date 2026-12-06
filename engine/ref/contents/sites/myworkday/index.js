var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "MyWorkDay", () => MyWorkDay);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _rules = require("~contents/methods/rules"),
  _track = require("~contents/methods/track"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _baseFiller = require("~contents/sites/base-filler"),
  _educationItemTrace = require("~contents/sites/education-item-trace"),
  _answer2 = require("~contents/sites/myworkday/answer"),
  _educationOperation = require("~contents/sites/myworkday/education-operation"),
  _educationResolveScheduler = require("~contents/sites/myworkday/education-resolve-scheduler"),
  _operations = require("~contents/sites/myworkday/operations"),
  _sectionResults = require("~contents/sites/myworkday/section-results"),
  _jobCountry = require("./job-country"),
  _websiteOperation = require("./website-operation"),
  _rulesContract = require("./rules-contract"),
  _questionnaireBatch = require("./questionnaire-batch"),
  _manualProgress = require("./manual-progress"),
  _booleanCheckbox = require("./boolean-checkbox"),
  _questionnaireCommit = require("./questionnaire-commit"),
  _rules2 = require("~contents/sites/myworkday/rules"),
  _runtimeValidationTracking = require("~contents/sites/runtime-validation-tracking"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _pagenation = require("~core/pagenation"),
  _http = require("~enums/http"),
  _autofillInfo = require("~store/autofillInfo"),
  _url = require("~store/url"),
  _fieldLabel = require("~utils/fieldLabel"),
  _formLoss = require("./form-loss"),
  _reporting = require("./reporting");
let SITE_NAME = "myworkday",
  shouldReportFieldLabel = label => !(0, _rules2.isWorkdaySkillsFieldLabel)(label) && (0, _reporting.shouldReportWorkdayPreferredNameField)(label);
function summarizeRules(rules) {
  return {
    count: rules.length,
    labels: rules.map(rule => ({ label: rule.label, type: rule.type, required: !!rule.required }))
  }
}
function summarizeAnswer(answer) {
  return {
    regularKeys: Object.keys(answer?.regular ?? {}),
    educationCount: answer?.education?.length ?? 0,
    workExperienceCount: answer?.workExperience?.length ?? 0,
    skillsCount: answer?.skills?.length ?? 0,
    hasResume: !!answer?.resume,
    fillDataListCount: answer?.fillDataList?.length ?? 0
  }
}
function summarizeResumeInfo(resumeInfo) {
  return {
    hasResumeInfo: !!resumeInfo,
    idPresent: !!resumeInfo?.id,
    tailorIdPresent: !!resumeInfo?.tailorId,
    tailorPresent: !!resumeInfo?.tailor,
    diagnoseIdPresent: !!resumeInfo?.diagnoseId,
    useOriginalResume: !!resumeInfo?.useOriginalResume,
    resumeNamePresent: !!resumeInfo?.resumeName,
    template: resumeInfo?.template ?? null
  }
}
function summarizeError(error) {
  return {
    name: error instanceof Error ? error.name : typeof error,
    message: error instanceof Error ? error.message : String(error)
  }
}
function getCurrentHref() {
  return "undefined" != typeof window && window.location ? window.location.href : ""
}
function logAutofillDebug(eventName, details = {}) {
  console.info(`[MyWorkday][autofill-debug] ${eventName} ${JSON.stringify(details)}`)
}
function resolveCountryFillValue(...countryCandidates) {
  for (let candidate of countryCandidates) {
    let fillValue = (0, _answer2.getWorkdayCountryFillValue)(candidate);
    if (fillValue) return fillValue
  }
  return null
}
function normalizeSnapshotLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findSnapshotValue(snapshot, label) {
  if (Object.prototype.hasOwnProperty.call(snapshot, label)) return { found: true, value: snapshot[label] };
  let normalizedLabel = normalizeSnapshotLabel(label);
  for (let[key, value]of Object.entries(snapshot))
    if (normalizeSnapshotLabel(key) === normalizedLabel) return { found: true, value: value };
  return { found: false, value: undefined }
}
async function resolveAutofillOperation(operation) {
  try {
    return await (0, _messaging.sendToBackground)({
      name: "resolveAutofillOperation",
      body: { operation: operation, source: "myworkday" }
    })
  } catch (error) {
    return console.warn("[MyWorkday] resolveAutofillOperation failed:", error),
      null
  }
}
class MyWorkDay extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.submitTrackingBinding = null,
      this.runtimeValidationRetryResults = [],
      this.hasComboQuestions = true,
      this.autofillInfoState = null,
      this.countryFilled = false,
      this.educationTraceRunId = null,
      (0, _rulesContract.primeMyWorkdayPageSnapshot)()
  }
  captureSiteFillOwnership() {
    return _pagenation.captureMyWorkdayFillStep()?.isCurrent
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillMyWorkdayTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, value) => (0, _operations.fillMyWorkdayTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => (0, _operations.fillMyWorkdayCheckBoxesField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: { handler: _operations.fillMyWorkdaySearchRule, options: { expectArray: true } },
      [_enums.FIELD_TYPE.SEARCH]: { handler: _operations.fillMyWorkdaySearchRule, options: { expectArray: true } },
      [_enums.FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => (0, _operations.fillMyWorkdayListboxRule)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillMyWorkdayDateField)(rule.$input, value),
        options: { expectArray: false }
      }
    }
  }
  getSiteName() {
    return SITE_NAME
  }
  getQuestionnaireOperations(rules, regularAnswers) {
    return (0, _questionnaireBatch.buildQuestionnaireBatchTasks)(rules, {
      isEligible: _questionnaireCommit.isQuestionnaireListbox,
      schema: _questionnaireCommit.getWorkdayQuestionnaireSchema,
      prepare: rule => (0, _operations.prepareMyWorkdayQuestionnaireListboxRule)(
        rule,
        (0, _answer.ensureArray)((0, _answer.findValueInRecord)(rule.label, regularAnswers))
      ),
      run: async(rule, preparedListbox) => {
        if (!preparedListbox) {
          await this.operationConfig[rule.type]?.(rule, regularAnswers);
          return
        }
        let operationHandler = this.createOperationHandler(
          async(listboxRule, listboxValue) => await preparedListbox.verify(listboxValue)
            || await (0, _operations.fillMyWorkdayListboxRule)(listboxRule, listboxValue),
          { expectArray: true }
        );
        await operationHandler(rule, regularAnswers)
      },
      markSkipped: rule => this.progressTracker.updateMissedProgress(rule.label),
      dispose: preparedListbox => preparedListbox.dispose()
    })
  }
  async extractFormRules() {
    return (0, _rules2.getRules)()
  }
  async runPreFillForm() {
    this.submitTrackingBinding = (0, _operations.unbindMyWorkdaySubmitTracking)(this.submitTrackingBinding),
      this.runtimeValidationRetryResults = [],
      this.autofillInfoState = null,
      this.autofillCountry = undefined,
      this.countryFilled = false,
      this.educationTraceRunId = null,
      this.taskQueue.add(_operations.waitPageClean),
      await Promise.all([this.taskQueue.run(), (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo()]),
      (0, _cancellation.checkpoint)(),
      this.autofillInfoState = (0, _autofillInfo.useAutofillInfoStore).getState(),
      this.autofillCountry = this.autofillInfoState.country;
    let countryFillValue = resolveCountryFillValue(
      this.autofillCountry,
      this.autofillInfoState.autofillInfo?.location?.country
    );
    countryFillValue
      && (this.taskQueue.add(async() => {
        this.countryFilled = await (0, _operations.fillCountry)(countryFillValue)
      }),
        await this.taskQueue.run()),
      this.taskQueue.add(async() => {
        await (0, _operations.preclickAddButtons)(),
          await (0, _websiteOperation.prepareWorkdayWebsiteField)(
            document,
            this.autofillInfoState?.autofillInfo
          )
      }),
      await this.taskQueue.run()
  }
  async getAutofillSnapshot() {
    let educationTraceRunId = this.ensureEducationTraceRunId();
    return (0, _rules2.getFormSnapshot)({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: educationTraceRunId
    })
  }
  async getSubmitSnapshot() {
    return (0, _rules2.getFormSnapshot)({
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    })
  }
  submitApplication() {}
  ensureEducationTraceRunId() {
    return this.educationTraceRunId || (this.educationTraceRunId = (0, _educationItemTrace.createEducationTraceRunId)()),
      this.educationTraceRunId
  }
  buildRuntimeValidationTrackingData(autofillSnapshot, eduRules) {
    return (0,
      _educationOperation.buildWorkdayEducationRuntimeValidationTrackingData)(
      this.answer.education ?? [],
      Array.isArray(autofillSnapshot.education) ? autofillSnapshot.education : [],
      eduRules,
      this.runtimeValidationRetryResults
    )
  }
  isRuntimeValidationRetryCandidate(logEntry) {
    return "degree" === logEntry.fieldType
      && ("mismatched" === logEntry.status || "empty" === logEntry.status)
      && logEntry.attemptedCandidates.length > 0
  }
  findEducationValidationRule(eduRules, logEntry) {
    let ruleGroup = eduRules[logEntry.index],
      childRules = Array.isArray(ruleGroup?.children) ? ruleGroup.children : [],
      validationLabels = (0, _rulesContract.answerFormatting).educationValidationRuleLabels(logEntry.fieldType);
    return childRules.find(childRule => {
        let normalizedLabel = String(childRule.label ?? "").trim().toLowerCase();
        return validationLabels.has(normalizedLabel)
      })
      ?? null
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    try {
      let autofillInfoState = this.autofillInfoState ?? (0, _autofillInfo.useAutofillInfoStore).getState(),
        country = this.autofillCountry ?? autofillInfoState.country,
        requestHref = window.location?.href ?? "",
        filteredRules = (0, _rules.filterRulesByLabel)(
          rules,
          (0, _rulesContract.answerFormatting).ignoredFillRuleLabels()
        ),
        jobCountryPromise = filteredRules.some(rule => (0, _questionnaireCommit.isQuestionnaireListbox)(rule)
          || (0, _jobCountry.mayAskAboutWorkAuthorization)(rule.label))
          ? (0, _jobCountry.getWorkdayJobCountry)(requestHref)
          : undefined;
      this.token || (this.token = await (0, _answer.getSiteToken)());
      let jobCountry = jobCountryPromise ? await jobCountryPromise : undefined;
      (0, _cancellation.checkpoint)();
      let isSameJobPosting = jobCountry
        && (0, _jobCountry.getWorkdayJobPostingEndpoint)(requestHref) === (0, _jobCountry.getWorkdayJobPostingEndpoint)(window.location?.href ?? "");
      false !== options.updateTimeTrace && (this.timeTrace.requestStartTime = Date.now()),
        logAutofillDebug("requestFormAnswers:start", {
          fromAgent: fromAgent,
          resumeId: this.resumeInfo?.id,
          tailorId: this.resumeInfo?.tailorId,
          tokenPresent: !!this.token,
          autofillCountry: country,
          rules: summarizeRules(rules)
        });
      let falconResponseRun = this.captureFalconResponseRun(),
        rawAnswer = await (0, _answer.getElementRules)(
          filteredRules,
          SITE_NAME,
          this.token,
          fromAgent,
          this.resumeInfo.id,
          this.resumeInfo.tailorId,
          undefined,
          { context: isSameJobPosting ? jobCountry : undefined }
        );
      (0, _cancellation.checkpoint)(),
        this.recordFalconResponse(rawAnswer, falconResponseRun);
      let formattedAnswer = (0, _answer2.formatAnswer)(rawAnswer, {
        autofillInfo: autofillInfoState.autofillInfo,
        country: country,
        rules: rules
      });
      return false !== options.updateTimeTrace && (this.timeTrace.fillStartTime = Date.now()),
        logAutofillDebug("requestFormAnswers:success", { answer: summarizeAnswer(formattedAnswer) }),
        formattedAnswer
    } catch (error) {
      if (error instanceof _cancellation.CancelledError) throw error;
      if ((0, _cancellation.checkpoint)(),
        error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return console.warn(
          "[MyWorkday][autofill-debug] requestFormAnswers:known-error",
          { message: error.message }
        ),
          (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      console.error("[MyWorkday][autofill-debug] requestFormAnswers:unknown-error", error)
    }
    (0, _cancellation.checkpoint)()
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    await (0, _baseFiller.waitForComboQuestionsToSettle)((0, _rulesContract.comboQuestions).settleDelayMs()),
      (0, _cancellation.checkpoint)();
    let autofillSnapshot = await this.getAutofillSnapshot();
    (0, _cancellation.checkpoint)(),
      this.markEmptyFilledFieldsFromSnapshot(autofillSnapshot, rules);
    let currentRules = await (0, _rules2.getRules)();
    (0, _cancellation.checkpoint)();
    let newComboRules = this.prepareCoverLetterRules((0, _baseFiller.getNewComboQuestionRules)(rules, currentRules)),
      missedRetryRules = this.getMissedComboQuestionRetryRules(rules, currentRules);
    if (0 === newComboRules.length && 0 === missedRetryRules.length) return rules;
    for (let comboRule of newComboRules)
      this.progressTracker.updateFieldRequiredStatus(comboRule);
    if (newComboRules.length > 0) {
      let comboAnswer = await this.requestFormAnswers(newComboRules, fromAgent, { updateTimeTrace: false });
      if ((0, _cancellation.checkpoint)(), "string" == typeof comboAnswer) return comboAnswer;
      comboAnswer && (this.answer = (0, _baseFiller.mergeComboQuestionAnswer)(this.answer, comboAnswer, newComboRules))
    }
    let questionnaireOperations = this.getQuestionnaireOperations(
      (0, _rules2.getWorkdayRegularRules)([...missedRetryRules, ...newComboRules]),
      this.answer.regular
    );
    for (let operation of questionnaireOperations) this.taskQueue.add(operation);
    return await this.taskQueue.run(),
      this.taskQueue.add(_operations.blurPage),
      await this.taskQueue.run(),
      [...rules, ...newComboRules]
  }
  getMissedComboQuestionRetryRules(previousRules, currentRules) {
    let previousLabels = new Set(previousRules.map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule?.label))),
      missingLabels = new Set(this.progressTracker.fieldStatus.missingFields.map(label => (0, _fieldLabel.normalizeFieldLabel)(label))),
      regularAnswers = this.answer?.regular && "object" == typeof this.answer.regular && !Array.isArray(this.answer.regular)
        ? this.answer.regular
        : {},
      answeredLabels = new Set(Object
        .entries(regularAnswers)
        .filter(([, answerValue]) => null != answerValue && "" !== answerValue)
        .map(([answerLabel]) => (0, _fieldLabel.normalizeFieldLabel)(answerLabel))),
      retryRules = [],
      seenLabels = new Set;
    for (let rule of currentRules) {
      let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule?.label);
      !(!normalizedLabel || seenLabels.has(normalizedLabel))
        && previousLabels.has(normalizedLabel)
        && missingLabels.has(normalizedLabel)
        && answeredLabels.has(normalizedLabel)
        && (seenLabels.add(normalizedLabel), retryRules.push(rule))
    }
    return retryRules
  }
  markEmptyFilledFieldsFromSnapshot(snapshot, rules = []) {
    let emptyValues = new Set((0, _rulesContract.placeholders).emptySnapshotValues()),
      isEmptyValue = value => {
        if (null == value) return true;
        let normalizedValue = String(value).trim().toLowerCase();
        return emptyValues.has(normalizedValue)
      };
    for (let filledLabel of [...this.progressTracker.fieldStatus.filledFields]) {
      let matchingRules = rules.filter(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label) === (0, _fieldLabel.normalizeFieldLabel)(filledLabel));
      if (matchingRules.some(matchingRule => undefined !== (0, _booleanCheckbox.hasCommittedWorkdayBooleanValue)(matchingRule))) {
        (1 !== matchingRules.length || true !== (0, _booleanCheckbox.hasCommittedWorkdayBooleanValue)(matchingRules[0]))
          && this.progressTracker.updateMissedProgress(filledLabel);
        continue
      }
      let snapshotMatch = findSnapshotValue(snapshot, filledLabel);
      if (snapshotMatch.found) {
        isEmptyValue(snapshotMatch.value)
          && (console.warn(
            `[MyWorkday] field "${filledLabel}" marked filled but actual value is empty:`,
            snapshotMatch.value
          ),
            this.progressTracker.updateMissedProgress(filledLabel));
        continue
      }
      let groupedEntries = snapshot.education || snapshot.employment;
      if (Array.isArray(groupedEntries))
        for (let groupEntry of groupedEntries) {
          if (!groupEntry || "object" != typeof groupEntry) continue;
          let groupMatch = findSnapshotValue(groupEntry, filledLabel);
          if (groupMatch.found && isEmptyValue(groupMatch.value)) {
            console.warn(
              `[MyWorkday] grouped field "${filledLabel}" marked filled but actual value is empty:`,
              groupMatch.value
            ),
              this.progressTracker.updateMissedProgress(filledLabel);
            break
          }
        }
    }
  }
  syncCountryProgressFromSnapshot(snapshot) {
    let emptyValues = new Set((0, _rulesContract.placeholders).emptySnapshotValues()),
      selectOneKey = (0, _rulesContract.placeholders).selectOneCompactKey();
    for (let countryLabel of (0, _rules2.findWorkdayCountryProgressLabels)(this.progressTracker.fieldStatus)) {
      let{ value: snapshotValue } = findSnapshotValue(snapshot, countryLabel);
      if ("string" == typeof snapshotValue) try {
        snapshotValue = JSON.parse(snapshotValue)
      } catch {}
      let normalizedValue = "string" == typeof snapshotValue ? snapshotValue.replace(/\s+/g, " ").trim().toLowerCase() : "",
        compactValue = normalizedValue.replace(/\s/g, ""),
        isSelectOnePlaceholder = selectOneKey
          && compactValue.length % selectOneKey.length == 0
          && compactValue === selectOneKey.repeat(compactValue.length / selectOneKey.length);
      !normalizedValue || emptyValues.has(normalizedValue) || isSelectOnePlaceholder
        ? this.progressTracker.updateMissedProgress(countryLabel)
        : this.progressTracker.updateFilledProgress(countryLabel)
    }
  }
  syncSectionResultsFromSnapshot(snapshot) {
    let sectionResults = this.progressTracker.fieldStatus.sectionResults ?? [];
    for (let sectionResult of sectionResults) {
      let sectionSnapshot = snapshot[sectionResult.type],
        syncedResult = (0, _sectionResults.syncMyWorkdaySectionResult)(sectionResult, sectionSnapshot);
      syncedResult !== sectionResult
        && (console.info(
          "[MyWorkday] synced section progress details from DOM",
          { section: sectionResult.type, rowCount: syncedResult.rows.length }
        ),
          this.progressTracker.updateSectionResult(syncedResult))
    }
  }
  async retryRuntimeValidationFailures({ autofillSnapshot: autofillSnapshot, eduRules: eduRules }) {
    let runtimeValidationTrackingData = this.buildRuntimeValidationTrackingData(autofillSnapshot, eduRules),
      retryCandidates = (0,
          _educationOperation.getWorkdayEducationRuntimeValidationLogEntries)(runtimeValidationTrackingData)
        .filter(logEntry => this.isRuntimeValidationRetryCandidate(logEntry));
    if (0 === retryCandidates.length) return {
      autofillSnapshot: autofillSnapshot,
      runtimeValidationTrackingData: runtimeValidationTrackingData
    };
    for (let retryCandidate of (this.runtimeValidationRetryResults = [], retryCandidates)) {
      let validationRule = this.findEducationValidationRule(eduRules, retryCandidate);
      if (!validationRule) continue;
      let ruleInput = validationRule.$input ?? null;
      (validationRule.type === _enums.FIELD_TYPE.SEARCH || validationRule.type === _enums.FIELD_TYPE.MULTI_SELECT)
        && await (0, _operations.clearWorkdaySearchSelection)(ruleInput);
      let retryRecord = (0,
        _educationOperation.buildWorkdayEducationRuntimeValidationRetryRecord)({
        record: this.answer.education?.[retryCandidate.index] ?? {},
        ruleLabel: validationRule.label,
        attemptedCandidates: retryCandidate.attemptedCandidates
      });
      await this.operationConfig[validationRule.type]?.(validationRule, retryRecord, false),
        this.runtimeValidationRetryResults.push({
          index: retryCandidate.index,
          fieldType: retryCandidate.fieldType,
          initialStatus: retryCandidate.status,
          initialCommittedValue: retryCandidate.committedValue,
          retryCount: 1,
          resetApplied: false
        })
    }
    return autofillSnapshot = (0, _rules2.getFormSnapshot)({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    }),
      runtimeValidationTrackingData = this.buildRuntimeValidationTrackingData(autofillSnapshot, eduRules),
      {
        autofillSnapshot: autofillSnapshot,
        runtimeValidationTrackingData: runtimeValidationTrackingData
      }
  }
  async uploadResumeOnly() {
    this.progressTracker.setFieldsRequiredStatus([{ label: "Resume/CV", required: true }]),
      this.timeTrace.fillStartTime ||= Date.now();
    let errorCode = null;
    return (this.taskQueue.add(async() => {
      try {
        let uploadStatus = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress,
          this.progressTracker.updateMissedProgress
        );
        "uploaded" !== uploadStatus && this.progressTracker.updateMissedProgress("Resume/CV")
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        if (this.progressTracker.updateMissedProgress("Resume/CV"),
          error instanceof _answer.ResumeMissingCodeError
            || error instanceof Error && error.message === _answer.NO_RESUME_FOUND_ERROR) {
          errorCode = error instanceof _answer.ResumeMissingCodeError ? error.message : _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY,
            (0, _track.sendHttpStatusMessage)(errorCode);
          return
        }
        console.error("[MyWorkday] resume-only upload failed:", error)
      }
    }),
      await this.taskQueue.run(),
      (0, _cancellation.checkpoint)(),
      errorCode)
      ? errorCode
      : ((0, _track.postStatus)(
        "filling",
        this.progressTracker.fieldStatus,
        this.timeTrace,
        shouldReportFieldLabel
      ),
        this.progressTracker.generateFinalProgress())
  }
  clearProgressAfterFormUnavailable(stage, error) {
    let fieldStatus = this.progressTracker.fieldStatus;
    console.warn("[MyWorkday][autofill-debug] form-unavailable:clear-progress", {
      stage: stage,
      href: getCurrentHref(),
      error: error instanceof Error ? error.message : String(error),
      fieldRequiredStatus: fieldStatus.fieldRequiredStatus.map(requiredStatus => ({ label: requiredStatus.label, required: requiredStatus.required })),
      filledFields: fieldStatus.filledFields,
      missingFields: fieldStatus.missingFields,
      currentField: fieldStatus.currentField ?? null
    }),
      this.progressTracker.clear();
    let finalProgress = this.progressTracker.generateFinalProgress();
    return window.top?.postMessage(
      { type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe, data: finalProgress },
      { targetOrigin: "*" }
    ),
      finalProgress
  }
  async doFillForm(fromAgent = false) {
    let rules, comboResult;
    logAutofillDebug("doFillForm:start", {
      href: getCurrentHref(),
      fromAgent: fromAgent,
      disableUploadResume: this.disableUploadResume
    }),
      await this.initializeFillForm(),
      (0, _cancellation.checkpoint)();
    try {
      rules = await this.extractAndPrepareFormRules()
    } catch (error) {
      if ((0, _cancellation.checkpoint)(),
        (0, _formLoss.isWorkdayNoFormFieldsError)(error))
        return this.clearProgressAfterFormUnavailable("extract-form-rules", error);
      throw error
    }
    if ((0, _cancellation.checkpoint)(),
      logAutofillDebug("extractFormRules:done", { rules: summarizeRules(rules) }),
      this.progressTracker.setFieldsRequiredStatus(rules),
      0 === rules.length)
      return !this.disableUploadResume && (0, _operations.hasWorkdayResumeUploadInput)()
        ? (logAutofillDebug("no-rules:upload-resume-only"),
          await this.uploadResumeOnly())
        : (console.warn("[MyWorkday][autofill-debug] no-rules:no-resume-upload"),
          this.progressTracker.generateFinalProgress());
    this.taskQueue.add(_operations.blurPage),
      await this.taskQueue.run();
    let answerResult = await this.requestFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult)
      return console.warn(
        "[MyWorkday][autofill-debug] doFillForm:answer-error",
        { answerResult: answerResult }
      ),
        answerResult;
    if (answerResult && (this.answer = answerResult),
      logAutofillDebug("doFillForm:answer-ready", { answer: summarizeAnswer(this.answer) }),
      !this.countryFilled) {
      let countryFillValue = resolveCountryFillValue(
        this.autofillCountry,
        this.answer.country,
        this.autofillInfoState?.autofillInfo?.location?.country
      );
      if (countryFillValue
        && (this.taskQueue.add(async() => {
          this.countryFilled = await (0, _operations.fillCountry)(countryFillValue)
        }),
          await this.taskQueue.run(),
          this.countryFilled)) {
        let previousRules = rules;
        rules = await this.extractAndPrepareFormRules(),
          (0, _cancellation.checkpoint)();
        let serializeRuleSchema = ruleList => JSON.stringify(ruleList.map(({ label: label, type: type, options: options }) => ({ label: label, type: type, options: options }))),
          hasSchemaChanged = serializeRuleSchema(previousRules) !== serializeRuleSchema(rules);
        if (console.info("[MyWorkday][Country] refreshed-dependent-fields", {
          previousRuleCount: previousRules.length,
          currentRuleCount: rules.length,
          schemaChanged: hasSchemaChanged
        }),
          this.progressTracker.setFieldsRequiredStatus(rules),
          hasSchemaChanged && rules.length > 0) {
          let refreshedAnswer = await this.requestFormAnswers(rules, fromAgent);
          if ("string" == typeof refreshedAnswer) return refreshedAnswer;
          refreshedAnswer && (this.answer = refreshedAnswer)
        }
      }
    }
    (0, _cancellation.checkpoint)();
    let submitButtonText = (0, _rules2.getSubmitButtonText)();
    (0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace,
      undefined,
      shouldReportFieldLabel
    ),
      this.taskQueue.add(async() => {
        await (0, _operations.expandForm)(this.answer)
      }),
      await this.taskQueue.run();
    let eduRules = await (0, _rules2.getEduRules)(),
      expRules = await (0, _rules2.getExpRules)();
    (0, _dom.setSectionResultFocusRules)("employment", expRules),
      (0, _dom.setSectionResultFocusRules)("education", eduRules);
    let educationApiBase = (0, _rules2.getWorkdayEducationApiBase)(),
      employmentOperations = expRules.length > 0
        ? (0, _answer.getEmploymentOperations)(expRules, this.answer.workExperience, this.operationConfig, undefined, {
          onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
          onSectionResultChanged: this.progressTracker.updateSectionResult
        })
        : [],
      educationRecords = this.answer.education ?? [],
      shouldResolveEducation = !!(educationApiBase && eduRules.length > 0 && educationRecords.length > 0),
      pendingEducationRecords = shouldResolveEducation
        ? (0, _educationResolveScheduler.cloneWorkdayEducationRecords)(educationRecords)
        : educationRecords;
    shouldResolveEducation
      && logAutofillDebug("education-resolve:start", {
        educationRecords: pendingEducationRecords.length,
        educationRuleGroups: eduRules.length
      }),
      await (0,
        _educationResolveScheduler.runDeferredWorkdayEducationResolve)({
        fallbackValue: pendingEducationRecords,
        startResolve: async() => shouldResolveEducation && educationApiBase
          ? await (0,
            _educationOperation.resolveWorkdayEducationRecordsInParallel)({
            apiBase: educationApiBase,
            rules: eduRules,
            records: pendingEducationRecords,
            resolveOperation: resolveAutofillOperation
          })
          : pendingEducationRecords,
        fillIndependentFields: async() => {
          let regularRules = (0, _rules2.getWorkdayRegularRules)(rules),
            independentOperations = [...this.getQuestionnaireOperations(regularRules, this.answer.regular), ...employmentOperations];
          for (let operation of (logAutofillDebug("independent-operations:built", {
            regularRules: regularRules.length,
            expRules: expRules.length,
            operations: independentOperations.length,
            educationResolveStarted: shouldResolveEducation
          }),
            independentOperations))
            this.taskQueue.add(operation);
          await this.taskQueue.run(),
            logAutofillDebug(
              "independent-operations:finished",
              { educationResolveStarted: shouldResolveEducation }
            )
        },
        checkpoint: _cancellation.checkpoint,
        onResolveSettled: ({ failed: failed, elapsedMs: elapsedMs, errorName: errorName }) => {
          shouldResolveEducation
            && logAutofillDebug(
              "education-resolve:ready",
              { failed: failed, elapsedMs: elapsedMs, errorName: errorName }
            )
        },
        fillEducation: async resolvedRecords => {
          this.answer.education = resolvedRecords;
          let educationOperations = eduRules.length > 0
            ? (0, _answer.getEducationOperations)(eduRules, this.answer.education, this.operationConfig, undefined, {
              onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
              onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
              onSectionResultChanged: this.progressTracker.updateSectionResult
            })
            : [];
          for (let operation of educationOperations) this.taskQueue.add(operation);
          await this.taskQueue.run(),
            logAutofillDebug(
              "education-operations:finished",
              { eduRules: eduRules.length, operations: educationOperations.length }
            )
        }
      }),
      this.disableUploadResume
        ? this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          logAutofillDebug("resume-upload:start", {
            resumeInfo: summarizeResumeInfo(this.resumeInfo),
            hasUploadInput: (0, _operations.hasWorkdayResumeUploadInput)()
          });
          try {
            let uploadStatus = await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress,
              this.progressTracker.updateMissedProgress
            );
            if ("not-applicable" === uploadStatus) {
              logAutofillDebug("resume-upload:not-applicable", { reason: "no-upload-input" });
              return
            }
            if ("uploaded" !== uploadStatus) {
              this.progressTracker.updateMissedProgress("Resume/CV"),
                console.warn("[MyWorkday][autofill-debug] resume-upload:unconfirmed");
              return
            }
            logAutofillDebug(
              "resume-upload:success",
              { resumeInfo: summarizeResumeInfo(this.resumeInfo) }
            )
          } catch (error) {
            if (error instanceof _cancellation.CancelledError) throw error;
            this.progressTracker.updateMissedProgress("Resume/CV"),
              console.warn("[MyWorkday][autofill-debug] resume-upload:failed", {
                resumeInfo: summarizeResumeInfo(this.resumeInfo),
                hasUploadInput: (0, _operations.hasWorkdayResumeUploadInput)(),
                error: summarizeError(error)
              }),
              (error instanceof _answer.ResumeMissingCodeError
                  || error instanceof Error && error.message === _answer.NO_RESUME_FOUND_ERROR)
                && (0, _track.sendHttpStatusMessage)(error instanceof _answer.ResumeMissingCodeError ? error.message : _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY)
          }
        }),
      this.taskQueue.add(async() => {
        if (!this.answer.skills?.length) return;
        let hasSkillsSearchInput = !!document.querySelector('[data-automation-id="skillsSection"] input[placeholder="Search"], [data-automation-id="formField-skills"] input[placeholder="Search"], [id*="Skills-section"] input[placeholder="Search"]');
        if (!hasSkillsSearchInput) return;
        let skillsLabel = (0, _rules2.findWorkdaySkillsProgressLabel)(this.progressTracker.fieldStatus);
        skillsLabel && (0, _cancellation.updateCurrentField)(skillsLabel);
        try {
          let skillsFilled = await (0, _cancellation.withSkip)(async() => (0, _operations.fillSkills)(this.answer.skills));
          skillsFilled && skillsLabel && this.progressTracker.updateFilledProgress(skillsLabel)
        } catch (error) {
          if (error instanceof _cancellation.SkippedError) {
            skillsLabel && this.progressTracker.updateMissedProgress(skillsLabel);
            return
          }
          throw error
        }
      }),
      this.taskQueue.add(async() => {
        await (0, _operations.blurPage)()
      }),
      await this.taskQueue.run();
    try {
      comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent)
    } catch (error) {
      if ((0, _cancellation.checkpoint)(),
        (0, _formLoss.isWorkdayNoFormFieldsError)(error))
        return this.clearProgressAfterFormUnavailable("combo-question-rules", error);
      throw error
    }
    if ((0, _cancellation.checkpoint)(), "string" == typeof comboResult) return comboResult;
    rules = comboResult,
      await this.fillCoverLetterFields(),
      (0, _cancellation.checkpoint)();
    let autofillSnapshot = (0, _rules2.getFormSnapshot)({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    });
    for (let myExperienceLabel of (0, _rules2.findFilledMyExperienceProgressLabels)(
      this.progressTracker.fieldStatus,
      autofillSnapshot
    ))
      this.progressTracker.updateFilledProgress(myExperienceLabel);
    let educationResolveTrackingData = (0,
        _educationOperation.buildWorkdayEducationResolveTrackingData)(this.answer.education ?? []),
      retryResult = await this.retryRuntimeValidationFailures({ autofillSnapshot: autofillSnapshot, eduRules: eduRules });
    (0, _cancellation.checkpoint)(),
      autofillSnapshot = retryResult.autofillSnapshot,
      this.syncSectionResultsFromSnapshot(autofillSnapshot);
    let runtimeValidationTrackingData = retryResult.runtimeValidationTrackingData;
    (0,
      _runtimeValidationTracking.sendRuntimeValidationDeviationEvent)({
      formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
      source: SITE_NAME,
      trackingData: runtimeValidationTrackingData
    });
    let falconAnswerPairData = (0,
        _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(this.answer),
      submitTrackingData = {
        ...falconAnswerPairData ? { falcon: falconAnswerPairData } : {},
        ...educationResolveTrackingData,
        ...runtimeValidationTrackingData
      };
    (0,
        _educationOperation.getWorkdayEducationRuntimeValidationLogEntries)(runtimeValidationTrackingData)
      .forEach(logEntry => {
        let logMessage = `[MyWorkday] ${logEntry.fieldLabel} validation ${logEntry.status}`,
          logDetails = {
            index: logEntry.index,
            fieldType: logEntry.fieldType,
            committedValue: logEntry.committedValue,
            attemptedCandidates: logEntry.attemptedCandidates
          };
        "info" === logEntry.level ? console.info(logMessage, logDetails) : console.warn(logMessage, logDetails)
      });
    let unresolvedEntries = (0,
        _educationOperation.getUnresolvedWorkdayEducationRuntimeValidationLogEntries)(runtimeValidationTrackingData)
      .filter(unresolvedEntry => {
        let validationRule = this.findEducationValidationRule(eduRules, unresolvedEntry);
        return validationRule?.required !== false
      });
    for (let disabilityLanguageLabel of (unresolvedEntries.length > 0
      && (console.warn(
        "[MyWorkday] Education runtime validation still has unresolved fields; marking Education as missed",
        unresolvedEntries.map(entry => ({
          index: entry.index,
          fieldType: entry.fieldType,
          status: entry.status,
          committedValue: entry.committedValue,
          attemptedCandidates: entry.attemptedCandidates
        }))
      ),
        this.progressTracker.updateMissedProgress("Education")),
      this.markEmptyFilledFieldsFromSnapshot(autofillSnapshot, rules),
      this.syncCountryProgressFromSnapshot(autofillSnapshot),
      (0, _rules2.findFilledWorkdayDisabilityLanguageProgressLabels)(this.progressTracker.fieldStatus)))
      this.progressTracker.updateFilledProgress(disabilityLanguageLabel);
    for (let unfilledSelfIdentifyLabel of (0,
      _rules2.findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels)(this.progressTracker.fieldStatus))
      this.progressTracker.updateMissedProgress(unfilledSelfIdentifyLabel);
    for (let filledSelfIdentifyLabel of (0,
      _rules2.findFilledWorkdaySelfIdentifyCheckboxProgressLabels)(this.progressTracker.fieldStatus))
      this.progressTracker.updateFilledProgress(filledSelfIdentifyLabel);
    return this.submitTrackingBinding = (0, _operations.bindMyWorkdaySubmitTracking)(
      autofillSnapshot,
      this.submitTrackingBinding,
      submitTrackingData,
      this.educationTraceRunId,
      (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus])
    ),
      this.watchManualFieldProgress(rules, {
        hasCommittedDateValue: _manualProgress.hasCommittedWorkdayDateValue,
        hasCommittedCheckboxValue: _manualProgress.hasCommittedWorkdaySelfIdentifyValue,
        hasCommittedValue: _operations.hasCommittedWorkdaySourceSearchValue,
        getCommittedValueRoot: _operations.getWorkdaySourceSearchProgressRoot
      }),
      (0, _track.postStatus)(
        "filling",
        this.progressTracker.fieldStatus,
        this.timeTrace,
        shouldReportFieldLabel
      ),
      logAutofillDebug(
        "doFillForm:final",
        { fieldStatus: this.progressTracker.fieldStatus, timeTrace: this.timeTrace }
      ),
      this.progressTracker.generateFinalProgress()
  }
}
