import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { sendToBackground } from "../../platform/messaging";
import { ensureArray, findValueInRecord, getSiteToken, getElementRules, HTTPError, ResumeMissingCodeError, NO_RESUME_FOUND_ERROR, getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { checkpoint, CancelledError, updateCurrentField, withSkip, SkippedError } from "../../fill/methods/cancellation";
import { filterRulesByLabel } from "../../fill/methods/rules";
import { sendHttpStatusMessage, postStatus, bindSubmitButton } from "../../fill/methods/track";
import { buildFalconAutofillAnswerPairData } from "../autofill-answer-pair-tracking";
import { BaseFiller, waitForComboQuestionsToSettle, getNewComboQuestionRules, mergeComboQuestionAnswer } from "../base-filler";
import { createEducationTraceRunId } from "../education-item-trace";
import { getWorkdayCountryFillValue, formatAnswer } from "./answer";
import { buildWorkdayEducationRuntimeValidationTrackingData, getWorkdayEducationRuntimeValidationLogEntries, buildWorkdayEducationRuntimeValidationRetryRecord, resolveWorkdayEducationRecordsInParallel, buildWorkdayEducationResolveTrackingData, getUnresolvedWorkdayEducationRuntimeValidationLogEntries } from "./education-operation";
import { cloneWorkdayEducationRecords, runDeferredWorkdayEducationResolve } from "./education-resolve-scheduler";
import { fillMyWorkdayTextField, workdaySkillsWritable, fillMyWorkdayCheckBoxesField, fillMyWorkdaySearchRule, fillMyWorkdayListboxRule, fillMyWorkdayDateField, prepareMyWorkdayQuestionnaireListboxRule, unbindMyWorkdaySubmitTracking, waitPageClean, fillCountry, preclickAddButtons, blurPage, clearWorkdaySearchSelection, uploadResume, hasWorkdayResumeUploadInput, expandForm, fillSkills, bindMyWorkdaySubmitTracking, hasCommittedWorkdaySourceSearchValue, getWorkdaySourceSearchProgressRoot } from "./operations";
import { syncMyWorkdaySectionResult } from "./section-results";
import { mayAskAboutWorkAuthorization, getWorkdayJobCountry, getWorkdayJobPostingEndpoint } from "./job-country";
import { prepareWorkdayWebsiteField } from "./website-operation";
import { primeMyWorkdayPageSnapshot, answerFormatting, comboQuestions, placeholders } from "./rules-contract";
import { buildQuestionnaireBatchTasks } from "./questionnaire-batch";
import { hasCommittedWorkdayDateValue, hasCommittedWorkdaySelfIdentifyValue } from "./manual-progress";
import { hasCommittedWorkdayBooleanValue } from "./boolean-checkbox";
import { isQuestionnaireListbox, getWorkdayQuestionnaireSchema } from "./questionnaire-commit";
import { isWorkdaySkillsFieldLabel, getRules, getFormSnapshot, getWorkdayRegularRules, findWorkdayCountryProgressLabels, getSubmitButtonText, getEduRules, getExpRules, getWorkdayEducationApiBase, findWorkdaySkillsProgressLabel, findFilledMyExperienceProgressLabels, findFilledWorkdayDisabilityLanguageProgressLabels, findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels, findFilledWorkdaySelfIdentifyCheckboxProgressLabels } from "./rules";
import { sendRuntimeValidationDeviationEvent } from "../runtime-validation-tracking";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { captureMyWorkdayFillStep } from "../../core/pagenation";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { useUrlStore } from "../../store/url";
import { normalizeFieldLabel } from "../../utils/field-label";
import { isWorkdayNoFormFieldsError } from "./form-loss";
import { shouldReportWorkdayPreferredNameField } from "./reporting";
import { SITE_NAME } from "../../constants/sites/myworkday";
const shouldReportFieldLabel = label => !isWorkdaySkillsFieldLabel(label) && shouldReportWorkdayPreferredNameField(label);
function summarizeRules(rules) {
  return {
    count: rules.length,
    labels: rules.map(rule => ({
      label: rule.label,
      type: rule.type,
      required: !!rule.required
    }))
  };
}
function summarizeAnswer(answer) {
  return {
    regularKeys: Object.keys(answer?.regular ?? {}),
    educationCount: answer?.education?.length ?? 0,
    workExperienceCount: answer?.workExperience?.length ?? 0,
    skillsCount: answer?.skills?.length ?? 0,
    hasResume: !!answer?.resume,
    fillDataListCount: answer?.fillDataList?.length ?? 0
  };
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
  };
}
function summarizeError(error) {
  return {
    name: error instanceof Error ? error.name : typeof error,
    message: error instanceof Error ? error.message : String(error)
  };
}
function getCurrentHref() {
  return typeof window !== "undefined" && window.location ? window.location.href : "";
}
function logAutofillDebug(eventName, details = {}) {
  console.info(`[MyWorkday][autofill-debug] ${eventName} ${JSON.stringify(details)}`);
}
function resolveCountryFillValue(...countryCandidates) {
  for (const candidate of countryCandidates) {
    const fillValue = getWorkdayCountryFillValue(candidate);
    if (fillValue) return fillValue;
  }
  return null;
}
function normalizeSnapshotLabel(label) {
  return label.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findSnapshotValue(snapshot, label) {
  if (Object.prototype.hasOwnProperty.call(snapshot, label)) return {
    found: true,
    value: snapshot[label]
  };
  const normalizedLabel = normalizeSnapshotLabel(label);
  for (const [key, value] of Object.entries(snapshot)) if (normalizeSnapshotLabel(key) === normalizedLabel) return {
    found: true,
    value
  };
  return {
    found: false,
    value: undefined
  };
}
async function resolveAutofillOperation(operation) {
  try {
    return await sendToBackground({
      name: "resolveAutofillOperation",
      body: {
        operation,
        source: "myworkday"
      }
    });
  } catch (error) {
    console.warn("[MyWorkday] resolveAutofillOperation failed:", error);
    return null;
  }
}
export class MyWorkDay extends BaseFiller {
  declare autofillCountry: any;
  declare autofillInfoState: any;
  declare countryFilled: any;
  declare disableUploadResume: any;
  declare educationTraceRunId: any;
  declare runtimeValidationRetryResults: any;
  declare submitTrackingBinding: any;
  constructor() {
    super();
    this.submitTrackingBinding = null;
    this.runtimeValidationRetryResults = [];
    this.hasComboQuestions = true;
    this.autofillInfoState = null;
    this.countryFilled = false;
    this.educationTraceRunId = null;
    primeMyWorkdayPageSnapshot();
  }
  captureSiteFillOwnership() {
    return captureMyWorkdayFillStep()?.isCurrent;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillMyWorkdayTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, value) => fillMyWorkdayTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => fillMyWorkdayCheckBoxesField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: fillMyWorkdaySearchRule,
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SEARCH]: {
        handler: fillMyWorkdaySearchRule,
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => fillMyWorkdayListboxRule(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillMyWorkdayDateField(rule.$input, value),
        options: {
          expectArray: false
        }
      }
    };
  }
  getSiteName() {
    return SITE_NAME;
  }
  getQuestionnaireOperations(rules, regularAnswers) {
    return buildQuestionnaireBatchTasks(rules, {
      isEligible: isQuestionnaireListbox,
      schema: getWorkdayQuestionnaireSchema,
      prepare: rule => prepareMyWorkdayQuestionnaireListboxRule(rule, ensureArray(findValueInRecord(rule.label, regularAnswers))),
      run: async (rule, preparedListbox) => {
        if (!preparedListbox) {
          await this.operationConfig[rule.type]?.(rule, regularAnswers);
          return;
        }
        const operationHandler = this.createOperationHandler(async (listboxRule, listboxValue) => (await preparedListbox.verify(listboxValue)) || (await fillMyWorkdayListboxRule(listboxRule, listboxValue)), {
          expectArray: true
        });
        await operationHandler(rule, regularAnswers);
      },
      markSkipped: rule => this.progressTracker.updateMissedProgress(rule.label),
      dispose: preparedListbox => preparedListbox.dispose()
    });
  }
  async extractFormRules() {
    return getRules();
  }
  async runPreFillForm() {
    this.submitTrackingBinding = unbindMyWorkdaySubmitTracking(this.submitTrackingBinding);
    this.runtimeValidationRetryResults = [];
    this.autofillInfoState = null;
    this.autofillCountry = undefined;
    this.countryFilled = false;
    this.educationTraceRunId = null;
    this.taskQueue.add(waitPageClean);
    await Promise.all([this.taskQueue.run(), useAutofillInfoStore.getState().fetchAutofillInfo()]);
    checkpoint();
    this.autofillInfoState = useAutofillInfoStore.getState();
    this.autofillCountry = this.autofillInfoState.country;
    const countryFillValue = resolveCountryFillValue(this.autofillCountry, this.autofillInfoState.autofillInfo?.location?.country);
    if (countryFillValue) {
      this.taskQueue.add(async () => {
        this.countryFilled = await fillCountry(countryFillValue);
      });
      await this.taskQueue.run();
    }
    this.taskQueue.add(async () => {
      await preclickAddButtons();
      await prepareWorkdayWebsiteField(document, this.autofillInfoState?.autofillInfo);
    });
    await this.taskQueue.run();
  }
  async getAutofillSnapshot() {
    const educationTraceRunId = this.ensureEducationTraceRunId();
    return getFormSnapshot({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId
    });
  }
  async getSubmitSnapshot() {
    return getFormSnapshot({
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    });
  }
  submitApplication() {}
  ensureEducationTraceRunId() {
    if (!this.educationTraceRunId) this.educationTraceRunId = createEducationTraceRunId();
    return this.educationTraceRunId;
  }
  buildRuntimeValidationTrackingData(autofillSnapshot, eduRules) {
    return buildWorkdayEducationRuntimeValidationTrackingData(this.answer.education ?? [], Array.isArray(autofillSnapshot.education) ? autofillSnapshot.education : [], eduRules, this.runtimeValidationRetryResults);
  }
  isRuntimeValidationRetryCandidate(logEntry) {
    return logEntry.fieldType === "degree" && (logEntry.status === "mismatched" || logEntry.status === "empty") && logEntry.attemptedCandidates.length > 0;
  }
  findEducationValidationRule(eduRules, logEntry) {
    const ruleGroup = eduRules[logEntry.index];
    const childRules = Array.isArray(ruleGroup?.children) ? ruleGroup.children : [];
    const validationLabels = answerFormatting.educationValidationRuleLabels(logEntry.fieldType);
    return childRules.find(childRule => {
      const normalizedLabel = String(childRule.label ?? "").trim().toLowerCase();
      return validationLabels.has(normalizedLabel);
    }) ?? null;
  }
  async requestFormAnswers(rules, fromAgent, options: Record<string, any> = {}) {
    try {
      const autofillInfoState = this.autofillInfoState ?? useAutofillInfoStore.getState();
      const country = this.autofillCountry ?? autofillInfoState.country;
      const requestHref = window.location?.href ?? "";
      const filteredRules = filterRulesByLabel(rules, answerFormatting.ignoredFillRuleLabels());
      const jobCountryPromise = filteredRules.some(rule => isQuestionnaireListbox(rule) || mayAskAboutWorkAuthorization(rule.label)) ? getWorkdayJobCountry(requestHref) : undefined;
      if (!this.token) this.token = await getSiteToken();
      const jobCountry = jobCountryPromise ? await jobCountryPromise : undefined;
      checkpoint();
      const isSameJobPosting = jobCountry && getWorkdayJobPostingEndpoint(requestHref) === getWorkdayJobPostingEndpoint(window.location?.href ?? "");
      if (options.updateTimeTrace !== false) this.timeTrace.requestStartTime = Date.now();
      logAutofillDebug("requestFormAnswers:start", {
        fromAgent,
        resumeId: this.resumeInfo?.id,
        tailorId: this.resumeInfo?.tailorId,
        tokenPresent: !!this.token,
        autofillCountry: country,
        rules: summarizeRules(rules)
      });
      const falconResponseRun = this.captureFalconResponseRun();
      const rawAnswer = await getElementRules(filteredRules, SITE_NAME, this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId, undefined, {
        context: isSameJobPosting ? jobCountry : undefined
      });
      checkpoint();
      this.recordFalconResponse(rawAnswer, falconResponseRun);
      const formattedAnswer = formatAnswer(rawAnswer, {
        autofillInfo: autofillInfoState.autofillInfo,
        country,
        rules
      });
      if (options.updateTimeTrace !== false) this.timeTrace.fillStartTime = Date.now();
      logAutofillDebug("requestFormAnswers:success", {
        answer: summarizeAnswer(formattedAnswer)
      });
      return formattedAnswer;
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      checkpoint();
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        console.warn("[MyWorkday][autofill-debug] requestFormAnswers:known-error", {
          message: error.message
        });
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("[MyWorkday][autofill-debug] requestFormAnswers:unknown-error", error);
    }
    checkpoint();
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    await waitForComboQuestionsToSettle(comboQuestions.settleDelayMs());
    checkpoint();
    const autofillSnapshot = await this.getAutofillSnapshot();
    checkpoint();
    this.markEmptyFilledFieldsFromSnapshot(autofillSnapshot, rules);
    const currentRules = await getRules();
    checkpoint();
    const newComboRules = this.prepareCoverLetterRules(getNewComboQuestionRules(rules, currentRules));
    const missedRetryRules = this.getMissedComboQuestionRetryRules(rules, currentRules);
    if (newComboRules.length === 0 && missedRetryRules.length === 0) return rules;
    for (const comboRule of newComboRules) this.progressTracker.updateFieldRequiredStatus(comboRule);
    if (newComboRules.length > 0) {
      const comboAnswer = await this.requestFormAnswers(newComboRules, fromAgent, {
        updateTimeTrace: false
      });
      checkpoint();
      if (typeof comboAnswer === "string") return comboAnswer;
      if (comboAnswer) this.answer = mergeComboQuestionAnswer(this.answer, comboAnswer, newComboRules);
    }
    const questionnaireOperations = this.getQuestionnaireOperations(getWorkdayRegularRules([...missedRetryRules, ...newComboRules]), this.answer.regular);
    for (const operation of questionnaireOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    this.taskQueue.add(blurPage);
    await this.taskQueue.run();
    return [...rules, ...newComboRules];
  }
  getMissedComboQuestionRetryRules(previousRules, currentRules) {
    const previousLabels = new Set(previousRules.map(rule => normalizeFieldLabel(rule?.label)));
    const missingLabels = new Set(this.progressTracker.fieldStatus.missingFields.map(label => normalizeFieldLabel(label)));
    const regularAnswers = this.answer?.regular && typeof this.answer.regular === "object" && !Array.isArray(this.answer.regular) ? this.answer.regular : {};
    const answeredLabels = new Set(Object.entries(regularAnswers).filter(([, answerValue]) => answerValue != null && answerValue !== "").map(([answerLabel]) => normalizeFieldLabel(answerLabel)));
    const retryRules = [];
    const seenLabels = new Set();
    for (const rule of currentRules) {
      const normalizedLabel = normalizeFieldLabel(rule?.label);
      if (!(!normalizedLabel || seenLabels.has(normalizedLabel)) && previousLabels.has(normalizedLabel) && missingLabels.has(normalizedLabel) && answeredLabels.has(normalizedLabel)) {
        seenLabels.add(normalizedLabel);
        retryRules.push(rule);
      }
    }
    return retryRules;
  }
  markEmptyFilledFieldsFromSnapshot(snapshot, rules = []) {
    const emptyValues = new Set(placeholders.emptySnapshotValues());
    const isEmptyValue = value => {
      if (value == null) return true;
      const normalizedValue = String(value).trim().toLowerCase();
      return emptyValues.has(normalizedValue);
    };
    for (const filledLabel of [...this.progressTracker.fieldStatus.filledFields]) {
      const matchingRules = rules.filter(rule => normalizeFieldLabel(rule.label) === normalizeFieldLabel(filledLabel));
      if (matchingRules.some(matchingRule => hasCommittedWorkdayBooleanValue(matchingRule) !== undefined)) {
        if (matchingRules.length !== 1 || hasCommittedWorkdayBooleanValue(matchingRules[0]) !== true) this.progressTracker.updateMissedProgress(filledLabel);
        continue;
      }
      const snapshotMatch = findSnapshotValue(snapshot, filledLabel);
      if (snapshotMatch.found) {
        if (isEmptyValue(snapshotMatch.value)) {
          console.warn(`[MyWorkday] field "${filledLabel}" marked filled but actual value is empty:`, snapshotMatch.value);
          this.progressTracker.updateMissedProgress(filledLabel);
        }
        continue;
      }
      const groupedEntries = snapshot.education || snapshot.employment;
      if (Array.isArray(groupedEntries)) for (const groupEntry of groupedEntries) {
        if (!groupEntry || typeof groupEntry !== "object") continue;
        const groupMatch = findSnapshotValue(groupEntry, filledLabel);
        if (groupMatch.found && isEmptyValue(groupMatch.value)) {
          console.warn(`[MyWorkday] grouped field "${filledLabel}" marked filled but actual value is empty:`, groupMatch.value);
          this.progressTracker.updateMissedProgress(filledLabel);
          break;
        }
      }
    }
  }
  syncCountryProgressFromSnapshot(snapshot) {
    const emptyValues = new Set(placeholders.emptySnapshotValues());
    const selectOneKey = placeholders.selectOneCompactKey();
    for (const countryLabel of findWorkdayCountryProgressLabels(this.progressTracker.fieldStatus)) {
      let {
        value: snapshotValue
      } = findSnapshotValue(snapshot, countryLabel);
      if (typeof snapshotValue === "string") try {
        snapshotValue = JSON.parse(snapshotValue);
      } catch {}
      const normalizedValue = typeof snapshotValue === "string" ? snapshotValue.replace(/\s+/g, " ").trim().toLowerCase() : "";
      const compactValue = normalizedValue.replace(/\s/g, "");
      const isSelectOnePlaceholder = selectOneKey && compactValue.length % selectOneKey.length == 0 && compactValue === selectOneKey.repeat(compactValue.length / selectOneKey.length);
      if (!normalizedValue || emptyValues.has(normalizedValue) || isSelectOnePlaceholder) this.progressTracker.updateMissedProgress(countryLabel);else this.progressTracker.updateFilledProgress(countryLabel);
    }
  }
  syncSectionResultsFromSnapshot(snapshot) {
    const sectionResults = this.progressTracker.fieldStatus.sectionResults ?? [];
    for (const sectionResult of sectionResults) {
      const sectionSnapshot = snapshot[sectionResult.type];
      const syncedResult = syncMyWorkdaySectionResult(sectionResult, sectionSnapshot);
      if (syncedResult !== sectionResult) {
        console.info("[MyWorkday] synced section progress details from DOM", {
          section: sectionResult.type,
          rowCount: syncedResult.rows.length
        });
        this.progressTracker.updateSectionResult(syncedResult);
      }
    }
  }
  async retryRuntimeValidationFailures({
    autofillSnapshot,
    eduRules
  }) {
    let runtimeValidationTrackingData = this.buildRuntimeValidationTrackingData(autofillSnapshot, eduRules);
    const retryCandidates = getWorkdayEducationRuntimeValidationLogEntries(runtimeValidationTrackingData).filter(logEntry => this.isRuntimeValidationRetryCandidate(logEntry));
    if (retryCandidates.length === 0) return {
      autofillSnapshot,
      runtimeValidationTrackingData
    };
    for (const retryCandidate of (this.runtimeValidationRetryResults = [], retryCandidates)) {
      const validationRule = this.findEducationValidationRule(eduRules, retryCandidate);
      if (!validationRule) continue;
      const ruleInput = validationRule.$input ?? null;
      if (validationRule.type === FIELD_TYPE.SEARCH || validationRule.type === FIELD_TYPE.MULTI_SELECT) await clearWorkdaySearchSelection(ruleInput);
      const retryRecord = buildWorkdayEducationRuntimeValidationRetryRecord({
        record: this.answer.education?.[retryCandidate.index] ?? {},
        ruleLabel: validationRule.label,
        attemptedCandidates: retryCandidate.attemptedCandidates
      });
      await this.operationConfig[validationRule.type]?.(validationRule, retryRecord, false);
      this.runtimeValidationRetryResults.push({
        index: retryCandidate.index,
        fieldType: retryCandidate.fieldType,
        initialStatus: retryCandidate.status,
        initialCommittedValue: retryCandidate.committedValue,
        retryCount: 1,
        resetApplied: false
      });
    }
    autofillSnapshot = getFormSnapshot({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    });
    runtimeValidationTrackingData = this.buildRuntimeValidationTrackingData(autofillSnapshot, eduRules);
    return {
      autofillSnapshot,
      runtimeValidationTrackingData
    };
  }
  async uploadResumeOnly() {
    this.progressTracker.setFieldsRequiredStatus([{
      label: "Resume/CV",
      required: true
    }]);
    this.timeTrace.fillStartTime ||= Date.now();
    let errorCode = null;
    return (this.taskQueue.add(async () => {
      try {
        const uploadStatus = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
        if (uploadStatus !== "uploaded") this.progressTracker.updateMissedProgress("Resume/CV");
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        this.progressTracker.updateMissedProgress("Resume/CV");
        if (error instanceof ResumeMissingCodeError || error instanceof Error && error.message === NO_RESUME_FOUND_ERROR) {
          errorCode = error instanceof ResumeMissingCodeError ? error.message : CUSTOM_ERROR_CODES.RESUME_MISSING_KEY;
          sendHttpStatusMessage(errorCode);
          return;
        }
        console.error("[MyWorkday] resume-only upload failed:", error);
      }
    }), await this.taskQueue.run(), checkpoint(), errorCode) ? errorCode : (postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace, shouldReportFieldLabel), this.progressTracker.generateFinalProgress());
  }
  clearProgressAfterFormUnavailable(stage, error) {
    const fieldStatus = this.progressTracker.fieldStatus;
    console.warn("[MyWorkday][autofill-debug] form-unavailable:clear-progress", {
      stage,
      href: getCurrentHref(),
      error: error instanceof Error ? error.message : String(error),
      fieldRequiredStatus: fieldStatus.fieldRequiredStatus.map(requiredStatus => ({
        label: requiredStatus.label,
        required: requiredStatus.required
      })),
      filledFields: fieldStatus.filledFields,
      missingFields: fieldStatus.missingFields,
      currentField: fieldStatus.currentField ?? null
    });
    this.progressTracker.clear();
    const finalProgress = this.progressTracker.generateFinalProgress();
    window.top?.postMessage({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: finalProgress
    }, {
      targetOrigin: "*"
    });
    return finalProgress;
  }
  async doFillForm(fromAgent = false) {
    let rules;
    let comboResult;
    logAutofillDebug("doFillForm:start", {
      href: getCurrentHref(),
      fromAgent,
      disableUploadResume: this.disableUploadResume
    });
    await this.initializeFillForm();
    checkpoint();
    try {
      rules = await this.extractAndPrepareFormRules();
    } catch (error) {
      checkpoint();
      if (isWorkdayNoFormFieldsError(error)) return this.clearProgressAfterFormUnavailable("extract-form-rules", error);
      throw error;
    }
    checkpoint();
    logAutofillDebug("extractFormRules:done", {
      rules: summarizeRules(rules)
    });
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (rules.length === 0) return !this.disableUploadResume && hasWorkdayResumeUploadInput() ? (logAutofillDebug("no-rules:upload-resume-only"), await this.uploadResumeOnly()) : (console.warn("[MyWorkday][autofill-debug] no-rules:no-resume-upload"), this.progressTracker.generateFinalProgress());
    this.taskQueue.add(blurPage);
    await this.taskQueue.run();
    const answerResult = await this.requestFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") {
      console.warn("[MyWorkday][autofill-debug] doFillForm:answer-error", {
        answerResult
      });
      return answerResult;
    }
    if (answerResult) this.answer = answerResult;
    logAutofillDebug("doFillForm:answer-ready", {
      answer: summarizeAnswer(this.answer)
    });
    if (!this.countryFilled) {
      const countryFillValue = resolveCountryFillValue(this.autofillCountry, this.answer.country, this.autofillInfoState?.autofillInfo?.location?.country);
      if (countryFillValue && (this.taskQueue.add(async () => {
        this.countryFilled = await fillCountry(countryFillValue);
      }), await this.taskQueue.run(), this.countryFilled)) {
        const previousRules = rules;
        rules = await this.extractAndPrepareFormRules();
        checkpoint();
        const serializeRuleSchema = ruleList => JSON.stringify(ruleList.map(({
          label,
          type,
          options
        }) => ({
          label,
          type,
          options
        })));
        const hasSchemaChanged = serializeRuleSchema(previousRules) !== serializeRuleSchema(rules);
        console.info("[MyWorkday][Country] refreshed-dependent-fields", {
          previousRuleCount: previousRules.length,
          currentRuleCount: rules.length,
          schemaChanged: hasSchemaChanged
        });
        this.progressTracker.setFieldsRequiredStatus(rules);
        if (hasSchemaChanged && rules.length > 0) {
          const refreshedAnswer = await this.requestFormAnswers(rules, fromAgent);
          if (typeof refreshedAnswer === "string") return refreshedAnswer;
          if (refreshedAnswer) this.answer = refreshedAnswer;
        }
      }
    }
    checkpoint();
    const submitButtonText = getSubmitButtonText();
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace, undefined, shouldReportFieldLabel);
    this.taskQueue.add(async () => {
      await expandForm(this.answer);
    });
    await this.taskQueue.run();
    const eduRules = await getEduRules();
    const expRules = await getExpRules();
    setSectionResultFocusRules("employment", expRules);
    setSectionResultFocusRules("education", eduRules);
    const educationApiBase = getWorkdayEducationApiBase();
    const employmentOperations = expRules.length > 0 ? getEmploymentOperations(expRules, this.answer.workExperience, this.operationConfig, undefined, {
      onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
      onSectionResultChanged: this.progressTracker.updateSectionResult
    }) : [];
    const educationRecords = this.answer.education ?? [];
    const shouldResolveEducation = !!(educationApiBase && eduRules.length > 0 && educationRecords.length > 0);
    const pendingEducationRecords = shouldResolveEducation ? cloneWorkdayEducationRecords(educationRecords) : educationRecords;
    if (shouldResolveEducation) logAutofillDebug("education-resolve:start", {
      educationRecords: pendingEducationRecords.length,
      educationRuleGroups: eduRules.length
    });
    await runDeferredWorkdayEducationResolve({
      fallbackValue: pendingEducationRecords,
      startResolve: async () => shouldResolveEducation && educationApiBase ? await resolveWorkdayEducationRecordsInParallel({
        apiBase: educationApiBase,
        rules: eduRules,
        records: pendingEducationRecords,
        resolveOperation: resolveAutofillOperation
      }) : pendingEducationRecords,
      fillIndependentFields: async () => {
        const regularRules = getWorkdayRegularRules(rules);
        const independentOperations = [...this.getQuestionnaireOperations(regularRules, this.answer.regular), ...employmentOperations];
        for (const operation of (logAutofillDebug("independent-operations:built", {
          regularRules: regularRules.length,
          expRules: expRules.length,
          operations: independentOperations.length,
          educationResolveStarted: shouldResolveEducation
        }), independentOperations)) this.taskQueue.add(operation);
        await this.taskQueue.run();
        logAutofillDebug("independent-operations:finished", {
          educationResolveStarted: shouldResolveEducation
        });
      },
      checkpoint,
      onResolveSettled: ({
        failed,
        elapsedMs,
        errorName
      }) => {
        if (shouldResolveEducation) logAutofillDebug("education-resolve:ready", {
          failed,
          elapsedMs,
          errorName
        });
      },
      fillEducation: async resolvedRecords => {
        this.answer.education = resolvedRecords;
        const educationOperations = eduRules.length > 0 ? getEducationOperations(eduRules, this.answer.education, this.operationConfig, undefined, {
          onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
          onSectionResultChanged: this.progressTracker.updateSectionResult
        }) : [];
        for (const operation of educationOperations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        logAutofillDebug("education-operations:finished", {
          eduRules: eduRules.length,
          operations: educationOperations.length
        });
      }
    });
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      logAutofillDebug("resume-upload:start", {
        resumeInfo: summarizeResumeInfo(this.resumeInfo),
        hasUploadInput: hasWorkdayResumeUploadInput()
      });
      try {
        const uploadStatus = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
        if (uploadStatus === "not-applicable") {
          logAutofillDebug("resume-upload:not-applicable", {
            reason: "no-upload-input"
          });
          return;
        }
        if (uploadStatus !== "uploaded") {
          this.progressTracker.updateMissedProgress("Resume/CV");
          console.warn("[MyWorkday][autofill-debug] resume-upload:unconfirmed");
          return;
        }
        logAutofillDebug("resume-upload:success", {
          resumeInfo: summarizeResumeInfo(this.resumeInfo)
        });
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        this.progressTracker.updateMissedProgress("Resume/CV");
        console.warn("[MyWorkday][autofill-debug] resume-upload:failed", {
          resumeInfo: summarizeResumeInfo(this.resumeInfo),
          hasUploadInput: hasWorkdayResumeUploadInput(),
          error: summarizeError(error)
        });
        if (error instanceof ResumeMissingCodeError || error instanceof Error && error.message === NO_RESUME_FOUND_ERROR) sendHttpStatusMessage(error instanceof ResumeMissingCodeError ? error.message : CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
      }
    });
    this.taskQueue.add(async () => {
      if (!this.answer.skills?.length) return;
      const hasSkillsSearchInput = !!document.querySelector('[data-automation-id="skillsSection"] input[placeholder="Search"], [data-automation-id="formField-skills"] input[placeholder="Search"], [id*="Skills-section"] input[placeholder="Search"]');
      if (!hasSkillsSearchInput) return;
      // TailorIT (2026-12-16, §64): left as the person's Advanced settings say (operations.ts workdaySkillsWritable).
      if (!workdaySkillsWritable()) {
        logAutofillDebug("skills:left-by-setting");
        return;
      }
      const skillsLabel = findWorkdaySkillsProgressLabel(this.progressTracker.fieldStatus);
      if (skillsLabel) updateCurrentField(skillsLabel);
      try {
        const skillsFilled = await withSkip(async () => fillSkills(this.answer.skills));
        if (skillsFilled && skillsLabel) this.progressTracker.updateFilledProgress(skillsLabel);
      } catch (error) {
        if (error instanceof SkippedError) {
          if (skillsLabel) this.progressTracker.updateMissedProgress(skillsLabel);
          return;
        }
        throw error;
      }
    });
    this.taskQueue.add(async () => {
      await blurPage();
    });
    await this.taskQueue.run();
    try {
      comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    } catch (error) {
      checkpoint();
      if (isWorkdayNoFormFieldsError(error)) return this.clearProgressAfterFormUnavailable("combo-question-rules", error);
      throw error;
    }
    checkpoint();
    if (typeof comboResult === "string") return comboResult;
    rules = comboResult;
    await this.fillCoverLetterFields();
    checkpoint();
    let autofillSnapshot = getFormSnapshot({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    });
    for (const myExperienceLabel of findFilledMyExperienceProgressLabels(this.progressTracker.fieldStatus, autofillSnapshot)) this.progressTracker.updateFilledProgress(myExperienceLabel);
    const educationResolveTrackingData = buildWorkdayEducationResolveTrackingData(this.answer.education ?? []);
    const retryResult = await this.retryRuntimeValidationFailures({
      autofillSnapshot,
      eduRules
    });
    checkpoint();
    autofillSnapshot = retryResult.autofillSnapshot;
    this.syncSectionResultsFromSnapshot(autofillSnapshot);
    const runtimeValidationTrackingData = retryResult.runtimeValidationTrackingData;
    sendRuntimeValidationDeviationEvent({
      formUrl: useUrlStore.getState().currentTabUrl,
      source: SITE_NAME,
      trackingData: runtimeValidationTrackingData
    });
    const falconAnswerPairData = buildFalconAutofillAnswerPairData(this.answer);
    const submitTrackingData = {
      ...(falconAnswerPairData ? {
        falcon: falconAnswerPairData
      } : {}),
      ...educationResolveTrackingData,
      ...runtimeValidationTrackingData
    };
    getWorkdayEducationRuntimeValidationLogEntries(runtimeValidationTrackingData).forEach(logEntry => {
      const logMessage = `[MyWorkday] ${logEntry.fieldLabel} validation ${logEntry.status}`;
      const logDetails = {
        index: logEntry.index,
        fieldType: logEntry.fieldType,
        committedValue: logEntry.committedValue,
        attemptedCandidates: logEntry.attemptedCandidates
      };
      if (logEntry.level === "info") console.info(logMessage, logDetails);else console.warn(logMessage, logDetails);
    });
    const unresolvedEntries = getUnresolvedWorkdayEducationRuntimeValidationLogEntries(runtimeValidationTrackingData).filter(unresolvedEntry => {
      const validationRule = this.findEducationValidationRule(eduRules, unresolvedEntry);
      return validationRule?.required !== false;
    });
    for (const disabilityLanguageLabel of (unresolvedEntries.length > 0 && (console.warn("[MyWorkday] Education runtime validation still has unresolved fields; marking Education as missed", unresolvedEntries.map(entry => ({
      index: entry.index,
      fieldType: entry.fieldType,
      status: entry.status,
      committedValue: entry.committedValue,
      attemptedCandidates: entry.attemptedCandidates
    }))), this.progressTracker.updateMissedProgress("Education")), this.markEmptyFilledFieldsFromSnapshot(autofillSnapshot, rules), this.syncCountryProgressFromSnapshot(autofillSnapshot), findFilledWorkdayDisabilityLanguageProgressLabels(this.progressTracker.fieldStatus))) this.progressTracker.updateFilledProgress(disabilityLanguageLabel);
    for (const unfilledSelfIdentifyLabel of findUnfilledWorkdaySelfIdentifyCheckboxProgressLabels(this.progressTracker.fieldStatus)) this.progressTracker.updateMissedProgress(unfilledSelfIdentifyLabel);
    for (const filledSelfIdentifyLabel of findFilledWorkdaySelfIdentifyCheckboxProgressLabels(this.progressTracker.fieldStatus)) this.progressTracker.updateFilledProgress(filledSelfIdentifyLabel);
    this.submitTrackingBinding = bindMyWorkdaySubmitTracking(autofillSnapshot, this.submitTrackingBinding, submitTrackingData, this.educationTraceRunId, snapshotAutofillReportingFields([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus]));
    this.watchManualFieldProgress(rules, {
      hasCommittedDateValue: hasCommittedWorkdayDateValue,
      hasCommittedCheckboxValue: hasCommittedWorkdaySelfIdentifyValue,
      hasCommittedValue: hasCommittedWorkdaySourceSearchValue,
      getCommittedValueRoot: getWorkdaySourceSearchProgressRoot
    });
    postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace, shouldReportFieldLabel);
    logAutofillDebug("doFillForm:final", {
      fieldStatus: this.progressTracker.fieldStatus,
      timeTrace: this.timeTrace
    });
    return this.progressTracker.generateFinalProgress();
  }
}
