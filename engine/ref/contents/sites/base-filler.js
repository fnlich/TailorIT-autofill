var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getComboQuestionRuleKey", () => getComboQuestionRuleKey),
  parcelHelpers.export(exports, "getNewComboQuestionRules", () => getNewComboQuestionRules2),
  parcelHelpers.export(
    exports,
    "waitForComboQuestionsToSettle",
    () => waitForComboQuestionsToSettle2
  ),
  parcelHelpers.export(exports, "getAnswerRegular", () => getAnswerRegular),
  parcelHelpers.export(exports, "mergeComboQuestionAnswer", () => mergeComboQuestionAnswer2),
  parcelHelpers.export(exports, "BaseFiller", () => BaseFiller);
var _filler = require("~contents/shared/filler"),
  _siteRulesSession = require("~contents/shared/site-rules-session"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _dom = require("~contents/methods/dom"),
  _manualFieldProgress = require("~contents/shared/manual-field-progress"),
  _runtimeError = require("~contents/methods/runtime-error"),
  _track = require("~contents/methods/track"),
  _enums = require("~core/enums"),
  _submissionPromptPriority = require("~core/submission-prompt-priority"),
  _resolve = require("~core/site-rules/resolve"),
  _xpath = require("~core/xpath"),
  _http = require("~enums/http"),
  _url = require("~store/url"),
  _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _fieldLabel = require("~utils/fieldLabel"),
  _starRating = require("~utils/starRating"),
  _string = require("~utils/string"),
  _trace = require("~utils/trace"),
  _autofillAnswerPairTracking = require("./autofill-answer-pair-tracking"),
  _falconAnswerTracking = require("./falcon-answer-tracking"),
  _falconResponseAccumulator = require("./falcon-response-accumulator"),
  _autofillStreamTasks = require("~contents/methods/autofill-stream-tasks");
function logFillStart(getSiteName) {
  try {
    let startTime = Date.now(),
      visibilityState = "undefined" != typeof document && document.visibilityState || "unavailable";
    return console.info(
      "[BaseFiller][Runtime] fill:start",
      { site: getSiteName(), visibilityState: visibilityState }
    ),
      startTime
  } catch {
    return
  }
}
function logFillEnd(getSiteName, startTime, outcome) {
  try {
    let visibilityState = "undefined" != typeof document && document.visibilityState || "unavailable",
      elapsedMs = undefined === startTime ? 0 : Math.max(0, Date.now() - startTime);
    console.info("[BaseFiller][Runtime] fill:end", {
      site: getSiteName(),
      visibilityState: visibilityState,
      elapsedMs: elapsedMs,
      outcome: outcome
    })
  } catch {}
}
function getElementIdentityKey(node) {
  if (!node || "object" != typeof node) return "";
  let element = node,
    identityAttributes = ["data-test-id", "name", "id", "aria-labelledby"];
  for (let attributeName of identityAttributes) {
    let attributeValue = element.getAttribute?.(attributeName);
    if ("string" == typeof attributeValue && attributeValue.trim()) return`${attributeName}:${attributeValue.trim()}`
  }
  return "string" == typeof element.id && element.id.trim() ? `id:${element.id.trim()}` : ""
}
function getComboQuestionRuleKey(rule) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule?.label);
  if (!normalizedLabel) return "";
  let inputKey = getElementIdentityKey(rule.$input),
    labelKey = getElementIdentityKey(rule.$label),
    fieldType = rule.type === _enums.FIELD_TYPE.COVER_LETTER ? _enums.FIELD_TYPE.TEXT : rule.type;
  return [normalizedLabel, fieldType, inputKey || labelKey].filter(Boolean).join("|")
}
function getNewComboQuestionRules2(existingRules, extractedRules) {
  let seenRuleKeys = new Set(existingRules.map(getComboQuestionRuleKey)),
    newRules = [];
  for (let rule of extractedRules) {
    let ruleKey = getComboQuestionRuleKey(rule);
    !ruleKey || seenRuleKeys.has(ruleKey) || (seenRuleKeys.add(ruleKey), newRules.push(rule))
  }
  return newRules
}
async function waitForComboQuestionsToSettle2(settleDelayMs, quietPeriodMs = 0, maxWaitMs = settleDelayMs) {
  let minWaitMs = Math.max(0, settleDelayMs),
    quietMs = Math.max(0, quietPeriodMs),
    deadlineMs = Math.max(minWaitMs, maxWaitMs),
    observedRoot = "undefined" != typeof document ? document.documentElement : null;
  minWaitMs > 0 && quietMs > 0 && deadlineMs > minWaitMs && observedRoot && "undefined" != typeof MutationObserver
    ? await new Promise(resolve => {
      let startedAt = Date.now(),
        lastMutationAt = startedAt,
        timer = null,
        observer = new MutationObserver(() => {
          lastMutationAt = Date.now()
        }),
        finish = () => {
          observer.disconnect(), timer && clearTimeout(timer), resolve()
        },
        checkSettled = () => {
          let now = Date.now(), elapsedMs = now - startedAt;
          if (elapsedMs >= deadlineMs || elapsedMs >= minWaitMs && now - lastMutationAt >= quietMs) {
            finish();
            return
          }
          let remainingDelayMs = Math.max(0, minWaitMs - elapsedMs),
            remainingQuietMs = Math.max(0, quietMs - (now - lastMutationAt)),
            remainingMaxMs = Math.max(0, deadlineMs - elapsedMs);
          timer = setTimeout(
            checkSettled,
            Math.max(1, Math.min(remainingMaxMs, Math.max(remainingDelayMs, remainingQuietMs)))
          )
        };
      observer.observe(
        observedRoot,
        { attributes: true, characterData: true, childList: true, subtree: true }
      ),
        timer = setTimeout(checkSettled, minWaitMs)
    })
    : minWaitMs > 0 && await new Promise(resolve => setTimeout(resolve, minWaitMs)),
    (0, _cancellation.checkpoint)()
}
function buildRuleLabelSet(rules) {
  return rules ? new Set(rules.map(rule => (0, _fieldLabel.normalizeFieldLabel)(rule.label))) : null
}
function getAnswerRegular(answer, rules) {
  let regular = answer?.regular && "object" == typeof answer.regular && !Array.isArray(answer.regular) ? answer.regular : {},
    labelSet = buildRuleLabelSet(rules);
  return labelSet
    ? Object.fromEntries(Object.entries(regular).filter(([label]) => labelSet.has((0, _fieldLabel.normalizeFieldLabel)(label))))
    : regular
}
function getAnswerFillDataList(answer, rules) {
  let fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [],
    labelSet = buildRuleLabelSet(rules);
  return labelSet
    ? fillDataList.filter(fillData => labelSet.has((0, _fieldLabel.normalizeFieldLabel)(fillData?.name)))
    : fillDataList
}
function cloneSnapshot(value) {
  if (null == value || "object" != typeof value) return value;
  if ("function" == typeof structuredClone) try {
    return structuredClone(value)
  } catch {}
  return JSON.parse(JSON.stringify(value))
}
function mergeComboQuestionAnswer2(currentAnswer, comboAnswer, comboRules) {
  if (!currentAnswer)
    return comboRules
      ? (0, _falconAnswerTracking.inheritFalconResponseAnswerMarker)(
        {
          ...comboAnswer,
          regular: getAnswerRegular(comboAnswer, comboRules),
          fillDataList: getAnswerFillDataList(comboAnswer, comboRules)
        },
        comboAnswer
      )
      : comboAnswer;
  let currentFillDataList = getAnswerFillDataList(currentAnswer),
    comboFillDataList = getAnswerFillDataList(comboAnswer, comboRules);
  return (0, _falconAnswerTracking.inheritFalconResponseAnswerMarker)(
    {
      ...currentAnswer,
      regular: {
        ...getAnswerRegular(currentAnswer),
        ...getAnswerRegular(comboAnswer, comboRules)
      },
      ...currentFillDataList.length || comboFillDataList.length
        ? { fillDataList: [...currentFillDataList, ...comboFillDataList] }
        : {}
    },
    currentAnswer,
    comboAnswer
  )
}
class BaseFiller {
  watchManualFieldProgress(rules, options) {
    this.stopManualFieldProgress?.(),
      this.stopManualFieldProgress = (0, _manualFieldProgress.bindManualFieldProgress)(rules, this.progressTracker, options)
  }
  constructor() {
    this.coverLetterFillTask = null,
      this.completedCoverLetterInputs = new Set,
      this.hasComboQuestions = false,
      this.comboQuestionSettleDelayMs = 300,
      this.comboQuestionQuietPeriodMs = 0,
      this.comboQuestionSettleMaxWaitMs = 300,
      this.comboQuestionMaxRounds = 1,
      this.timeTrace = { rulesParseStartTime: 0, requestStartTime: 0, fillStartTime: 0 },
      this.submitTrackingAbortController = null,
      this.falconResponseAccumulator = new _falconResponseAccumulator.FalconResponseAccumulator,
      this.streamedRegularRules = new WeakSet,
      this.streamedRegularOperations = new WeakMap,
      this.streamRegularWindow = false,
      this.progressTracker = new _filler.ProgressTracker,
      this.taskQueue = new _filler.TaskQueue,
      this.fillCancel = (0, _cancellation.createCancellation)(
        () => this.taskQueue.clear(),
        this.progressTracker.setCurrentField
      ),
      this.cancel = this.fillCancel.cancel,
      this.skip = this.fillCancel.skip,
      this.createOperationHandler = (0, _answer.createOperationHandlerFactory)(
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      ),
      this.operationConfig = this.buildOperationConfig()
  }
  buildOperationConfig() {
    let fieldHandlers = this.getFieldHandlers(),
      operationConfig = {};
    for (let[fieldType, fieldHandler]of Object.entries(fieldHandlers))
      "function" == typeof fieldHandler
        ? operationConfig[fieldType] = this.createOperationHandler(fieldHandler, { expectArray: true })
        : fieldHandler
          && "object" == typeof fieldHandler
          && (operationConfig[fieldType] = this.createOperationHandler(fieldHandler.handler, fieldHandler.options || { expectArray: true }));
    return operationConfig
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)("")
  }
  async fillForm(fromAgent = false, signal, shouldContinue) {
    let executeFill = async() => {
      let ownsSiteFill = this.captureSiteFillOwnership?.(),
        isFillActive = ownsSiteFill ? () => ownsSiteFill() && shouldContinue?.() !== false : shouldContinue,
        getSiteName = () => this.getSiteName(),
        fillStartTime = logFillStart(getSiteName),
        outcome = "success";
      try {
        return await this.fillCancel.wrap(
          async() => {
            let siteRulesSession = await (0, _siteRulesSession.beginSiteRulesSession)(this.getSiteName());
            return ((0, _cancellation.checkpoint)(),
              "off" === siteRulesSession.killswitchMode)
              ? ((0, _trace.trackEvent)("autofill_killswitch_block", {
                site: this.getSiteName(),
                mode: "off",
                rule_version: siteRulesSession.trackingParams.rule_version
              }),
                _resolve.KILLSWITCH_BLOCKED)
              : (this.coverLetterFillTask = null,
                this.completedCoverLetterInputs = new Set,
                this.doFillForm(fromAgent))
          },
          signal,
          isFillActive
        )
      } catch (error) {
        throw outcome = "error", error
      } finally {
        logFillEnd(getSiteName, fillStartTime, outcome)
      }
    };
    return this.runFillFormExecution ? this.runFillFormExecution(executeFill) : executeFill()
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let abortReason = this.getPreExtractionAbortReason();
    if (abortReason) return abortReason;
    let extractedRules = await this.extractAndPrepareFormRules();
    if (0 === extractedRules.length)
      return this.hasUploadOnlyForm()
        ? (await this.handleResumeUpload(),
          await this.executeSiteSpecificSteps(extractedRules),
          await this.finalizeFillForm())
        : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS);
    let rules = extractedRules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    await this.handleResumeUpload(),
      await this.fillRegularFields(rules),
      await this.fillEducationAndEmployment(rules);
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboResult
      ? comboResult
      : (rules = comboResult,
        await this.executeSiteSpecificSteps(rules),
        await this.fillCoverLetterFields(),
        await this.finalizeFillForm())
  }
  async initializeFillForm() {
    this.stopManualFieldProgress?.(),
      this.stopManualFieldProgress = undefined,
      this.resetFalconResponseAccumulator(),
      this.streamedRegularRules = new WeakSet,
      this.streamedRegularOperations = new WeakMap,
      this.streamRegularWindow = false,
      this.timeTrace = { rulesParseStartTime: Date.now(), requestStartTime: 0, fillStartTime: 0 },
      this.progressTracker.clear(),
      this.taskQueue.clear(),
      await this.runPreFillForm()
  }
  async runPreFillForm() {}
  getPreExtractionAbortReason() {
    return null
  }
  hasUploadOnlyForm() {
    return false
  }
  async extractAndPrepareFormRules() {
    return this.prepareCoverLetterRules(await this.extractFormRules())
  }
  prepareCoverLetterRules(rules) {
    let prepared = (0, _coverLetter.prepareCoverLetterFillTask)({
      rules: rules,
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId,
      task: this.coverLetterFillTask
    });
    return this.coverLetterFillTask = prepared.task, prepared.rules
  }
  getElementRulesRequestUrl() {}
  canFillRegularAnswersIncrementally() {
    return this.fillRegularFields === BaseFiller.prototype.fillRegularFields
      && this.handleResumeUpload === BaseFiller.prototype.handleResumeUpload
      && !this.formatAnswer
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    let responseSnapshot;
    let streamTasks = new _autofillStreamTasks.AutofillStreamTasks;
    try {
      let requestUrl = this.getElementRulesRequestUrl();
      this.token || (this.token = await (0, _answer.getSiteToken)(requestUrl)),
        false !== options.updateTimeTrace && (this.timeTrace.requestStartTime = Date.now());
      let pendingContext = this.getFormAnswerContext?.(),
        context = pendingContext instanceof Promise ? await pendingContext : pendingContext,
        falconRunEpoch = this.captureFalconResponseRun(),
        response = await (0, _answer.getElementRules)(
          rules,
          this.getSiteName(),
          this.token,
          fromAgent,
          this.resumeInfo?.id,
          this.resumeInfo?.tailorId,
          requestUrl,
          {
            ...context && { context: context },
            onAnswer: (streamedAnswer, partialResponse) => {
              if (this.fillCancel.signal.aborted
                || "norm" !== streamedAnswer.group
                || this.fillRegularFields !== BaseFiller.prototype.fillRegularFields)
                return;
              let rule = rules[streamedAnswer.elementIndex];
              if (!rule || !(0, _coverLetter.withoutCoverLetterRules)([rule]).length) return;
              if (!this.streamRegularWindow) {
                this.streamedRegularOperations.set(rule, async() => {
                  (0, _cancellation.checkpoint)();
                  let regular = this.answer.regular,
                    hasDuplicateLabel = rules.some((otherRule, index) => index !== streamedAnswer.elementIndex
                      && (0, _fieldLabel.formatFieldLabelForDisplay)(otherRule.label) === (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label));
                  if (hasDuplicateLabel) {
                    let scopedUserData = (0, _answer.initUserData)({
                      data: {
                        ...partialResponse.data,
                        profile_data: responseSnapshot?.profileData ?? partialResponse.data.profile_data,
                        fill_data_list: responseSnapshot?.fillDataList?.filter(fillData => fillData.name !== streamedAnswer.question || fillData.elementIndex === streamedAnswer.elementIndex)
                          ?? [{ name: streamedAnswer.question, value: streamedAnswer.answer }]
                      }
                    });
                    regular = (this.formatAnswer?.(scopedUserData) ?? scopedUserData).regular
                  }
                  for (let operation of (0, _answer.getRegularOperations)([rule], regular, this.operationConfig))
                    await operation()
                });
                return
              }
              let userData = (0, _answer.initUserData)(partialResponse),
                regularAnswers = { ...userData.regular, [rule.label]: streamedAnswer.answer };
              for (let streamedOperation of (this.answer = userData,
                this.streamedRegularRules.add(rule),
                this.timeTrace.fillStartTime || (this.timeTrace.fillStartTime = Date.now()),
                (0, _answer.getRegularOperations)([rule], regularAnswers, this.operationConfig)))
                streamTasks.add(async() => {
                  await streamedOperation()
                })
            }
          }
        );
      return responseSnapshot = {
        ...response,
        fillDataList: response.fillDataList?.map(fillData => ({ ...fillData }))
      },
        await streamTasks.drain(),
        this.recordFalconResponse(response, falconRunEpoch),
        false === options.updateTimeTrace || this.timeTrace.fillStartTime || (this.timeTrace.fillStartTime = Date.now()),
        response.streamCompletion
          && !response.streamCompletion.success
          && console.warn("[BaseFiller] partial Autofill stream", {
            complete: response.streamCompletion.complete,
            errorCodes: response.streamCompletion.errors.map(streamError => streamError.code)
          }),
        this.formatAnswer?.(response) ?? response
    } catch (error) {
      if (await streamTasks.drain(),
        error instanceof _cancellation.CancelledError) throw error;
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      if ((0, _runtimeError.isExtensionContextInvalidatedError)(error))
        return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED),
          _http.CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED;
      console.error("Unknown error occurred:", error)
    }
    (0, _cancellation.checkpoint)()
  }
  async fetchFormAnswers(rules, fromAgent) {
    let answer;
    this.streamRegularWindow = this.canFillRegularAnswersIncrementally();
    try {
      answer = await this.requestFormAnswers(rules, fromAgent)
    } finally {
      this.streamRegularWindow = false
    }
    if ("string" == typeof answer) return answer;
    answer && (this.answer = answer)
  }
  captureFalconResponseRun() {
    return this.falconResponseAccumulator.captureEpoch()
  }
  recordFalconResponse(response, runEpoch) {
    this.falconResponseAccumulator.record(response, runEpoch)
  }
  resetFalconResponseAccumulator() {
    this.falconResponseAccumulator.reset()
  }
  getFalconResponseAnswerForTracking() {
    return this.falconResponseAccumulator.current()
  }
  async handleResumeUpload() {}
  async fillRegularFields(rules, regularAnswersByRule) {
    let pendingRules = (0, _coverLetter.withoutCoverLetterRules)(rules).filter(rule => !this.streamedRegularRules.has(rule)),
      operations = [
        ...pendingRules.flatMap(rule => {
          let streamedOperation = this.streamedRegularOperations.get(rule);
          if (streamedOperation) return this.streamedRegularOperations.delete(rule),
            [streamedOperation];
          let ruleAnswers = regularAnswersByRule?.get(rule);
          return null === ruleAnswers
            ? []
            : (0, _answer.getRegularOperations)(
              [rule],
              ruleAnswers ?? this.answer.regular,
              this.operationConfig
            )
        })
      ];
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async fillEducationAndEmployment(_rules) {}
  async fillCoverLetterFields() {
    if (!this.coverLetterFillTask?.rules.length) return;
    (0, _cancellation.checkpoint)();
    let pendingCoverLetterRules = this.coverLetterFillTask.rules.filter(rule => !this.completedCoverLetterInputs.has(rule.$input));
    if (pendingCoverLetterRules.length)
      for (let coverLetterRule of (await (0, _coverLetter.fillPreparedCoverLetterTask)({
        task: this.coverLetterFillTask,
        coverLetterRules: pendingCoverLetterRules,
        coverLetter: this.coverLetter,
        answer: this.answer,
        updateMissedProgress: this.progressTracker.updateMissedProgress,
        operationConfig: this.operationConfig
      }),
        pendingCoverLetterRules))
        this.completedCoverLetterInputs.add(coverLetterRule.$input)
  }
  mergeComboQuestionAnswer(comboAnswer, comboRules) {
    this.answer = mergeComboQuestionAnswer2(this.answer, comboAnswer, comboRules)
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    return getNewComboQuestionRules2(existingRules, extractedRules)
  }
  async filterNewComboQuestionRules(newRules) {
    return newRules
  }
  async extractComboQuestionRules() {
    return await this.extractFormRules()
  }
  async waitForComboQuestionsToSettle() {
    await waitForComboQuestionsToSettle2(
      this.comboQuestionSettleDelayMs,
      this.comboQuestionQuietPeriodMs,
      this.comboQuestionSettleMaxWaitMs
    )
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    let allRules = [...rules];
    for (let round = 1; round <= this.comboQuestionMaxRounds; round++) {
      await this.waitForComboQuestionsToSettle();
      let extractedRules = await this.extractComboQuestionRules(),
        newRules = this.getNewComboQuestionRules(allRules, extractedRules),
        filteredRules = await this.filterNewComboQuestionRules(newRules),
        preparedRules = this.prepareCoverLetterRules(filteredRules);
      if (0 === newRules.length) break;
      if (allRules = [...allRules, ...newRules], 0 === preparedRules.length) {
        console.info(
          "[BaseFiller][Combo] skipped committed dynamic rules",
          { site: this.getSiteName(), round: round, skippedRuleCount: newRules.length }
        );
        break
      }
      for (let rule of (console.info(
        "[BaseFiller][Combo] discovered dynamic rules",
        { site: this.getSiteName(), round: round, newRuleCount: preparedRules.length }
      ),
        preparedRules))
        this.progressTracker.updateFieldRequiredStatus(rule);
      let comboAnswer = await this.requestFormAnswers(preparedRules, fromAgent, { updateTimeTrace: false });
      if ("string" == typeof comboAnswer) return comboAnswer;
      comboAnswer && this.mergeComboQuestionAnswer(comboAnswer, preparedRules),
        await this.fillRegularFields(preparedRules),
        await this.fillEducationAndEmployment(preparedRules),
        round === this.comboQuestionMaxRounds
          && this.comboQuestionMaxRounds > 1
          && console.warn("[BaseFiller][Combo] stopped at dynamic rule round limit", {
            site: this.getSiteName(),
            maxRounds: this.comboQuestionMaxRounds,
            totalRuleCount: allRules.length
          })
    }
    return allRules
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules)
  }
  async bindSubmitButtonTracking(rules) {
    await this.fillCoverLetterFields();
    let autofillSnapshot = cloneSnapshot(await this.getAutofillSnapshot(rules)),
      additionalAutofillData = cloneSnapshot(this.getAdditionalAutofillSnapshotData?.(rules) || {}),
      scopeKey = this.getSubmitTrackingScopeKey(),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus ?? []]);
    this.submitTrackingAbortController?.abort(),
      this.submitTrackingAbortController = new AbortController;
    let submitClickAbortController = null,
      trackSubmit = async signal => {
        let submitSnapshot;
        let currentScopeKey = this.getSubmitTrackingScopeKey();
        if (scopeKey && currentScopeKey && scopeKey !== currentScopeKey) {
          if (!this.canTrackSubmitWithoutAutofill(scopeKey, currentScopeKey)) return;
          autofillSnapshot = {},
            additionalAutofillData = {},
            reportingFields = []
        }
        let usedSnapshotFallback = false;
        try {
          submitSnapshot = await this.getSubmitSnapshot()
        } catch (error) {
          usedSnapshotFallback = true,
            submitSnapshot = cloneSnapshot(autofillSnapshot),
            console.warn(
              `[BaseFiller] Failed to capture ${this.getSiteName()} submit snapshot; using autofill baseline`,
              error
            )
        }
        let additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {},
          falconAnswerPairData = (0,
            _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(this.getFalconResponseAnswerForTracking()),
          extraData = {
            ...falconAnswerPairData ? { falcon: falconAnswerPairData } : {},
            ...this.getAutofillAnswerPairExtraTrackingData?.() || {},
            ...usedSnapshotFallback ? {
              submitTracking: { snapshotFallback: "autofill", reason: "submit_snapshot_error" }
            } : {}
          },
          autofillSnapshotCopy = cloneSnapshot(autofillSnapshot),
          additionalAutofillDataCopy = cloneSnapshot(additionalAutofillData),
          trackingData = {
            formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
            autofillSnapshot: autofillSnapshotCopy,
            submitSnapshot: submitSnapshot,
            additionalAutofillData: additionalAutofillDataCopy,
            additionalSubmitData: additionalSubmitData,
            fields: reportingFields,
            extraData: extraData,
            source: this.getSiteName()
          },
          normalizedTrackingData = this.normalizeAutofillAnswerPairTrackingData?.(trackingData) ?? trackingData;
        (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)(normalizedTrackingData),
          autofillSnapshot = cloneSnapshot(normalizedTrackingData.submitSnapshot),
          additionalAutofillData = cloneSnapshot(normalizedTrackingData.additionalSubmitData || {}),
          scopeKey = currentScopeKey || scopeKey,
          (0, _starRating.handleSubmitStarRating)(
            this.getSiteName(),
            normalizedTrackingData.autofillSnapshot,
            normalizedTrackingData.submitSnapshot,
            this.progressTracker.fieldStatus,
            this.getSubmitSuccessSelectors(),
            signal
          )
      },
      createSubmitClickSignal = () => (submitClickAbortController?.abort(),
        (submitClickAbortController = new AbortController).signal),
      logSubmitTrackingError = error => {
        console.error(`[BaseFiller] Failed to track ${this.getSiteName()} submit click`, error)
      },
      delegationRoot = this.getSubmitTrackingDelegationRoot?.(),
      resolveDelegatedSubmitButton = this.resolveDelegatedSubmitButton?.bind(this);
    if (delegationRoot && resolveDelegatedSubmitButton) {
      delegationRoot.addEventListener(
        "click",
        async event => {
          let target = event.target;
          if (!(target instanceof HTMLElement)) return;
          let delegatedSubmitButton = resolveDelegatedSubmitButton(target);
          if (delegatedSubmitButton)
            try {
              await (0, _submissionPromptPriority.withSubmissionRatingPriority)(
                this.getSiteName(),
                () => trackSubmit(createSubmitClickSignal())
              )
            } catch (error) {
              logSubmitTrackingError(error)
            }
        },
        { capture: true, signal: this.submitTrackingAbortController.signal }
      );
      return
    }
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
    submitButton
      && submitButton.addEventListener(
        "click",
        async() => {
          try {
            await (0, _submissionPromptPriority.withSubmissionRatingPriority)(
              this.getSiteName(),
              () => trackSubmit(createSubmitClickSignal())
            )
          } catch (error) {
            logSubmitTrackingError(error)
          }
        },
        { capture: true, signal: this.submitTrackingAbortController.signal }
      )
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit")]'
  }
  getSubmitTrackingScopeKey() {
    return null
  }
  canTrackSubmitWithoutAutofill(_previousScopeKey, _currentScopeKey) {
    return false
  }
  getSubmitSuccessSelectors() {
    return []
  }
  async finalizeFillForm(fillOutcome) {
    return await this.fillCoverLetterFields(),
      (0, _track.postStatus)(
        "filling",
        this.progressTracker.fieldStatus,
        this.timeTrace,
        undefined,
        fillOutcome
      ),
      window.top?.postMessage(
        _string.cleanObject({
          type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
          data: this.progressTracker.fieldStatus
        }),
        { targetOrigin: "*" }
      ),
      this.progressTracker.generateFinalProgress()
  }
}
