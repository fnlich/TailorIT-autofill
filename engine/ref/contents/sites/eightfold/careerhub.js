var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "EightfoldCareerHub", () => EightfoldCareerHub);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _answer2 = require("../answer"),
  _rules = require("../rules"),
  _locationOperation = require("./location-operation"),
  _optionResolveRollout = require("../../option-resolve-rollout"),
  _operations = require("./operations"),
  _records = require("./records"),
  _rules2 = require("./rules"),
  _steps = require("./steps");
let MAX_DYNAMIC_RULE_ROUNDS = 4,
  DYNAMIC_RULE_SETTLE_DELAY_MS = 600,
  DYNAMIC_RULE_QUIET_PERIOD_MS = 200,
  DYNAMIC_RULE_SETTLE_MAX_WAIT_MS = 1600;
function createEmptyAnswer() {
  return { education: [], workExperience: [], skills: [], regular: {} }
}
function getAnswerCandidates(answer, label) {
  let candidates = [];
  answer.regular
    && Object.prototype.hasOwnProperty.call(answer.regular, label)
    && candidates.push(answer.regular[label]);
  let fillDataValue = answer.fillDataList?.find(fillData => fillData?.name === label)?.value;
  return undefined !== fillDataValue && candidates.push(fillDataValue),
    candidates
}
function normalizeAnswerForRule(rule, rawAnswer) {
  if (rule.type === _enums.FIELD_TYPE.MULTI_SELECT) {
    let selectedValues = (Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer])
      .filter(item => "string" == typeof item)
      .map(text => text.trim())
      .filter(Boolean);
    return selectedValues.length ? selectedValues : null
  }
  let firstAnswer = Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer;
  return "string" == typeof firstAnswer && firstAnswer.trim() ? firstAnswer.trim() : null
}
function getRuleAnswer(rule, answer) {
  for (let candidate of getAnswerCandidates(answer, rule.label)) {
    let normalizedAnswer = normalizeAnswerForRule(rule, candidate);
    if (null !== normalizedAnswer) return normalizedAnswer
  }
  return null
}
function getRecordSnapshotsWithoutCards(step, root) {
  return (0, _records.getCareerHubRecordSnapshots)(step, root).map(({ card: card, ...snapshot }) => snapshot)
}
class EightfoldCareerHub extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, answers) => {
        let answer = answers?.[0];
        if ("string" != typeof answer || !answer.trim()) return false;
        let fillResult = await this.fillCareerHubInputRule({ ...rule, type: _enums.FIELD_TYPE.TEXT }, answer);
        return fillResult.committed
      }
    }
  }
  getCareerHubRoot() {
    return document
  }
  getCurrentPageUrl() {
    return window.location.href
  }
  getActiveStep(root = this.getCareerHubRoot()) {
    let queryRoot = root;
    return "function" != typeof queryRoot?.querySelector || "function" != typeof queryRoot?.querySelectorAll
      ? null
      : (0, _steps.getCareerHubActiveStep)(root)
  }
  resetRunState() {
    this.timeTrace
      && (this.timeTrace.rulesParseStartTime = Date.now(),
        this.timeTrace.requestStartTime = 0,
        this.timeTrace.fillStartTime = 0),
      this.progressTracker?.clear?.(),
      this.taskQueue?.clear?.(),
      this.answer = createEmptyAnswer()
  }
  stopForStepChange(step, ruleCount) {
    return this.getActiveStep() !== step
      && (this.coverLetterFillTask = null,
        this.progressTracker?.clear?.(),
        console.warn("[CareerHub autofill] stopped", {
          route: "careerhub",
          step: step,
          ruleCount: ruleCount,
          reason: "active-step-changed"
        }),
        true)
  }
  async finalizeCareerHubRun() {
    return await this.finalizeFillForm()
  }
  async extractCareerHubActiveRules() {
    return await (0, _rules2.extractCareerHubRules)(this.getCareerHubRoot())
  }
  async waitForCareerHubDynamicRules() {
    await (0, _baseFiller.waitForComboQuestionsToSettle)(
      DYNAMIC_RULE_SETTLE_DELAY_MS,
      DYNAMIC_RULE_QUIET_PERIOD_MS,
      DYNAMIC_RULE_SETTLE_MAX_WAIT_MS
    )
  }
  async fillCareerHubInputRule(rule, value) {
    return await (0, _operations.fillCareerHubRule)(rule, value, this.getCareerHubRoot())
  }
  async resolveCareerHubLocationOperation(operation) {
    return await (0, _messaging.sendToBackground)({
      name: "resolveAutofillOperation",
      body: { operation: operation, source: "eightfold" }
    })
  }
  isCareerHubLocationResolveEnabled() {
    return _optionResolveRollout.V119_OPTION_RESOLVE_ROLLOUT.eightfoldCareerHubLocation
  }
  isLocationRule(rule) {
    return rule.__careerHub?.step === "personal-info"
      && rule.__careerHub?.controlId === "location"
      && rule.type === _enums.FIELD_TYPE.SELECT
  }
  async fillCareerHubLocationRule(rule, regularAnswer) {
    let originalAnswer = (0, _locationOperation.getCareerHubLocationOriginalAnswer)(this.answer, regularAnswer);
    if (console.info(`[CareerHub][Location] resolve-start label=${JSON.stringify(rule.label)} answerSource=${originalAnswer.source || "missing"} hasOriginalAnswer=${!!originalAnswer.value}`),
      !originalAnswer.value)
      return console.warn("[CareerHub][Location] resolve-skipped reason=empty-original-answer"),
        { committed: false, value: "" };
    let operation = (0, _locationOperation.buildCareerHubLocationOperation)({
        currentUrl: this.getCurrentPageUrl(),
        question: rule.label,
        originalAnswer: originalAnswer.value
      }),
      resolveResponse = await this.resolveCareerHubLocationOperation(operation);
    (0, _cancellation.checkpoint)();
    let resolvedLocation = (0, _locationOperation.getCareerHubResolvedLocationValue)(resolveResponse);
    return (console.info(`[CareerHub][Location] resolve-result action=${resolveResponse?.result?.action ?? "missing"} selectedCount=${resolveResponse?.result?.selected_values?.length ?? 0}`),
      resolvedLocation)
      ? "personal-info" !== this.getActiveStep()
        ? { committed: false, value: "" }
        : await this.fillCareerHubInputRule(rule, resolvedLocation)
      : (console.warn("[CareerHub][Location] resolve-not-committed reason=empty-selected-value"),
        { committed: false, value: "" })
  }
  async fillCareerHubRecordSection(step, records) {
    let sectionReporter = (0, _answer.createSectionResultReporter)(
      "experience" === step ? "employment" : "education",
      { onSectionResultChanged: this.progressTracker.updateSectionResult }
    );
    return sectionReporter.setLabel("experience" === step ? "Employment" : "Education"),
      await (0, _records.fillCareerHubRecords)(
        step,
        records,
        { root: this.getCareerHubRoot(), sectionReporter: sectionReporter }
      )
  }
  getCareerHubLiveSnapshot(step, rules) {
    if ("experience" === step || "education" === step) {
      let sectionLabel = "experience" === step ? "Experience" : "Education";
      return {
        [sectionLabel]: getRecordSnapshotsWithoutCards(step, this.getCareerHubRoot())
      }
    }
    return (0, _operations.getCareerHubSnapshot)(rules, this.getCareerHubRoot())
  }
  async fillInputRules(rules, step) {
    for (let rule of rules) {
      if (this.stopForStepChange(step, rules.length)) return false;
      if (rule.type === _enums.FIELD_TYPE.COVER_LETTER) continue;
      let ruleAnswer = getRuleAnswer(rule, this.answer),
        shouldResolveLocation = this.isCareerHubLocationResolveEnabled() && this.isLocationRule(rule);
      if (null === ruleAnswer && !shouldResolveLocation) {
        this.progressTracker.updateMissedProgress(rule.label);
        continue
      }
      (0, _cancellation.updateCurrentField)(rule.label);
      try {
        let fillResult = await (0, _cancellation.withSkip)(async() => {
          (0, _cancellation.checkpoint)();
          let result = shouldResolveLocation
            ? await this.fillCareerHubLocationRule(rule, "string" == typeof ruleAnswer ? ruleAnswer : "")
            : await this.fillCareerHubInputRule(rule, ruleAnswer);
          return (0, _cancellation.checkpoint)(), result
        });
        if (this.stopForStepChange(step, rules.length)) return false;
        fillResult.committed
          ? this.progressTracker.updateFilledProgress(rule.label)
          : this.progressTracker.updateMissedProgress(rule.label)
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        this.progressTracker.updateMissedProgress(rule.label),
          error instanceof _cancellation.SkippedError
            || console.warn("[CareerHub autofill] field not committed", {
              route: "careerhub",
              step: step,
              ruleCount: rules.length,
              reason: "field-driver-error"
            })
      }
    }
    return true
  }
  async fillRecordRule(rule, step) {
    let sectionLabel = "experience" === step ? "Employment" : "Education";
    (0, _cancellation.updateCurrentField)(sectionLabel);
    let records = "experience" === step ? this.answer.workExperience : this.answer.education;
    if (!Array.isArray(records) || 0 === records.length)
      return rule.required && this.progressTracker.updateMissedProgress(sectionLabel),
        true;
    try {
      let recordResults = await (0, _cancellation.withSkip)(async() => {
        (0, _cancellation.checkpoint)();
        let results = await this.fillCareerHubRecordSection(step, records);
        return (0, _cancellation.checkpoint)(), results
      });
      if (this.stopForStepChange(step, 1)) return false;
      let isAllCommitted = recordResults.length === records.length && recordResults.every(recordResult => recordResult.committed);
      isAllCommitted
        ? this.progressTracker.updateFilledProgress(sectionLabel)
        : this.progressTracker.updateMissedProgress(sectionLabel)
    } catch (error) {
      if (error instanceof _cancellation.CancelledError) throw error;
      this.progressTracker.updateMissedProgress(sectionLabel),
        error instanceof _cancellation.SkippedError
          || console.warn(
            "[CareerHub autofill] record section not committed",
            { route: "careerhub", step: step, ruleCount: 1, reason: "record-driver-error" }
          )
    }
    return true
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async doFillForm(fromAgent = false) {
    this.resetRunState();
    let activeStep = this.getActiveStep();
    if (!activeStep) return await this.finalizeCareerHubRun();
    let rules = await this.extractAndPrepareFormRules();
    if (this.stopForStepChange(activeStep, rules.length)
      || 0 === rules.length
      || rules.some(rule => rule.__careerHub?.step !== activeStep))
      return await this.finalizeCareerHubRun();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answers = await this.requestFormAnswers(rules, fromAgent);
    if (this.stopForStepChange(activeStep, rules.length)) return await this.finalizeCareerHubRun();
    if ("string" == typeof answers) return answers;
    if (this.answer = answers ?? createEmptyAnswer(),
      "experience" === activeStep || "education" === activeStep)
      return await this.fillRecordRule(rules[0], activeStep),
        await this.finalizeCareerHubRun();
    if (!await this.fillInputRules(rules, activeStep)) return await this.finalizeCareerHubRun();
    let knownRules = [...rules];
    for (let round = 1; round <= MAX_DYNAMIC_RULE_ROUNDS
      && (await this.waitForCareerHubDynamicRules(),
        !this.stopForStepChange(activeStep, knownRules.length)); round++) {
      let currentRules = await this.extractCareerHubActiveRules();
      if (this.stopForStepChange(activeStep, currentRules.length)) break;
      let newRules = this.getNewComboQuestionRules(knownRules, currentRules);
      if (0 === newRules.length || newRules.some(newRule => newRule.__careerHub?.step !== activeStep)) break;
      knownRules = [...knownRules, ...newRules];
      let pendingRules = this.prepareCoverLetterRules((0, _rules.filterAlreadyCommittedEightfoldRules)(
        newRules,
        this.progressTracker.fieldStatus.filledFields,
        this.getCareerHubLiveSnapshot(activeStep, newRules)
      ));
      if (0 === pendingRules.length) {
        console.info("[CareerHub autofill] skipped committed dynamic rules", {
          route: "careerhub",
          step: activeStep,
          round: round,
          skippedRuleCount: newRules.length
        });
        break
      }
      for (let pendingRule of (console.info("[CareerHub autofill] discovered dynamic rules", {
        route: "careerhub",
        step: activeStep,
        round: round,
        newRuleCount: pendingRules.length
      }),
        pendingRules))
        this.progressTracker.updateFieldRequiredStatus(pendingRule);
      let dynamicAnswers = await this.requestFormAnswers(pendingRules, fromAgent, { updateTimeTrace: false });
      if (this.stopForStepChange(activeStep, pendingRules.length)) break;
      if ("string" == typeof dynamicAnswers) return dynamicAnswers;
      if (dynamicAnswers && this.mergeComboQuestionAnswer(dynamicAnswers, pendingRules),
        !await this.fillInputRules(pendingRules, activeStep)) break;
      round === MAX_DYNAMIC_RULE_ROUNDS
        && console.warn("[CareerHub autofill] stopped at dynamic rule round limit", {
          route: "careerhub",
          step: activeStep,
          maxRounds: MAX_DYNAMIC_RULE_ROUNDS,
          totalRuleCount: knownRules.length
        })
    }
    return await this.finalizeCareerHubRun()
  }
  async extractFormRules() {
    return await this.extractCareerHubActiveRules()
  }
  getSiteName() {
    return "eightfold"
  }
  async handleResumeUpload() {}
  getSubmitButtonSelector() {
    return null
  }
  getSubmitTrackingScopeKey() {
    return this.getActiveStep()
  }
  async getAutofillSnapshot(rules) {
    let activeStep = this.getActiveStep();
    if (!activeStep) return {};
    let stepRules = rules.filter(rule => rule.__careerHub?.step === activeStep);
    return this.getCareerHubLiveSnapshot(activeStep, stepRules)
  }
  async getSubmitSnapshot() {
    let activeStep = this.getActiveStep();
    if (!activeStep) return {};
    let rules = await this.extractCareerHubActiveRules();
    return this.getActiveStep() !== activeStep
      ? {}
      : this.getCareerHubLiveSnapshot(
        activeStep,
        rules.filter(rule => rule.__careerHub?.step === activeStep)
      )
  }
  submitApplication() {}
}
