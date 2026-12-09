import { sendToBackground } from "../../platform/messaging";
import { buildAutocompleteAnswerCandidates, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { fillInputTextField, fillCheckBoxesField, postCoverLetterStatus } from "../../fill/methods/dom";
import { createEducationTraceRunId } from "../education-item-trace";
import { formatAnswer } from "./answer";
import { shouldResolveEducationLabel, createEducationRecordResolutionTaskMap, applyPrefetchedEducationResolutionForLabel } from "./education-operation";
import { extractGreenhouseLocationControlConfig, buildGreenhouseLocationCandidates, buildGreenhouseLocationFillOptions, buildGreenhouseLocationOperation, getGreenhouseResolvedLocationValue } from "./location-operation";
import { buildGreenhouseResolveTrackingData, getGreenhouseResolvedEducationValue, getGreenhouseResolveOperationPayload } from "./resolve-tracking";
import { canFillGreenhouseFollowUp, getRules, getEduRule, getEducationRules, getEmploymentRule, getExperienceRules, getFormSnapshot, getEduAndEmploymentSnapshot } from "./rules";
import { locationField, answerRules, education, optionLists, reactSelect, timing, phone, isPlanBHost as isPlanBHostFromRulesContract, submit } from "./rules-contract";
import { alignGreenhouseEducationAnswerPairTrackingData } from "./snapshot-alignment";
import { getGreenhouseRuntimeValidationLogEntries, buildGreenhouseRuntimeValidationTrackingData } from "./validation-tracking";
import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { sendRuntimeValidationDeviationEvent } from "../runtime-validation-tracking";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { BaseFiller } from "../base-filler";
import { runGreenhouseCountryPrefill, fillGreenhouseGeographicCountry, partitionGreenhouseCountryRules, reconcileGreenhouseCountryProgress } from "./country";
import { getGreenhouseJobCountry } from "./job-country";
import { fillTextField, fillSelectField, fillAutocompleteField, getGreenhouseCoverLetterInput, isGreenhouseCoverLetterRequired, reinitializeEducationAndEmployment, fillConsentCheckbox, addEducationSection, addEmploymentSection, fillCurrentEmploymentCheckboxes, fillCountryFieldFirstOption, fillAcknowledgeCheckbox, fillNestedAcknowledgeCheckbox, uploadCoverLetter, isResumeRequired as isResumeRequiredFromOperations, uploadResume, dismissAllReactSelectMenus, clearGreenhouseAutocompleteField } from "./operations";
import { isGreenhouseConditionalRaceRule, findGreenhouseRaceContainer, excludeGreenhouseConditionalRaceRules } from "./race";
import { readGreenhouseResumeState, bindGreenhouseResumeProgress } from "./resume-progress";
import { reconcileGreenhouseRuntimeValidationProgress } from "./runtime-validation-progress";
import { hasGreenhouseCommittedSelectValue } from "./select-progress";
const getCityFallbackLabels = locationField.cityFallbackLabels;
const getLocationFieldLabels = locationField.fieldLabels;
const getDateTextFieldRegExp = answerRules.dateTextFieldRegExp;
const getDefaultLocationLabel = locationField.defaultLabel;
const getEducationRecordLabel = fieldType => education.recordLabels()[fieldType] ?? fieldType;
function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}
function normalizeLabel(label) {
  return String(label ?? "").trim().replace(/\*+$/, "").trim().toLowerCase().replace(/\s+/g, " ");
}
function getProfileGreenhouseLocation(answer) {
  return trimString(answer?.profileData?.greenhouseLocation ?? answer?.profile_data?.greenhouseLocation);
}
function firstNonEmptyString(value) {
  if (Array.isArray(value)) {
    for (const item of value) {
      const trimmed = trimString(item);
      if (trimmed) return trimmed;
    }
    return "";
  }
  return trimString(value);
}
function getLocationOriginalAnswer(answer, rule) {
  const profileLocationAnswer = getProfileLocationOriginalAnswer(answer);
  if (profileLocationAnswer.value) return profileLocationAnswer;
  const candidateLabels = [rule.label, ...getCityFallbackLabels()];
  const normalizedLabels = new Set(candidateLabels.map(label => normalizeLabel(label)).filter(Boolean));
  const regularAnswers = answer?.regular ?? {};
  for (const candidateLabel of candidateLabels) {
    if (!Object.prototype.hasOwnProperty.call(regularAnswers, candidateLabel)) continue;
    const answerValue = firstNonEmptyString(regularAnswers[candidateLabel]);
    if (answerValue) return {
      value: answerValue,
      source: `regular.${candidateLabel}`
    };
  }
  for (const [answerLabel, rawValue] of Object.entries(regularAnswers)) {
    if (!normalizedLabels.has(normalizeLabel(answerLabel))) continue;
    const matchedValue = firstNonEmptyString(rawValue);
    if (matchedValue) return {
      value: matchedValue,
      source: `regular.${answerLabel}`
    };
  }
  for (const fillData of answer?.fillDataList ?? []) {
    const fillDataName = fillData?.name;
    if (!normalizedLabels.has(normalizeLabel(fillDataName))) continue;
    const fillDataValue = firstNonEmptyString(fillData?.value);
    if (fillDataValue) return {
      value: fillDataValue,
      source: `fillDataList.${fillDataName}`
    };
  }
  return {
    value: "",
    source: ""
  };
}
function getPhoneCountryCodeAnswer(answer) {
  const answerKeys = new Set(optionLists.phoneCountryCodeAnswerKeys().map(key => normalizeLabel(key)));
  const regularAnswers = answer?.regular ?? {};
  for (const [answerLabel, rawValue] of Object.entries(regularAnswers)) {
    if (!answerKeys.has(normalizeLabel(answerLabel))) continue;
    const answerValue = firstNonEmptyString(rawValue);
    if (answerValue) return answerValue;
  }
  for (const fillData of answer?.fillDataList ?? []) {
    if (!answerKeys.has(normalizeLabel(fillData?.name))) continue;
    const fillDataValue = firstNonEmptyString(fillData?.value);
    if (fillDataValue) return fillDataValue;
  }
  return "";
}
function logLocation(message, details) {
  console.info(`[Greenhouse][Location] ${message}`, details);
}
function hasLocationApiKey(operation) {
  const apiKeyParam = operation?.search_request_schema?.params?.find?.(param => param?.name === "api_key");
  return !!trimString(apiKeyParam?.default_value);
}
function findLocationInput(element) {
  return element ? element.matches?.(locationField.input()) ? element : element.querySelector?.(locationField.input()) : null;
}
function getLocationFieldContainer(rule) {
  const ruleInput = rule.$input;
  const locationInput = findLocationInput(ruleInput);
  return locationInput ? locationInput.closest(reactSelect.containerLoose()) ?? ruleInput : ruleInput?.querySelector?.(reactSelect.control()) ? ruleInput : null;
}
function isLocationRule(rule) {
  if (rule.type !== FIELD_TYPE.SEARCH) return false;
  const normalizedLabel = normalizeLabel(rule.label);
  return !!getLocationFieldLabels().includes(normalizedLabel) || !!findLocationInput(rule.$input);
}
export class Greenhouse extends BaseFiller {
  declare cachedRules: any;
  declare currentRunCountryCommitted: any;
  declare disableUploadResume: any;
  declare educationResolvePrefetchTaskMapPromise: any;
  declare educationResolveTrackingRecords: any;
  declare educationTraceRunId: any;
  declare initialCoverLetterObserver: any;
  declare lastAdditionalAutofillData: any;
  declare lastAutofillSnapshot: any;
  declare lastEducationRules: any;
  declare locationRuntimeValidationContext: any;
  declare runtimeValidationRetryResults: any;
  declare runtimeValidationTrackingData: any;
  declare stopResumeProgress: any;
  constructor() {
    super();
    this.cachedRules = [];
    this.educationResolvePrefetchTaskMapPromise = null;
    this.educationResolveTrackingRecords = [];
    this.runtimeValidationTrackingData = {};
    this.lastAutofillSnapshot = {};
    this.lastAdditionalAutofillData = {};
    this.lastEducationRules = [];
    this.runtimeValidationRetryResults = [];
    this.educationTraceRunId = null;
    this.locationRuntimeValidationContext = null;
    this.initialCoverLetterObserver = null;
    this.currentRunCountryCommitted = false;
    this.formatAnswer = formatAnswer;
    this.scheduleInitialIframeCoverLetterCheck();
  }
  scheduleInitialIframeCoverLetterCheck() {
    if (typeof window === "undefined" || window.top === window.self) return;
    const runCoverLetterCheck = () => {
      this.checkCoverLetter();
    };
    const detectionDelays = timing.coverLetterDetectionDelaysMs();
    detectionDelays.forEach(delayMs => {
      window.setTimeout(runCoverLetterCheck, delayMs);
    });
    if (typeof MutationObserver !== "undefined") {
      this.initialCoverLetterObserver = new MutationObserver(runCoverLetterCheck);
      if (document.documentElement) this.initialCoverLetterObserver.observe(document.documentElement, {
        childList: true,
        subtree: true
      });
      window.setTimeout(() => {
        this.initialCoverLetterObserver?.disconnect();
        this.initialCoverLetterObserver = null;
      }, timing.coverLetterObserverTimeoutMs());
    }
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answers) => {
          if (!canFillGreenhouseFollowUp(rule)) return false;
          let input = rule.$input;
          if (input?.classList.contains(phone.itiSearchInputClass())) {
            const itiContainer = input.closest(phone.itiContainer());
            if (itiContainer) {
              const realInput = itiContainer.querySelector(phone.itiRealInput());
              if (realInput) input = realInput;
            }
          }
          const normalizedLabel = rule.label.toLowerCase().replace(/\s+/g, " ").trim();
          const isDateTextField = getDateTextFieldRegExp().test(normalizedLabel);
          return isDateTextField ? fillTextField(rule, answers, input) : fillInputTextField(input, answers);
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => fillSelectField(rule, Array.isArray(answer) ? answer[0] : answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SEARCH]: {
        handler: (rule, answer) => fillAutocompleteField(rule, buildAutocompleteAnswerCandidates(rule.label, answer)),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => fillCheckBoxesField(rule, answers, undefined, {
          requiredAsGroup: true
        }),
        options: {
          expectArray: true
        }
      }
    };
  }
  async checkCoverLetter() {
    const coverLetterInput = getGreenhouseCoverLetterInput();
    let coverLetterStatus = "";
    if (coverLetterInput) coverLetterStatus = isGreenhouseCoverLetterRequired(coverLetterInput) ? "required" : "optional";
    postCoverLetterStatus(coverLetterStatus);
  }
  getSiteName() {
    return "greenhouse";
  }
  getFormAnswerContext() {
    return getGreenhouseJobCountry(document);
  }
  async extractFormRules() {
    return await getRules();
  }
  async runPreFillForm() {
    this.stopResumeProgress?.();
    this.stopResumeProgress = undefined;
    this.currentRunCountryCommitted = false;
    const countryPrefillResult = await runGreenhouseCountryPrefill({
      preFillForm: async () => {
        this.taskQueue.add(reinitializeEducationAndEmployment);
        await this.taskQueue.run();
      },
      fetchAutofillInfo: () => useAutofillInfoStore.getState().fetchAutofillInfo(),
      fillCountry: country => fillGreenhouseGeographicCountry(country)
    });
    this.currentRunCountryCommitted = countryPrefillResult.committed;
  }
  async fillRegularFields(rules) {
    this.taskQueue.add(async () => {
      await fillConsentCheckbox();
    });
    await this.taskQueue.run();
    const getFirstValue = value => Array.isArray(value) ? value[0] : value;
    const normalizeValue = value => String(getFirstValue(value) ?? "").trim().toLowerCase();
    const fillDataList = this.answer.fillDataList ?? [];
    const greenhouseLocation = getProfileGreenhouseLocation(this.answer);
    const locationControlConfig = extractGreenhouseLocationControlConfig();
    const labelCounts = new Map();
    const selectLabels = new Set();
    for (const rule of rules) {
      labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1);
      if (rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.SEARCH) selectLabels.add(rule.label);
    }
    const duplicateSelectLabels = new Set();
    for (const [label, labelCount] of labelCounts) if (labelCount > 1 && selectLabels.has(label)) duplicateSelectLabels.add(label);
    const duplicateAnswersByLabel = new Map();
    for (const fillData of fillDataList) if (fillData?.name && duplicateSelectLabels.has(fillData.name)) {
      const answerValues = duplicateAnswersByLabel.get(fillData.name) ?? [];
      answerValues.push(fillData.value);
      duplicateAnswersByLabel.set(fillData.name, answerValues);
    }
    const tasks = [];
    for (const rule of rules) {
      const fillOperation = this.operationConfig[rule.type];
      if (fillOperation) {
        if (isGreenhouseConditionalRaceRule(rule)) {
          tasks.push(async () => {
            if (findGreenhouseRaceContainer()) {
              this.progressTracker.updateFieldRequiredStatus(rule);
              await fillOperation(rule, this.answer.regular);
            }
          });
          continue;
        }
        if (isLocationRule(rule)) {
          tasks.push(async () => {
            const locationContainer = getLocationFieldContainer(rule);
            if (greenhouseLocation) {
              const directCandidates = buildGreenhouseLocationCandidates(greenhouseLocation);
              logLocation("direct fill start", {
                label: rule.label,
                source: "profileData.greenhouseLocation",
                location: greenhouseLocation
              });
              const isDirectFilled = !!locationContainer && (await fillAutocompleteField({
                ...rule,
                $input: locationContainer
              }, directCandidates, buildGreenhouseLocationFillOptions(directCandidates)));
              logLocation("fill result", {
                label: rule.label,
                source: "profileData.greenhouseLocation",
                resolvedLocation: greenhouseLocation,
                filled: isDirectFilled
              });
              this.captureLocationRuntimeValidation({
                label: rule.label,
                sourceValue: greenhouseLocation,
                attemptedCandidates: directCandidates
              });
              if (isDirectFilled) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
              return;
            }
            const originalAnswer = getLocationOriginalAnswer(this.answer, rule);
            if (!originalAnswer.value) {
              logLocation("skip", {
                label: rule.label,
                reason: "empty profileData.greenhouseLocation and city"
              });
              this.progressTracker.updateMissedProgress(rule.label);
              return;
            }
            const locationOperation = buildGreenhouseLocationOperation({
              currentUrl: this.getCurrentPageUrl(),
              originalAnswer: originalAnswer.value,
              locationControlConfig
            });
            logLocation("resolve start", {
              label: rule.label,
              source: originalAnswer.source,
              originalAnswer: originalAnswer.value,
              searchUrl: locationOperation.search_request_schema.url,
              hasApiKey: hasLocationApiKey(locationOperation)
            });
            const resolveResponse = await this.resolveEducationOperation(locationOperation);
            const resolvedLocation = getGreenhouseResolvedLocationValue(resolveResponse);
            const resolvedCandidates = buildGreenhouseLocationCandidates(resolvedLocation);
            logLocation("resolve result", {
              label: rule.label,
              source: originalAnswer.source,
              action: resolveResponse?.result?.action,
              selectedValues: resolveResponse?.result?.selected_values ?? [],
              resolvedLocation
            });
            if (!resolvedLocation) {
              logLocation("fill result", {
                label: rule.label,
                source: originalAnswer.source,
                resolvedLocation,
                filled: false,
                reason: "empty resolved location"
              });
              this.captureLocationRuntimeValidation({
                label: rule.label,
                sourceValue: originalAnswer.value,
                resolveValue: resolvedLocation,
                attemptedCandidates: resolvedCandidates
              });
              this.progressTracker.updateMissedProgress(rule.label);
              return;
            }
            const isFilled = !!locationContainer && (await fillAutocompleteField({
              ...rule,
              $input: locationContainer
            }, resolvedCandidates, buildGreenhouseLocationFillOptions(resolvedCandidates)));
            logLocation("fill result", {
              label: rule.label,
              source: originalAnswer.source,
              resolvedLocation,
              filled: isFilled
            });
            this.captureLocationRuntimeValidation({
              label: rule.label,
              sourceValue: originalAnswer.value,
              resolveValue: resolvedLocation,
              attemptedCandidates: resolvedCandidates
            });
            if (isFilled) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
          });
          continue;
        }
        if (duplicateSelectLabels.has(rule.label) && (rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.SEARCH)) tasks.push(async () => {
          const pendingAnswers = duplicateAnswersByLabel.get(rule.label) ?? [];
          const matchIndex = pendingAnswers.findIndex(pendingAnswer => (rule.options ?? []).some(option => normalizeValue(option) === normalizeValue(pendingAnswer)));
          if (matchIndex >= 0) {
            const matchedAnswer = getFirstValue(pendingAnswers.splice(matchIndex, 1)[0]);
            let isFilled = false;
            if (isFilled = rule.type === FIELD_TYPE.SELECT ? await fillSelectField(rule, matchedAnswer) : await fillAutocompleteField(rule, buildAutocompleteAnswerCandidates(rule.label, matchedAnswer))) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
          } else await fillOperation(rule, this.answer.regular);
        });else tasks.push(async () => {
          await fillOperation(rule, this.answer.regular);
        });
      }
    }
    for (const task of tasks) this.taskQueue.add(task);
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(_formRules) {
    const isPlanBHost = typeof window !== "undefined" && isPlanBHostFromRulesContract(window.location?.hostname ?? "");
    await addEducationSection(this.answer.education.length);
    const educationRules = isPlanBHost ? await getEduRule(false, false) : getEducationRules();
    this.lastEducationRules = educationRules;
    setSectionResultFocusRules("education", educationRules);
    const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, (rule, record, recordIndex) => this.applyEducationResolvePrefetchForRule(rule.label, record, recordIndex), {
      onCompleted: () => {
        if (this.answer.education.length > 0) this.progressTracker.updateFilledProgress("Education");
      },
      onSkipped: () => {
        this.progressTracker.updateMissedProgress("Education");
      },
      onSectionResultChanged: this.progressTracker.updateSectionResult
    }, {
      fillReadyTransformedFieldsFirst: true
    });
    for (const educationOperation of educationOperations) this.taskQueue.add(educationOperation);
    await this.taskQueue.run();
    await addEmploymentSection(this.answer.workExperience.length);
    const employmentRules = isPlanBHost ? await getEmploymentRule(false, false) : getExperienceRules();
    setSectionResultFocusRules("employment", employmentRules);
    const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onCompleted: () => {
        if (this.answer.workExperience.length > 0) this.progressTracker.updateFilledProgress("Employment");
      },
      onSkipped: () => {
        this.progressTracker.updateMissedProgress("Employment");
      },
      onSectionResultChanged: this.progressTracker.updateSectionResult
    });
    for (const employmentOperation of employmentOperations) this.taskQueue.add(employmentOperation);
    await this.taskQueue.run();
    await fillCurrentEmploymentCheckboxes(this.answer.workExperience);
    this.taskQueue.add(async () => {
      await fillCountryFieldFirstOption(this.answer.country, getPhoneCountryCodeAnswer(this.answer));
    });
    await this.taskQueue.run();
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    this.taskQueue.add(async () => {
      await fillAcknowledgeCheckbox();
      await fillNestedAcknowledgeCheckbox();
    });
    await this.handleResumeUpload();
    if (this.coverLetter?.coverLetterId) this.taskQueue.add(async () => {
      await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return submit.buttonXp();
  }
  getSubmitSuccessSelectors() {
    return submit.successXpList();
  }
  async getAutofillSnapshot(rules) {
    const isPlanBHost = typeof window !== "undefined" && isPlanBHostFromRulesContract(window.location?.hostname ?? "");
    const snapshot = await getFormSnapshot(rules, isPlanBHost);
    this.lastAutofillSnapshot = snapshot;
    return snapshot;
  }
  async getSubmitSnapshot() {
    const isPlanBHost = typeof window !== "undefined" && isPlanBHostFromRulesContract(window.location?.hostname ?? "");
    return getFormSnapshot(this.cachedRules, isPlanBHost);
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    const traceRunId = this.ensureEducationTraceRunId();
    const additionalData = getEduAndEmploymentSnapshot({
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: traceRunId
    }) || {};
    this.lastAdditionalAutofillData = additionalData;
    this.refreshRuntimeValidationTrackingData();
    return additionalData;
  }
  getAdditionalSubmitSnapshotData() {
    return getEduAndEmploymentSnapshot({
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.educationTraceRunId ?? undefined
    }) || {};
  }
  getAutofillAnswerPairExtraTrackingData() {
    return {
      ...buildGreenhouseResolveTrackingData(this.educationResolveTrackingRecords),
      ...this.runtimeValidationTrackingData
    };
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return alignGreenhouseEducationAnswerPairTrackingData(trackingData);
  }
  async handleResumeUpload() {
    if (!readGreenhouseResumeState().present) return;
    const isResumeRequired = isResumeRequiredFromOperations();
    this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: isResumeRequired
    });
    if (this.disableUploadResume) {
      if (readGreenhouseResumeState().filled) this.progressTracker.updateFilledProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
    });
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    const {
      regularRules
    } = partitionGreenhouseCountryRules(rules);
    this.cachedRules = rules;
    this.progressTracker.setFieldsRequiredStatus(excludeGreenhouseConditionalRaceRules(rules));
    reconcileGreenhouseCountryProgress(rules, this.currentRunCountryCommitted, {
      updateFilledProgress: this.progressTracker.updateFilledProgress,
      updateMissedProgress: this.progressTracker.updateMissedProgress
    });
    const answerError = await this.fetchFormAnswers(regularRules, fromAgent);
    return typeof answerError === "string" ? answerError : (dismissAllReactSelectMenus(), this.educationResolvePrefetchTaskMapPromise = null, this.educationResolveTrackingRecords = [], this.runtimeValidationTrackingData = {}, this.runtimeValidationRetryResults = [], this.lastAutofillSnapshot = {}, this.lastAdditionalAutofillData = {}, this.lastEducationRules = [], this.educationTraceRunId = null, this.locationRuntimeValidationContext = null, this.startEducationResolvePrefetch(), await this.fillRegularFields(regularRules), await this.fillEducationAndEmployment(rules), await this.retryRuntimeValidationFailures(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), this.stopResumeProgress = bindGreenhouseResumeProgress(this.progressTracker), this.watchManualFieldProgress(rules, {
      hasCommittedValue: hasGreenhouseCommittedSelectValue
    }), await this.finalizeFillForm());
  }
  submitApplication() {
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNodeSafe(submitButtonSelector) as HTMLButtonElement;
    submitButton?.click();
  }
  getCurrentPageUrl() {
    return window.location.href;
  }
  async resolveEducationOperation(operation) {
    return await sendToBackground({
      name: "resolveAutofillOperation",
      body: {
        operation,
        source: "greenhouse"
      }
    });
  }
  async getEducationResolvePrefetchRules() {
    const isPlanBHost = typeof window !== "undefined" && isPlanBHostFromRulesContract(window.location?.hostname ?? "");
    const educationRule = isPlanBHost ? (await getEduRule(false, true))?.[0] : getEducationRules()?.[0];
    return (educationRule?.children ?? []).map(child => ({
      label: child.label
    })).filter(rule => shouldResolveEducationLabel(rule.label));
  }
  startEducationResolvePrefetch() {
    if (!this.educationResolvePrefetchTaskMapPromise && Array.isArray(this.answer?.education) && this.answer.education.length !== 0) this.educationResolvePrefetchTaskMapPromise = (async () => {
      try {
        const prefetchRules = await this.getEducationResolvePrefetchRules();
        if (prefetchRules.length === 0) return [];
        return createEducationRecordResolutionTaskMap({
          currentUrl: this.getCurrentPageUrl(),
          records: this.answer.education,
          rules: prefetchRules,
          resolveOperation: operation => this.resolveEducationOperation(operation)
        });
      } catch (error) {
        console.warn("[Greenhouse] Failed to prefetch education operations:", error);
        return [];
      }
    })();
  }
  async getEducationResolvePrefetchTaskMap() {
    if (!this.educationResolvePrefetchTaskMapPromise) this.startEducationResolvePrefetch();
    return (await this.educationResolvePrefetchTaskMapPromise) ?? [];
  }
  async applyEducationResolvePrefetchForRule(label, record, recordIndex) {
    if (!shouldResolveEducationLabel(label)) return record;
    const taskMap = await this.getEducationResolvePrefetchTaskMap();
    const resolutionTask = taskMap[recordIndex]?.[label];
    const resolution = resolutionTask ? await resolutionTask : null;
    this.captureEducationResolveTracking(label, recordIndex, resolution);
    return applyPrefetchedEducationResolutionForLabel({
      record,
      label,
      prefetchedResolution: Promise.resolve(resolution)
    });
  }
  captureEducationResolveTracking(label, recordIndex, resolution) {
    const normalizedLabel = String(label ?? "").trim().toLowerCase();
    if (normalizedLabel !== "school" && normalizedLabel !== "discipline") return;
    const trackingRecord = {
      ...(this.educationResolveTrackingRecords[recordIndex] ?? {})
    };
    if (normalizedLabel === "school") {
      trackingRecord.school = getGreenhouseResolvedEducationValue(resolution);
      trackingRecord.schoolPayload = getGreenhouseResolveOperationPayload(resolution);
    } else {
      trackingRecord.discipline = getGreenhouseResolvedEducationValue(resolution);
      trackingRecord.disciplinePayload = getGreenhouseResolveOperationPayload(resolution);
    }
    this.educationResolveTrackingRecords[recordIndex] = trackingRecord;
  }
  captureLocationRuntimeValidation(context) {
    this.locationRuntimeValidationContext = context;
  }
  async captureRuntimeValidationSnapshots(rules) {
    await this.getAutofillSnapshot(rules);
    this.getAdditionalAutofillSnapshotData(rules);
  }
  isRuntimeValidationRetryCandidate(entry) {
    return (entry.status === "mismatched" || entry.status === "empty") && entry.attemptedCandidates.length > 0;
  }
  findEducationValidationRule(entry) {
    if (typeof entry.index !== "number") return null;
    const educationRule = this.lastEducationRules[entry.index];
    const childRules = Array.isArray(educationRule?.children) ? educationRule.children : [];
    return childRules.find(childRule => {
      const childLabel = String(childRule.label ?? "").trim().toLowerCase();
      return childLabel === entry.fieldLabel.toLowerCase();
    }) ?? null;
  }
  findLocationValidationRule() {
    return this.cachedRules.find(rule => isLocationRule(rule)) ?? null;
  }
  async clearRuntimeValidationField(entry) {
    if (entry.fieldType === "location") {
      const locationRule = this.findLocationValidationRule();
      return clearGreenhouseAutocompleteField(locationRule ? getLocationFieldContainer(locationRule) : null);
    }
    const educationRule = this.findEducationValidationRule(entry);
    return clearGreenhouseAutocompleteField(educationRule?.$input ?? null);
  }
  async refillRuntimeValidationField(entry) {
    if (entry.fieldType === "location") {
      const locationRule = this.findLocationValidationRule();
      const locationContainer = locationRule ? getLocationFieldContainer(locationRule) : null;
      const candidates = this.locationRuntimeValidationContext?.attemptedCandidates ?? entry.attemptedCandidates;
      return !!locationRule && !!locationContainer && fillAutocompleteField({
        ...locationRule,
        $input: locationContainer
      }, candidates, buildGreenhouseLocationFillOptions(candidates));
    }
    const educationRule = this.findEducationValidationRule(entry);
    return !!educationRule && educationRule.type === FIELD_TYPE.SEARCH && fillAutocompleteField(educationRule, entry.attemptedCandidates, {
      allowPartialMatch: false
    });
  }
  getValidationStatusForRetryResult(retryResult) {
    const validation = this.runtimeValidationTrackingData?.validation;
    return retryResult.fieldType === "location" ? validation?.location?.status ?? "" : typeof retryResult.index !== "number" ? "" : validation?.education?.[retryResult.index]?.[retryResult.fieldType]?.status ?? "";
  }
  async retryRuntimeValidationFailures(rules) {
    await this.captureRuntimeValidationSnapshots(rules);
    const logEntries = getGreenhouseRuntimeValidationLogEntries(this.runtimeValidationTrackingData);
    const retryCandidates = logEntries.filter(entry => this.isRuntimeValidationRetryCandidate(entry));
    if (retryCandidates.length === 0) {
      reconcileGreenhouseRuntimeValidationProgress(this.progressTracker, logEntries);
      if (logEntries.some(logEntry => logEntry.fieldType === "school" && (logEntry.status === "fallback_matched" || logEntry.status === "retry_fallback_matched"))) {
        const educationDeviations = this.runtimeValidationTrackingData.validation.education.map(educationValidation => educationValidation?.school?.status === "fallback_matched" || educationValidation?.school?.status === "retry_fallback_matched" ? {
          school: educationValidation.school
        } : {});
        sendRuntimeValidationDeviationEvent({
          formUrl: this.getCurrentPageUrl(),
          source: this.getSiteName(),
          trackingData: {
            validation: {
              education: educationDeviations
            }
          }
        });
      }
      return;
    }
    for (const retryCandidate of (this.runtimeValidationRetryResults = [], retryCandidates)) {
      const clearApplied = await this.clearRuntimeValidationField(retryCandidate);
      const refillApplied = !!clearApplied && (await this.refillRuntimeValidationField(retryCandidate));
      this.runtimeValidationRetryResults.push({
        ...(typeof retryCandidate.index === "number" ? {
          index: retryCandidate.index
        } : {}),
        fieldType: retryCandidate.fieldType,
        initialStatus: retryCandidate.status,
        initialCommittedValue: retryCandidate.committedValue,
        retryCount: clearApplied ? 1 : 0,
        clearApplied,
        refillApplied,
        resetApplied: false,
        ...(clearApplied ? {} : {
          resetAttempted: true
        })
      });
    }
    for (const retryResult of (await this.captureRuntimeValidationSnapshots(rules), this.runtimeValidationRetryResults)) {
      const validationStatus = this.getValidationStatusForRetryResult(retryResult);
      if (validationStatus === "matched" || validationStatus === "retry_matched" || validationStatus === "fallback_matched" || validationStatus === "retry_fallback_matched" || retryResult.clearApplied === false) continue;
      retryResult.resetAttempted = true;
      const resetApplied = await this.clearRuntimeValidationField({
        ...(typeof retryResult.index === "number" ? {
          index: retryResult.index
        } : {}),
        fieldType: retryResult.fieldType,
        fieldLabel: retryResult.fieldType === "location" ? this.locationRuntimeValidationContext?.label ?? getDefaultLocationLabel() : getEducationRecordLabel(retryResult.fieldType),
        level: "warn",
        status: retryResult.initialStatus,
        committedValue: retryResult.initialCommittedValue,
        attemptedCandidates: []
      });
      retryResult.resetApplied = resetApplied;
    }
    await this.captureRuntimeValidationSnapshots(rules);
    reconcileGreenhouseRuntimeValidationProgress(this.progressTracker, getGreenhouseRuntimeValidationLogEntries(this.runtimeValidationTrackingData));
    sendRuntimeValidationDeviationEvent({
      formUrl: this.getCurrentPageUrl(),
      source: this.getSiteName(),
      trackingData: this.runtimeValidationTrackingData
    });
  }
  refreshRuntimeValidationTrackingData() {
    this.runtimeValidationTrackingData = buildGreenhouseRuntimeValidationTrackingData({
      educationRecords: this.answer.education ?? [],
      educationSnapshotRecords: Array.isArray(this.lastAdditionalAutofillData.education) ? this.lastAdditionalAutofillData.education : [],
      educationResolveRecords: this.educationResolveTrackingRecords,
      autofillSnapshot: this.lastAutofillSnapshot,
      location: this.locationRuntimeValidationContext,
      retryResults: this.runtimeValidationRetryResults
    });
    getGreenhouseRuntimeValidationLogEntries(this.runtimeValidationTrackingData).forEach(entry => {
      const message = `[Greenhouse] ${entry.fieldLabel} validation ${entry.status}`;
      const details = {
        ...(typeof entry.index === "number" ? {
          index: entry.index
        } : {}),
        fieldType: entry.fieldType,
        committedValue: entry.committedValue,
        attemptedCandidates: entry.attemptedCandidates
      };
      if (entry.level === "info") console.info(message, details);else console.warn(message, details);
    });
  }
  ensureEducationTraceRunId() {
    if (!this.educationTraceRunId) this.educationTraceRunId = createEducationTraceRunId();
    return this.educationTraceRunId;
  }
}
