import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { checkpoint } from "../../fill/methods/cancellation";
import { getSiteToken, getElementRules, HTTPError, ResumeMissingCodeError, getEmploymentOperations, getEducationOperations, getRegularOperations } from "../../fill/methods/answer";
import { filterRulesByLabel } from "../../fill/methods/rules";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { postStatus, sendHttpStatusMessage, bindSubmitButton } from "../../fill/methods/track";
import { fillSkills, fillInputTextField, fillListbox, fillSelectField, fillCustomDropdown, fillRadioGroup, fillSplitDate, getAppleCoverLetterStatus, uploadResume, submitHandler, selectManualFillOption, waitPageClean, preclickAddButtons, addEducationSection, addEmploymentSection, isAppleCoverLetterStep, uploadCoverLetter, openDisabilityModal, submitDisabilityModal, blurPage, fillAgreementCheckbox } from "./operations";
import { formatAnswer } from "./answer";
import { prefillAppleCountry, isMainAppleCountryRule, isAppleCountryDependentRule, waitForAppleCountryDependents } from "./country";
import { getRules, getFormSnapshot, getSubmitButtonText, getEduRules, getExpRules, getDisabilityModalRules } from "./rules";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { BaseFiller } from "../base-filler";
import { SITE_NAME, REFILL_COOLDOWN_MS } from "../../constants/sites/apple";
export class Apple extends BaseFiller {
  declare activeFillPromise: any;
  declare continueButtonHandler: any;
  declare continueRefillCaptureHandler: any;
  declare coverLetterStatusObserver: any;
  declare coverLetterStatusTimer: any;
  declare currentRunCountryCommitted: any;
  declare disableUploadResume: any;
  declare lastContinueRefillAt: any;
  declare lastCoverLetterStatus: any;
  declare lastFillFromAgent: any;
  constructor() {
    super();
    this.continueButtonHandler = null;
    this.activeFillPromise = null;
    this.lastFillFromAgent = false;
    this.continueRefillCaptureHandler = null;
    this.lastContinueRefillAt = 0;
    this.coverLetterStatusObserver = null;
    this.coverLetterStatusTimer = null;
    this.lastCoverLetterStatus = null;
    this.currentRunCountryCommitted = false;
    this.bindCoverLetterStatusObserver();
    // 2026-12-10 (the audit's review, B-1): the person's Stop also drops the Continue listener the run bound.
    const baseCancel = this.cancel;
    this.cancel = async () => {
      this.dropContinuation();
      await baseCancel();
    };
  }
  /** 2026-12-10 (the audit's review, B-1): the listener that fills the next step after Apple's own Continue goes (the
   *  driver's call where the worker did not take that fill on as the person's run, or the person stopped the run that
   *  bound it); the person's next run binds it again (doFillForm). */
  dropContinuation() {
    if (this.continueRefillCaptureHandler) {
      document.removeEventListener("click", this.continueRefillCaptureHandler, true);
    }
    this.continueRefillCaptureHandler = null;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => {
          if (rule.label === "Skills" || rule.$input.id === "apply-skills-typeahead-suggestion-textbox") {
            const skills = this.answer?.skills;
            return fillSkills(skills);
          }
          return fillInputTextField(rule.$input, value, rule.label);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => {
          if (rule.label === "Skills" || rule.$input?.id === "apply-skills-typeahead-suggestion-textbox") {
            const skills = this.answer?.skills?.length ? this.answer.skills : value;
            return fillSkills(skills);
          }
          return fillListbox(rule.$input, value, rule.label);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => rule.$input instanceof HTMLSelectElement ? fillSelectField(rule.$input, values, rule.label) : fillCustomDropdown(rule.$input, values, rule.label),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillRadioGroup(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillSplitDate(rule, value),
        options: {
          expectArray: false
        }
      }
    };
  }
  async extractFormRules() {
    return await getRules();
  }
  getSiteName() {
    return SITE_NAME;
  }
  formatAnswer(rawAnswer) {
    return formatAnswer(rawAnswer);
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  async executeSiteSpecificSteps() {}
  async checkCoverLetter() {
    this.syncCoverLetterStatus(true);
  }
  syncCoverLetterStatus(force = false) {
    const coverLetterStatus = getAppleCoverLetterStatus();
    if (force || coverLetterStatus !== this.lastCoverLetterStatus) {
      this.lastCoverLetterStatus = coverLetterStatus;
      postCoverLetterStatus(coverLetterStatus);
    }
  }
  scheduleCoverLetterStatusSync(force = false) {
    if (this.coverLetterStatusTimer) window.clearTimeout(this.coverLetterStatusTimer);
    this.coverLetterStatusTimer = window.setTimeout(() => {
      this.syncCoverLetterStatus(force);
    }, 150);
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver || !document.body) {
      this.scheduleCoverLetterStatusSync(true);
      return;
    }
    this.coverLetterStatusObserver = new MutationObserver(() => {
      this.scheduleCoverLetterStatusSync();
    });
    this.coverLetterStatusObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    });
    this.scheduleCoverLetterStatusSync(true);
  }
  async doFillForm(fromAgent) {
    this.lastFillFromAgent = fromAgent;
    this.bindContinueRefillListener();
    if (this.activeFillPromise) return await this.activeFillPromise;
    this.activeFillPromise = this.runFillForm(fromAgent);
    try {
      return await this.activeFillPromise;
    } finally {
      this.activeFillPromise = null;
    }
  }
  getCurrentStepFingerprint() {
    const stepLabelElement = document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span');
    const stepTitle = stepLabelElement?.textContent?.trim().toLowerCase() || "";
    const formContainer = document.getElementById("apply-profileInformation-form") || document.querySelector("main");
    const formIdentifier = formContainer?.getAttribute("id") || formContainer?.getAttribute("aria-label") || formContainer?.className || "";
    return `${stepTitle}::${formIdentifier}`;
  }
  bindContinueRefillListener() {
    if (this.continueRefillCaptureHandler) return;
    this.continueRefillCaptureHandler = event => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const continueButton = target.closest<HTMLButtonElement>("#apply-step-continue-button");
      if (!continueButton?.isConnected || continueButton.disabled || continueButton.getAttribute("aria-disabled") === "true") return;
      const previousFingerprint = this.getCurrentStepFingerprint();
      const now = Date.now();
      if (!(now - this.lastContinueRefillAt < REFILL_COOLDOWN_MS)) {
        this.lastContinueRefillAt = now;
        window.setTimeout(() => {
          const pollStartTime = Date.now();
          const pollForStepChange = () => {
            const currentFingerprint = this.getCurrentStepFingerprint();
            if (currentFingerprint && currentFingerprint !== previousFingerprint) {
              this.scheduleCoverLetterStatusSync(true);
              this.fillForm(this.lastFillFromAgent);
              return;
            }
            if (!(Date.now() - pollStartTime > 8000)) window.setTimeout(pollForStepChange, 300);
          };
          pollForStepChange();
        }, 1200);
      }
    };
    document.addEventListener("click", this.continueRefillCaptureHandler, true);
  }
  async runFillForm(fromAgent = false) {
    this.resetFalconResponseAccumulator();
    await this.taskQueue.run();
    const stepLabelElement = document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span');
    const stepTitle = stepLabelElement?.textContent?.trim().toLowerCase() || "";
    if (stepTitle.includes("resume") && stepTitle.includes("add")) {
      this.timeTrace.rulesParseStartTime = Date.now();
      this.progressTracker.clear();
      this.taskQueue.clear();
      if (!this.disableUploadResume) {
        this.taskQueue.add(async () => {
          await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        });
        await this.taskQueue.run();
      }
      const resumeStepSnapshot = getFormSnapshot();
      const resumeContinueButton = document.getElementById("apply-step-continue-button");
      if (resumeContinueButton) {
        if (this.continueButtonHandler) resumeContinueButton.removeEventListener("click", this.continueButtonHandler);
        this.continueButtonHandler = submitHandler.bind(null, resumeStepSnapshot, snapshotAutofillReportingFields(this.progressTracker.fieldStatus.fieldRequiredStatus));
        resumeContinueButton.addEventListener("click", this.continueButtonHandler);
      }
      postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
      return this.progressTracker.generateFinalProgress();
    }
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    if (stepTitle.includes("profile") && stepTitle.includes("information")) {
      const manualOption = document.getElementById("manualOption");
      const resumeOption = document.getElementById("resumeOption");
      if ((manualOption || resumeOption) && (this.taskQueue.add(selectManualFillOption), await this.taskQueue.run(), await waitPageClean(), await delay(1200), !document.getElementById("apply-profileInformation-form"))) {
        console.warn("[Apple] Profile Information form did not appear after selecting manual fill");
        postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
        return this.progressTracker.generateFinalProgress();
      }
    }
    this.taskQueue.add(preclickAddButtons);
    await this.taskQueue.run();
    this.currentRunCountryCommitted = false;
    let autofillInfo = null;
    try {
      autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    } catch {
      console.warn("[Apple][Country] fresh Autofill Information fetch failed");
    }
    checkpoint();
    const countryResult = await prefillAppleCountry(autofillInfo?.location?.country, document, {
      checkpoint
    });
    this.currentRunCountryCommitted = countryResult.committed;
    const allRules = await this.extractAndPrepareFormRules();
    const nonCountryRules = allRules.filter(rule => !isMainAppleCountryRule(rule));
    const deferredDependentRules = countryResult.dependentsSettled ? [] : nonCountryRules.filter(isAppleCountryDependentRule);
    const regularRules = countryResult.dependentsSettled ? nonCountryRules : nonCountryRules.filter(rule => !isAppleCountryDependentRule(rule));
    this.progressTracker.setFieldsRequiredStatus(allRules);
    const mainCountryRules = allRules.filter(isMainAppleCountryRule);
    for (const countryRule of mainCountryRules) if (this.currentRunCountryCommitted) this.progressTracker.updateFilledProgress(countryRule.label);else this.progressTracker.updateMissedProgress(countryRule.label);
    if (countryResult.discovery === "ambiguous") {
      for (const ambiguousDependentRule of deferredDependentRules) this.progressTracker.updateMissedProgress(ambiguousDependentRule.label);
      console.warn("[Apple][Country] skipped stage: main geographic Country controls are ambiguous");
      postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
      return this.progressTracker.generateFinalProgress();
    }
    const createEmptyAnswer = () => ({
      education: [],
      workExperience: [],
      skills: [],
      regular: {}
    });
    try {
      const rulesToRequest = filterRulesByLabel(regularRules, []);
      if (rulesToRequest.length > 0) {
        if (!this.token) this.token = await getSiteToken();
        this.timeTrace.requestStartTime = Date.now();
        const falconRun = this.captureFalconResponseRun();
        const response = await getElementRules(rulesToRequest, SITE_NAME, this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
        this.recordFalconResponse(response, falconRun);
        this.answer = formatAnswer(response);
      } else this.answer = createEmptyAnswer();
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      throw error;
    }
    checkpoint();
    const submitButtonText = getSubmitButtonText();
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
    if (this.answer.education && this.answer.education.length > 0) for (let i = 1; i < this.answer.education.length; i++) this.taskQueue.add(addEducationSection);
    if (this.answer.workExperience && this.answer.workExperience.length > 0) for (let j = 1; j < this.answer.workExperience.length; j++) this.taskQueue.add(addEmploymentSection);
    await this.taskQueue.run();
    await delay(200);
    this.timeTrace.fillStartTime = Date.now();
    const eduRules = await getEduRules();
    const expRules = await getExpRules();
    setSectionResultFocusRules("education", eduRules);
    setSectionResultFocusRules("employment", expRules);
    const employmentOperations = getEmploymentOperations(expRules, this.answer.workExperience, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
    });
    const educationOperations = getEducationOperations(eduRules, this.answer.education, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Education")
    });
    const regularOperations = getRegularOperations(regularRules, this.answer.regular, this.operationConfig);
    const allOperations = [...regularOperations, ...employmentOperations, ...educationOperations];
    for (const operation of allOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    if (deferredDependentRules.length > 0) {
      const areDependentsReady = await waitForAppleCountryDependents(countryResult.dependentBaseline, countryResult.dependentExpectation, document, {
        checkpoint
      });
      if (areDependentsReady) {
        const refreshedRules = await getRules();
        const dependentRules = refreshedRules.filter(isAppleCountryDependentRule);
        for (const dependentRule of dependentRules) this.progressTracker.updateFieldRequiredStatus(dependentRule);
        const dependentRulesToRequest = filterRulesByLabel(dependentRules, []);
        if (dependentRulesToRequest.length > 0) try {
          if (!this.token) this.token = await getSiteToken();
          const dependentFalconRun = this.captureFalconResponseRun();
          const dependentResponse = await getElementRules(dependentRulesToRequest, SITE_NAME, this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
          this.recordFalconResponse(dependentResponse, dependentFalconRun);
          const dependentAnswer = formatAnswer(dependentResponse);
          checkpoint();
          const dependentOperations = getRegularOperations(dependentRules, dependentAnswer.regular, this.operationConfig);
          for (const dependentOperation of dependentOperations) this.taskQueue.add(dependentOperation);
          await this.taskQueue.run();
        } catch (dependentError) {
          if (dependentError instanceof HTTPError || dependentError instanceof ResumeMissingCodeError) {
            sendHttpStatusMessage(dependentError.message);
            return dependentError.message;
          }
          throw dependentError;
        }
      } else {
        for (const skippedDependentRule of deferredDependentRules) this.progressTracker.updateMissedProgress(skippedDependentRule.label);
        console.warn("[Apple][Country] deferred address rules skipped: dependent state remains unverified");
      }
    }
    const coverLetterStatus = isAppleCoverLetterStep() ? getAppleCoverLetterStatus() : "";
    if (coverLetterStatus) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: coverLetterStatus === "required",
        type: "file"
      });
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });else this.progressTracker.updateMissedProgress("Cover Letter");
    }
    if (stepTitle.includes("self-disclosure")) {
      const disabilityModal = await openDisabilityModal();
      if (disabilityModal) {
        const disabilityRules = await getDisabilityModalRules();
        if (disabilityRules.length > 0) {
          let disabilityAnswer;
          disabilityRules.forEach(disabilityRule => {
            this.progressTracker.updateFieldRequiredStatus({
              label: disabilityRule.label,
              required: disabilityRule.required,
              options: disabilityRule.options,
              type: disabilityRule.type
            });
          });
          const disabilityRulesToRequest = filterRulesByLabel(disabilityRules, []);
          try {
            const disabilityFalconRun = this.captureFalconResponseRun();
            const disabilityResponse = await getElementRules(disabilityRulesToRequest, SITE_NAME, this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
            this.recordFalconResponse(disabilityResponse, disabilityFalconRun);
            disabilityAnswer = formatAnswer(disabilityResponse);
          } catch (disabilityError) {
            if (disabilityError instanceof HTTPError || disabilityError instanceof ResumeMissingCodeError) {
              sendHttpStatusMessage(disabilityError.message);
              return disabilityError.message;
            }
            throw disabilityError;
          }
          checkpoint();
          const disabilityOperations = getRegularOperations(disabilityRules, disabilityAnswer.regular, this.operationConfig);
          for (const disabilityOperation of disabilityOperations) this.taskQueue.add(disabilityOperation);
          await this.taskQueue.run();
          const isModalSubmitted = await submitDisabilityModal();
          if (!isModalSubmitted) console.warn("[Apple] Disability modal submit did not complete");
        }
      }
    }
    await delay(500);
    await blurPage();
    this.taskQueue.add(async () => {
      await fillAgreementCheckbox();
    });
    await this.taskQueue.run();
    await this.fillCoverLetterFields();
    const autofillSnapshot = getFormSnapshot();
    const continueButton = document.getElementById("apply-step-continue-button");
    if (continueButton) {
      if (this.continueButtonHandler) continueButton.removeEventListener("click", this.continueButtonHandler);
      this.continueButtonHandler = submitHandler.bind(null, autofillSnapshot, snapshotAutofillReportingFields(this.progressTracker.fieldStatus.fieldRequiredStatus));
      continueButton.addEventListener("click", this.continueButtonHandler);
    }
    postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
    return this.progressTracker.generateFinalProgress();
  }
  submitApplication() {}
}
