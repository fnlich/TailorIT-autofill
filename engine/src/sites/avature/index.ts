import { normalizeAvatureSalaryValue } from "./salary";
import { sendToBackground } from "../../platform/messaging";
import { getRegularOperations } from "../../fill/methods/answer";
import { CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { updateFieldFocusRuleTarget } from "../../core/dom";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { formatAnswer, getAvatureRegularRecordForRule } from "./answer";
import { fillAvaturePasswordFields, getAvaturePasswordFields } from "./password-fields";
import { getNewAvatureComboRules, mergeAvatureComboAnswer } from "./combo-questions";
import { runAvatureCountryPrefill, getAvatureGeographicCountrySelects, getAvatureCountryAliases, partitionAvatureCountryRules, reconcileAvatureCountryProgress, isAvatureGeographicCountryRule } from "./country";
import { captureAvatureInstitutionCandidates, closeAvatureSelect2Search, fillResolvedAvatureInstitutionField, fillInputTextField, fillSelectField, fillMultiSelectField, fillCheckboxField, fillRadioGroupField, fillDateField, hasAvatureCoverLetterSlot, fillAvatureGeographicCountryField, hasAvatureStateField, waitForAvatureStateOptions, getAvatureResumeUploadDom, uploadResume, fillEmploymentFields, fillEducationFields, clearAvatureInstitutionField, uploadCoverLetter, fillAgreementField } from "./operations";
import { classifyAvatureEducationClientSearchField, resolveAvatureInstitutionClientSearch } from "./education-operation";
import { V119_OPTION_RESOLVE_ROLLOUT } from "../../constants/option-resolve-rollout";
import { clearEduExp, extractRules, getFormSnapshot, getAdditionalFormSnapshotData } from "./rule";
import { AVATURE_TRACKING_BUTTON_XPATH, AVATURE_FINAL_SUBMIT_BUTTON_XPATH, getAvatureSubmitButtonFromEventTarget } from "./submit-button";
import { MAX_COMBO_REFILL_ROUNDS } from "../../constants/sites/avature";
const AVATURE_INSTITUTION_SEARCH_ADAPTER = {
  requestStep: async body => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body
  }),
  captureCandidates: captureAvatureInstitutionCandidates,
  closeCandidates: closeAvatureSelect2Search,
  commitCandidate: fillResolvedAvatureInstitutionField
};
export class Avature extends BaseFiller {
  declare avatureEducationFailedFields: any;
  declare avatureEducationResolvedFields: any;
  declare avatureEducationResolveFailed: any;
  declare currentRunCountryCommitted: any;
  declare disableUploadResume: any;
  declare rules: any;
  constructor() {
    super();
    this.rules = [];
    this.avatureEducationResolveFailed = false;
    this.avatureEducationResolvedFields = new WeakSet();
    this.avatureEducationFailedFields = new WeakSet();
    this.currentRunCountryCommitted = false;
    this.formatAnswer = answer => formatAnswer(answer, this.rules);
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 300;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => {
          const normalizedValue = normalizeAvatureSalaryValue(rule, answer);
          return normalizedValue !== undefined && fillInputTextField(rule.$input, normalizedValue);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => fillSelectField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, answer) => fillMultiSelectField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => fillCheckboxField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => fillRadioGroupField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, answer) => fillDateField(rule.$input, answer),
        options: {
          expectArray: false
        }
      }
    };
  }
  async checkCoverLetter() {
    postCoverLetterStatus(hasAvatureCoverLetterSlot() ? "required" : "");
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false;
    const countryPrefillResult = await runAvatureCountryPrefill({
      preFillForm: async () => {
        await clearEduExp();
        this.avatureEducationResolveFailed = false;
        this.avatureEducationResolvedFields = new WeakSet();
        this.avatureEducationFailedFields = new WeakSet();
      },
      fetchAutofillInfo: () => useAutofillInfoStore.getState().fetchAutofillInfo(),
      fillCountry: async country => {
        const countrySelects = getAvatureGeographicCountrySelects();
        return countrySelects.length !== 1 ? (console.warn("[Avature][Country] control-not-unique", {
          count: countrySelects.length
        }), false) : fillAvatureGeographicCountryField(countrySelects[0], country, getAvatureCountryAliases(country));
      },
      waitForDependentFields: async () => !hasAvatureStateField() || (await waitForAvatureStateOptions([]))
    });
    this.currentRunCountryCommitted = countryPrefillResult.committed;
    if (countryPrefillResult.committed && !countryPrefillResult.dependentSettled) console.warn("[Avature][Country] dependent-options-timeout", {
      dependent: "State/Province"
    });
  }
  async extractFormRules() {
    const rules = await extractRules();
    this.rules = rules;
    return rules;
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    const {
      regularRules
    } = partitionAvatureCountryRules(rules);
    this.progressTracker.setFieldsRequiredStatus(rules);
    await fillAvaturePasswordFields(getWorkdaySignupInformation, fillInputTextField);
    this.reconcilePasswordFields();
    reconcileAvatureCountryProgress(rules, this.currentRunCountryCommitted, {
      updateFilledProgress: this.progressTracker.updateFilledProgress,
      updateMissedProgress: this.progressTracker.updateMissedProgress
    });
    if (rules.length === 0 && !this.disableUploadResume && getAvatureResumeUploadDom().input) {
      console.info("[Avature][ResumeUpload] resume-only-page");
      return await this.uploadResumeOnly();
    }
    const fetchAnswersResult = await this.fetchFormAnswers(regularRules, fromAgent);
    if (typeof fetchAnswersResult === "string") return fetchAnswersResult;
    await this.handleResumeUpload();
    await this.fillRegularFields(regularRules);
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    const comboRefillResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboRefillResult === "string" ? comboRefillResult : (rules = comboRefillResult, await fillAvaturePasswordFields(getWorkdaySignupInformation, fillInputTextField), this.reconcilePasswordFields(), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  reconcilePasswordFields() {
    for (const passwordField of getAvaturePasswordFields()) {
      this.progressTracker.updateFieldRequiredStatus({
        label: passwordField.label,
        required: passwordField.required
      });
      updateFieldFocusRuleTarget(passwordField.label, passwordField.input, {
        $label: passwordField.labelElement
      });
      if ((passwordField.input as HTMLInputElement).value.length > 0) this.progressTracker.updateFilledProgress(passwordField.label);else this.progressTracker.updateMissedProgress(passwordField.label);
    }
  }
  async uploadResumeOnly() {
    this.progressTracker.setFieldsRequiredStatus([{
      label: "Resume/CV",
      required: true
    }]);
    try {
      const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        console.warn("[Avature][ResumeUpload] resume-only-upload-failed", {
          reason: "file-not-selected"
        });
      }
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      this.progressTracker.updateMissedProgress("Resume/CV");
      console.error("[Avature][ResumeUpload] resume-only-upload-failed", {
        reason: error instanceof Error ? error.message : String(error)
      });
    }
    return await this.finalizeFillForm();
  }
  async fetchFormAnswers(rules, fromAgent) {
    const fetchResult = await super.fetchFormAnswers(rules, fromAgent);
    return typeof fetchResult === "string" ? fetchResult : this.answer ? void this.bindAvatureClickSubmitTelemetry() : "Failed to get answer";
  }
  getSiteName() {
    return "avature";
  }
  bindAvatureClickSubmitTelemetry() {
    const trackingButton = getFirstOrderedNodeSafe(AVATURE_TRACKING_BUTTON_XPATH, document.body);
    if (trackingButton) bindSubmitButton(trackingButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace);
  }
  async fillRegularFields(rules) {
    const operations = rules.flatMap(rule => getRegularOperations([rule], getAvatureRegularRecordForRule(rule, rules, this.answer), this.operationConfig));
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    const hasCountrySelect = rules.some(rule => rule.type === FIELD_TYPE.SELECT && rule.$input?.classList?.contains("countryFieldSelect"));
    if (hasCountrySelect) await waitForAvatureStateOptions(rules);
  }
  async fillEducationAndEmployment(rules) {
    if (this.answer.workExperience?.length > 0) await fillEmploymentFields(rules, this.answer.workExperience, this.operationConfig, this.taskQueue, this.progressTracker.updateFilledProgress.bind(this.progressTracker), this.progressTracker.updateSectionResult);
    if (this.answer.education?.length > 0) await fillEducationFields(rules, this.answer.education, this.operationConfig, this.taskQueue, label => {
      if (this.avatureEducationResolveFailed) {
        this.progressTracker.updateMissedProgress("Education");
        return;
      }
      this.progressTracker.updateFilledProgress(label);
    }, async (rule, educationRecord, recordIndex) => this.resolveAvatureEducationField(rule, educationRecord, recordIndex), this.progressTracker.updateSectionResult);
  }
  async resolveAvatureEducationField(rule, educationRecord, recordIndex) {
    const fieldType = classifyAvatureEducationClientSearchField(rule);
    const answerKeys = Object.keys(educationRecord).filter(key => /rawmajor|rawdegree|major|speciali|field of study|area of study|discipline|study/i.test(key));
    const answerSourceKeys = answerKeys.filter(key => {
      const answerValue = educationRecord[key];
      return Array.isArray(answerValue) ? answerValue.some(item => typeof item === "string" && item.trim().length > 0) : typeof answerValue === "string" && answerValue.trim().length > 0;
    });
    const input = rule.$input;
    console.info("[Avature][Education] resolve-check", JSON.stringify({
      recordIndex,
      label: rule.label,
      ruleType: rule.type,
      fieldType,
      inputId: input?.id || null,
      multiple: input?.multiple === true,
      className: String(input?.className || ""),
      answerKeys,
      answerSourceKeys,
      regularAnswerKeys: Object.keys(this.answer.regular || {}).filter(key => /rawmajor|rawdegree|major|speciali|field of study|area of study|discipline|study/i.test(key))
    }));
    if (!V119_OPTION_RESOLVE_ROLLOUT.avatureEducationInstitution || !fieldType) return "continue";
    if (!input) {
      this.avatureEducationResolveFailed = true;
      return "handled";
    }
    if (this.avatureEducationResolvedFields.has(input) || this.avatureEducationFailedFields.has(input)) return "handled";
    const resolveResult = await resolveAvatureInstitutionClientSearch(input, educationRecord, rule.label, AVATURE_INSTITUTION_SEARCH_ADAPTER, fieldType);
    if (resolveResult.success && resolveResult.selected) {
      educationRecord[rule.label] = resolveResult.selected.text;
      this.avatureEducationResolvedFields.add(input);
      console.info("[Avature][Education] client-search-committed", {
        recordIndex,
        fieldType,
        label: rule.label,
        roundCount: resolveResult.rounds.length
      });
    } else {
      this.avatureEducationResolveFailed = true;
      this.avatureEducationFailedFields.add(input);
      clearAvatureInstitutionField(input);
      console.warn("[Avature][Education] client-search-failed", JSON.stringify({
        recordIndex,
        fieldType,
        label: rule.label,
        reason: resolveResult.failureReason || "unknown-error",
        roundCount: resolveResult.rounds.length
      }));
    }
    return "handled";
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    return getNewAvatureComboRules(previousRules, currentRules).filter(rule => !isAvatureGeographicCountryRule(rule));
  }
  mergeComboQuestionAnswer(comboAnswer) {
    this.answer = mergeAvatureComboAnswer(this.answer, comboAnswer);
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    let currentRules = rules;
    try {
      for (let round = 0; round < MAX_COMBO_REFILL_ROUNDS; round++) {
        const refilledRules = await super.runComboQuestionAutofillIfNeeded(currentRules, fromAgent);
        if (typeof refilledRules === "string") {
          console.warn("[Avature] skip combo refill:", refilledRules);
          break;
        }
        if (refilledRules.length === currentRules.length) break;
        currentRules = refilledRules;
        this.rules = refilledRules;
      }
      return currentRules;
    } catch (error) {
      if (error instanceof CancelledError || error instanceof SkippedError) throw error;
      console.warn("[Avature] combo refill failed, continue normal flow:", error);
      return currentRules;
    }
  }
  async executeSiteSpecificSteps(rules) {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    const hasCoverLetterSlot = hasAvatureCoverLetterSlot();
    if (hasCoverLetterSlot) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: true,
      type: "file"
    });
    if (hasCoverLetterSlot && this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
    });else if (hasCoverLetterSlot) this.progressTracker.updateMissedProgress("Cover Letter");
    this.taskQueue.add(async () => await fillAgreementField(this.rules, this.answer.regular || {}));
    await this.taskQueue.run();
    await this.bindSubmitButtonTracking(rules);
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(AVATURE_FINAL_SUBMIT_BUTTON_XPATH, document.body) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  cancelAutoFill() {
    this.taskQueue.clear();
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    return getAdditionalFormSnapshotData();
  }
  getAdditionalSubmitSnapshotData() {
    return getAdditionalFormSnapshotData();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(eventTarget) {
    return getAvatureSubmitButtonFromEventTarget(eventTarget);
  }
}
