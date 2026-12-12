import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { isMatched } from "../../fill/methods/answer";
import { checkpoint, updateCurrentField, withSkip, SkippedError } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { normalizeFieldLabel } from "../../utils/field-label";
import { fillDeferredAdpVsidRace } from "../adp-shared/vsid-race";
import { isAdpAddressDependentLabel, getAdpAddressTarget, matchesAdpAddressTargetValue, getAdpAddressTargetValue, isAdpAddressCountryCompatible } from "./address";
import { isAdpWorkforceNowPhoneNumberLabel, isAdpWorkforceNowPhoneCountryCodeLabel, formatAnswer, getAdpWorkforceNowPhoneCountryCodeLabel } from "./answer";
import { enterAdpWorkforceNowApplication } from "./application-entry";
import { fillAdpWorkforceNowCheckbox, getAdpPersonalCheckboxState } from "./checkbox";
import { adpDatePickerAnswer, isAdpDateInput, normalizeAdpDateAnswer } from "./date-answer";
import { isAdpInputAccepted } from "./field-validation";
import { needsAdpJobCountry, loadAdpJobCountry, addAdpJobCountryContext } from "./job-country";
import { normalizeAdpNumberAnswer, isAdpNumberInputAccepted } from "./number-answer";
import { adpAddressFieldValue, adpAddressCountryValue, selectAdpNativeAddress, currentAdpAddressOwner, currentAdpAddressControl, isAdpAddressFieldAccepted, waitForAdpAddressLookup } from "./native-address";
import { hasCommittedAdpRadioSelection, fillAdpWorkforceNowPhoneInput, fillAdpWorkforceNowTextInput, isAdpNumericValueCommitted, getCurrentAdpWorkforceNowTextInput, fillAdpWorkforceNowPhoneCountryCode, fillCustomSelectField, fillRadioGroupField, bindCoverLetterAdvanceRecheckObserver, getAdpWorkforceNowAdvanceButton, getCoverLetterFieldStatus, preclickAddButtons, prefillCountry, fillDisabilityStatusIfPresent, getResumeUploadDom, uploadResume, hasCoverLetterUploadSlot, uploadCoverLetter, fillCountry } from "./operations";
import { getRules, partitionAdpWorkforceNowVsidRaceRules, getFormSnapshot, hasAdpWorkforceNowVsidRaceDependency, isAdpWorkforceNowSelfAttestationRule, isAdpWorkforceNowManualPersonalCheckboxRule, isAdpWorkforceNowVsidRaceRequiredAfterEthnicity, getEnabledAdpWorkforceNowVsidRaceRule, createNextSnapshotHandler } from "./rules";
import { getMdfLabelSelector } from "./rules-contract";
import { reconcileAdpSalaryProgress } from "./salary";
import { getAdpDesiredSalaryCompletion } from "./salary-controls";
function normalizeRuleLabel(rule) {
  return String(rule.label || "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isAnswerMissingForLabel(label, answers) {
  if (!label.trim() || !answers || typeof answers !== "object" || Array.isArray(answers)) return false;
  const getSymbolSignature = text => (text.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join("");
  const matchingKeys = Object.prototype.hasOwnProperty.call(answers, label) ? [label] : Object.keys(answers).filter(answerKey => isMatched(label, answerKey) && getSymbolSignature(label) === getSymbolSignature(answerKey));
  if (matchingKeys.length > 1) return false;
  if (matchingKeys.length === 0) return true;
  const answerValue = answers[matchingKeys[0]];
  return answerValue == null || typeof answerValue === "string" && !answerValue.trim() || Array.isArray(answerValue) && answerValue.every(item => typeof item === "string" && !item.trim());
}
function isCountryRule(rule) {
  return normalizeRuleLabel(rule) === "country";
}
function isStateRule(rule) {
  return /(^|[\s/])(state|province|territory)($|[\s/])/.test(normalizeRuleLabel(rule));
}
function isNativeAddressLineRule(rule) {
  const input = rule.$input;
  return normalizeRuleLabel(rule) === "address line 1" && input instanceof HTMLInputElement && (input.classList.contains("pac-target-input") || input.placeholder === "Enter a location");
}
function firstAnswerText(answerValue) {
  return Array.isArray(answerValue) ? answerValue.map(firstAnswerText).find(Boolean) ?? "" : typeof answerValue === "string" ? answerValue.trim() : typeof answerValue === "number" ? String(answerValue) : "";
}
function summarizeRegularAnswers(rules, regularAnswers) {
  return rules.map(rule => {
    const normalizedLabel = normalizeRuleLabel(rule);
    const answerEntry = Object.entries(regularAnswers).find(([answerLabel]) => normalizeRuleLabel({
      label: answerLabel
    }) === normalizedLabel);
    const answerText = firstAnswerText(answerEntry?.[1]);
    return {
      label: rule.label,
      type: rule.type,
      present: !!answerText,
      valueLength: answerText.length,
      answerLabelMatch: answerEntry ? answerEntry[0] === rule.label ? "exact" : "normalized" : "missing"
    };
  });
}
function moveCountryRulesBeforeState(rules) {
  const countryIndex = rules.findIndex(isCountryRule);
  const stateIndex = rules.findIndex(isStateRule);
  if (countryIndex < 0 || stateIndex < 0 || countryIndex < stateIndex) return rules;
  const countryRules = rules.filter(isCountryRule);
  const otherRules = rules.filter(rule => !isCountryRule(rule));
  const stateInsertIndex = otherRules.findIndex(isStateRule);
  return [...otherRules.slice(0, stateInsertIndex), ...countryRules, ...otherRules.slice(stateInsertIndex)];
}
export class AdpWorkforceNow extends BaseFiller {
  declare addressFallbackGuards: any;
  declare addressFallbackRecords: any;
  declare addressRun: any;
  declare ambiguousAddressOwners: any;
  declare continueButtonHandler: any;
  declare coverLetterAdvanceObserverBound: any;
  declare coverLetterCheckVersion: any;
  declare currentJobCountry: any;
  declare currentRunCountry: any;
  declare currentRunCountryCommitted: any;
  declare disableUploadResume: any;
  declare radioOperationResults: any;
  declare readSalaryAmountWrite: any;
  declare salaryAmountWrites: any;
  buildOperationConfig() {
    const operationConfig = super.buildOperationConfig();
    const baseRadioOperation = operationConfig[FIELD_TYPE.RADIOGROUP];
    const existingSelectionOperation = this.createOperationHandler(async rule => hasCommittedAdpRadioSelection(rule), {
      expectArray: true
    });
    operationConfig[FIELD_TYPE.RADIOGROUP] = async (radioRule, answers, shouldUpdateProgress) => {
      const isFilled = isAnswerMissingForLabel(radioRule.label, answers) ? await existingSelectionOperation(radioRule, {
        [radioRule.label]: ["existing selection"]
      }, shouldUpdateProgress) : await baseRadioOperation?.(radioRule, answers, shouldUpdateProgress);
      const radioParent = radioRule.$radioParent;
      if (radioParent && shouldUpdateProgress !== false) this.radioOperationResults.set(radioParent, isFilled === true);
      return isFilled;
    };
    return operationConfig;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, answer) => {
          if (isAdpWorkforceNowPhoneNumberLabel(rule.label)) return fillAdpWorkforceNowPhoneInput(rule.$input, answer, rule.label);
          const isDateInput = isAdpDateInput(rule.$input);
          // 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"): a date the worker answered year first is
          // written as ADP's date picker takes it (date-answer.ts adpDatePickerAnswer).
          const dateAnswer = adpDatePickerAnswer(rule.$input, answer);
          const normalizedAnswer = isDateInput ? normalizeAdpDateAnswer(dateAnswer) : dateAnswer;
          if (normalizedAnswer === null) return false;
          const isFilled = await fillAdpWorkforceNowTextInput(rule.$input, normalizedAnswer, rule.label, {
            beforeWrite: this.addressFallbackGuards.get(rule)
          });
          return isFilled && (!isDateInput || isAdpInputAccepted(rule.$input));
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: async (rule, answer) => {
          const normalizedNumber = normalizeAdpNumberAnswer(answer, rule.label);
          if (normalizedNumber === null) return false;
          const questionContainer = rule.$input.closest(".qMainDiv, .additional-question");
          const isFilled = await fillAdpWorkforceNowTextInput(rule.$input, normalizedNumber, rule.label, {
            matchesCommittedValue: isAdpNumericValueCommitted,
            beforeWrite: this.addressFallbackGuards.get(rule)
          });
          const isAccepted = isFilled && isAdpNumberInputAccepted(rule.$input);
          if (questionContainer && rule.$input.id) {
            const currentInput = getCurrentAdpWorkforceNowTextInput(rule.$input);
            const containerWrites = this.salaryAmountWrites.get(questionContainer) ?? new Map();
            containerWrites.set(rule.$input.id, {
              expected: normalizedNumber,
              accepted: isAccepted,
              verifiedInvalidInput: isAccepted && currentInput instanceof HTMLInputElement && currentInput.closest(".qMainDiv, .additional-question") === questionContainer && currentInput.getAttribute("aria-invalid") === "true" ? currentInput : undefined
            });
            this.salaryAmountWrites.set(questionContainer, containerWrites);
          }
          return isAccepted;
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => fillAdpWorkforceNowCheckbox(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => isAdpWorkforceNowPhoneCountryCodeLabel(rule.label) ? fillAdpWorkforceNowPhoneCountryCode(rule.$input, answer, rule.label) : fillCustomSelectField(rule?.$input, answer, getMdfLabelSelector(), this.addressFallbackGuards.get(rule)),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => fillRadioGroupField(rule, answer),
        options: {
          expectArray: true
        }
      }
    };
  }
  async checkCoverLetter() {
    if (!this.coverLetterAdvanceObserverBound) {
      bindCoverLetterAdvanceRecheckObserver(() => void this.checkCoverLetter());
      this.coverLetterAdvanceObserverBound = true;
    }
    const checkVersion = ++this.coverLetterCheckVersion;
    let hasSeenAdvanceButton = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (checkVersion !== this.coverLetterCheckVersion) return;
      const advanceButton = getAdpWorkforceNowAdvanceButton();
      if (advanceButton) hasSeenAdvanceButton = true;
      if (hasSeenAdvanceButton) {
        const coverLetterStatus = getCoverLetterFieldStatus();
        if (coverLetterStatus === "required") {
          if (checkVersion === this.coverLetterCheckVersion) postCoverLetterStatus(coverLetterStatus);
          return;
        }
      }
      await delay(hasSeenAdvanceButton ? 200 : 250);
    }
    if (checkVersion === this.coverLetterCheckVersion) postCoverLetterStatus("");
  }
  async runPreFillForm() {
    this.currentJobCountry = null;
    await preclickAddButtons();
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    checkpoint();
    this.currentRunCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    this.currentRunCountryCommitted = await prefillCountry(this.currentRunCountry);
    checkpoint();
    console.info("[AdpWorkforceNowCountryDebug] prefill-result", JSON.stringify({
      hasCountry: !!this.currentRunCountry,
      committed: this.currentRunCountryCommitted
    }));
    // 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"): Address Line 1 is read once ADP's address lookup
    // has started for the country chosen (native-address.ts waitForAdpAddressLookup), so the street is the lookup's
    // rule.
    await waitForAdpAddressLookup();
    checkpoint();
    // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"): the desired salary's pay basis is no longer clicked
    // Annually here, before any rule is read: it is a rule (salary.ts getAdpSalaryControls), which the worker answers,
    // and the amount is asked in the basis it chose.
  }
  async extractFormRules() {
    const rules = await getRules(getMdfLabelSelector());
    return rules.some(needsAdpJobCountry) ? (this.currentJobCountry ??= loadAdpJobCountry(window.location.href), addAdpJobCountryContext(rules, await this.currentJobCountry)) : rules;
  }
  async extractComboQuestionRules() {
    const {
      readyRules
    } = partitionAdpWorkforceNowVsidRaceRules(await this.extractFormRules());
    return this.getAnswerRules(readyRules);
  }
  async filterNewComboQuestionRules(newRules) {
    newRules = this.skipAmbiguousCountyRules(newRules);
    const addressRun = this.addressRun;
    if (!addressRun) return newRules;
    const addressRules = newRules.filter(rule => this.ownsAddressRule(rule, addressRun));
    if (!addressRules.length) return newRules;
    for (const addressRule of addressRules) this.progressTracker.updateFieldRequiredStatus(addressRule);
    await this.fillRegularFields(this.reconcileAddressRules(addressRules, addressRun), this.addressFallbackRecords);
    return newRules.filter(newRule => !addressRules.includes(newRule));
  }
  getSiteName() {
    return "adp-workforcenow";
  }
  async handleResumeUpload() {
    await this.uploadCurrentFileSlots();
  }
  async getAutofillSnapshot() {
    return getFormSnapshot(getMdfLabelSelector());
  }
  async getSubmitSnapshot() {
    return getFormSnapshot(getMdfLabelSelector());
  }
  getSubmitButtonSelector() {
    return './/button[@id="ja_sv_cw_next_footer_btn" and normalize-space(.)="Submit"] | .//button[@type="submit" or contains(@class, "submit") or contains(normalize-space(.), "Submit")]';
  }
  async executeSiteSpecificSteps(rules) {
    this.bindNextSnapshotHandler();
    await super.executeSiteSpecificSteps(rules);
  }
  async doFillForm(fromAgent = false) {
    this.addressRun = null;
    this.ambiguousAddressOwners = [];
    this.addressFallbackRecords.clear();
    this.addressFallbackGuards = new WeakMap();
    if (!(await enterAdpWorkforceNowApplication())) {
      sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
      return CUSTOM_ERROR_CODES.NO_ELEMENTS;
    }
    this.radioOperationResults = new WeakMap();
    this.salaryAmountWrites = new WeakMap();
    await this.initializeFillForm();
    const preparedRules = moveCountryRulesBeforeState(await this.extractAndPrepareFormRules());
    checkpoint();
    const {
      readyRules,
      deferredRaceRules
    } = partitionAdpWorkforceNowVsidRaceRules(preparedRules);
    const hasVsidRaceDependency = hasAdpWorkforceNowVsidRaceDependency();
    const answerRules = this.getAnswerRules(readyRules);
    this.logPhoneRules(answerRules);
    this.progressTracker.setFieldsRequiredStatus(readyRules);
    this.taskQueue.add(fillDisabilityStatusIfPresent);
    await this.taskQueue.run();
    await this.handleResumeUpload();
    if (answerRules.length > 0) {
      const answerError = await this.fetchFormAnswers(answerRules, fromAgent);
      checkpoint();
      if (typeof answerError === "string") return answerError;
      this.logPhoneAnswerResult();
      this.logRegularAnswerSummary(answerRules);
    } else this.answer = formatAnswer({
      regular: {},
      education: [],
      workExperience: [],
      skills: []
    });
    const hasFilledCountry = await this.fillCountryFields(readyRules);
    const refreshedAnswerRules = hasFilledCountry ? this.getAnswerRules(partitionAdpWorkforceNowVsidRaceRules(moveCountryRulesBeforeState(await this.extractAndPrepareFormRules())).readyRules) : answerRules;
    const activeAnswerRules = hasFilledCountry ? refreshedAnswerRules : answerRules;
    if (hasFilledCountry) console.info("[AdpWorkforceNowDebug] rules-refreshed-after-country", JSON.stringify({
      originalRuleCount: answerRules.length,
      refreshedRuleCount: activeAnswerRules.length
    }));
    const addressPreparedRules = await this.prepareAddressRules(activeAnswerRules);
    checkpoint();
    await this.fillRegularFields(addressPreparedRules, this.addressFallbackRecords);
    reconcileAdpSalaryProgress(activeAnswerRules, this.progressTracker, this.readSalaryAmountWrite);
    await this.fillDeferredAdpWorkforceNowVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent);
    await this.fillCoverLetterFields();
    const finalRules = await this.runComboQuestionAutofillIfNeeded(readyRules, fromAgent);
    if (typeof finalRules === "string") return finalRules;
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(finalRules);
    reconcileAdpSalaryProgress(finalRules, this.progressTracker, this.readSalaryAmountWrite);
    const personalCheckboxRules = finalRules.filter(finalRule => getAdpPersonalCheckboxState(finalRule) !== undefined);
    // 2026-12-09 (TailorIT): with the name box the tick drew (a combo round's rule).
    const selfAttestationRules = finalRules.filter(isAdpWorkforceNowSelfAttestationRule);
    for (const attestationRule of selfAttestationRules) {
      const hasCommittedValue = attestationRule.type === FIELD_TYPE.CHECKBOX ? attestationRule.$checkboxs?.[0]?.checked : attestationRule.$input?.value.trim();
      if (hasCommittedValue) this.progressTracker.updateFilledProgress(attestationRule.label);else this.progressTracker.updateMissedProgress(attestationRule.label);
    }
    for (const checkboxRule of personalCheckboxRules) if (getAdpPersonalCheckboxState(checkboxRule)) this.progressTracker.updateFilledProgress(checkboxRule.label);
    await this.fillCoverLetterFields();
    this.watchManualFieldProgress([...personalCheckboxRules, ...selfAttestationRules], {
      hasCommittedCheckboxValue: getAdpPersonalCheckboxState
    });
    const radioRulesByLabel = new Map();
    for (const rule of finalRules) {
      if (rule.type !== FIELD_TYPE.RADIOGROUP) continue;
      const radioRule = rule;
      const normalizedLabel = normalizeFieldLabel(radioRule.label);
      if (!normalizedLabel || !radioRule.$radioParent) continue;
      const sameLabelRules = radioRulesByLabel.get(normalizedLabel) ?? [];
      if (!sameLabelRules.some(existingRule => existingRule.$radioParent === radioRule.$radioParent)) sameLabelRules.push(radioRule);
      radioRulesByLabel.set(normalizedLabel, sameLabelRules);
    }
    for (const radioGroupRules of radioRulesByLabel.values()) if (radioGroupRules.length > 1 && radioGroupRules.some(groupRule => {
      const operationResult = this.radioOperationResults.get(groupRule.$radioParent);
      return operationResult === false || operationResult === undefined && !hasCommittedAdpRadioSelection(groupRule);
    })) this.progressTracker.updateMissedProgress(radioGroupRules[0].label);
    for (const salaryCompletion of getAdpDesiredSalaryCompletion(this.readSalaryAmountWrite)) if (!salaryCompletion.complete) this.progressTracker.updateMissedProgress(salaryCompletion.label);
    return this.finalizeFillForm();
  }
  submitApplication() {
    const advanceButton = getAdpWorkforceNowAdvanceButton() as HTMLButtonElement;
    if (!advanceButton?.isConnected) return;
    const buttonText = advanceButton.innerText?.trim() ?? "";
    const buttonType = advanceButton.getAttribute("type")?.toLowerCase() ?? "";
    if (buttonText === "Submit" || buttonType === "submit") advanceButton.click();
  }
  async uploadCurrentFileSlots() {
    const resumeUploadDom = getResumeUploadDom();
    if (resumeUploadDom.container) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
      if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
        const isResumeUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isResumeUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      });
    }
    if (hasCoverLetterUploadSlot()) {
      const isCoverLetterRequired = getCoverLetterFieldStatus() === "required";
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: isCoverLetterRequired,
        type: "file"
      });
      const coverLetterPayload = this.getCoverLetterFilePayload();
      if (coverLetterPayload) this.taskQueue.add(async () => {
        const isCoverLetterUploaded = await uploadCoverLetter(coverLetterPayload, fieldStatus => this.progressTracker.updateFieldRequiredStatus({
          ...fieldStatus,
          required: isCoverLetterRequired
        }), this.progressTracker.updateFilledProgress);
        if (!isCoverLetterUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });else if (isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
    }
    await this.taskQueue.run();
  }
  getCoverLetterFilePayload() {
    return this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName ? {
      coverLetterId: this.coverLetter.coverLetterId,
      coverLetterName: this.coverLetter.coverLetterName,
      markdown: this.coverLetter.markdown,
      useLegacyDownload: this.coverLetter.useLegacyDownload
    } : null;
  }
  async fillCountryFields(rules) {
    const countryRules = rules.filter(rule => {
      const input = rule.$input;
      return isCountryRule(rule) && input instanceof HTMLElement;
    });
    let hasFilledCountry = false;
    for (const countryRule of countryRules) {
      const countryInput = countryRule.$input;
      this.taskQueue.add(async () => {
        if (this.currentRunCountryCommitted) {
          this.progressTracker.updateFilledProgress(countryRule.label);
          console.info("[AdpWorkforceNowCountryDebug] progress", JSON.stringify({
            label: countryRule.label,
            outcome: "prefill-committed"
          }));
          return;
        }
        const isCommitted = await fillCountry(countryInput, this.currentRunCountry);
        console.info("[AdpWorkforceNowCountryDebug] progress", JSON.stringify({
          label: countryRule.label,
          hasCountry: !!this.currentRunCountry,
          outcome: isCommitted ? "filled-after-prefill" : "not-committed"
        }));
        if (isCommitted) {
          hasFilledCountry = true;
          this.progressTracker.updateFilledProgress(countryRule.label);
        } else this.progressTracker.updateMissedProgress(countryRule.label);
      });
    }
    if (countryRules.length > 0) await this.taskQueue.run();
    return hasFilledCountry;
  }
  // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "And if I select this selectbox, full name
  // input field is appeared. it should be applied automatically too"): the self-attestation's box ("Yes, I agree to sign
  // electronically.") and the name box its tick draws ("Please type your full name.") are answered like any field, where
  // the reference left both to the person: the worker's consent rules tick the box the form requires and type the
  // person's full legal name, and a combo round (runComboQuestionAutofillIfNeeded) finds the name box the tick drew.
  getAnswerRules(rules) {
    return rules.filter(rule => !isCountryRule(rule) && !isAdpWorkforceNowManualPersonalCheckboxRule(rule));
  }
  async fillDeferredAdpWorkforceNowVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent) {
    await fillDeferredAdpVsidRace({
      logPrefix: "[AdpWorkforceNow]",
      deferredRaceRules,
      hasVsidRaceDependency,
      isRaceRequiredAfterEthnicity: isAdpWorkforceNowVsidRaceRequiredAfterEthnicity,
      getEnabledRaceRule: getEnabledAdpWorkforceNowVsidRaceRule,
      markRequired: rule => this.progressTracker.updateFieldRequiredStatus(rule),
      markMissed: label => this.progressTracker.updateMissedProgress(label),
      requestRaceAnswer: raceRule => this.requestFormAnswers([raceRule], fromAgent, {
        updateTimeTrace: false
      }),
      mergeRaceAnswer: raceAnswer => {
        this.answer.regular = {
          ...this.answer.regular,
          ...raceAnswer.regular
        };
        this.answer.fillDataList = [...(this.answer.fillDataList || []), ...(raceAnswer.fillDataList || [])];
      },
      getOperation: operationRule => this.operationConfig[operationRule.type],
      getRegularAnswers: () => this.answer.regular
    });
  }
  logRegularAnswerSummary(rules) {
    const fieldSummaries = summarizeRegularAnswers(rules, this.answer?.regular ?? {});
    console.info("[AdpWorkforceNowDebug] answer-summary", JSON.stringify({
      totalFields: fieldSummaries.length,
      answeredFields: fieldSummaries.filter(field => field.present).length,
      fields: fieldSummaries
    }));
  }
  async prepareAddressRules(rules) {
    const addressLineRules = rules.filter(isNativeAddressLineRule);
    if (!addressLineRules.length || !(addressLineRules[0].$input instanceof HTMLInputElement)) return rules;
    const streetRule = addressLineRules[0];
    const streetInput = streetRule.$input;
    const owner = streetInput.closest(".personal-step-container");
    if (!owner) return rules;
    if (addressLineRules.length > 1) {
      this.ambiguousAddressOwners = addressLineRules.flatMap(addressLineRule => {
        const addressLineInput = addressLineRule.$input;
        if (!(addressLineInput instanceof HTMLElement)) return [];
        const ownerContainer = addressLineInput.closest(".personal-step-container");
        return ownerContainer ? [{
          owner: ownerContainer,
          ownerParent: ownerContainer.parentElement,
          streetId: addressLineInput.id
        }] : [];
      });
      return this.skipAmbiguousCountyRules(rules);
    }
    const dependentRules = rules.filter(rule => rule.$input instanceof HTMLElement && rule.$input.closest(".personal-step-container") === owner && isAdpAddressDependentLabel(rule.label));
    const countyRule = dependentRules.find(dependentRule => normalizeRuleLabel(dependentRule) === "county");
    const previousCounty = countyRule?.$input instanceof HTMLElement ? adpAddressFieldValue(countyRule.$input) : "";
    const addressTarget = getAdpAddressTarget(this.answer);
    if (addressTarget && !addressTarget.country) addressTarget.country = this.currentRunCountry;
    const addressRun = {
      owner,
      ownerParent: owner.parentElement,
      street: streetInput,
      streetId: streetInput.id,
      country: adpAddressCountryValue(owner),
      target: addressTarget,
      outcome: "unconfirmed",
      previousCounty
    };
    this.addressRun = addressRun;
    updateCurrentField(streetRule.label);
    try {
      addressRun.outcome = addressTarget ? await withSkip(() => selectAdpNativeAddress(streetInput, addressTarget, dependentRules, owner)) : "unavailable";
    } catch (error) {
      if (!(error instanceof SkippedError)) throw error;
    } finally {
      updateCurrentField(null);
    }
    console.info("[AdpWorkforceNowAddressDebug] native-selection", JSON.stringify({
      outcome: addressRun.outcome
    }));
    const ownedRules = new Set([streetRule, ...dependentRules]);
    return this.reconcileAddressRules(rules, addressRun, ownedRules);
  }
  skipAmbiguousCountyRules(rules) {
    return this.ambiguousAddressOwners.length ? rules.filter(rule => !(normalizeRuleLabel(rule) === "county" && this.ambiguousAddressOwners.some(addressOwner => this.inAddressOwner(rule, addressOwner))) || (this.progressTracker.updateMissedProgress(rule.label), false)) : rules;
  }
  inAddressOwner(rule, addressOwner) {
    if (!(rule.$input instanceof HTMLElement)) return false;
    const ruleContainer = rule.$input.closest(".personal-step-container");
    const {
      owner,
      ownerParent,
      streetId
    } = addressOwner;
    const currentOwner = currentAdpAddressOwner(owner, ownerParent, streetId);
    return currentOwner ? ruleContainer === currentOwner : !!ruleContainer && !!ownerParent && ruleContainer.parentElement === ownerParent;
  }
  ownsAddressRule(rule, addressRun) {
    const normalizedLabel = normalizeRuleLabel(rule);
    return this.inAddressOwner(rule, addressRun) && (normalizedLabel === "county" || addressRun.outcome !== "unavailable" && (normalizedLabel === "address line 1" || isAdpAddressDependentLabel(rule.label)));
  }
  reconcileAddressRules(rules, addressRun, ownedRules?) {
    const {
      outcome,
      target,
      previousCounty
    } = addressRun;
    const currentOwner = currentAdpAddressOwner(addressRun.owner, addressRun.ownerParent, addressRun.streetId);
    return rules.flatMap(rule => {
      const normalizedLabel = normalizeRuleLabel(rule);
      if (!ownedRules?.has(rule) && !this.ownsAddressRule(rule, addressRun) || outcome === "unavailable" && normalizedLabel !== "county" || !(rule.$input instanceof HTMLElement)) return [rule];
      const currentControl = currentOwner && currentAdpAddressControl(rule.$input, currentOwner);
      const currentValue = currentControl ? adpAddressFieldValue(currentControl) : "";
      const isCounty = normalizedLabel === "county";
      if (target && outcome === "committed") {
        if (currentValue) {
          const isValueMatched = isCounty ? currentValue.toLowerCase() !== previousCounty.toLowerCase() : matchesAdpAddressTargetValue(rule.label, currentValue, target);
          if (currentControl && isValueMatched && isAdpAddressFieldAccepted(currentControl)) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
          return [];
        }
        const targetValue = getAdpAddressTargetValue(rule.label, target);
        if (normalizedLabel !== "address line 1" && currentControl && targetValue) {
          const fallbackRule = {
            ...rule,
            $input: currentControl
          };
          this.addressFallbackRecords.set(fallbackRule, {
            [rule.label]: targetValue
          });
          this.addressFallbackGuards.set(fallbackRule, controlToWrite => {
            const liveOwner = currentAdpAddressOwner(addressRun.owner, addressRun.ownerParent, addressRun.streetId);
            const streetControl = liveOwner && currentAdpAddressControl(addressRun.street, liveOwner);
            const countryValue = liveOwner ? adpAddressCountryValue(liveOwner) : "";
            return !!(liveOwner && currentAdpAddressControl(currentControl, liveOwner) === controlToWrite && !adpAddressFieldValue(controlToWrite) && streetControl instanceof HTMLInputElement && countryValue === addressRun.country && isAdpAddressCountryCompatible(countryValue, target.country) && isAdpAddressFieldAccepted(streetControl) && matchesAdpAddressTargetValue("Address Line 1", streetControl.value, target));
          });
          return [fallbackRule];
        }
      }
      this.progressTracker.updateMissedProgress(rule.label);
      return [];
    });
  }
  logPhoneRules(rules) {
    const phoneRules = rules.filter(rule => isAdpWorkforceNowPhoneNumberLabel(rule.label) || isAdpWorkforceNowPhoneCountryCodeLabel(rule.label)).map(phoneRule => ({
      label: phoneRule.label,
      type: phoneRule.type,
      hasDescription: !!phoneRule.description,
      optionCount: Array.isArray(phoneRule.options) ? phoneRule.options.length : 0
    }));
    console.info("[AdpWorkforceNowPhoneDebug] rules", JSON.stringify({
      phoneRules
    }));
  }
  logPhoneAnswerResult() {
    const regularAnswers = this.answer?.regular || {};
    const phoneLabels = ["Mobile Number", "Home Phone Number", getAdpWorkforceNowPhoneCountryCodeLabel("Mobile Number"), getAdpWorkforceNowPhoneCountryCodeLabel("Home Phone Number")].filter(label => !!label);
    const fields = phoneLabels.map(phoneLabel => {
      const answerValue = regularAnswers[phoneLabel];
      const answerText = Array.isArray(answerValue) ? String(answerValue.find(item => String(item ?? "").trim()) ?? "").trim() : String(answerValue ?? "").trim();
      return {
        label: phoneLabel,
        present: !!answerText,
        valueLength: answerText.length,
        digitsLength: answerText.replace(/\D/g, "").length,
        prefixOnly: /^\+\d{1,4}$/.test(answerText)
      };
    });
    console.info("[AdpWorkforceNowPhoneDebug] answer", JSON.stringify({
      fields
    }));
  }
  bindNextSnapshotHandler() {
    const nextButton = document.getElementById("ja_sv_cw_next_footer_btn");
    if (!nextButton?.isConnected) return;
    const buttonText = nextButton.innerText?.trim() ?? "";
    if (buttonText !== "Submit") {
      if (this.continueButtonHandler) nextButton.removeEventListener("click", this.continueButtonHandler);
      this.continueButtonHandler = createNextSnapshotHandler(getMdfLabelSelector(), snapshotAutofillReportingFields(this.progressTracker.fieldStatus.fieldRequiredStatus));
      nextButton.addEventListener("click", this.continueButtonHandler);
    }
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.radioOperationResults = new WeakMap();
    this.salaryAmountWrites = new WeakMap();
    this.readSalaryAmountWrite = amountInput => {
      const questionContainer = amountInput.closest(".qMainDiv, .additional-question");
      const amountWrite = questionContainer && this.salaryAmountWrites.get(questionContainer)?.get(amountInput.id);
      if (amountWrite) return amountWrite.accepted && (amountWrite.verifiedInvalidInput === amountInput || amountInput.getAttribute("aria-invalid") !== "true") && isAdpNumericValueCommitted(amountInput.value, amountWrite.expected) && isAdpNumberInputAccepted(amountInput);
    };
    this.formatAnswer = formatAnswer;
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 3;
    this.comboQuestionQuietPeriodMs = 300;
    this.comboQuestionSettleMaxWaitMs = 2000;
    this.continueButtonHandler = null;
    this.coverLetterCheckVersion = 0;
    this.coverLetterAdvanceObserverBound = false;
    this.currentRunCountry = "";
    this.currentRunCountryCommitted = false;
    this.addressRun = null;
    this.ambiguousAddressOwners = [];
    this.addressFallbackRecords = new Map();
    this.addressFallbackGuards = new WeakMap();
    this.currentJobCountry = null;
  }
}
