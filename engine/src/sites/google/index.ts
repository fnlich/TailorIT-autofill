import { BaseFiller } from "../base-filler";
import { agentTailorId, agentResumeId } from "../../fill/session";
import { getSiteToken, initUserData, HTTPError, ResumeMissingCodeError, getRegularOperations, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { markTextCoverLetterRules, withoutCoverLetterRules } from "../../fill/methods/cover-letter";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { beginFalconResponseAnswerRequest } from "../falcon-answer-tracking";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { GOOGLE_STEP_CHANGE_EVENT } from "../../core/pagenation";
import { DEFAULT_RADIO_ANSWERS, COUNTRY_CODE_SETTLE_DELAY_MS, DEGREE_QUESTION_LABEL } from "../../constants/sites/google";
export { GOOGLE_STEP_CHANGE_EVENT } from "../../core/pagenation";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, fillFormsSelect, fillFormsCheckbox, fillFormsRadioGroup, preFillForm, sendAdvanceTrackingEvent, removeResume, uploadResume, clickSubmitButton, resetFormBaselineBeforeFetch, getDefaultEmailFromPage, collapseOpenComboboxes, syncContactAdditionalSlots, waitForAdditionalEmailInputsReady, retryFillAdditionalEmailsIfNeeded, hasSelectedGooglePhoneCountryCode, addHigherEducationDegreeSection, syncWorkExperienceSlots, uploadFormsResume, sendFormsAdvanceSnapshot } from "./operations";
import { GOOGLE_SKILLS_LABEL, fillGoogleSkillsAutocomplete } from "./skills-operation";
import { findStepAdvanceButton, getCoverLetterStatus, isGoogleFormsPage, isAdvanceButton, extractGoogleFormsRules, extractRules, getGoogleFormsSnapshot, getFormSnapshot, waitForGooglePageClean, stageGooglePhoneCountryCodeRules, isGooglePhoneCountryCodeRule, getHigherEducationRules, getStructuredEducationSnapshot, isStructuredSectionFilled, findWorkExperienceSection, getWorkExperienceRules, getStructuredWorkExperienceSnapshot, getCurrentStepFingerprint, getFormsPageFingerprint, isFormsAdvanceButton, GoogleTrackingManager } from "./rules";
import { getGoogleOperationConfigOverrides, normalizeGoogleSkillsItems, serializeRulesForApi, requestGoogleFormAnswers, formatAnswer, normalizeEmailsForContactDetails, mapEducationRecordToRegular, attachGoogleEmploymentRuleContext } from "./answer";
export function getCurrentAdvanceButton() {
  try {
    const advanceButton = findStepAdvanceButton();
    if (!advanceButton) return null;
    const buttonText = (advanceButton.innerText ?? advanceButton.textContent ?? "").trim().toLowerCase();
    const ariaLabel = (advanceButton.getAttribute("aria-label") ?? "").trim().toLowerCase();
    const isApply = buttonText === "apply" || ariaLabel === "apply";
    if (isApply) return {
      element: advanceButton,
      type: "submit"
    };
    const isContinue = buttonText.includes("continue") || ariaLabel.includes("continue");
    const isSubmit = buttonText.includes("submit") || ariaLabel.includes("submit");
    if (isContinue) return {
      element: advanceButton,
      type: "continue"
    };
    if (isSubmit) return {
      element: advanceButton,
      type: "submit"
    };
    return {
      element: advanceButton,
      type: "continue"
    };
  } catch (error) {
    return null;
  }
}
export function clickAdvanceButton(button) {
  try {
    if (!button?.isConnected) return;
    button.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
    button.focus();
    const rect = button.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2;
    const clientY = rect.top + rect.height / 2;
    const mouseEventInit = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX,
      clientY
    };
    button.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
    button.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
    button.dispatchEvent(new MouseEvent("click", mouseEventInit));
  } catch {}
}
export class Google extends BaseFiller {
  declare static ADVANCE_TRACKING_TIMEOUT_MS: any;
  declare _delegatedAdvanceTrackingBound: any;
  declare _formsAdvanceBound: any;
  declare _resumeUploaded: any;
  declare autofillCountry: any;
  declare disableUploadResume: any;
  declare tracking: any;
  getSiteName() {
    return "google";
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCoverLetterStatus());
  }
  buildOperationConfig() {
    const baseConfig = super.buildOperationConfig();
    const googleOverrides = getGoogleOperationConfigOverrides({
      handlers: this.getFieldHandlers(),
      progressTracker: this.progressTracker,
      createOperationHandler: this.createOperationHandler
    });
    return {
      ...baseConfig,
      ...googleOverrides
    };
  }
  getFieldHandlers() {
    return isGoogleFormsPage() ? this.getFormsFieldHandlers() : {
      [FIELD_TYPE.TEXT]: async (rule, answer) => {
        if (rule.label === GOOGLE_SKILLS_LABEL) {
          const skillItems = normalizeGoogleSkillsItems(answer);
          return fillGoogleSkillsAutocomplete(rule.$input, skillItems, {
            onInterruptedResult: interruptedResult => this.progressTracker.updateFieldItemProgress(rule.label, interruptedResult)
          });
        }
        const textValue = Array.isArray(answer) ? answer[0] : answer;
        return fillInputTextField(rule.$input, String(textValue ?? ""), rule);
      },
      [FIELD_TYPE.SELECT]: (rule, answer) => fillSelectField(rule, answer),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => fillCheckboxField(rule, answer),
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => fillRadioGroupFiled(rule, answer)
    };
  }
  getFormsFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, answer) => {
        const textValue = Array.isArray(answer) ? answer[0] : answer;
        return fillInputTextField(rule.$input, String(textValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, answer) => fillFormsSelect(rule, answer),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => fillFormsCheckbox(rule, answer),
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => fillFormsRadioGroup(rule, answer)
    };
  }
  async initializeFillForm() {
    await super.initializeFillForm();
    if (isGoogleFormsPage()) this.ensureFormsAutoAdvance();else this.ensureDelegatedAdvanceTracking();
  }
  async runPreFillForm() {
    this.autofillCountry = "";
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.autofillCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    await preFillForm();
  }
  static {
    this.ADVANCE_TRACKING_TIMEOUT_MS = 5000;
  }
  ensureDelegatedAdvanceTracking() {
    if (!this._delegatedAdvanceTrackingBound) {
      this._delegatedAdvanceTrackingBound = true;
      document.body.addEventListener("click", event => {
        if (!isAdvanceButton(event.target)) return;
        const advanceButton = (event.target as HTMLElement).closest("button") ?? (event.target as HTMLElement).closest('div[role="button"]');
        if (!advanceButton) return;
        const timeoutPromise = new Promise(resolve => setTimeout(resolve, Google.ADVANCE_TRACKING_TIMEOUT_MS));
        Promise.race([sendAdvanceTrackingEvent(this.tracking, () => this.getSiteName()), timeoutPromise]);
        setTimeout(() => window.dispatchEvent(new CustomEvent(GOOGLE_STEP_CHANGE_EVENT)), 800);
        setTimeout(() => window.dispatchEvent(new CustomEvent(GOOGLE_STEP_CHANGE_EVENT)), 1500);
      }, true);
    }
  }
  async extractFormRules() {
    return isGoogleFormsPage() ? extractGoogleFormsRules() : extractRules({
      eagerSelectOptions: false
    });
  }
  async getAutofillSnapshot(_formRules) {
    if (isGoogleFormsPage()) return getGoogleFormsSnapshot();
    const rules = await extractRules({
      eagerSelectOptions: false,
      silentLog: true
    });
    return getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    if (isGoogleFormsPage()) return getGoogleFormsSnapshot();
    const rules = await extractRules({
      eagerSelectOptions: false,
      silentLog: true
    });
    return getFormSnapshot(rules);
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return {};
  }
  async handleResumeUpload() {
    let isResumeUploaded = false;
    if (this.disableUploadResume) this.taskQueue.add(async () => {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    });else this.taskQueue.add(async () => {
      isResumeUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
    this._resumeUploaded = isResumeUploaded;
  }
  async fetchFormAnswers(rules, fromAgent) {
    const falconAnswerRequest = beginFalconResponseAnswerRequest();
    try {
      const waitForSiteToken = async () => {
        const startTime = Date.now();
        let attempt = 0;
        while (Date.now() - startTime < 6000) {
          attempt++;
          const siteToken = ((await getSiteToken()) ?? "").toString().trim();
          if (siteToken) return siteToken;
          await delay(Math.min(800, 200 + 150 * attempt));
        }
        return "";
      };
      if (!this.token) this.token = await waitForSiteToken();
      if (!this.token) {
        sendHttpStatusMessage("TOKEN_MISSING");
        return "TOKEN_MISSING";
      }
      const elements = serializeRulesForApi(rules);
      if (!elements?.length) {
        sendHttpStatusMessage("NO_ELEMENTS");
        return "NO_ELEMENTS";
      }
      const answerResponse = await requestGoogleFormAnswers({
        elements,
        token: this.token,
        getSiteName: this.getSiteName(),
        fromAgent: !!(fromAgent || agentTailorId || agentResumeId),
        resumeId: this.resumeInfo?.id,
        tailorId: this.resumeInfo?.tailorId
      });
      if (answerResponse) this.answer = initUserData(answerResponse, falconAnswerRequest);
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
    }
    checkpoint();
  }
  getSubmitButtonSelector() {
    return './/button[contains(@aria-label, "Submit") or contains(., "Submit")]';
  }
  submitApplication() {
    try {
      clickSubmitButton(this.getSubmitButtonSelector());
    } catch {}
  }
  async doFillForm(fromAgent = false) {
    if (isGoogleFormsPage()) return this.fillFormForGoogleForms(fromAgent);
    await this.initializeFillForm();
    await waitForGooglePageClean();
    this.tracking.startOrResumeRun();
    const formRoot = document.body;
    await resetFormBaselineBeforeFetch(formRoot);
    for (const [groupLabel, expectedValue] of Object.entries(DEFAULT_RADIO_ANSWERS)) {
      const radioGroup = formRoot.querySelector(`[role="radiogroup"][aria-label="${groupLabel}"]`);
      if (!radioGroup) continue;
      const targetRadio = Array.from(radioGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]')).find(radio => radio.value.toLowerCase() === expectedValue);
      if (targetRadio && !targetRadio.checked) targetRadio.click();
    }
    await delay(300);
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof fetchResult === "string") return fetchResult;
    this.answer = formatAnswer(this.answer, {
      autofillCountry: this.autofillCountry
    });
    await this.handleResumeUpload();
    await delay(600);
    const regularAnswer = this.answer.regular;
    const defaultEmail = getDefaultEmailFromPage(formRoot);
    const normalizedEmails = normalizeEmailsForContactDetails(regularAnswer, defaultEmail);
    if (normalizedEmails.regular !== regularAnswer) this.answer.regular = normalizedEmails.regular;
    const additionalEmailCount = normalizedEmails.additionalEmailCount;
    const additionalPhoneCount = Array.isArray(this.answer.regular.Phone) ? Math.max(0, this.answer.regular.Phone.length - 1) : 0;
    await this.fillCareersContactAndRegular(formRoot, rules, additionalEmailCount, additionalPhoneCount);
    await this.fillCareersEducationIfNeeded();
    await this.fillCareersWorkExperienceIfNeeded(formRoot);
    await this.fillCoverLetterFields();
    await collapseOpenComboboxes();
    await this.fillDeferredGooglePhoneNumber();
    await this.recordCareersSnapshot();
    return await this.finalizeFillForm();
  }
  async fillCareersContactAndRegular(formRoot, initialRules, additionalEmailCount, additionalPhoneCount) {
    await syncContactAdditionalSlots(formRoot, additionalEmailCount, additionalPhoneCount);
    await waitForAdditionalEmailInputsReady(formRoot, additionalEmailCount);
    const rules = additionalEmailCount > 0 || additionalPhoneCount > 0 ? markTextCoverLetterRules(await this.extractAndPrepareFormRules()) : initialRules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    const regularRules = withoutCoverLetterRules(rules);
    const runRegularOperations = async rulesToFill => {
      const operations = getRegularOperations(rulesToFill, this.answer.regular, this.operationConfig);
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    };
    const stagedRules = stageGooglePhoneCountryCodeRules(regularRules, []);
    if (stagedRules.countryCodeRules.length > 0) {
      await runRegularOperations(stagedRules.countryCodeRules);
      await delay(COUNTRY_CODE_SETTLE_DELAY_MS);
      const refreshedRules = await extractRules({
        eagerSelectOptions: false,
        silentLog: true
      });
      const restagedRules = stageGooglePhoneCountryCodeRules(regularRules, refreshedRules);
      await runRegularOperations(restagedRules.postPhoneRules);
    } else await runRegularOperations(regularRules);
    await delay(300);
    await collapseOpenComboboxes();
    const latestRules = await extractRules({
      eagerSelectOptions: false,
      silentLog: true
    });
    const regularAnswer = this.answer.regular;
    const locationRules = latestRules.filter(rule => {
      const label = (rule.label || "").trim().toLowerCase();
      const isCountryRule = label === "country / region" || label === "country" || label === "country/region";
      if (isCountryRule) return true;
      const isStateRule = label === "state / province" || label === "state";
      if (!isStateRule) return false;
      const stateAnswer = label === "state / province" ? regularAnswer["State / province"] : regularAnswer.State;
      return String(stateAnswer ?? "").trim() !== "";
    });
    if (locationRules.length > 0) {
      const locationOperations = getRegularOperations(locationRules, regularAnswer, this.operationConfig);
      for (const locationOperation of locationOperations) this.taskQueue.add(locationOperation);
      await this.taskQueue.run();
    }
    await retryFillAdditionalEmailsIfNeeded(formRoot, this.answer.regular, additionalEmailCount);
  }
  async fillDeferredGooglePhoneNumber() {
    const initialRules = withoutCoverLetterRules(await this.extractAndPrepareFormRules());
    const stagedRules = stageGooglePhoneCountryCodeRules(initialRules, []);
    if (stagedRules.countryCodeRules.length === 0) return;
    const runRegularOperations = async rulesToFill => {
      const operations = getRegularOperations(rulesToFill, this.answer.regular, this.operationConfig);
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    };
    await runRegularOperations(stagedRules.countryCodeRules);
    await delay(COUNTRY_CODE_SETTLE_DELAY_MS);
    const refreshedRules = withoutCoverLetterRules(await this.extractAndPrepareFormRules());
    const restagedRules = stageGooglePhoneCountryCodeRules(initialRules, refreshedRules);
    const regularAnswer = this.answer.regular;
    const callingCodeAnswer = Array.isArray(regularAnswer["Country calling code"]) ? regularAnswer["Country calling code"][0] : regularAnswer["Country calling code"];
    const callingCode = String(callingCodeAnswer ?? "").trim();
    if (callingCode) {
      const countryCodeRules = refreshedRules.filter(isGooglePhoneCountryCodeRule);
      if (restagedRules.phoneRules.length !== 1 || countryCodeRules.length !== 1) return;
      const phoneInput = restagedRules.phoneRules[0].$input;
      const countryCodeInput = countryCodeRules[0].$input;
      if (!phoneInput || !countryCodeInput || !hasSelectedGooglePhoneCountryCode(countryCodeInput, phoneInput, callingCode)) return;
      const expectedDialCode = callingCode.match(/\+\d{1,4}/)?.[0];
      const currentDialCode = phoneInput.value.trim().match(/^\+\d{1,4}/)?.[0];
      if (expectedDialCode && currentDialCode && currentDialCode !== expectedDialCode) return;
    }
    await runRegularOperations(restagedRules.phoneRules);
  }
  async fillCareersEducationIfNeeded() {
    if (this.answer.regular[DEGREE_QUESTION_LABEL]?.toString().toLowerCase() !== "yes") return;
    const educationRecords = Array.isArray(this.answer.education) ? this.answer.education : [];
    const educationAnswers = educationRecords.length > 0 ? educationRecords.map(record => mapEducationRecordToRegular(record)) : [mapEducationRecordToRegular(this.answer.regular)];
    if (educationAnswers.length === 0) return;
    await addHigherEducationDegreeSection(educationAnswers.length);
    await delay(500);
    const educationRules = await getHigherEducationRules(false);
    if (educationRules.length === 0) return;
    setSectionResultFocusRules("education", educationRules);
    let isSkipped = false;
    const educationOperations = getEducationOperations(educationRules, educationAnswers, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onSkipped: () => {
        isSkipped = true;
      }
    });
    for (const operation of educationOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    if (isSkipped) {
      this.progressTracker.updateMissedProgress("Education");
      return;
    }
    const educationSnapshot = await getStructuredEducationSnapshot(false);
    if (isStructuredSectionFilled(educationSnapshot, educationRules)) this.progressTracker.updateFilledProgress("Education");else this.progressTracker.updateMissedProgress("Education");
  }
  async fillCareersWorkExperienceIfNeeded(formRoot) {
    if (!findWorkExperienceSection(formRoot)) return;
    const workExperiences = this.answer.regular["Work experience"];
    if (!Array.isArray(workExperiences) || workExperiences.length === 0) return;
    await syncWorkExperienceSlots(formRoot, workExperiences.length);
    await delay(500);
    let isSkipped = false;
    const rowResultsByIndex = new Map();
    const fillWorkExperienceRules = async (overrideRules?) => {
      const rulesToFill = overrideRules ?? getWorkExperienceRules();
      if (rulesToFill.length <= 0) return;
      const hasOriginalRowIndex = rulesToFill.some(rule => rule.__originalRowIndex !== undefined);
      const rowAnswers = hasOriginalRowIndex ? rulesToFill.map(rule => workExperiences[rule.__originalRowIndex] ?? {}) : workExperiences;
      const contextualRules = attachGoogleEmploymentRuleContext(rulesToFill, rowAnswers);
      setSectionResultFocusRules("employment", hasOriginalRowIndex ? getWorkExperienceRules() : contextualRules);
      const employmentOperations = getEmploymentOperations(contextualRules, rowAnswers, this.operationConfig, undefined, {
        onSectionResultChanged: sectionResult => {
          for (const row of sectionResult.rows) {
            const originalIndex = rulesToFill[row.index].__originalRowIndex ?? row.index;
            const previousRow = rowResultsByIndex.get(originalIndex);
            const fieldsByLabel = new Map((previousRow?.fields ?? []).map(previousField => [previousField.label, previousField]));
            for (const field of row.fields) fieldsByLabel.set(field.label, field);
            const mergedFields = [...fieldsByLabel.values()];
            rowResultsByIndex.set(originalIndex, {
              ...previousRow,
              ...row,
              index: originalIndex,
              fields: mergedFields,
              status: mergedFields.some((fieldResult: any) => fieldResult.status === "skipped") ? "skipped" : mergedFields.some((fieldResult: any) => fieldResult.status === "missed") ? "missed" : mergedFields.length > 0 && mergedFields.every((fieldResult: any) => fieldResult.status === "filled") ? "filled" : "pending"
            });
          }
          this.progressTracker.updateSectionResult({
            ...sectionResult,
            rows: [...rowResultsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index)
          });
        },
        onSkipped: () => {
          isSkipped = true;
        }
      });
      for (const operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    };
    const getMissingWorkExperienceRules = (snapshotRows, rowRules) => {
      const isTruthyAnswer = value => {
        const normalized = String(value ?? "").trim().toLowerCase();
        return normalized === "true" || normalized === "yes" || normalized === "1" || normalized === "y";
      };
      const hasValue = value => String(value ?? "").trim() !== "";
      const hasAnswerForLabel = (experience, label) => {
        const candidates = label === "State" || label === "State / province" ? [experience.State, experience["State / province"]] : [experience[label]];
        return candidates.some(candidate => candidate != null && (typeof candidate === "boolean" || (typeof candidate === "number" ? !Number.isNaN(candidate) : Array.isArray(candidate) ? candidate.some(item => hasValue(item)) : typeof candidate === "string" && candidate.trim() !== "")));
      };
      const retryRules = [];
      rowRules.forEach((rowRule, rowIndex) => {
        const labeledChildren = (rowRule.children ?? []).filter(child => !!child?.label);
        if (labeledChildren.length === 0) return;
        const rowAnswer = workExperiences[rowIndex] && typeof workExperiences[rowIndex] === "object" ? workExperiences[rowIndex] : {};
        const expectedChildren = labeledChildren.filter(child => !!child?.label && (child.required === true || hasAnswerForLabel(rowAnswer, child.label)));
        if (expectedChildren.length === 0) return;
        const rowSnapshot = snapshotRows[rowIndex] ?? {};
        const isCurrentJob = isTruthyAnswer(rowSnapshot["This is your current job"]);
        const missingLabels = new Set();
        for (const child of expectedChildren) {
          const childLabel = child.label;
          if (childLabel && (!isCurrentJob || childLabel !== "End Month" && childLabel !== "End Year")) {
            if (childLabel === "State" || childLabel === "State / province") {
              if (hasValue(rowSnapshot.State) || hasValue(rowSnapshot["State / province"])) continue;
              missingLabels.add(childLabel);
              continue;
            }
            if (!hasValue(rowSnapshot[childLabel])) missingLabels.add(childLabel);
          }
        }
        if (missingLabels.size === 0) return;
        const missingChildren = labeledChildren.filter(child => missingLabels.has(child.label));
        if (missingChildren.length !== 0) retryRules.push({
          ...rowRule,
          children: missingChildren,
          __originalRowIndex: rowIndex
        });
      });
      return retryRules;
    };
    await fillWorkExperienceRules();
    if (isSkipped) {
      this.progressTracker.updateMissedProgress("Employment");
      return;
    }
    let workExperienceSnapshot = getStructuredWorkExperienceSnapshot();
    let workExperienceRules = getWorkExperienceRules();
    const missingRules = getMissingWorkExperienceRules(workExperienceSnapshot, workExperienceRules);
    if (missingRules.length > 0) {
      await delay(400);
      await collapseOpenComboboxes();
      workExperienceSnapshot = getStructuredWorkExperienceSnapshot();
      workExperienceRules = getWorkExperienceRules();
      const remainingRules = getMissingWorkExperienceRules(workExperienceSnapshot, workExperienceRules);
      if (remainingRules.length > 0) await fillWorkExperienceRules(remainingRules);
      if (isSkipped) {
        this.progressTracker.updateMissedProgress("Employment");
        return;
      }
      workExperienceSnapshot = getStructuredWorkExperienceSnapshot();
      workExperienceRules = getWorkExperienceRules();
    }
    setSectionResultFocusRules("employment", workExperienceRules);
    if (isStructuredSectionFilled(workExperienceSnapshot, workExperienceRules)) this.progressTracker.updateFilledProgress("Employment");else this.progressTracker.updateMissedProgress("Employment");
  }
  async recordCareersSnapshot() {
    const rules = await extractRules({
      eagerSelectOptions: false,
      silentLog: true
    });
    const formSnapshot = await getFormSnapshot(rules);
    const educationSnapshot = await getStructuredEducationSnapshot(false);
    const employmentSnapshot = getStructuredWorkExperienceSnapshot();
    const stepFingerprint = getCurrentStepFingerprint();
    this.tracking.recordAutofillSnapshot(stepFingerprint, formSnapshot, {
      education: educationSnapshot,
      employment: employmentSnapshot
    });
  }
  async fillFormForGoogleForms(fromAgent) {
    await this.initializeFillForm();
    this.tracking.startOrResumeRun();
    if (!this.disableUploadResume) {
      this.taskQueue.add(async () => {
        await uploadFormsResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
      });
      await this.taskQueue.run();
    }
    const rules = this.prepareCoverLetterRules(await extractGoogleFormsRules());
    this.progressTracker.setFieldsRequiredStatus(rules);
    const fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof fetchResult === "string") return fetchResult;
    if (this.answer) try {
      this.answer = formatAnswer(this.answer, {
        autofillCountry: this.autofillCountry
      });
    } catch {}
    await this.runFormsRegularFill(rules);
    await this.fillCoverLetterFields();
    this.recordFormsSnapshot();
    return await this.finalizeFillForm();
  }
  async runFormsRegularFill(rules) {
    const regularAnswer = this.answer?.regular || {};
    const operations = getRegularOperations(withoutCoverLetterRules(rules), regularAnswer, this.operationConfig);
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  recordFormsSnapshot() {
    this.tracking.recordAutofillSnapshot(getFormsPageFingerprint(), getGoogleFormsSnapshot(), {
      education: [],
      employment: []
    });
  }
  ensureFormsAutoAdvance() {
    if (!this._formsAdvanceBound) {
      this._formsAdvanceBound = true;
      document.body.addEventListener("click", event => {
        if (isFormsAdvanceButton(event.target)) sendFormsAdvanceSnapshot(this.tracking, () => this.getSiteName());
      }, true);
    }
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.tracking = new GoogleTrackingManager();
    this.autofillCountry = "";
    this._delegatedAdvanceTrackingBound = false;
    this._formsAdvanceBound = false;
    this._resumeUploaded = false;
  }
}
