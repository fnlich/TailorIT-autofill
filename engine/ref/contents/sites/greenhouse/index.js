var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Greenhouse", () => Greenhouse);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _educationItemTrace = require("~contents/sites/education-item-trace"),
  _answer2 = require("~contents/sites/greenhouse/answer"),
  _educationOperation = require("~contents/sites/greenhouse/education-operation"),
  _locationOperation = require("~contents/sites/greenhouse/location-operation"),
  _resolveTracking = require("~contents/sites/greenhouse/resolve-tracking"),
  _rules = require("~contents/sites/greenhouse/rules"),
  _rulesContract = require("~contents/sites/greenhouse/rules-contract"),
  _snapshotAlignment = require("~contents/sites/greenhouse/snapshot-alignment"),
  _validationTracking = require("~contents/sites/greenhouse/validation-tracking"),
  _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _runtimeValidationTracking = require("~contents/sites/runtime-validation-tracking"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _baseFiller = require("../base-filler"),
  _country = require("./country"),
  _jobCountry = require("./job-country"),
  _operations = require("./operations"),
  _race = require("./race"),
  _resumeProgress = require("./resume-progress"),
  _runtimeValidationProgress = require("./runtime-validation-progress"),
  _selectProgress = require("./select-progress");
let getCityFallbackLabels = _rulesContract.locationField.cityFallbackLabels,
  getLocationFieldLabels = _rulesContract.locationField.fieldLabels,
  getDateTextFieldRegExp = _rulesContract.answerRules.dateTextFieldRegExp,
  getDefaultLocationLabel = _rulesContract.locationField.defaultLabel,
  getEducationRecordLabel = fieldType => (0, _rulesContract.education).recordLabels()[fieldType] ?? fieldType;
function trimString(value) {
  return "string" == typeof value ? value.trim() : ""
}
function normalizeLabel(label) {
  return String(label ?? "").trim().replace(/\*+$/, "").trim().toLowerCase().replace(/\s+/g, " ")
}
function getProfileGreenhouseLocation(answer) {
  return trimString(answer?.profileData?.greenhouseLocation ?? answer?.profile_data?.greenhouseLocation)
}
function firstNonEmptyString(value) {
  if (Array.isArray(value)) {
    for (let item of value) {
      let trimmed = trimString(item);
      if (trimmed) return trimmed
    }
    return ""
  }
  return trimString(value)
}
function getLocationOriginalAnswer(answer, rule) {
  let profileLocationAnswer = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer);
  if (profileLocationAnswer.value) return profileLocationAnswer;
  let candidateLabels = [rule.label, ...getCityFallbackLabels()],
    normalizedLabels = new Set(candidateLabels.map(label => normalizeLabel(label)).filter(Boolean)),
    regularAnswers = answer?.regular ?? {};
  for (let candidateLabel of candidateLabels) {
    if (!Object.prototype.hasOwnProperty.call(regularAnswers, candidateLabel)) continue;
    let answerValue = firstNonEmptyString(regularAnswers[candidateLabel]);
    if (answerValue) return { value: answerValue, source: `regular.${candidateLabel}` }
  }
  for (let[answerLabel, rawValue]of Object.entries(regularAnswers)) {
    if (!normalizedLabels.has(normalizeLabel(answerLabel))) continue;
    let matchedValue = firstNonEmptyString(rawValue);
    if (matchedValue) return { value: matchedValue, source: `regular.${answerLabel}` }
  }
  for (let fillData of answer?.fillDataList ?? []) {
    let fillDataName = fillData?.name;
    if (!normalizedLabels.has(normalizeLabel(fillDataName))) continue;
    let fillDataValue = firstNonEmptyString(fillData?.value);
    if (fillDataValue) return { value: fillDataValue, source: `fillDataList.${fillDataName}` }
  }
  return { value: "", source: "" }
}
function getPhoneCountryCodeAnswer(answer) {
  let answerKeys = new Set((0, _rulesContract.optionLists).phoneCountryCodeAnswerKeys().map(key => normalizeLabel(key))),
    regularAnswers = answer?.regular ?? {};
  for (let[answerLabel, rawValue]of Object.entries(regularAnswers)) {
    if (!answerKeys.has(normalizeLabel(answerLabel))) continue;
    let answerValue = firstNonEmptyString(rawValue);
    if (answerValue) return answerValue
  }
  for (let fillData of answer?.fillDataList ?? []) {
    if (!answerKeys.has(normalizeLabel(fillData?.name))) continue;
    let fillDataValue = firstNonEmptyString(fillData?.value);
    if (fillDataValue) return fillDataValue
  }
  return ""
}
function logLocation(message, details) {
  console.info(`[Greenhouse][Location] ${message}`, details)
}
function hasLocationApiKey(operation) {
  let apiKeyParam = operation?.search_request_schema?.params?.find?.(param => param?.name === "api_key");
  return !!trimString(apiKeyParam?.default_value)
}
function findLocationInput(element) {
  return element
    ? element.matches?.(_rulesContract.locationField.input())
      ? element
      : element.querySelector?.(_rulesContract.locationField.input())
    : null
}
function getLocationFieldContainer(rule) {
  let ruleInput = rule.$input,
    locationInput = findLocationInput(ruleInput);
  return locationInput
    ? locationInput.closest((0, _rulesContract.reactSelect).containerLoose()) ?? ruleInput
    : ruleInput?.querySelector?.(_rulesContract.reactSelect.control()) ? ruleInput : null
}
function isLocationRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SEARCH) return false;
  let normalizedLabel = normalizeLabel(rule.label);
  return !!getLocationFieldLabels().includes(normalizedLabel) || !!findLocationInput(rule.$input)
}
class Greenhouse extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.cachedRules = [],
      this.educationResolvePrefetchTaskMapPromise = null,
      this.educationResolveTrackingRecords = [],
      this.runtimeValidationTrackingData = {},
      this.lastAutofillSnapshot = {},
      this.lastAdditionalAutofillData = {},
      this.lastEducationRules = [],
      this.runtimeValidationRetryResults = [],
      this.educationTraceRunId = null,
      this.locationRuntimeValidationContext = null,
      this.initialCoverLetterObserver = null,
      this.currentRunCountryCommitted = false,
      this.formatAnswer = _answer2.formatAnswer,
      this.scheduleInitialIframeCoverLetterCheck()
  }
  scheduleInitialIframeCoverLetterCheck() {
    if ("undefined" == typeof window || window.top === window.self) return;
    let runCoverLetterCheck = () => {
        this.checkCoverLetter()
      },
      detectionDelays = (0, _rulesContract.timing).coverLetterDetectionDelaysMs();
    detectionDelays.forEach(delayMs => {
      window.setTimeout(runCoverLetterCheck, delayMs)
    }),
      "undefined" != typeof MutationObserver
        && (this.initialCoverLetterObserver = new MutationObserver(runCoverLetterCheck),
          document.documentElement
            && this.initialCoverLetterObserver.observe(
              document.documentElement,
              { childList: true, subtree: true }
            ),
          window.setTimeout(
            () => {
              this.initialCoverLetterObserver?.disconnect(),
                this.initialCoverLetterObserver = null
            },
            (0, _rulesContract.timing).coverLetterObserverTimeoutMs()
          ))
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answers) => {
          if (!(0, _rules.canFillGreenhouseFollowUp)(rule)) return false;
          let input = rule.$input;
          if (input?.classList.contains(_rulesContract.phone.itiSearchInputClass())) {
            let itiContainer = input.closest((0, _rulesContract.phone).itiContainer());
            if (itiContainer) {
              let realInput = itiContainer.querySelector((0, _rulesContract.phone).itiRealInput());
              realInput && (input = realInput)
            }
          }
          let normalizedLabel = rule.label.toLowerCase().replace(/\s+/g, " ").trim(),
            isDateTextField = getDateTextFieldRegExp().test(normalizedLabel);
          return isDateTextField ? (0, _operations.fillTextField)(rule, answers, input) : (0, _dom.fillInputTextField)(input, answers)
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _operations.fillSelectField)(rule, Array.isArray(answer) ? answer[0] : answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SEARCH]: {
        handler: (rule, answer) => (0, _operations.fillAutocompleteField)(
          rule,
          (0, _answer.buildAutocompleteAnswerCandidates)(rule.label, answer)
        ),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => (0, _dom.fillCheckBoxesField)(rule, answers, undefined, { requiredAsGroup: true }),
        options: { expectArray: true }
      }
    }
  }
  async checkCoverLetter() {
    let coverLetterInput = (0, _operations.getGreenhouseCoverLetterInput)(),
      coverLetterStatus = "";
    coverLetterInput
      && (coverLetterStatus = (0, _operations.isGreenhouseCoverLetterRequired)(coverLetterInput) ? "required" : "optional"),
      (0, _dom.postCoverLetterStatus)(coverLetterStatus)
  }
  getSiteName() {
    return "greenhouse"
  }
  getFormAnswerContext() {
    return (0, _jobCountry.getGreenhouseJobCountry)(document)
  }
  async extractFormRules() {
    return await (0, _rules.getRules)()
  }
  async runPreFillForm() {
    this.stopResumeProgress?.(),
      this.stopResumeProgress = undefined,
      this.currentRunCountryCommitted = false;
    let countryPrefillResult = await (0, _country.runGreenhouseCountryPrefill)({
      preFillForm: async() => {
        this.taskQueue.add(_operations.reinitializeEducationAndEmployment),
          await this.taskQueue.run()
      },
      fetchAutofillInfo: () => (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      fillCountry: country => (0, _country.fillGreenhouseGeographicCountry)(country)
    });
    this.currentRunCountryCommitted = countryPrefillResult.committed
  }
  async fillRegularFields(rules) {
    this.taskQueue.add(async() => {
      await (0, _operations.fillConsentCheckbox)()
    }),
      await this.taskQueue.run();
    let getFirstValue = value => Array.isArray(value) ? value[0] : value,
      normalizeValue = value => String(getFirstValue(value) ?? "").trim().toLowerCase(),
      fillDataList = this.answer.fillDataList ?? [],
      greenhouseLocation = getProfileGreenhouseLocation(this.answer),
      locationControlConfig = (0, _locationOperation.extractGreenhouseLocationControlConfig)(),
      labelCounts = new Map,
      selectLabels = new Set;
    for (let rule of rules)
      labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1),
        (rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.SEARCH) && selectLabels.add(rule.label);
    let duplicateSelectLabels = new Set;
    for (let[label, labelCount]of labelCounts)
      labelCount > 1 && selectLabels.has(label) && duplicateSelectLabels.add(label);
    let duplicateAnswersByLabel = new Map;
    for (let fillData of fillDataList)
      if (fillData?.name && duplicateSelectLabels.has(fillData.name)) {
        let answerValues = duplicateAnswersByLabel.get(fillData.name) ?? [];
        answerValues.push(fillData.value),
          duplicateAnswersByLabel.set(fillData.name, answerValues)
      }
    let tasks = [];
    for (let rule of rules) {
      let fillOperation = this.operationConfig[rule.type];
      if (fillOperation) {
        if ((0, _race.isGreenhouseConditionalRaceRule)(rule)) {
          tasks.push(async() => {
            (0, _race.findGreenhouseRaceContainer)()
              && (this.progressTracker.updateFieldRequiredStatus(rule),
                await fillOperation(rule, this.answer.regular))
          });
          continue
        }
        if (isLocationRule(rule)) {
          tasks.push(async() => {
            let locationContainer = getLocationFieldContainer(rule);
            if (greenhouseLocation) {
              let directCandidates = (0, _locationOperation.buildGreenhouseLocationCandidates)(greenhouseLocation);
              logLocation("direct fill start", {
                label: rule.label,
                source: "profileData.greenhouseLocation",
                location: greenhouseLocation
              });
              let isDirectFilled = !!locationContainer
                && await (0, _operations.fillAutocompleteField)(
                  { ...rule, $input: locationContainer },
                  directCandidates,
                  (0, _locationOperation.buildGreenhouseLocationFillOptions)(directCandidates)
                );
              logLocation("fill result", {
                label: rule.label,
                source: "profileData.greenhouseLocation",
                resolvedLocation: greenhouseLocation,
                filled: isDirectFilled
              }),
                this.captureLocationRuntimeValidation({
                  label: rule.label,
                  sourceValue: greenhouseLocation,
                  attemptedCandidates: directCandidates
                }),
                isDirectFilled
                  ? this.progressTracker.updateFilledProgress(rule.label)
                  : this.progressTracker.updateMissedProgress(rule.label);
              return
            }
            let originalAnswer = getLocationOriginalAnswer(this.answer, rule);
            if (!originalAnswer.value) {
              logLocation("skip", {
                label: rule.label,
                reason: "empty profileData.greenhouseLocation and city"
              }),
                this.progressTracker.updateMissedProgress(rule.label);
              return
            }
            let locationOperation = (0, _locationOperation.buildGreenhouseLocationOperation)({
              currentUrl: this.getCurrentPageUrl(),
              originalAnswer: originalAnswer.value,
              locationControlConfig: locationControlConfig
            });
            logLocation("resolve start", {
              label: rule.label,
              source: originalAnswer.source,
              originalAnswer: originalAnswer.value,
              searchUrl: locationOperation.search_request_schema.url,
              hasApiKey: hasLocationApiKey(locationOperation)
            });
            let resolveResponse = await this.resolveEducationOperation(locationOperation),
              resolvedLocation = (0, _locationOperation.getGreenhouseResolvedLocationValue)(resolveResponse),
              resolvedCandidates = (0, _locationOperation.buildGreenhouseLocationCandidates)(resolvedLocation);
            if (logLocation("resolve result", {
              label: rule.label,
              source: originalAnswer.source,
              action: resolveResponse?.result?.action,
              selectedValues: resolveResponse?.result?.selected_values ?? [],
              resolvedLocation: resolvedLocation
            }),
              !resolvedLocation) {
              logLocation("fill result", {
                label: rule.label,
                source: originalAnswer.source,
                resolvedLocation: resolvedLocation,
                filled: false,
                reason: "empty resolved location"
              }),
                this.captureLocationRuntimeValidation({
                  label: rule.label,
                  sourceValue: originalAnswer.value,
                  resolveValue: resolvedLocation,
                  attemptedCandidates: resolvedCandidates
                }),
                this.progressTracker.updateMissedProgress(rule.label);
              return
            }
            let isFilled = !!locationContainer
              && await (0, _operations.fillAutocompleteField)(
                { ...rule, $input: locationContainer },
                resolvedCandidates,
                (0, _locationOperation.buildGreenhouseLocationFillOptions)(resolvedCandidates)
              );
            logLocation("fill result", {
              label: rule.label,
              source: originalAnswer.source,
              resolvedLocation: resolvedLocation,
              filled: isFilled
            }),
              this.captureLocationRuntimeValidation({
                label: rule.label,
                sourceValue: originalAnswer.value,
                resolveValue: resolvedLocation,
                attemptedCandidates: resolvedCandidates
              }),
              isFilled
                ? this.progressTracker.updateFilledProgress(rule.label)
                : this.progressTracker.updateMissedProgress(rule.label)
          });
          continue
        }
        duplicateSelectLabels.has(rule.label)
          && (rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.SEARCH)
          ? tasks.push(async() => {
            let pendingAnswers = duplicateAnswersByLabel.get(rule.label) ?? [],
              matchIndex = pendingAnswers.findIndex(pendingAnswer => (rule.options ?? []).some(option => normalizeValue(option) === normalizeValue(pendingAnswer)));
            if (matchIndex >= 0) {
              let matchedAnswer = getFirstValue(pendingAnswers.splice(matchIndex, 1)[0]),
                isFilled = false;
              (isFilled = rule.type === _enums.FIELD_TYPE.SELECT
                ? await (0, _operations.fillSelectField)(rule, matchedAnswer)
                : await (0, _operations.fillAutocompleteField)(
                  rule,
                  (0, _answer.buildAutocompleteAnswerCandidates)(rule.label, matchedAnswer)
                ))
                ? this.progressTracker.updateFilledProgress(rule.label)
                : this.progressTracker.updateMissedProgress(rule.label)
            } else await fillOperation(rule, this.answer.regular)
          })
          : tasks.push(async() => {
            await fillOperation(rule, this.answer.regular)
          })
      }
    }
    for (let task of tasks) this.taskQueue.add(task);
    await this.taskQueue.run()
  }
  async fillEducationAndEmployment(_formRules) {
    let isPlanBHost = "undefined" != typeof window && (0, _rulesContract.isPlanBHost)(window.location?.hostname ?? "");
    await (0, _operations.addEducationSection)(this.answer.education.length);
    let educationRules = isPlanBHost ? await (0, _rules.getEduRule)(false, false) : (0, _rules.getEducationRules)();
    this.lastEducationRules = educationRules,
      (0, _dom2.setSectionResultFocusRules)("education", educationRules);
    let educationOperations = (0, _answer.getEducationOperations)(
      educationRules,
      this.answer.education,
      this.operationConfig,
      (rule, record, recordIndex) => this.applyEducationResolvePrefetchForRule(rule.label, record, recordIndex),
      {
        onCompleted: () => {
          this.answer.education.length > 0 && this.progressTracker.updateFilledProgress("Education")
        },
        onSkipped: () => {
          this.progressTracker.updateMissedProgress("Education")
        },
        onSectionResultChanged: this.progressTracker.updateSectionResult
      },
      { fillReadyTransformedFieldsFirst: true }
    );
    for (let educationOperation of educationOperations) this.taskQueue.add(educationOperation);
    await this.taskQueue.run(),
      await (0, _operations.addEmploymentSection)(this.answer.workExperience.length);
    let employmentRules = isPlanBHost ? await (0, _rules.getEmploymentRule)(false, false) : (0, _rules.getExperienceRules)();
    (0, _dom2.setSectionResultFocusRules)("employment", employmentRules);
    let employmentOperations = (0, _answer.getEmploymentOperations)(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onCompleted: () => {
        this.answer.workExperience.length > 0 && this.progressTracker.updateFilledProgress("Employment")
      },
      onSkipped: () => {
        this.progressTracker.updateMissedProgress("Employment")
      },
      onSectionResultChanged: this.progressTracker.updateSectionResult
    });
    for (let employmentOperation of employmentOperations)
      this.taskQueue.add(employmentOperation);
    await this.taskQueue.run(),
      await (0, _operations.fillCurrentEmploymentCheckboxes)(this.answer.workExperience),
      this.taskQueue.add(async() => {
        await (0, _operations.fillCountryFieldFirstOption)(
          this.answer.country,
          getPhoneCountryCodeAnswer(this.answer)
        )
      }),
      await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules),
      this.taskQueue.add(async() => {
        await (0, _operations.fillAcknowledgeCheckbox)(),
          await (0, _operations.fillNestedAcknowledgeCheckbox)()
      }),
      await this.handleResumeUpload(),
      this.coverLetter?.coverLetterId
        && this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            this.progressTracker.updateMissedProgress
          )
        }),
      await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return (0, _rulesContract.submit).buttonXp()
  }
  getSubmitSuccessSelectors() {
    return (0, _rulesContract.submit).successXpList()
  }
  async getAutofillSnapshot(rules) {
    let isPlanBHost = "undefined" != typeof window && (0, _rulesContract.isPlanBHost)(window.location?.hostname ?? ""),
      snapshot = await (0, _rules.getFormSnapshot)(rules, isPlanBHost);
    return this.lastAutofillSnapshot = snapshot, snapshot
  }
  async getSubmitSnapshot() {
    let isPlanBHost = "undefined" != typeof window && (0, _rulesContract.isPlanBHost)(window.location?.hostname ?? "");
    return (0, _rules.getFormSnapshot)(this.cachedRules, isPlanBHost)
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    let traceRunId = this.ensureEducationTraceRunId(),
      additionalData = (0, _rules.getEduAndEmploymentSnapshot)({
          markEducationRows: true,
          includeEducationSnapshotIndex: true,
          includeEducationTrace: true,
          educationTraceRunId: traceRunId
        })
        || {};
    return this.lastAdditionalAutofillData = additionalData,
      this.refreshRuntimeValidationTrackingData(),
      additionalData
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules.getEduAndEmploymentSnapshot)({
        includeEducationSnapshotIndex: true,
        includeEducationTrace: true,
        educationTraceRunId: this.educationTraceRunId ?? undefined
      })
      || {}
  }
  getAutofillAnswerPairExtraTrackingData() {
    return {
      ...(0, _resolveTracking.buildGreenhouseResolveTrackingData)(this.educationResolveTrackingRecords),
      ...this.runtimeValidationTrackingData
    }
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return (0,
      _snapshotAlignment.alignGreenhouseEducationAnswerPairTrackingData)(trackingData)
  }
  async handleResumeUpload() {
    if (!(0, _resumeProgress.readGreenhouseResumeState)().present) return;
    let isResumeRequired = (0, _operations.isResumeRequired)();
    this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: isResumeRequired }),
      this.disableUploadResume
        ? (0, _resumeProgress.readGreenhouseResumeState)().filled
          ? this.progressTracker.updateFilledProgress("Resume/CV")
          : this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            this.progressTracker.updateMissedProgress
          )
        })
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      { regularRules: regularRules } = (0, _country.partitionGreenhouseCountryRules)(rules);
    this.cachedRules = rules,
      this.progressTracker.setFieldsRequiredStatus((0, _race.excludeGreenhouseConditionalRaceRules)(rules)),
      (0, _country.reconcileGreenhouseCountryProgress)(rules, this.currentRunCountryCommitted, {
        updateFilledProgress: this.progressTracker.updateFilledProgress,
        updateMissedProgress: this.progressTracker.updateMissedProgress
      });
    let answerError = await this.fetchFormAnswers(regularRules, fromAgent);
    return "string" == typeof answerError
      ? answerError
      : ((0, _operations.dismissAllReactSelectMenus)(),
        this.educationResolvePrefetchTaskMapPromise = null,
        this.educationResolveTrackingRecords = [],
        this.runtimeValidationTrackingData = {},
        this.runtimeValidationRetryResults = [],
        this.lastAutofillSnapshot = {},
        this.lastAdditionalAutofillData = {},
        this.lastEducationRules = [],
        this.educationTraceRunId = null,
        this.locationRuntimeValidationContext = null,
        this.startEducationResolvePrefetch(),
        await this.fillRegularFields(regularRules),
        await this.fillEducationAndEmployment(rules),
        await this.retryRuntimeValidationFailures(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        this.stopResumeProgress = (0, _resumeProgress.bindGreenhouseResumeProgress)(this.progressTracker),
        this.watchManualFieldProgress(
          rules,
          { hasCommittedValue: _selectProgress.hasGreenhouseCommittedSelectValue }
        ),
        await this.finalizeFillForm())
  }
  submitApplication() {
    let submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonSelector);
    submitButton?.click()
  }
  getCurrentPageUrl() {
    return window.location.href
  }
  async resolveEducationOperation(operation) {
    return await (0, _messaging.sendToBackground)({
      name: "resolveAutofillOperation",
      body: { operation: operation, source: "greenhouse" }
    })
  }
  async getEducationResolvePrefetchRules() {
    let isPlanBHost = "undefined" != typeof window && (0, _rulesContract.isPlanBHost)(window.location?.hostname ?? ""),
      educationRule = isPlanBHost ? (await _rules.getEduRule(false, true))?.[0] : _rules.getEducationRules()?.[0];
    return (educationRule?.children ?? []).map(child => ({ label: child.label }))
      .filter(rule => (0, _educationOperation.shouldResolveEducationLabel)(rule.label))
  }
  startEducationResolvePrefetch() {
    !this.educationResolvePrefetchTaskMapPromise
      && Array.isArray(this.answer?.education)
      && 0 !== this.answer.education.length
      && (this.educationResolvePrefetchTaskMapPromise = (async() => {
        try {
          let prefetchRules = await this.getEducationResolvePrefetchRules();
          if (0 === prefetchRules.length) return [];
          return (0, _educationOperation.createEducationRecordResolutionTaskMap)({
            currentUrl: this.getCurrentPageUrl(),
            records: this.answer.education,
            rules: prefetchRules,
            resolveOperation: operation => this.resolveEducationOperation(operation)
          })
        } catch (error) {
          return console.warn("[Greenhouse] Failed to prefetch education operations:", error),
            []
        }
      })())
  }
  async getEducationResolvePrefetchTaskMap() {
    return this.educationResolvePrefetchTaskMapPromise || this.startEducationResolvePrefetch(),
      await this.educationResolvePrefetchTaskMapPromise ?? []
  }
  async applyEducationResolvePrefetchForRule(label, record, recordIndex) {
    if (!(0, _educationOperation.shouldResolveEducationLabel)(label)) return record;
    let taskMap = await this.getEducationResolvePrefetchTaskMap(),
      resolutionTask = taskMap[recordIndex]?.[label],
      resolution = resolutionTask ? await resolutionTask : null;
    return this.captureEducationResolveTracking(label, recordIndex, resolution),
      (0,
        _educationOperation.applyPrefetchedEducationResolutionForLabel)({
        record: record,
        label: label,
        prefetchedResolution: Promise.resolve(resolution)
      })
  }
  captureEducationResolveTracking(label, recordIndex, resolution) {
    let normalizedLabel = String(label ?? "").trim().toLowerCase();
    if ("school" !== normalizedLabel && "discipline" !== normalizedLabel) return;
    let trackingRecord = { ...this.educationResolveTrackingRecords[recordIndex] ?? {} };
    "school" === normalizedLabel
      ? (trackingRecord.school = (0, _resolveTracking.getGreenhouseResolvedEducationValue)(resolution),
        trackingRecord.schoolPayload = (0, _resolveTracking.getGreenhouseResolveOperationPayload)(resolution))
      : (trackingRecord.discipline = (0, _resolveTracking.getGreenhouseResolvedEducationValue)(resolution),
        trackingRecord.disciplinePayload = (0, _resolveTracking.getGreenhouseResolveOperationPayload)(resolution)),
      this.educationResolveTrackingRecords[recordIndex] = trackingRecord
  }
  captureLocationRuntimeValidation(context) {
    this.locationRuntimeValidationContext = context
  }
  async captureRuntimeValidationSnapshots(rules) {
    await this.getAutofillSnapshot(rules),
      this.getAdditionalAutofillSnapshotData(rules)
  }
  isRuntimeValidationRetryCandidate(entry) {
    return ("mismatched" === entry.status || "empty" === entry.status) && entry.attemptedCandidates.length > 0
  }
  findEducationValidationRule(entry) {
    if ("number" != typeof entry.index) return null;
    let educationRule = this.lastEducationRules[entry.index],
      childRules = Array.isArray(educationRule?.children) ? educationRule.children : [];
    return childRules.find(childRule => {
        let childLabel = String(childRule.label ?? "").trim().toLowerCase();
        return childLabel === entry.fieldLabel.toLowerCase()
      })
      ?? null
  }
  findLocationValidationRule() {
    return this.cachedRules.find(rule => isLocationRule(rule)) ?? null
  }
  async clearRuntimeValidationField(entry) {
    if ("location" === entry.fieldType) {
      let locationRule = this.findLocationValidationRule();
      return (0, _operations.clearGreenhouseAutocompleteField)(locationRule ? getLocationFieldContainer(locationRule) : null)
    }
    let educationRule = this.findEducationValidationRule(entry);
    return (0, _operations.clearGreenhouseAutocompleteField)(educationRule?.$input ?? null)
  }
  async refillRuntimeValidationField(entry) {
    if ("location" === entry.fieldType) {
      let locationRule = this.findLocationValidationRule(),
        locationContainer = locationRule ? getLocationFieldContainer(locationRule) : null,
        candidates = this.locationRuntimeValidationContext?.attemptedCandidates ?? entry.attemptedCandidates;
      return !!locationRule
        && !!locationContainer
        && (0, _operations.fillAutocompleteField)(
          { ...locationRule, $input: locationContainer },
          candidates,
          (0, _locationOperation.buildGreenhouseLocationFillOptions)(candidates)
        )
    }
    let educationRule = this.findEducationValidationRule(entry);
    return !!educationRule
      && educationRule.type === _enums.FIELD_TYPE.SEARCH
      && (0, _operations.fillAutocompleteField)(
        educationRule,
        entry.attemptedCandidates,
        { allowPartialMatch: false }
      )
  }
  getValidationStatusForRetryResult(retryResult) {
    let validation = this.runtimeValidationTrackingData?.validation;
    return "location" === retryResult.fieldType
      ? validation?.location?.status ?? ""
      : "number" != typeof retryResult.index
        ? ""
        : validation?.education?.[retryResult.index]?.[retryResult.fieldType]?.status ?? ""
  }
  async retryRuntimeValidationFailures(rules) {
    await this.captureRuntimeValidationSnapshots(rules);
    let logEntries = (0,
        _validationTracking.getGreenhouseRuntimeValidationLogEntries)(this.runtimeValidationTrackingData),
      retryCandidates = logEntries.filter(entry => this.isRuntimeValidationRetryCandidate(entry));
    if (0 === retryCandidates.length) {
      if ((0,
        _runtimeValidationProgress.reconcileGreenhouseRuntimeValidationProgress)(
        this.progressTracker,
        logEntries
      ),
        logEntries.some(logEntry => "school" === logEntry.fieldType
          && ("fallback_matched" === logEntry.status || "retry_fallback_matched" === logEntry.status))) {
        let educationDeviations = this.runtimeValidationTrackingData.validation.education.map(educationValidation => educationValidation?.school?.status === "fallback_matched"
          || educationValidation?.school?.status === "retry_fallback_matched"
          ? { school: educationValidation.school }
          : {});
        (0,
          _runtimeValidationTracking.sendRuntimeValidationDeviationEvent)({
          formUrl: this.getCurrentPageUrl(),
          source: this.getSiteName(),
          trackingData: { validation: { education: educationDeviations } }
        })
      }
      return
    }
    for (let retryCandidate of (this.runtimeValidationRetryResults = [], retryCandidates)) {
      let clearApplied = await this.clearRuntimeValidationField(retryCandidate),
        refillApplied = !!clearApplied && await this.refillRuntimeValidationField(retryCandidate);
      this.runtimeValidationRetryResults.push({
        ..."number" == typeof retryCandidate.index ? { index: retryCandidate.index } : {},
        fieldType: retryCandidate.fieldType,
        initialStatus: retryCandidate.status,
        initialCommittedValue: retryCandidate.committedValue,
        retryCount: clearApplied ? 1 : 0,
        clearApplied: clearApplied,
        refillApplied: refillApplied,
        resetApplied: false,
        ...clearApplied ? {} : { resetAttempted: true }
      })
    }
    for (let retryResult of (await this.captureRuntimeValidationSnapshots(rules),
      this.runtimeValidationRetryResults)) {
      let validationStatus = this.getValidationStatusForRetryResult(retryResult);
      if ("matched" === validationStatus
        || "retry_matched" === validationStatus
        || "fallback_matched" === validationStatus
        || "retry_fallback_matched" === validationStatus
        || false === retryResult.clearApplied)
        continue;
      retryResult.resetAttempted = true;
      let resetApplied = await this.clearRuntimeValidationField({
        ..."number" == typeof retryResult.index ? { index: retryResult.index } : {},
        fieldType: retryResult.fieldType,
        fieldLabel: "location" === retryResult.fieldType
          ? this.locationRuntimeValidationContext?.label ?? getDefaultLocationLabel()
          : getEducationRecordLabel(retryResult.fieldType),
        level: "warn",
        status: retryResult.initialStatus,
        committedValue: retryResult.initialCommittedValue,
        attemptedCandidates: []
      });
      retryResult.resetApplied = resetApplied
    }
    await this.captureRuntimeValidationSnapshots(rules),
      (0,
        _runtimeValidationProgress.reconcileGreenhouseRuntimeValidationProgress)(
        this.progressTracker,
        (0,
          _validationTracking.getGreenhouseRuntimeValidationLogEntries)(this.runtimeValidationTrackingData)
      ),
      (0,
        _runtimeValidationTracking.sendRuntimeValidationDeviationEvent)({
        formUrl: this.getCurrentPageUrl(),
        source: this.getSiteName(),
        trackingData: this.runtimeValidationTrackingData
      })
  }
  refreshRuntimeValidationTrackingData() {
    this.runtimeValidationTrackingData = (0,
      _validationTracking.buildGreenhouseRuntimeValidationTrackingData)({
      educationRecords: this.answer.education ?? [],
      educationSnapshotRecords: Array.isArray(this.lastAdditionalAutofillData.education) ? this.lastAdditionalAutofillData.education : [],
      educationResolveRecords: this.educationResolveTrackingRecords,
      autofillSnapshot: this.lastAutofillSnapshot,
      location: this.locationRuntimeValidationContext,
      retryResults: this.runtimeValidationRetryResults
    }),
      (0,
          _validationTracking.getGreenhouseRuntimeValidationLogEntries)(this.runtimeValidationTrackingData)
        .forEach(entry => {
          let message = `[Greenhouse] ${entry.fieldLabel} validation ${entry.status}`,
            details = {
              ..."number" == typeof entry.index ? { index: entry.index } : {},
              fieldType: entry.fieldType,
              committedValue: entry.committedValue,
              attemptedCandidates: entry.attemptedCandidates
            };
          "info" === entry.level ? console.info(message, details) : console.warn(message, details)
        })
  }
  ensureEducationTraceRunId() {
    return this.educationTraceRunId || (this.educationTraceRunId = (0, _educationItemTrace.createEducationTraceRunId)()),
      this.educationTraceRunId
  }
}
