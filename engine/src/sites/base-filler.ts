import { ProgressTracker, TaskQueue } from "../fill/shared/filler";
import { beginSiteRulesSession } from "../fill/shared/site-rules-session";
import { createOperationHandlerFactory, getSiteToken, getElementRules, initUserData, getRegularOperations, HTTPError, ResumeMissingCodeError } from "../fill/methods/answer";
import { checkpoint, createCancellation, CancelledError } from "../fill/methods/cancellation";
import { prepareCoverLetterFillTask, withoutCoverLetterRules, fillPreparedCoverLetterTask } from "../fill/methods/cover-letter";
import { postCoverLetterStatus } from "../fill/methods/dom";
import { bindManualFieldProgress } from "../fill/shared/manual-field-progress";
import { isExtensionContextInvalidatedError } from "../fill/methods/runtime-error";
import { sendHttpStatusMessage, postStatus } from "../fill/methods/track";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../constants/core-enums";
import { withSubmissionRatingPriority } from "../core/submission-prompt-priority";
import { KILLSWITCH_BLOCKED } from "../core/site-rules/resolve";
import { getFirstOrderedNodeSafe } from "../core/xpath";
import { CUSTOM_ERROR_CODES } from "../utils/http-status";
import { useUrlStore } from "../store/url";
import { snapshotAutofillReportingFields } from "../utils/autofill-field-reporting";
import { normalizeFieldLabel, formatFieldLabelForDisplay } from "../utils/field-label";
import { handleSubmitStarRating } from "../utils/star-rating";
import { cleanObject } from "../utils/string";
import { trackEvent } from "../utils/trace";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "./autofill-answer-pair-tracking";
import { inheritFalconResponseAnswerMarker } from "./falcon-answer-tracking";
import { FalconResponseAccumulator } from "./falcon-response-accumulator";
import { AutofillStreamTasks } from "../fill/methods/autofill-stream-tasks";
import { IDENTITY_ATTRIBUTES } from "../constants/sites/shared";
function logFillStart(getSiteName) {
  try {
    const startTime = Date.now();
    const visibilityState = typeof document !== "undefined" && document.visibilityState || "unavailable";
    console.info("[BaseFiller][Runtime] fill:start", {
      site: getSiteName(),
      visibilityState
    });
    return startTime;
  } catch {
    return;
  }
}
function logFillEnd(getSiteName, startTime, outcome) {
  try {
    const visibilityState = typeof document !== "undefined" && document.visibilityState || "unavailable";
    const elapsedMs = startTime === undefined ? 0 : Math.max(0, Date.now() - startTime);
    console.info("[BaseFiller][Runtime] fill:end", {
      site: getSiteName(),
      visibilityState,
      elapsedMs,
      outcome
    });
  } catch {}
}
function getElementIdentityKey(node) {
  if (!node || typeof node !== "object") return "";
  const element = node;
  for (const attributeName of IDENTITY_ATTRIBUTES) {
    const attributeValue = element.getAttribute?.(attributeName);
    if (typeof attributeValue === "string" && attributeValue.trim()) return `${attributeName}:${attributeValue.trim()}`;
  }
  return typeof element.id === "string" && element.id.trim() ? `id:${element.id.trim()}` : "";
}
export function getComboQuestionRuleKey(rule) {
  const normalizedLabel = normalizeFieldLabel(rule?.label);
  if (!normalizedLabel) return "";
  const inputKey = getElementIdentityKey(rule.$input);
  const labelKey = getElementIdentityKey(rule.$label);
  const fieldType = rule.type === FIELD_TYPE.COVER_LETTER ? FIELD_TYPE.TEXT : rule.type;
  return [normalizedLabel, fieldType, inputKey || labelKey].filter(Boolean).join("|");
}
function getNewComboQuestionRules2(existingRules, extractedRules) {
  const seenRuleKeys = new Set(existingRules.map(getComboQuestionRuleKey));
  const newRules = [];
  for (const rule of extractedRules) {
    const ruleKey = getComboQuestionRuleKey(rule);
    if (!(!ruleKey || seenRuleKeys.has(ruleKey))) {
      seenRuleKeys.add(ruleKey);
      newRules.push(rule);
    }
  }
  return newRules;
}
async function waitForComboQuestionsToSettle2(settleDelayMs, quietPeriodMs = 0, maxWaitMs = settleDelayMs) {
  const minWaitMs = Math.max(0, settleDelayMs);
  const quietMs = Math.max(0, quietPeriodMs);
  const deadlineMs = Math.max(minWaitMs, maxWaitMs);
  const observedRoot = typeof document !== "undefined" ? document.documentElement : null;
  if (minWaitMs > 0 && quietMs > 0 && deadlineMs > minWaitMs && observedRoot && typeof MutationObserver !== "undefined") await new Promise(resolve => {
    const startedAt = Date.now();
    let lastMutationAt = startedAt;
    let timer = null;
    const observer = new MutationObserver(() => {
      lastMutationAt = Date.now();
    });
    const finish = () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
      resolve();
    };
    const checkSettled = () => {
      const now = Date.now();
      const elapsedMs = now - startedAt;
      if (elapsedMs >= deadlineMs || elapsedMs >= minWaitMs && now - lastMutationAt >= quietMs) {
        finish();
        return;
      }
      const remainingDelayMs = Math.max(0, minWaitMs - elapsedMs);
      const remainingQuietMs = Math.max(0, quietMs - (now - lastMutationAt));
      const remainingMaxMs = Math.max(0, deadlineMs - elapsedMs);
      timer = setTimeout(checkSettled, Math.max(1, Math.min(remainingMaxMs, Math.max(remainingDelayMs, remainingQuietMs))));
    };
    observer.observe(observedRoot, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true
    });
    timer = setTimeout(checkSettled, minWaitMs);
  });else if (minWaitMs > 0) await new Promise(resolve => setTimeout(resolve, minWaitMs));
  checkpoint();
}
function buildRuleLabelSet(rules) {
  return rules ? new Set(rules.map(rule => normalizeFieldLabel(rule.label))) : null;
}
export function getAnswerRegular(answer, rules?) {
  const regular = answer?.regular && typeof answer.regular === "object" && !Array.isArray(answer.regular) ? answer.regular : {};
  const labelSet = buildRuleLabelSet(rules);
  return labelSet ? Object.fromEntries(Object.entries(regular).filter(([label]) => labelSet.has(normalizeFieldLabel(label)))) : regular;
}
function getAnswerFillDataList(answer, rules?) {
  const fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [];
  const labelSet = buildRuleLabelSet(rules);
  return labelSet ? fillDataList.filter(fillData => labelSet.has(normalizeFieldLabel(fillData?.name))) : fillDataList;
}
function cloneSnapshot(value) {
  if (value == null || typeof value !== "object") return value;
  if (typeof structuredClone === "function") try {
    return structuredClone(value);
  } catch {}
  return JSON.parse(JSON.stringify(value));
}
function mergeComboQuestionAnswer2(currentAnswer, comboAnswer, comboRules) {
  if (!currentAnswer) return comboRules ? inheritFalconResponseAnswerMarker({
    ...comboAnswer,
    regular: getAnswerRegular(comboAnswer, comboRules),
    fillDataList: getAnswerFillDataList(comboAnswer, comboRules)
  }, comboAnswer) : comboAnswer;
  const currentFillDataList = getAnswerFillDataList(currentAnswer);
  const comboFillDataList = getAnswerFillDataList(comboAnswer, comboRules);
  return inheritFalconResponseAnswerMarker({
    ...currentAnswer,
    regular: {
      ...getAnswerRegular(currentAnswer),
      ...getAnswerRegular(comboAnswer, comboRules)
    },
    ...(currentFillDataList.length || comboFillDataList.length ? {
      fillDataList: [...currentFillDataList, ...comboFillDataList]
    } : {})
  }, currentAnswer, comboAnswer);
}
export class BaseFiller {
  declare answer: any;
  declare cancel: any;
  captureSiteFillOwnership?(...args: any[]): any;
  declare comboQuestionMaxRounds: any;
  declare comboQuestionQuietPeriodMs: any;
  declare comboQuestionSettleDelayMs: any;
  declare comboQuestionSettleMaxWaitMs: any;
  declare completedCoverLetterInputs: any;
  declare coverLetter: any;
  declare coverLetterFillTask: any;
  declare createOperationHandler: any;
  declare currentJobId: any;
  extractFormRules?(...args: any[]): any;
  declare falconResponseAccumulator: any;
  declare fillCancel: any;
  formatAnswer?(...args: any[]): any;
  getAdditionalAutofillSnapshotData?(...args: any[]): any;
  getAdditionalSubmitSnapshotData?(...args: any[]): any;
  getAutofillAnswerPairExtraTrackingData?(...args: any[]): any;
  getAutofillSnapshot?(...args: any[]): any;
  getFieldHandlers?(...args: any[]): any;
  getFormAnswerContext?(...args: any[]): any;
  getSiteName?(...args: any[]): any;
  getSubmitSnapshot?(...args: any[]): any;
  getSubmitTrackingDelegationRoot?(...args: any[]): any;
  declare hasComboQuestions: any;
  normalizeAutofillAnswerPairTrackingData?(...args: any[]): any;
  declare operationConfig: any;
  declare progressTracker: any;
  resolveDelegatedSubmitButton?(...args: any[]): any;
  declare resumeInfo: any;
  runFillFormExecution?(...args: any[]): any;
  declare skip: any;
  declare stopManualFieldProgress: any;
  declare streamedRegularOperations: any;
  declare streamedRegularRules: any;
  declare streamRegularWindow: any;
  declare submitTrackingAbortController: any;
  declare taskQueue: any;
  declare timeTrace: any;
  declare token: any;
  watchManualFieldProgress(rules, options?) {
    this.stopManualFieldProgress?.();
    this.stopManualFieldProgress = bindManualFieldProgress(rules, this.progressTracker, options);
  }
  constructor() {
    this.coverLetterFillTask = null;
    this.completedCoverLetterInputs = new Set();
    this.hasComboQuestions = false;
    this.comboQuestionSettleDelayMs = 300;
    this.comboQuestionQuietPeriodMs = 0;
    this.comboQuestionSettleMaxWaitMs = 300;
    this.comboQuestionMaxRounds = 1;
    this.timeTrace = {
      rulesParseStartTime: 0,
      requestStartTime: 0,
      fillStartTime: 0
    };
    this.submitTrackingAbortController = null;
    this.falconResponseAccumulator = new FalconResponseAccumulator();
    this.streamedRegularRules = new WeakSet();
    this.streamedRegularOperations = new WeakMap();
    this.streamRegularWindow = false;
    this.progressTracker = new ProgressTracker();
    this.taskQueue = new TaskQueue();
    this.fillCancel = createCancellation(() => this.taskQueue.clear(), this.progressTracker.setCurrentField);
    this.cancel = this.fillCancel.cancel;
    this.skip = this.fillCancel.skip;
    this.createOperationHandler = createOperationHandlerFactory(this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
    this.operationConfig = this.buildOperationConfig();
  }
  buildOperationConfig() {
    const fieldHandlers = this.getFieldHandlers();
    const operationConfig = {};
    for (const [fieldType, fieldHandler] of Object.entries(fieldHandlers)) if (typeof fieldHandler === "function") operationConfig[fieldType] = this.createOperationHandler(fieldHandler, {
      expectArray: true
    });else if (fieldHandler && typeof fieldHandler === "object") operationConfig[fieldType] = this.createOperationHandler(fieldHandler.handler, fieldHandler.options || {
      expectArray: true
    });
    return operationConfig;
  }
  async checkCoverLetter(): Promise<any> {
    postCoverLetterStatus("");
  }
  async fillForm(fromAgent = false, signal?, shouldContinue?) {
    const executeFill = async () => {
      const ownsSiteFill = this.captureSiteFillOwnership?.();
      const isFillActive = ownsSiteFill ? () => ownsSiteFill() && shouldContinue?.() !== false : shouldContinue;
      const getSiteName = () => this.getSiteName();
      const fillStartTime = logFillStart(getSiteName);
      let outcome = "success";
      try {
        return await this.fillCancel.wrap(async () => {
          const siteRulesSession = await beginSiteRulesSession(this.getSiteName());
          return (checkpoint(), siteRulesSession.killswitchMode === "off") ? (trackEvent("autofill_killswitch_block", {
            site: this.getSiteName(),
            mode: "off",
            rule_version: siteRulesSession.trackingParams.rule_version
          }), KILLSWITCH_BLOCKED) : (this.coverLetterFillTask = null, this.completedCoverLetterInputs = new Set(), this.doFillForm(fromAgent));
        }, signal, isFillActive);
      } catch (error) {
        outcome = "error";
        throw error;
      } finally {
        logFillEnd(getSiteName, fillStartTime, outcome);
      }
    };
    return this.runFillFormExecution ? this.runFillFormExecution(executeFill) : executeFill();
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const abortReason = this.getPreExtractionAbortReason();
    if (abortReason) return abortReason;
    const extractedRules = await this.extractAndPrepareFormRules();
    if (extractedRules.length === 0) return this.hasUploadOnlyForm() ? (await this.handleResumeUpload(), await this.executeSiteSpecificSteps(extractedRules), await this.finalizeFillForm()) : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
    let rules = extractedRules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    await this.handleResumeUpload();
    await this.fillRegularFields(rules);
    await this.fillEducationAndEmployment(rules);
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? comboResult : (rules = comboResult, await this.executeSiteSpecificSteps(rules), await this.fillCoverLetterFields(), await this.finalizeFillForm());
  }
  async initializeFillForm() {
    this.stopManualFieldProgress?.();
    this.stopManualFieldProgress = undefined;
    this.resetFalconResponseAccumulator();
    this.streamedRegularRules = new WeakSet();
    this.streamedRegularOperations = new WeakMap();
    this.streamRegularWindow = false;
    this.timeTrace = {
      rulesParseStartTime: Date.now(),
      requestStartTime: 0,
      fillStartTime: 0
    };
    this.progressTracker.clear();
    this.taskQueue.clear();
    await this.runPreFillForm();
  }
  async runPreFillForm() {}
  getPreExtractionAbortReason() {
    return null;
  }
  hasUploadOnlyForm() {
    return false;
  }
  async extractAndPrepareFormRules() {
    return this.prepareCoverLetterRules(await this.extractFormRules());
  }
  prepareCoverLetterRules(rules) {
    const prepared = prepareCoverLetterFillTask({
      rules,
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId,
      task: this.coverLetterFillTask
    });
    this.coverLetterFillTask = prepared.task;
    return prepared.rules;
  }
  getElementRulesRequestUrl() {}
  canFillRegularAnswersIncrementally() {
    return this.fillRegularFields === BaseFiller.prototype.fillRegularFields && this.handleResumeUpload === BaseFiller.prototype.handleResumeUpload && !this.formatAnswer;
  }
  async requestFormAnswers(rules, fromAgent, options: Record<string, any> = {}) {
    let responseSnapshot;
    const streamTasks = new AutofillStreamTasks();
    try {
      const requestUrl = this.getElementRulesRequestUrl();
      if (!this.token) this.token = await getSiteToken(requestUrl);
      if (options.updateTimeTrace !== false) this.timeTrace.requestStartTime = Date.now();
      const pendingContext = this.getFormAnswerContext?.();
      const context = pendingContext instanceof Promise ? await pendingContext : pendingContext;
      const falconRunEpoch = this.captureFalconResponseRun();
      const response = await getElementRules(rules, this.getSiteName(), this.token, fromAgent, this.resumeInfo?.id, this.resumeInfo?.tailorId, requestUrl, {
        ...(context && {
          context
        }),
        onAnswer: (streamedAnswer, partialResponse) => {
          if (this.fillCancel.signal.aborted || streamedAnswer.group !== "norm" || this.fillRegularFields !== BaseFiller.prototype.fillRegularFields) return;
          const rule = rules[streamedAnswer.elementIndex];
          if (!rule || !withoutCoverLetterRules([rule]).length) return;
          if (!this.streamRegularWindow) {
            this.streamedRegularOperations.set(rule, async () => {
              checkpoint();
              let regular = this.answer.regular;
              const hasDuplicateLabel = rules.some((otherRule, index) => index !== streamedAnswer.elementIndex && formatFieldLabelForDisplay(otherRule.label) === formatFieldLabelForDisplay(rule.label));
              if (hasDuplicateLabel) {
                const scopedUserData = initUserData({
                  data: {
                    ...partialResponse.data,
                    profile_data: responseSnapshot?.profileData ?? partialResponse.data.profile_data,
                    fill_data_list: responseSnapshot?.fillDataList?.filter(fillData => fillData.name !== streamedAnswer.question || fillData.elementIndex === streamedAnswer.elementIndex) ?? [{
                      name: streamedAnswer.question,
                      value: streamedAnswer.answer
                    }]
                  }
                });
                regular = (this.formatAnswer?.(scopedUserData) ?? scopedUserData).regular;
              }
              for (const operation of getRegularOperations([rule], regular, this.operationConfig)) await operation();
            });
            return;
          }
          const userData = initUserData(partialResponse);
          const regularAnswers = {
            ...userData.regular,
            [rule.label]: streamedAnswer.answer
          };
          for (const streamedOperation of (this.answer = userData, this.streamedRegularRules.add(rule), this.timeTrace.fillStartTime || (this.timeTrace.fillStartTime = Date.now()), getRegularOperations([rule], regularAnswers, this.operationConfig))) streamTasks.add(async () => {
            await streamedOperation();
          });
        }
      });
      responseSnapshot = {
        ...response,
        fillDataList: response.fillDataList?.map(fillData => ({
          ...fillData
        }))
      };
      await streamTasks.drain();
      this.recordFalconResponse(response, falconRunEpoch);
      if (!(options.updateTimeTrace === false || this.timeTrace.fillStartTime)) this.timeTrace.fillStartTime = Date.now();
      if (response.streamCompletion && !response.streamCompletion.success) console.warn("[BaseFiller] partial Autofill stream", {
        complete: response.streamCompletion.complete,
        errorCodes: response.streamCompletion.errors.map(streamError => streamError.code)
      });
      return this.formatAnswer?.(response) ?? response;
    } catch (error) {
      await streamTasks.drain();
      if (error instanceof CancelledError) throw error;
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      if (isExtensionContextInvalidatedError(error)) {
        sendHttpStatusMessage(CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED);
        return CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED;
      }
      console.error("Unknown error occurred:", error);
    }
    checkpoint();
  }
  async fetchFormAnswers(rules, fromAgent) {
    let answer;
    this.streamRegularWindow = this.canFillRegularAnswersIncrementally();
    try {
      answer = await this.requestFormAnswers(rules, fromAgent);
    } finally {
      this.streamRegularWindow = false;
    }
    if (typeof answer === "string") return answer;
    if (answer) this.answer = answer;
  }
  captureFalconResponseRun() {
    return this.falconResponseAccumulator.captureEpoch();
  }
  recordFalconResponse(response, runEpoch) {
    this.falconResponseAccumulator.record(response, runEpoch);
  }
  resetFalconResponseAccumulator() {
    this.falconResponseAccumulator.reset();
  }
  getFalconResponseAnswerForTracking() {
    return this.falconResponseAccumulator.current();
  }
  async handleResumeUpload(): Promise<any> {}
  async fillRegularFields(rules, regularAnswersByRule?) {
    const pendingRules = withoutCoverLetterRules(rules).filter(rule => !this.streamedRegularRules.has(rule));
    const operations = [...pendingRules.flatMap(rule => {
      const streamedOperation = this.streamedRegularOperations.get(rule);
      if (streamedOperation) {
        this.streamedRegularOperations.delete(rule);
        return [streamedOperation];
      }
      const ruleAnswers = regularAnswersByRule?.get(rule);
      return ruleAnswers === null ? [] : getRegularOperations([rule], ruleAnswers ?? this.answer.regular, this.operationConfig);
    })];
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(_rules) {}
  async fillCoverLetterFields() {
    if (!this.coverLetterFillTask?.rules.length) return;
    checkpoint();
    const pendingCoverLetterRules = this.coverLetterFillTask.rules.filter(rule => !this.completedCoverLetterInputs.has(rule.$input));
    if (pendingCoverLetterRules.length) for (const coverLetterRule of (await fillPreparedCoverLetterTask({
      task: this.coverLetterFillTask,
      coverLetterRules: pendingCoverLetterRules,
      coverLetter: this.coverLetter,
      answer: this.answer,
      updateMissedProgress: this.progressTracker.updateMissedProgress,
      operationConfig: this.operationConfig
    }), pendingCoverLetterRules)) this.completedCoverLetterInputs.add(coverLetterRule.$input);
  }
  mergeComboQuestionAnswer(comboAnswer, comboRules) {
    this.answer = mergeComboQuestionAnswer2(this.answer, comboAnswer, comboRules);
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    return getNewComboQuestionRules2(existingRules, extractedRules);
  }
  async filterNewComboQuestionRules(newRules) {
    return newRules;
  }
  async extractComboQuestionRules() {
    return await this.extractFormRules();
  }
  async waitForComboQuestionsToSettle() {
    await waitForComboQuestionsToSettle2(this.comboQuestionSettleDelayMs, this.comboQuestionQuietPeriodMs, this.comboQuestionSettleMaxWaitMs);
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    let allRules = [...rules];
    for (let round = 1; round <= this.comboQuestionMaxRounds; round++) {
      await this.waitForComboQuestionsToSettle();
      const extractedRules = await this.extractComboQuestionRules();
      const newRules = this.getNewComboQuestionRules(allRules, extractedRules);
      const filteredRules = await this.filterNewComboQuestionRules(newRules);
      const preparedRules = this.prepareCoverLetterRules(filteredRules);
      if (newRules.length === 0) break;
      allRules = [...allRules, ...newRules];
      if (preparedRules.length === 0) {
        console.info("[BaseFiller][Combo] skipped committed dynamic rules", {
          site: this.getSiteName(),
          round,
          skippedRuleCount: newRules.length
        });
        break;
      }
      for (const rule of (console.info("[BaseFiller][Combo] discovered dynamic rules", {
        site: this.getSiteName(),
        round,
        newRuleCount: preparedRules.length
      }), preparedRules)) this.progressTracker.updateFieldRequiredStatus(rule);
      const comboAnswer = await this.requestFormAnswers(preparedRules, fromAgent, {
        updateTimeTrace: false
      });
      if (typeof comboAnswer === "string") return comboAnswer;
      if (comboAnswer) this.mergeComboQuestionAnswer(comboAnswer, preparedRules);
      await this.fillRegularFields(preparedRules);
      await this.fillEducationAndEmployment(preparedRules);
      if (round === this.comboQuestionMaxRounds && this.comboQuestionMaxRounds > 1) console.warn("[BaseFiller][Combo] stopped at dynamic rule round limit", {
        site: this.getSiteName(),
        maxRounds: this.comboQuestionMaxRounds,
        totalRuleCount: allRules.length
      });
    }
    return allRules;
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
  }
  async bindSubmitButtonTracking(rules) {
    await this.fillCoverLetterFields();
    let autofillSnapshot = cloneSnapshot(await this.getAutofillSnapshot(rules));
    let additionalAutofillData = cloneSnapshot(this.getAdditionalAutofillSnapshotData?.(rules) || {});
    let scopeKey = this.getSubmitTrackingScopeKey();
    let reportingFields = snapshotAutofillReportingFields([...rules, ...(this.progressTracker.fieldStatus.fieldRequiredStatus ?? [])]);
    this.submitTrackingAbortController?.abort();
    this.submitTrackingAbortController = new AbortController();
    let submitClickAbortController = null;
    const trackSubmit = async signal => {
      let submitSnapshot;
      const currentScopeKey = this.getSubmitTrackingScopeKey();
      if (scopeKey && currentScopeKey && scopeKey !== currentScopeKey) {
        if (!this.canTrackSubmitWithoutAutofill(scopeKey, currentScopeKey)) return;
        autofillSnapshot = {};
        additionalAutofillData = {};
        reportingFields = [];
      }
      let usedSnapshotFallback = false;
      try {
        submitSnapshot = await this.getSubmitSnapshot();
      } catch (error) {
        usedSnapshotFallback = true;
        submitSnapshot = cloneSnapshot(autofillSnapshot);
        console.warn(`[BaseFiller] Failed to capture ${this.getSiteName()} submit snapshot; using autofill baseline`, error);
      }
      const additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
      const falconAnswerPairData = buildFalconAutofillAnswerPairData(this.getFalconResponseAnswerForTracking());
      const extraData = {
        ...(falconAnswerPairData ? {
          falcon: falconAnswerPairData
        } : {}),
        ...(this.getAutofillAnswerPairExtraTrackingData?.() || {}),
        ...(usedSnapshotFallback ? {
          submitTracking: {
            snapshotFallback: "autofill",
            reason: "submit_snapshot_error"
          }
        } : {})
      };
      const autofillSnapshotCopy = cloneSnapshot(autofillSnapshot);
      const additionalAutofillDataCopy = cloneSnapshot(additionalAutofillData);
      const trackingData = {
        formUrl: useUrlStore.getState().currentTabUrl,
        autofillSnapshot: autofillSnapshotCopy,
        submitSnapshot,
        additionalAutofillData: additionalAutofillDataCopy,
        additionalSubmitData,
        fields: reportingFields,
        extraData,
        source: this.getSiteName()
      };
      const normalizedTrackingData = this.normalizeAutofillAnswerPairTrackingData?.(trackingData) ?? trackingData;
      sendAutofillAnswerPairEvent(normalizedTrackingData);
      autofillSnapshot = cloneSnapshot(normalizedTrackingData.submitSnapshot);
      additionalAutofillData = cloneSnapshot(normalizedTrackingData.additionalSubmitData || {});
      scopeKey = currentScopeKey || scopeKey;
      handleSubmitStarRating(this.getSiteName(), normalizedTrackingData.autofillSnapshot, normalizedTrackingData.submitSnapshot, this.progressTracker.fieldStatus, this.getSubmitSuccessSelectors(), signal);
    };
    const createSubmitClickSignal = () => {
      submitClickAbortController?.abort();
      return (submitClickAbortController = new AbortController()).signal;
    };
    const logSubmitTrackingError = error => {
      console.error(`[BaseFiller] Failed to track ${this.getSiteName()} submit click`, error);
    };
    const delegationRoot = this.getSubmitTrackingDelegationRoot?.();
    const resolveDelegatedSubmitButton = this.resolveDelegatedSubmitButton?.bind(this);
    if (delegationRoot && resolveDelegatedSubmitButton) {
      delegationRoot.addEventListener("click", async event => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const delegatedSubmitButton = resolveDelegatedSubmitButton(target);
        if (delegatedSubmitButton) try {
          await withSubmissionRatingPriority(this.getSiteName(), () => trackSubmit(createSubmitClickSignal()));
        } catch (error) {
          logSubmitTrackingError(error);
        }
      }, {
        capture: true,
        signal: this.submitTrackingAbortController.signal
      });
      return;
    }
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNodeSafe(submitButtonSelector);
    if (submitButton) submitButton.addEventListener("click", async () => {
      try {
        await withSubmissionRatingPriority(this.getSiteName(), () => trackSubmit(createSubmitClickSignal()));
      } catch (error) {
        logSubmitTrackingError(error);
      }
    }, {
      capture: true,
      signal: this.submitTrackingAbortController.signal
    });
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit")]';
  }
  getSubmitTrackingScopeKey() {
    return null;
  }
  canTrackSubmitWithoutAutofill(_previousScopeKey, _currentScopeKey) {
    return false;
  }
  getSubmitSuccessSelectors() {
    return [];
  }
  async finalizeFillForm(fillOutcome?) {
    await this.fillCoverLetterFields();
    postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace, undefined, fillOutcome);
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: this.progressTracker.fieldStatus
    }), {
      targetOrigin: "*"
    });
    return this.progressTracker.generateFinalProgress();
  }
}
export { getNewComboQuestionRules2 as getNewComboQuestionRules, waitForComboQuestionsToSettle2 as waitForComboQuestionsToSettle, mergeComboQuestionAnswer2 as mergeComboQuestionAnswer };
