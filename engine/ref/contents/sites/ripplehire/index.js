var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Ripplehire", () => Ripplehire);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _filler = require("~contents/shared/filler"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _entryNavigation = require("./entry-navigation"),
  _locationClientSearch = require("./location-client-search"),
  _locationTypeahead = require("./location-typeahead"),
  _operations = require("./operations"),
  _phoneCountryCode = require("./phone-country-code"),
  _rules = require("./rules"),
  _skillsOperation = require("./skills-operation"),
  _submitTracking = require("./submit-tracking");
let LOCATION_CLIENT_SEARCH_LOG_PREFIX = "[RippleHire][locationClientSearch]",
  LOCATION_CLIENT_SEARCH_STEP_LOG_PREFIX = "[RippleHire][locationClientSearchStep]",
  MAX_LOGGED_ROUNDS = 5,
  MAX_LOGGED_CANDIDATES = 25,
  MAX_LOGGED_ELAPSED_MS = 6e4,
  MAX_FAILURE_REASON_LENGTH = 128;
function logFillStage(stage, details = {}) {
  console.debug(`[RippleHire][fill] ${JSON.stringify({ stage: stage, ...details })}`)
}
function getContactFieldDiagnostics() {
  if ("undefined" == typeof document || "function" != typeof document.getElementById)
    return { contactEmailLength: 0, contactPhoneLength: 0 };
  let emailInput = document.getElementById("emailAddr"),
    phoneInput = document.getElementById("phoneNo");
  return {
    contactEmailLength: emailInput?.value?.length || 0,
    contactPhoneLength: phoneInput?.value?.length || 0
  }
}
function getCityFieldDiagnostics() {
  if ("undefined" == typeof document || "function" != typeof document.getElementById)
    return { cityValueLength: 0, cityConnected: false, cityFocused: false };
  let cityInput = document.getElementById("currentLocation");
  return {
    cityValueLength: cityInput?.value?.length || 0,
    cityConnected: cityInput?.isConnected === true,
    cityFocused: document.activeElement === cityInput
  }
}
function getTextFieldKind(rule) {
  let input = rule.$input;
  return input?.id === "currentLocation"
    ? "city"
    : input?.id === "custom16" ? "postal-code" : input?.id === "currentCTC" ? "current-salary" : "other"
}
function isSkillsRule(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.MULTI_SELECT
    && (input?.id === "primarySkills"
      || input?.id === "secondarySkills"
      || "skills" === rule.label.replace(/\s+/g, " ").trim().toLowerCase())
}
function partitionRules(rules) {
  let regularRules = [],
    locationRules = [],
    skillsRules = [],
    seenSkillKeys = new Set;
  for (let rule of rules) {
    let input = rule.$input;
    if (isSkillsRule(rule)) {
      let skillKey = input?.id ? `id:${input.id}` : `label:${rule.label.replace(/\s+/g, " ").trim().toLowerCase()}`;
      seenSkillKeys.has(skillKey) || (seenSkillKeys.add(skillKey), skillsRules.push(rule))
    } else
      (0, _locationClientSearch.isRipplehireLocationClientSearchRule)(rule)
        ? locationRules.push(rule)
        : regularRules.push(rule)
  }
  return {
    regularRules: regularRules,
    locationRules: locationRules,
    skillsRules: skillsRules
  }
}
let locationClientSearchAdapter = {
    requestStep: async stepBody => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepBody }),
    captureCandidates: _locationTypeahead.captureRipplehireLocationCandidates,
    commitCandidate: _locationTypeahead.commitRipplehireLocationCandidate,
    clearTemporaryValue: _locationTypeahead.clearRipplehireLocationTemporaryValue,
    onDiagnostic: diagnostic => console.debug(`${LOCATION_CLIENT_SEARCH_STEP_LOG_PREFIX} ${JSON.stringify(diagnostic)}`)
  },
  KNOWN_FAILURE_REASONS = new Set([
    "missing-original-answer", "request-error", "invalid-response", "round-limit",
    "invalid-search-request", "changed-resolve-session-id", "repeated-search", "capture-error",
    "invalid-capture-result", "capture-failed", "candidate-limit", "invalid-candidates",
    "invalid-candidate", "duplicate-candidate", "invalid-selection", "commit-failed", "commit-error",
    "empty", "retryable-failure", "resolver-exception"
  ]);
function clampCount(value, max) {
  return "number" == typeof value && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0
}
function summarizeLocationSearchResult(result, startTime) {
  let rounds = Array.isArray(result.rounds) ? result.rounds.slice(0, MAX_LOGGED_ROUNDS) : [],
    summary = {
      action: result.success ? "committed" : "failed",
      roundCount: rounds.length,
      candidateCounts: rounds.map(round => clampCount(round?.options?.length, MAX_LOGGED_CANDIDATES)),
      elapsedMs: clampCount(Date.now() - startTime, MAX_LOGGED_ELAPSED_MS)
    };
  if (!("failureReason" in result)) return summary;
  let failureReason = KNOWN_FAILURE_REASONS.has(result.failureReason) ? result.failureReason : "resolver-failed";
  return {
    ...summary,
    failureReason: failureReason.slice(0, MAX_FAILURE_REASON_LENGTH)
  }
}
class Ripplehire extends _baseFiller.BaseFiller {
  buildOperationConfig() {
    let baseConfig = super.buildOperationConfig();
    return {
      ...baseConfig,
      [_enums.FIELD_TYPE.MULTI_SELECT]: async(rule, answerRecord, shouldTrackProgress = true) => {
        shouldTrackProgress && (0, _cancellation.updateCurrentField)(rule.label);
        let isProgressUpdated = false;
        try {
          await (0, _cancellation.withSkip)(async() => {
            let isSkillsField = "skills" === rule.label.replace(/\s+/g, " ").trim().toLowerCase(),
              profileSkills = (0, _skillsOperation.normalizeRipplehireSkillItems)(isSkillsField ? this.answer?.skills : undefined),
              falconSkills = [];
            try {
              falconSkills = (0, _skillsOperation.normalizeRipplehireSkillItems)((0, _answer.findValueInRecord)(rule.label, answerRecord))
            } catch (error) {
              if (!(error instanceof _filler.ValueError)) throw error
            }
            let requestedSkills = profileSkills.length > 0 ? profileSkills : falconSkills,
              skillSource = profileSkills.length > 0 ? "profile" : "falcon",
              domAdapter = (0, _skillsOperation.createRipplehireSkillsDomAdapter)(rule.$input),
              profileSkillSet = new Set(profileSkills.map(skill => skill.toLowerCase())),
              falconSkillSet = new Set(falconSkills.map(skill => skill.toLowerCase())),
              isSameSet = profileSkillSet.size === falconSkillSet.size && [...profileSkillSet].every(skill => falconSkillSet.has(skill));
            console.debug(`[RipplehireSkills] ${JSON.stringify({
              reason: "source-selected",
              inputId: rule.$input?.id,
              source: skillSource,
              requestedCount: requestedSkills.length,
              profileCount: profileSkills.length,
              falconCount: falconSkills.length,
              sameSet: isSameSet
            })}`);
            let fillResult = await (0, _skillsOperation.fillRipplehireSkillItems)(requestedSkills, domAdapter, {
              maxItems: rule.$input?.id === "primarySkills" ? 1 : 20,
              isInterruption: interruption => interruption instanceof _cancellation.CancelledError || interruption instanceof _cancellation.SkippedError,
              onInterruptedResult: interruptedResult => {
                shouldTrackProgress
                  && (this.progressTracker.updateFieldItemProgress(rule.label, interruptedResult),
                    isProgressUpdated = true)
              }
            });
            shouldTrackProgress
              && (this.progressTracker.updateFieldItemProgress(rule.label, fillResult),
                isProgressUpdated = true)
          })
        } catch (error) {
          if (error instanceof _cancellation.CancelledError) throw error;
          if (error instanceof _cancellation.SkippedError) {
            if (!shouldTrackProgress) throw error;
            isProgressUpdated || this.progressTracker.updateMissedProgress(rule.label);
            return
          }
          console.error("[RipplehireSkills] operation failed", {
            fieldLabel: rule.label,
            errorName: error instanceof Error ? error.name : typeof error
          }),
            shouldTrackProgress && this.progressTracker.updateMissedProgress(rule.label)
        }
      }
    }
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, answer) => {
          if ((0, _locationClientSearch.isRipplehireLocationClientSearchRule)(rule)) {
            let searchResult;
            let startTime = Date.now(),
              originalAnswer = (0, _locationClientSearch.getRipplehireLocationOriginalAnswer)(this.answer, answer).value;
            try {
              searchResult = await (0,
                _locationClientSearch.resolveRipplehireLocationClientSearch)(
                rule.$input,
                originalAnswer,
                locationClientSearchAdapter
              )
            } catch (error) {
              if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
              searchResult = { success: false, rounds: [], failureReason: "resolver-exception" }
            }
            return console.info(LOCATION_CLIENT_SEARCH_LOG_PREFIX, {
              surface: (0,
                _locationClientSearch.getRipplehireLocationClientSearchSurface)(rule.$input),
              ...summarizeLocationSearchResult(searchResult, startTime)
            }),
              logFillStage(
                "location-field-complete",
                { committed: searchResult.success, ...getCityFieldDiagnostics() }
              ),
              searchResult.success
          }
          let fieldKind = getTextFieldKind(rule);
          logFillStage("text-field-start", { fieldKind: fieldKind, ...getCityFieldDiagnostics() });
          let isFilled = await (0, _operations.fillInputTextField)(
            rule,
            answer,
            (0, _phoneCountryCode.resolveRipplehirePhoneCountryCode)(this.answer)
          );
          return logFillStage("text-field-complete", { fieldKind: fieldKind, ...getCityFieldDiagnostics() }),
            isFilled
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(rule, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: async(rule, answer) => {
          if (rule.label !== _phoneCountryCode.RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL) return (0, _operations.fillSelectField)(rule, answer);
          let contactBefore = getContactFieldDiagnostics(),
            isCommitted = await (0, _operations.fillPhoneCountryCode)(rule, answer);
          return logFillStage("phone-country", {
            ...contactBefore,
            afterEmailLength: getContactFieldDiagnostics().contactEmailLength,
            afterPhoneLength: getContactFieldDiagnostics().contactPhoneLength,
            committed: isCommitted
          }),
            isCommitted
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => (0, _operations.fillRadioGroupField)(rule, answer),
        options: { expectArray: true }
      }
    }
  }
  async doFillForm(fromAgent = false) {
    if (await this.initializeFillForm(),
      logFillStage("initialized"),
      this.entryAbortReason)
      return this.entryAbortReason;
    let rules = await this.extractAndPrepareFormRules();
    logFillStage("rules-extracted", {
      ruleCount: rules.length,
      requiredCount: rules.filter(rule => rule.required).length
    }),
      this.progressTracker.setFieldsRequiredStatus(rules);
    let answerRules = rules.filter(rule => !isSkillsRule(rule) || "skills" !== rule.label.replace(/\s+/g, " ").trim().toLowerCase());
    logFillStage("answers-requested", {
      ruleCount: answerRules.length,
      filteredSkillsCount: rules.length - answerRules.length
    });
    let answerResult = await this.requestFormAnswers(answerRules, fromAgent);
    if (logFillStage(
      "answers-resolved",
      { resultType: null === answerResult ? "null" : typeof answerResult }
    ),
      "string" == typeof answerResult)
      return answerResult;
    answerResult && (this.answer = answerResult),
      await this.handleResumeUpload(),
      logFillStage("resume-complete");
    let{ regularRules: regularRules, locationRules: locationRules, skillsRules: skillsRules } = partitionRules(rules);
    logFillStage("skills-deferred", {
      extractedCount: rules.filter(rule => rule.type === _enums.FIELD_TYPE.MULTI_SELECT).length,
      uniqueCount: skillsRules.length
    }),
      await this.fillRegularFields(regularRules),
      logFillStage("ordinary-fields-complete", {
        ruleCount: regularRules.length,
        locationRuleCount: locationRules.length,
        ...getCityFieldDiagnostics()
      });
    let country = this.answer?.country || this.answer?.profileData?.country || this.answer?.profile_data?.country;
    await (0, _operations.fillCountryFromStateFallback)(country)
      && this.progressTracker.updateFilledProgress("Country"),
      logFillStage("country-fallback-complete", getCityFieldDiagnostics()),
      (0, _operations.agreementCheckboxField)(),
      logFillStage("agreement-complete", getCityFieldDiagnostics()),
      await this.fillRegularFields(skillsRules),
      logFillStage(
        "skills-complete",
        { executedCount: skillsRules.length, ...getCityFieldDiagnostics() }
      ),
      await this.fillRegularFields(locationRules),
      logFillStage("regular-fields-complete", {
        ruleCount: rules.length,
        ...getContactFieldDiagnostics(),
        ...getCityFieldDiagnostics()
      }),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules);
    let finalResult = await this.finalizeFillForm();
    return logFillStage("finalized", {
      resultType: null === finalResult ? "null" : typeof finalResult,
      ...getContactFieldDiagnostics(),
      ...getCityFieldDiagnostics()
    }),
      finalResult
  }
  async runPreFillForm() {
    this.entryAbortReason = null,
      this.entryAbortReason = await (0, _entryNavigation.prepareRipplehireApplication)(),
      this.entryAbortReason || (0, _operations.preselectExpectedSalaryCurrencyToUsd)()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "ripplehire"
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
      await this.taskQueue.run()
  }
  async getAutofillSnapshot(rules) {
    return (0, _rules.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    return (0, _submitTracking.resolveRipplehireSubmitButton)(target)
  }
  submitApplication() {
    _submitTracking.getRipplehireSubmitButton()?.click()
  }
  cancelAutoFill() {
    this.taskQueue.clear()
  }
  constructor(...args) {
    super(...args), this.entryAbortReason = null
  }
}
