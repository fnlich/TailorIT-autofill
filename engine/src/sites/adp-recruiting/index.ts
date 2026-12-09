import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { CancelledError, checkpoint } from "../../fill/methods/cancellation";
import { getRegularOperations, ResumeMissingCodeError, NO_RESUME_FOUND_ERROR, getSiteToken, getElementRules, HTTPError, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { fillInputTextField, fillCheckBoxesField, postCoverLetterStatus } from "../../fill/methods/dom";
import { sendHttpStatusMessage, postStatus, bindSubmitButton } from "../../fill/methods/track";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { cleanObject } from "../../utils/string";
import { tryFillAdpSignIn } from "../adp-shared/signin-flow";
import { fillDeferredAdpVsidRace } from "../adp-shared/vsid-race";
import { BaseFiller } from "../base-filler";
import { formatAnswer } from "./answer";
import { buildRecruitingRuleAnswerRecords } from "./rule-answers";
import { isOptionalAdpSmsConsentRule } from "../adp-shared/manual-consent";
import { fillCustomSelectField, fillRadioGroupField, fillNativeMultiSelectField, normalizeRecruitingCountryValue, uploadCoverLetter, hasResumeUploadInput, uploadResume, preFillForm, preclickAddButtons, getVisibleEmploymentCount, addSingleEmploymentSection, syncFilledTextProgressFromCurrentValues } from "./operations";
import { ADP_RECRUITING_PAGER_NEXT_ATTACH, getRules, getFormSnapshot, isAdpRecruitingVsidRaceRule, isAdpRecruitingVsidRaceRequiredAfterEthnicity, getEnabledAdpRecruitingVsidRaceRule, partitionAdpRecruitingVsidRaceRules, hasAdpRecruitingVsidRaceDependency, getSubmitButtonText, getEduRules, getExpRules, submitHandler } from "./rules";
import { getRecruitingCoverLetterStatus } from "./document-upload";
function isSubmitApplicationTarget(target) {
  if (!(target instanceof Element)) return false;
  const button = target.closest("button, input[type='submit'], input[type='button'], [role='button']");
  if (!button) return false;
  const buttonText = (button.textContent || "").replace(/\s+/g, " ").trim();
  return /submit\s+application/i.test(buttonText) || /^submit\b/i.test(buttonText);
}
function findPagerNextElement(target) {
  if (!(target instanceof Element) || isSubmitApplicationTarget(target)) return null;
  const appGoButton = target.closest("div.appGo.center");
  if (appGoButton) return appGoButton;
  const pagerNextButton = target.closest(`[data-dojo-attach-point="${ADP_RECRUITING_PAGER_NEXT_ATTACH}"]`);
  if (pagerNextButton) return pagerNextButton;
  const legacyPagerNextButton = target.closest('[data-dojo-attach-point="thePagerNext"]');
  if (legacyPagerNextButton) return legacyPagerNextButton;
  let currentElement = target;
  while (currentElement) {
    const attachPoint = currentElement.getAttribute("data-dojo-attach-point") || "";
    if (/pager/i.test(attachPoint) && /next/i.test(attachPoint)) return currentElement;
    currentElement = currentElement.parentElement;
  }
  const columnContainer = target.closest(".two.column");
  if (columnContainer) {
    const appGoButtons = columnContainer.querySelectorAll("div.appGo.center");
    for (let i = appGoButtons.length - 1; i >= 0; i--) {
      const candidate = appGoButtons[i];
      if (candidate.contains(target)) return candidate;
    }
  }
  return null;
}
function isPagerElementDisabled(element) {
  if (element.getAttribute("aria-disabled") === "true" || element.classList.contains("dijitDisabled")) return true;
  const parent = element.parentElement;
  if (parent?.classList.contains("dijitDisabled")) return true;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display === "none" || computedStyle.visibility === "hidden";
}
export class AdpRecruiting extends BaseFiller {
  declare coverLetterObserver: any;
  declare currentLocation: any;
  declare disableUploadResume: any;
  declare lastCoverLetterStatus: any;
  declare recruitingPagerCaptureHandler: any;
  declare ruleAnswerRecords: any;
  declare selectOptionCache: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillCheckBoxesField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => fillCustomSelectField(rule?.$input, values, this.currentLocation),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => fillRadioGroupField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, values) => fillNativeMultiSelectField(rule.$input, (Array.isArray(values) ? values : [values]).map(String)),
        options: {
          expectArray: true
        }
      }
    };
  }
  async extractFormRules() {
    const rules = await getRules({
      optionCache: this.selectOptionCache
    });
    return rules.filter(rule => !isOptionalAdpSmsConsentRule(rule));
  }
  getSiteName() {
    return "adp-recruiting";
  }
  formatAnswer(response) {
    return formatAnswer(response);
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  async executeSiteSpecificSteps() {}
  isCountryRule(rule) {
    return rule.type === FIELD_TYPE.SELECT && /^country$/i.test(rule.label);
  }
  isStateProvinceRule(rule) {
    if (rule.type !== FIELD_TYPE.SELECT) return false;
    const normalizedLabel = rule.label.replace(/[^a-z]/gi, "").toLowerCase();
    return ["state", "province", "stateprovince", "provincestate", "stateregion", "stateterritory", "stateprov", "stateprovinceterritory"].includes(normalizedLabel);
  }
  getRulesWithoutClientLocationRules(rules) {
    return rules.filter(rule => !this.isCountryRule(rule) && !this.isStateProvinceRule(rule));
  }
  async fillRegularFields(rules) {
    const operations = this.getRecruitingRegularOperations(this.getRulesWithoutClientLocationRules(rules));
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  rememberRuleAnswers(rules, answer) {
    for (const [rule, ruleAnswers] of buildRecruitingRuleAnswerRecords(rules, answer)) this.ruleAnswerRecords.set(rule, ruleAnswers);
  }
  getRecruitingRegularOperations(rules) {
    return rules.flatMap(rule => getRegularOperations([rule], this.ruleAnswerRecords.get(rule) || this.answer.regular, this.operationConfig));
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    const answer = await super.requestFormAnswers(rules, fromAgent, options);
    if (answer && typeof answer !== "string") this.rememberRuleAnswers(rules, answer);
    return answer;
  }
  async filterNewComboQuestionRules(rules) {
    return this.getRulesWithoutClientLocationRules(rules).filter(rule => !isAdpRecruitingVsidRaceRule(rule));
  }
  async fillCountryRuleDirectly(rules, location) {
    const countryRule = rules.find(rule => this.isCountryRule(rule));
    if (!countryRule) return false;
    const countryValue = normalizeRecruitingCountryValue(location.country);
    if (!countryValue) {
      this.progressTracker.updateMissedProgress(countryRule.label);
      return false;
    }
    const isFilled = await fillCustomSelectField(countryRule.$input, countryValue, location);
    if (isFilled) this.progressTracker.updateFilledProgress(countryRule.label);else this.progressTracker.updateMissedProgress(countryRule.label);
    return isFilled;
  }
  async fillStateRuleDirectly(rules, location) {
    const stateRule = rules.find(rule => this.isStateProvinceRule(rule));
    if (!stateRule) return false;
    const stateValue = location.state.trim();
    if (!stateValue) {
      this.progressTracker.updateMissedProgress(stateRule.label);
      return false;
    }
    const isFilled = await fillCustomSelectField(stateRule.$input, stateValue, location);
    if (isFilled) this.progressTracker.updateFilledProgress(stateRule.label);else this.progressTracker.updateMissedProgress(stateRule.label);
    return isFilled;
  }
  async checkCoverLetter() {
    const reportCoverLetterStatus = () => {
      const status = getRecruitingCoverLetterStatus();
      if (status !== this.lastCoverLetterStatus) {
        this.lastCoverLetterStatus = status;
        console.info("[ADP Recruiting][Documents] cover letter availability", {
          status
        });
        postCoverLetterStatus(status);
      }
    };
    reportCoverLetterStatus();
    if (!this.coverLetterObserver && document.body) {
      this.coverLetterObserver = new MutationObserver(reportCoverLetterStatus);
      this.coverLetterObserver.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  }
  queueCoverLetterUpload() {
    const coverLetterStatus = getRecruitingCoverLetterStatus();
    if (!coverLetterStatus) return;
    this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (!this.coverLetter?.coverLetterId || !this.coverLetter.coverLetterName) {
      console.info("[ADP Recruiting][Documents] cover letter payload unavailable");
      this.progressTracker.updateMissedProgress("Cover Letter");
      return;
    }
    const coverLetterPayload = {
      coverLetterId: this.coverLetter.coverLetterId,
      coverLetterName: this.coverLetter.coverLetterName,
      markdown: this.coverLetter.markdown,
      useLegacyDownload: this.coverLetter.useLegacyDownload
    };
    this.taskQueue.add(async () => {
      try {
        await uploadCoverLetter(coverLetterPayload, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        console.error("[ADP Recruiting][Documents] cover letter upload failed", {
          reason: error instanceof Error ? error.name : "unknown"
        });
        this.progressTracker.updateMissedProgress("Cover Letter");
      }
    });
  }
  async uploadResumeOnly() {
    const hasResumeInput = hasResumeUploadInput();
    this.progressTracker.setFieldsRequiredStatus(hasResumeInput ? [{
      label: "Resume/CV",
      required: true
    }] : []);
    if (hasResumeInput) this.progressTracker.updateMissedProgress("Resume/CV");
    let errorCode = null;
    return (hasResumeInput && !this.disableUploadResume && this.taskQueue.add(async () => {
      try {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        this.progressTracker.updateMissedProgress("Resume/CV");
        if (error instanceof ResumeMissingCodeError || error instanceof Error && error.message === NO_RESUME_FOUND_ERROR) {
          errorCode = error instanceof ResumeMissingCodeError ? error.message : CUSTOM_ERROR_CODES.RESUME_MISSING_KEY;
          sendHttpStatusMessage(errorCode);
          return;
        }
        console.error("[ADP Recruiting] resume-only upload failed:", error);
      }
    }), this.queueCoverLetterUpload(), await this.taskQueue.run(), errorCode) ? errorCode : (postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace), this.progressTracker.generateFinalProgress());
  }
  async fillDeferredAdpRecruitingVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent) {
    await fillDeferredAdpVsidRace({
      logPrefix: "[ADP Recruiting]",
      deferredRaceRules,
      hasVsidRaceDependency,
      isRaceRequiredAfterEthnicity: isAdpRecruitingVsidRaceRequiredAfterEthnicity,
      getEnabledRaceRule: getEnabledAdpRecruitingVsidRaceRule,
      markRequired: raceRule => this.progressTracker.updateFieldRequiredStatus(raceRule),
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
      getOperation: raceRule => this.operationConfig[raceRule.type],
      getRegularAnswers: () => this.answer.regular
    });
  }
  async doFillForm(fromAgent) {
    this.resetFalconResponseAccumulator();
    this.selectOptionCache = new Map();
    this.ruleAnswerRecords = new WeakMap();
    if (this.recruitingPagerCaptureHandler) {
      document.removeEventListener("click", this.recruitingPagerCaptureHandler, true);
      this.recruitingPagerCaptureHandler = null;
    }
    if (await tryFillAdpSignIn(this.progressTracker, () => this.taskQueue.clear())) return this.finalizeFillForm();
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
    this.taskQueue.add(async () => {
      await preclickAddButtons();
    });
    await this.taskQueue.run();
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.currentLocation = {
      country: resolveAutofillCountry(autofillInfo?.location?.country),
      state: String(autofillInfo?.location?.state ?? "").trim()
    };
    const formRules = await this.extractAndPrepareFormRules();
    const {
      readyRules,
      deferredRaceRules
    } = partitionAdpRecruitingVsidRaceRules(formRules);
    const hasVsidRaceDependency = hasAdpRecruitingVsidRaceDependency();
    this.progressTracker.setFieldsRequiredStatus(readyRules);
    if (readyRules.length === 0) {
      if (hasResumeUploadInput() || getRecruitingCoverLetterStatus()) {
        const now = Date.now();
        this.timeTrace.requestStartTime = now;
        this.timeTrace.fillStartTime = now;
        return await this.uploadResumeOnly();
      }
      return this.progressTracker.generateFinalProgress();
    }
    try {
      if (!this.token) this.token = await getSiteToken();
      this.timeTrace.requestStartTime = Date.now();
      const falconResponseRun = this.captureFalconResponseRun();
      const response = await getElementRules(readyRules, "adp-recruiting", this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
      this.recordFalconResponse(response, falconResponseRun);
      this.answer = formatAnswer(response);
      this.rememberRuleAnswers(readyRules, this.answer);
      this.timeTrace.fillStartTime = Date.now();
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
    }
    checkpoint();
    const submitButtonText = getSubmitButtonText();
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
    await this.fillCountryRuleDirectly(readyRules, this.currentLocation);
    await this.fillStateRuleDirectly(readyRules, this.currentLocation);
    const regularRules = this.getRulesWithoutClientLocationRules(readyRules);
    const regularOperations = this.getRecruitingRegularOperations(regularRules);
    for (const operation of regularOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    await this.fillDeferredAdpRecruitingVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent);
    const autofilledRules = await this.runComboQuestionAutofillIfNeeded([...readyRules, ...deferredRaceRules], fromAgent);
    if (typeof autofilledRules === "string") return autofilledRules;
    const educationReporter = createSequentialSectionResultReporter("education", this.progressTracker, "education");
    let isEducationSkipped = false;
    for (let i = 0; i < this.answer.education.length; i++) {
      const education = this.answer.education[i];
      const eduRules = await getEduRules();
      const educationOperations = getEducationOperations(eduRules, [education], this.operationConfig, undefined, {
        ...educationReporter.forRecord(i, eduRules.slice(0, 1)),
        onSkipped: () => {
          isEducationSkipped = true;
        }
      });
      for (const educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run();
      if (isEducationSkipped) break;
    }
    if (isEducationSkipped) this.progressTracker.updateMissedProgress("Education");else if (this.answer.education.length > 0) this.progressTracker.updateFilledProgress("Education");
    const employmentReporter = createSequentialSectionResultReporter("employment", this.progressTracker, "experience");
    let isEmploymentSkipped = false;
    for (let j = 0; j < this.answer.workExperience.length; j++) {
      const experience = this.answer.workExperience[j];
      const visibleEmploymentCount = getVisibleEmploymentCount();
      if (j >= visibleEmploymentCount) {
        this.taskQueue.add(async () => {
          await addSingleEmploymentSection();
        });
        await this.taskQueue.run();
      }
      const expRules = await getExpRules();
      const employmentOperations = getEmploymentOperations(expRules, [experience], this.operationConfig, undefined, {
        ...employmentReporter.forRecord(j, expRules.slice(0, 1)),
        onSkipped: () => {
          isEmploymentSkipped = true;
        }
      });
      for (const employmentOperation of employmentOperations) this.taskQueue.add(employmentOperation);
      await this.taskQueue.run();
      if (isEmploymentSkipped) break;
    }
    if (isEmploymentSkipped) this.progressTracker.updateMissedProgress("Employment");else if (this.answer.workExperience.length > 0) this.progressTracker.updateFilledProgress("Employment");
    const hasResumeInput = hasResumeUploadInput();
    if (hasResumeInput) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    if (hasResumeInput && !this.disableUploadResume) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });else if (hasResumeInput) this.progressTracker.updateMissedProgress("Resume/CV");
    this.queueCoverLetterUpload();
    this.taskQueue.add(() => {});
    await this.taskQueue.run();
    syncFilledTextProgressFromCurrentValues(autofilledRules, this.progressTracker.fieldStatus, this.progressTracker.updateFilledProgress);
    const formSnapshot = getFormSnapshot();
    const reportingFields = snapshotAutofillReportingFields(this.progressTracker.fieldStatus.fieldRequiredStatus);
    this.recruitingPagerCaptureHandler = event => {
      const pagerNextElement = findPagerNextElement(event.target);
      if (pagerNextElement?.isConnected) if (!isPagerElementDisabled(pagerNextElement)) submitHandler(formSnapshot, this.answer, reportingFields);
    };
    document.addEventListener("click", this.recruitingPagerCaptureHandler, true);
    postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: this.progressTracker.fieldStatus
    }), {
      targetOrigin: "*"
    });
    return this.progressTracker.generateFinalProgress();
  }
  submitApplication() {}
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.recruitingPagerCaptureHandler = null;
    this.currentLocation = {
      country: "",
      state: ""
    };
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 500;
    this.comboQuestionMaxRounds = 20;
    this.selectOptionCache = new Map();
    this.ruleAnswerRecords = new WeakMap();
    this.coverLetterObserver = null;
    this.lastCoverLetterStatus = null;
  }
}
