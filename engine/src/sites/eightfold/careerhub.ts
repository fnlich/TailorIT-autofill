import { sendToBackground } from "../../platform/messaging";
import { createSectionResultReporter } from "../../fill/methods/answer";
import { checkpoint, updateCurrentField, withSkip, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { BaseFiller, waitForComboQuestionsToSettle } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { formatAnswer } from "../answer";
import { filterAlreadyCommittedEightfoldRules } from "../rules";
import { getCareerHubLocationOriginalAnswer, buildCareerHubLocationOperation, getCareerHubResolvedLocationValue } from "./location-operation";
import { V119_OPTION_RESOLVE_ROLLOUT } from "../../constants/option-resolve-rollout";
import { fillCareerHubRule, getCareerHubSnapshot } from "./operations";
import { getCareerHubRecordSnapshots, fillCareerHubRecords } from "./records";
import { extractCareerHubRules } from "./rules";
import { getCareerHubActiveStep } from "./steps";
import { MAX_DYNAMIC_RULE_ROUNDS, DYNAMIC_RULE_SETTLE_DELAY_MS, DYNAMIC_RULE_QUIET_PERIOD_MS, DYNAMIC_RULE_SETTLE_MAX_WAIT_MS } from "../../constants/sites/eightfold";
function createEmptyAnswer() {
  return {
    education: [],
    workExperience: [],
    skills: [],
    regular: {}
  };
}
function getAnswerCandidates(answer, label) {
  const candidates = [];
  if (answer.regular && Object.prototype.hasOwnProperty.call(answer.regular, label)) candidates.push(answer.regular[label]);
  const fillDataValue = answer.fillDataList?.find(fillData => fillData?.name === label)?.value;
  if (fillDataValue !== undefined) candidates.push(fillDataValue);
  return candidates;
}
function normalizeAnswerForRule(rule, rawAnswer) {
  if (rule.type === FIELD_TYPE.MULTI_SELECT) {
    const selectedValues = (Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer]).filter(item => typeof item === "string").map(text => text.trim()).filter(Boolean);
    return selectedValues.length ? selectedValues : null;
  }
  const firstAnswer = Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer;
  return typeof firstAnswer === "string" && firstAnswer.trim() ? firstAnswer.trim() : null;
}
function getRuleAnswer(rule, answer) {
  for (const candidate of getAnswerCandidates(answer, rule.label)) {
    const normalizedAnswer = normalizeAnswerForRule(rule, candidate);
    if (normalizedAnswer !== null) return normalizedAnswer;
  }
  return null;
}
function getRecordSnapshotsWithoutCards(step, root) {
  return getCareerHubRecordSnapshots(step, root).map(({
    card,
    ...snapshot
  }) => snapshot);
}
export class EightfoldCareerHub extends BaseFiller {
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, answers) => {
        const answer = answers?.[0];
        if (typeof answer !== "string" || !answer.trim()) return false;
        const fillResult = await this.fillCareerHubInputRule({
          ...rule,
          type: FIELD_TYPE.TEXT
        }, answer);
        return fillResult.committed;
      }
    };
  }
  getCareerHubRoot() {
    return document;
  }
  getCurrentPageUrl() {
    return window.location.href;
  }
  getActiveStep(root = this.getCareerHubRoot()) {
    const queryRoot = root;
    return typeof queryRoot?.querySelector !== "function" || typeof queryRoot?.querySelectorAll !== "function" ? null : getCareerHubActiveStep(root);
  }
  resetRunState() {
    if (this.timeTrace) {
      this.timeTrace.rulesParseStartTime = Date.now();
      this.timeTrace.requestStartTime = 0;
      this.timeTrace.fillStartTime = 0;
    }
    this.progressTracker?.clear?.();
    this.taskQueue?.clear?.();
    this.answer = createEmptyAnswer();
  }
  stopForStepChange(step, ruleCount) {
    return this.getActiveStep() !== step && (this.coverLetterFillTask = null, this.progressTracker?.clear?.(), console.warn("[CareerHub autofill] stopped", {
      route: "careerhub",
      step,
      ruleCount,
      reason: "active-step-changed"
    }), true);
  }
  async finalizeCareerHubRun() {
    return await this.finalizeFillForm();
  }
  async extractCareerHubActiveRules() {
    return await extractCareerHubRules(this.getCareerHubRoot());
  }
  async waitForCareerHubDynamicRules() {
    await waitForComboQuestionsToSettle(DYNAMIC_RULE_SETTLE_DELAY_MS, DYNAMIC_RULE_QUIET_PERIOD_MS, DYNAMIC_RULE_SETTLE_MAX_WAIT_MS);
  }
  async fillCareerHubInputRule(rule, value) {
    return await fillCareerHubRule(rule, value, this.getCareerHubRoot());
  }
  async resolveCareerHubLocationOperation(operation) {
    return await sendToBackground({
      name: "resolveAutofillOperation",
      body: {
        operation,
        source: "eightfold"
      }
    });
  }
  isCareerHubLocationResolveEnabled() {
    return V119_OPTION_RESOLVE_ROLLOUT.eightfoldCareerHubLocation;
  }
  isLocationRule(rule) {
    return rule.__careerHub?.step === "personal-info" && rule.__careerHub?.controlId === "location" && rule.type === FIELD_TYPE.SELECT;
  }
  async fillCareerHubLocationRule(rule, regularAnswer) {
    const originalAnswer = getCareerHubLocationOriginalAnswer(this.answer, regularAnswer);
    console.info(`[CareerHub][Location] resolve-start label=${JSON.stringify(rule.label)} answerSource=${originalAnswer.source || "missing"} hasOriginalAnswer=${!!originalAnswer.value}`);
    if (!originalAnswer.value) {
      console.warn("[CareerHub][Location] resolve-skipped reason=empty-original-answer");
      return {
        committed: false,
        value: ""
      };
    }
    const operation = buildCareerHubLocationOperation({
      currentUrl: this.getCurrentPageUrl(),
      question: rule.label,
      originalAnswer: originalAnswer.value
    });
    const resolveResponse = await this.resolveCareerHubLocationOperation(operation);
    checkpoint();
    const resolvedLocation = getCareerHubResolvedLocationValue(resolveResponse);
    return (console.info(`[CareerHub][Location] resolve-result action=${resolveResponse?.result?.action ?? "missing"} selectedCount=${resolveResponse?.result?.selected_values?.length ?? 0}`), resolvedLocation) ? this.getActiveStep() !== "personal-info" ? {
      committed: false,
      value: ""
    } : await this.fillCareerHubInputRule(rule, resolvedLocation) : (console.warn("[CareerHub][Location] resolve-not-committed reason=empty-selected-value"), {
      committed: false,
      value: ""
    });
  }
  async fillCareerHubRecordSection(step, records) {
    const sectionReporter = createSectionResultReporter(step === "experience" ? "employment" : "education", {
      onSectionResultChanged: this.progressTracker.updateSectionResult
    });
    sectionReporter.setLabel(step === "experience" ? "Employment" : "Education");
    return await fillCareerHubRecords(step, records, {
      root: this.getCareerHubRoot(),
      sectionReporter
    });
  }
  getCareerHubLiveSnapshot(step, rules) {
    if (step === "experience" || step === "education") {
      const sectionLabel = step === "experience" ? "Experience" : "Education";
      return {
        [sectionLabel]: getRecordSnapshotsWithoutCards(step, this.getCareerHubRoot())
      };
    }
    return getCareerHubSnapshot(rules, this.getCareerHubRoot());
  }
  async fillInputRules(rules, step) {
    for (const rule of rules) {
      if (this.stopForStepChange(step, rules.length)) return false;
      if (rule.type === FIELD_TYPE.COVER_LETTER) continue;
      const ruleAnswer = getRuleAnswer(rule, this.answer);
      const shouldResolveLocation = this.isCareerHubLocationResolveEnabled() && this.isLocationRule(rule);
      if (ruleAnswer === null && !shouldResolveLocation) {
        this.progressTracker.updateMissedProgress(rule.label);
        continue;
      }
      updateCurrentField(rule.label);
      try {
        const fillResult = await withSkip(async () => {
          checkpoint();
          const result = shouldResolveLocation ? await this.fillCareerHubLocationRule(rule, typeof ruleAnswer === "string" ? ruleAnswer : "") : await this.fillCareerHubInputRule(rule, ruleAnswer);
          checkpoint();
          return result;
        });
        if (this.stopForStepChange(step, rules.length)) return false;
        if (fillResult.committed) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        this.progressTracker.updateMissedProgress(rule.label);
        if (!(error instanceof SkippedError)) console.warn("[CareerHub autofill] field not committed", {
          route: "careerhub",
          step,
          ruleCount: rules.length,
          reason: "field-driver-error"
        });
      }
    }
    return true;
  }
  async fillRecordRule(rule, step) {
    const sectionLabel = step === "experience" ? "Employment" : "Education";
    updateCurrentField(sectionLabel);
    const records = step === "experience" ? this.answer.workExperience : this.answer.education;
    if (!Array.isArray(records) || records.length === 0) {
      if (rule.required) this.progressTracker.updateMissedProgress(sectionLabel);
      return true;
    }
    try {
      const recordResults = await withSkip(async () => {
        checkpoint();
        const results = await this.fillCareerHubRecordSection(step, records);
        checkpoint();
        return results;
      });
      if (this.stopForStepChange(step, 1)) return false;
      const isAllCommitted = recordResults.length === records.length && recordResults.every(recordResult => recordResult.committed);
      if (isAllCommitted) this.progressTracker.updateFilledProgress(sectionLabel);else this.progressTracker.updateMissedProgress(sectionLabel);
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      this.progressTracker.updateMissedProgress(sectionLabel);
      if (!(error instanceof SkippedError)) console.warn("[CareerHub autofill] record section not committed", {
        route: "careerhub",
        step,
        ruleCount: 1,
        reason: "record-driver-error"
      });
    }
    return true;
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async doFillForm(fromAgent = false) {
    this.resetRunState();
    const activeStep = this.getActiveStep();
    if (!activeStep) return await this.finalizeCareerHubRun();
    const rules = await this.extractAndPrepareFormRules();
    if (this.stopForStepChange(activeStep, rules.length) || rules.length === 0 || rules.some(rule => rule.__careerHub?.step !== activeStep)) return await this.finalizeCareerHubRun();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answers = await this.requestFormAnswers(rules, fromAgent);
    if (this.stopForStepChange(activeStep, rules.length)) return await this.finalizeCareerHubRun();
    if (typeof answers === "string") return answers;
    this.answer = answers ?? createEmptyAnswer();
    if (activeStep === "experience" || activeStep === "education") {
      await this.fillRecordRule(rules[0], activeStep);
      return await this.finalizeCareerHubRun();
    }
    if (!(await this.fillInputRules(rules, activeStep))) return await this.finalizeCareerHubRun();
    let knownRules = [...rules];
    for (let round = 1; round <= MAX_DYNAMIC_RULE_ROUNDS && (await this.waitForCareerHubDynamicRules(), !this.stopForStepChange(activeStep, knownRules.length)); round++) {
      const currentRules = await this.extractCareerHubActiveRules();
      if (this.stopForStepChange(activeStep, currentRules.length)) break;
      const newRules = this.getNewComboQuestionRules(knownRules, currentRules);
      if (newRules.length === 0 || newRules.some(newRule => newRule.__careerHub?.step !== activeStep)) break;
      knownRules = [...knownRules, ...newRules];
      const pendingRules = this.prepareCoverLetterRules(filterAlreadyCommittedEightfoldRules(newRules, this.progressTracker.fieldStatus.filledFields, this.getCareerHubLiveSnapshot(activeStep, newRules)));
      if (pendingRules.length === 0) {
        console.info("[CareerHub autofill] skipped committed dynamic rules", {
          route: "careerhub",
          step: activeStep,
          round,
          skippedRuleCount: newRules.length
        });
        break;
      }
      for (const pendingRule of (console.info("[CareerHub autofill] discovered dynamic rules", {
        route: "careerhub",
        step: activeStep,
        round,
        newRuleCount: pendingRules.length
      }), pendingRules)) this.progressTracker.updateFieldRequiredStatus(pendingRule);
      const dynamicAnswers = await this.requestFormAnswers(pendingRules, fromAgent, {
        updateTimeTrace: false
      });
      if (this.stopForStepChange(activeStep, pendingRules.length)) break;
      if (typeof dynamicAnswers === "string") return dynamicAnswers;
      if (dynamicAnswers) this.mergeComboQuestionAnswer(dynamicAnswers, pendingRules);
      if (!(await this.fillInputRules(pendingRules, activeStep))) break;
      if (round === MAX_DYNAMIC_RULE_ROUNDS) console.warn("[CareerHub autofill] stopped at dynamic rule round limit", {
        route: "careerhub",
        step: activeStep,
        maxRounds: MAX_DYNAMIC_RULE_ROUNDS,
        totalRuleCount: knownRules.length
      });
    }
    return await this.finalizeCareerHubRun();
  }
  async extractFormRules() {
    return await this.extractCareerHubActiveRules();
  }
  getSiteName() {
    return "eightfold";
  }
  async handleResumeUpload() {}
  getSubmitButtonSelector() {
    return null;
  }
  getSubmitTrackingScopeKey() {
    return this.getActiveStep();
  }
  async getAutofillSnapshot(rules) {
    const activeStep = this.getActiveStep();
    if (!activeStep) return {};
    const stepRules = rules.filter(rule => rule.__careerHub?.step === activeStep);
    return this.getCareerHubLiveSnapshot(activeStep, stepRules);
  }
  async getSubmitSnapshot() {
    const activeStep = this.getActiveStep();
    if (!activeStep) return {};
    const rules = await this.extractCareerHubActiveRules();
    return this.getActiveStep() !== activeStep ? {} : this.getCareerHubLiveSnapshot(activeStep, rules.filter(rule => rule.__careerHub?.step === activeStep));
  }
  submitApplication() {}
}
