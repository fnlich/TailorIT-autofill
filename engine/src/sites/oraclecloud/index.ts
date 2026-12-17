import { sendToBackground } from "../../platform/messaging";
import { requestOracleProfileSnapshot } from "../../core/oraclecloud-profile-snapshot";
import { resolveAutofillCountry, hasExplicitAutofillCountry } from "../../fill/shared/autofill-country";
import { getElementRules, findValueInRecord, getRegularOperations, HTTPError, ResumeMissingCodeError, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { checkpoint, CancelledError, updateCurrentField } from "../../fill/methods/cancellation";
import { fillInputTextField, postCoverLetterStatus } from "../../fill/methods/dom";
import { fillOracleQuickTextField } from "./quick-text";
import { fillOracleQuickCheckboxField } from "./quick-checkbox";
import { getOracleQuickRecordValues } from "./quick-record-values";
import { requestOracleEmailContinuation } from "./email-continuation";
import { waitForCondition } from "../../fill/methods/observer";
import { sendHttpStatusMessage, bindSubmitButton } from "../../fill/methods/track";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { BaseFiller, waitForComboQuestionsToSettle, getComboQuestionRuleKey, getNewComboQuestionRules, mergeComboQuestionAnswer } from "../base-filler";
import { isOracleAddressLine1Rule, isOracleAddressLine1PlainInputRule, describeOracleAddressLine1Rule, isOracleAddressLine1SearchRule, resolveOracleAddressLine1Record, getOracleResolvedAddressLine1Value, getOracleAddressLine1Value, getOwnedOracleAddressInput, getOracleAddressOwner } from "./address-operation";
import { getOracleEducationRawValues, prepareOracleEducationResumeRecord, prepareOracleEducationRecord } from "./education-raw-values";
import { fillOracleEducationDependentFields, selectOracleEducationDependentAnswer } from "./education-dependent-fields";
import { matchOraclePartialInstitution, planOracleEducationResume, matchOracleMissingMajor, matchOracleMissingSchool, getOracleEmptyEducationDraftClasses, matchOracleDegreeRepair } from "./education-resume";
import { getOracleCorrectedPhoneValue, recoverOraclePhoneValidation } from "./phone-validation-recovery";
import { hasOracleSavedTimelineRecords, getPreservedOracleRecordProgress, preserveOracleRecordEditor, getOracleRecordAnswerBlockers, getOracleRecordSaveBlockers } from "./record-save-guard";
import { clearOracleOptedOutVisualRace, clearOracleDeclinedRaceCheckboxes, selectOracleExplicitRaceOptOut } from "./ethnicity-opt-out";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { getOracleEmploymentDraft, matchesOracleEmploymentDraft, planOracleMissingEmploymentStart, getOracleSoleEmploymentEditButton, planOracleEmploymentResume } from "./employment-resume";
import { fillOracleTextInput } from "./text-input";
import { getOracleIndependentAddressLocation, getOracleIndependentAddressRules, createOracleIndependentAddressOperationConfig } from "./address-recovery";
import { getOracleIndependentRegularRules, createOracleIndependentRegularOperationConfig } from "./record-independent-fields";
import { isOracleAlreadyAppliedPage } from "./application-state";
import { hasCommittedOracleCheckboxGroup, isStaticSelectControl, readOracleSelectCommit, captureOracleTextProgressScopes, bindOracleCommittedFieldProgress } from "./field-progress";
import { getOracleRegularAddressLocation, withOracleRegularAddressLocation, matchesOracleUsAddressGeographyValue, getOracleUsStateSearchContext, inspectOracleUsAddressFacts, isOracleNativeGeographyInput, buildOracleUsAddressFacts } from "./us-address-geography";
import { reportOracleFillingProgress } from "./fill-reporting";
import { settleOracleRecruitmentSourceDetail } from "./source-select";
import { recoverOracleEmptyInlineTimeline } from "./empty-inline-timeline";
import { repairOracleConfirmedDisciplines } from "./confirmed-discipline";
import { waitForOracleEmailFormReady, waitForOracleApplyFormReady } from "./form-readiness";
import { hasOracleCityStateConflict, canFillOracleSelectRule, isOracleAddressDependentRule, needsOracleRecruitmentSourceFallback, resolveOracleRecruitmentPostingUrl, formatAnswer, applyOracleAutofillLocationFallbacks, shouldSkipOracleAddressDependentFill, findOracleSelectOptionIndex, resolveOracleCountryValue, isOraclePostalCodeDependentRule, isOracleCityDependentRule, isOracleProfileCountryRule, excludeOracleProfileCountryRules, isOracleLinkRule, applyOracleProfileLinkAnswers, orderOracleRegularRules, isOraclePhoneCountryCodeField, isOracleRecruitmentSourceDetail } from "./answer";
import { fillSelectField, fillListboxField, fillRadioGroupField, fillDateField, hasOracleCoverLetterSlot, fillCountry, fillOracleProtectedStreet, getOracleResumeAttachmentProgress, ensureOracleLinkRows, waitForOracleEmailGateReady, proceedOracleEmailGateStep, proceedOracleJobDetailToApply, uploadResume, openOracleTimelineEducationCard, saveEducation, saveExperience, cleanEduAndExp, fillSkills, fillLanguages, uploadCoverLetter, oracleSkillsWritable } from "./operations";
import { getRules, getFormSnapshot, getCurrentOracleFormSnapshot, isOracleSkillsRule, isOracleLanguagesRule, createOracleRuleReadContext, getOracleExistingEducationRules, getSectionRowSnapshot, addAndGetWorkRules, getSubmitButtonText, hasOracleEducationSection, addAndGetEduRules, getOracleEducationDependentFields, hasOracleExperienceSection, isOracleAdditionalSkillsOnlyRule } from "./rules";
import { hasOracleQuickResumeImportSlot } from "./quick-resume-import";
import { waitForOracleQuickApplyReady, isOracleQuickApplyPassivePage, isOracleQuickApplyStartPath, getOracleQuickManualEntry } from "./page-ready";
import { resumeOracleExpiredApplication } from "./expired-resume";
import { isOracleEmailGatePath, isOracleApplyPath, normalizeOracleApplyTokenUrl, isOracleQuickApplySectionPath } from "./url";
import { mergeOracleSectionResult, markOracleSectionResultRowMissed } from "./section-results";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { SUBMIT_BUTTON_AUTOMATION_IDS, DEBUG_KEY, SECTION_PATH_PATTERN } from "../../constants/sites/oraclecloud";
function isOracleComboboxDebugEnabled() {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location?.search ?? "").get(DEBUG_KEY) === "1" || window.localStorage?.getItem(DEBUG_KEY) === "1";
  } catch {
    return false;
  }
}
function logOracleFlow(eventName, details = {}) {
  const isAlwaysLogged = eventName.startsWith("profile-item:") || eventName.startsWith("education-major-text:") || eventName === "education:record-route" || eventName === "education:skipped-no-section" || eventName === "education:pre-save-state" || eventName === "education:dependent-fields" || eventName === "record:stopped" || eventName === "education:save-result" || eventName === "education:failed-row-close-result" || eventName === "employment:skipped-no-section" || eventName === "employment:record-route" || eventName === "employment:rules-not-ready" || eventName === "employment:failed-row-close-result" || eventName === "employment:save-result";
  const isDebugEnabled = isOracleComboboxDebugEnabled();
  if (isDebugEnabled || isAlwaysLogged) try {
    const logMethod = isDebugEnabled ? console.warn : console.info;
    logMethod(`[OracleCloud][Flow] ${eventName} ${JSON.stringify({
      t: Date.now(),
      ...details
    })}`);
  } catch {}
}
function describeError(error) {
  if (!error || typeof error !== "object") return {
    errorType: typeof error
  };
  const errorRecord = error;
  return {
    errorType: typeof errorRecord.name === "string" && errorRecord.name ? errorRecord.name : error.constructor?.name ?? "object",
    code: typeof errorRecord.code === "string" ? errorRecord.code : undefined,
    status: typeof errorRecord.status === "number" ? errorRecord.status : typeof errorRecord.statusCode === "number" ? errorRecord.statusCode : undefined,
    hasMessage: typeof errorRecord.message === "string" && errorRecord.message.length > 0
  };
}
function describeResolveResult(resolveResult) {
  const selectedValues = resolveResult?.result?.action === "SELECT_OPTIONS" ? resolveResult.result.selected_values : [];
  return {
    action: resolveResult?.result?.action ?? null,
    selectedValueCount: selectedValues.length,
    selectedValueLengths: selectedValues.map(selectedValue => String(selectedValue ?? "").trim().length)
  };
}
function getButtonText(button) {
  return (button.textContent?.trim() || button.getAttribute("value")?.trim() || button.getAttribute("aria-label")?.trim() || "").replace(/\s+/g, " ").trim();
}
function isApplyFlowPaginationButton(button) {
  return button.classList?.contains("apply-flow-pagination__button") || String(button.className || "").includes("apply-flow-pagination__button");
}
function isMajorRule(rule) {
  const inputName = rule.$input?.getAttribute?.("name");
  const normalizedName = String(inputName || rule.label || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return normalizedName === "major";
}
function isSubmitNavigationButton(button) {
  const automationId = button.getAttribute("data-automation-id");
  if (automationId && SUBMIT_BUTTON_AUTOMATION_IDS.has(automationId)) return true;
  if (!isApplyFlowPaginationButton(button)) return false;
  const buttonText = getButtonText(button).toLowerCase();
  return buttonText === "next" || buttonText === "continue" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("next") || buttonText.includes("continue") || buttonText.includes("submit");
}
export class OracleCloud extends BaseFiller {
  declare activeOracleAddressResolveRun: any;
  declare addressResolveTimeoutMs: any;
  declare coverLetterSlotObserver: any;
  declare currentRunCountry: any;
  declare currentRunCountryCommitted: any;
  declare currentRunRuleReadContext: any;
  declare disableUploadResume: any;
  declare lastCoverLetterStatus: any;
  declare latestAutofillInfo: any;
  declare matchesOracleAddressProgress: any;
  declare oracleAddressOwners: any;
  declare oracleAddressResolveRunId: any;
  declare oraclePlainAddressFacts: any;
  declare oraclePlainAddressStateWrites: any;
  declare oracleSearchAddressCorrections: any;
  declare oracleSearchAddressFacts: any;
  declare savedEducationSnapshots: any;
  declare savedExperienceSnapshots: any;
  declare sectionResults: any;
  declare stopOracleFieldProgress: any;
  declare submitProfileSnapshotAvailable: any;
  declare submitSnapshotScope: any;
  declare submitSnapshotUrl: any;
  declare submitTrackingRules: any;
  declare submitTrackingRulesScope: any;
  mergeSectionResult(sectionKey, sectionResult, mergeOptions) {
    const mergedResult = mergeOracleSectionResult(this.sectionResults[sectionKey], sectionResult, mergeOptions);
    this.sectionResults[sectionKey] = mergedResult;
    this.progressTracker.updateSectionResult(mergedResult);
  }
  markSectionResultRowMissed(sectionKey, rowIndex) {
    const currentResult = this.sectionResults[sectionKey];
    if (!currentResult) return;
    const updatedResult = markOracleSectionResultRowMissed(currentResult, rowIndex);
    this.sectionResults[sectionKey] = updatedResult;
    this.progressTracker.updateSectionResult(updatedResult);
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, answer, record) => {
          const isMajor = isMajorRule(rule);
          const rawMajor = isMajor ? getOracleEducationRawValues(record ?? {}).rawMajor : undefined;
          const fillValue = rawMajor || getOracleCorrectedPhoneValue(rule.$input, answer);
          const valueSource = rawMajor ? "raw-major" : "answer";
          if (isMajor) logOracleFlow("education-major-text:source", {
            answerLength: String(answer ?? "").trim().length,
            rawMajorLength: rawMajor?.length || 0,
            source: valueSource
          });
          const filled = await fillOracleTextInput(rule.$input, fillValue, rule.$input.type === "tel" ? fillInputTextField : fillOracleQuickTextField);
          if (isMajor) logOracleFlow("education-major-text:done", {
            source: valueSource,
            filled: filled !== false,
            readbackLength: String(rule.$input?.value ?? "").trim().length
          });
          return filled;
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: async (rule, answer, record) => {
          const answerValue = Array.isArray(answer) ? answer[0] : answer;
          const isAddressLine1 = isOracleAddressLine1Rule(rule);
          const isPlainInputAddressLine1 = isOracleAddressLine1PlainInputRule(rule);
          if (isAddressLine1) logOracleFlow("address:fill-start", {
            route: isPlainInputAddressLine1 ? "plain-input" : "combobox",
            rule: describeOracleAddressLine1Rule(rule),
            hasAnswer: !!answerValue,
            answerLength: String(answerValue ?? "").trim().length
          });
          if (isPlainInputAddressLine1) {
            const plainFilled = await fillOracleQuickTextField(rule.$input, answerValue);
            if (isAddressLine1) logOracleFlow("address:fill-done", {
              route: "plain-input",
              filled: plainFilled,
              readbackLength: this.getRuleCurrentInputValue(rule).length
            });
            return plainFilled;
          }
          if (hasOracleCityStateConflict(rule, answerValue, record) || !canFillOracleSelectRule(rule, answerValue)) {
            if (isAddressLine1) logOracleFlow("address:fill-skip", {
              reason: "invalid-select-answer",
              route: "combobox"
            });
            return false;
          }
          const inputElement = this.getRuleInputElement(rule);
          if (!inputElement && (isAddressLine1 || isOracleAddressDependentRule(rule))) return false;
          const selectFilled = await fillSelectField(inputElement ?? rule.$input, answerValue, rule.label, getOracleEducationRawValues(record ?? {}), getOracleIndependentAddressLocation(record), getOracleRegularAddressLocation(record));
          if (isAddressLine1) logOracleFlow("address:fill-done", {
            route: "combobox",
            filled: selectFilled,
            readbackLength: this.getRuleCurrentInputValue(rule).length
          });
          return selectFilled;
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.LISTBOX]: {
        handler: (rule, answer) => fillListboxField(rule.$input, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => hasCommittedOracleCheckboxGroup(rule) || fillOracleQuickCheckboxField(rule, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => fillRadioGroupField(rule.$input, answer),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, answer) => fillDateField(rule, answer),
        options: {
          expectArray: false
        }
      }
    };
  }
  getEmploymentOperationConfig(recordIndex) {
    const employmentConfig = {};
    for (const [fieldType, fieldHandler] of Object.entries(this.operationConfig)) if (fieldHandler) employmentConfig[fieldType] = async (rule, answer, record) => {
      logOracleFlow("employment:field-start", {
        recordIndex,
        label: rule.label,
        type: rule.type
      });
      try {
        const filled = await fieldHandler(rule, answer, record);
        logOracleFlow("employment:field-result", {
          recordIndex,
          label: rule.label,
          type: rule.type,
          filled: filled !== false
        });
        return filled;
      } catch (error) {
        logOracleFlow("employment:field-error", {
          recordIndex,
          label: rule.label,
          type: rule.type,
          ...describeError(error)
        });
        throw error;
      }
    };
    return employmentConfig;
  }
  async extractFormRules() {
    return getRules();
  }
  getSiteName() {
    return "oraclecloud";
  }
  getSubmitButtonSelector() {
    return '//button[@data-automation-id="pageFooterNextButton" or @data-automation-id="bottom-navigation-next-button"]';
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  getSubmitTrackingScopeKey() {
    try {
      const currentUrl = new URL(window.location.href);
      return `${currentUrl.origin}${currentUrl.pathname.replace(/\/+$/, "")}`;
    } catch {
      return null;
    }
  }
  resolveDelegatedSubmitButton(eventTarget) {
    const button = eventTarget.closest("button");
    return !button || button.disabled || button.getAttribute("aria-disabled") === "true" ? null : isSubmitNavigationButton(button) ? button : null;
  }
  async getAutofillSnapshot(rules = []) {
    this.submitTrackingRules = rules;
    this.submitTrackingRulesScope = this.getSubmitTrackingScopeKey();
    return {
      ...getFormSnapshot(rules),
      ...(requestOracleProfileSnapshot(window) || {
        education: [...(this.savedEducationSnapshots || [])],
        employment: [...(this.savedExperienceSnapshots || [])]
      })
    };
  }
  async getSubmitSnapshot() {
    this.submitSnapshotUrl = window.location.href;
    this.submitSnapshotScope = this.getSubmitTrackingScopeKey();
    const isSameScope = this.submitTrackingRulesScope === this.submitSnapshotScope;
    const profileSnapshot = requestOracleProfileSnapshot(window);
    this.submitProfileSnapshotAvailable = profileSnapshot !== null;
    return {
      ...(isSameScope ? getFormSnapshot(this.submitTrackingRules) : getCurrentOracleFormSnapshot()),
      ...(profileSnapshot || {
        education: [],
        employment: []
      })
    };
  }
  canTrackSubmitWithoutAutofill(autofillUrl, submitUrl) {
    return SECTION_PATH_PATTERN.test(autofillUrl) && SECTION_PATH_PATTERN.test(submitUrl) && autofillUrl.replace(SECTION_PATH_PATTERN, "") === submitUrl.replace(SECTION_PATH_PATTERN, "");
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: this.submitSnapshotUrl,
      extraData: {
        ...trackingData.extraData,
        ...(this.submitProfileSnapshotAvailable ? {} : {
          submitTracking: {
            ...trackingData.extraData?.submitTracking,
            profileSnapshot: "unavailable"
          }
        }),
        ...(this.submitTrackingRulesScope !== this.submitSnapshotScope ? {
          falcon: null
        } : {})
      }
    };
  }
  submitApplication() {}
  postCoverLetterStatusIfChanged(status, force = false) {
    if (force || this.lastCoverLetterStatus !== status) {
      this.lastCoverLetterStatus = status;
      postCoverLetterStatus(status);
    }
  }
  syncCoverLetterStatusFromDom(force = false) {
    const hasCoverLetterSlot = hasOracleCoverLetterSlot();
    this.postCoverLetterStatusIfChanged(hasCoverLetterSlot ? "required" : "", force);
    return hasCoverLetterSlot;
  }
  isCoverLetterSlotMutation(mutations) {
    const isCoverLetterElement = element => element.matches("cover-letter-upload-button") || !!element.closest("cover-letter-upload-button") || !!element.querySelector("cover-letter-upload-button");
    return mutations.some(mutation => !!(mutation.target instanceof Element && isCoverLetterElement(mutation.target)) || [...mutation.addedNodes, ...mutation.removedNodes].some(node => node instanceof Element && isCoverLetterElement(node)));
  }
  watchCoverLetterSlot() {
    if (this.coverLetterSlotObserver) return;
    const observeRoot = document.body || document.documentElement;
    if (observeRoot) {
      this.coverLetterSlotObserver = new MutationObserver(mutations => {
        if (this.isCoverLetterSlotMutation(mutations)) this.syncCoverLetterStatusFromDom();
      });
      this.coverLetterSlotObserver.observe(observeRoot, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "aria-hidden"]
      });
    }
  }
  async checkCoverLetter() {
    this.syncCoverLetterStatusFromDom(true);
    this.watchCoverLetterSlot();
  }
  isOracleEmailGatePage() {
    return isOracleEmailGatePath(window.location.pathname);
  }
  isOraclePinPage() {
    const confirmHeading = Array.from(document.querySelectorAll("h1, h2, h3")).find(heading => heading.textContent?.trim().toLowerCase() === "confirm your identity");
    const verifyButton = Array.from(document.querySelectorAll("button")).find(buttonElement => buttonElement.textContent?.trim().toLowerCase() === "verify");
    const sendNewCodeLink = Array.from(document.querySelectorAll("a, button, div, span")).find(linkElement => linkElement.textContent?.trim().toLowerCase() === "send new code");
    const pinInputs = Array.from(document.querySelectorAll("input")).filter(candidateInput => {
      const input = candidateInput;
      const maxLength = Number(input.maxLength || 0);
      return input.type === "text" && maxLength === 1 && !input.disabled;
    });
    return !!confirmHeading && !!verifyButton && !!sendNewCodeLink && pinInputs.length >= 4;
  }
  isOracleVerificationStep() {
    return this.isOraclePinPage();
  }
  isOracleApplyFlowPage() {
    return isOracleApplyPath(window.location.pathname);
  }
  async ensureToken() {
    if (this.token) return;
    const tokenUrl = normalizeOracleApplyTokenUrl(window.location.href);
    this.token = await sendToBackground({
      name: "getSiteToken",
      body: {
        url: tokenUrl
      }
    });
  }
  hasCountryDependentAddressFields() {
    return !!document.querySelector('input[name="addressLine1"], input[name="city"], input[name="region2"], input[name="postalCode"], input[name="region1"]');
  }
  isCountryDependentAddressRule(rule) {
    return isOracleAddressLine1Rule(rule) || isOracleAddressDependentRule(rule) || /^(?:addressLine[1-4]|longPostalCode)$/i.test(rule.$input?.getAttribute?.("name") || "");
  }
  async waitForOracleAddressFields() {
    const isReady = await waitForCondition(() => this.hasCountryDependentAddressFields(), {
      timeout: 8000,
      interval: 200,
      observeTarget: document.body
    });
    if (isReady) await waitForComboQuestionsToSettle(300, 300, 2000);
    logOracleFlow("country:address-fields-ready", {
      ready: isReady
    });
  }
  async prefillCountryBeforeRules() {
    this.latestAutofillInfo = null;
    this.currentRunCountry = null;
    this.currentRunCountryCommitted = false;
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo().catch(() => null);
    this.latestAutofillInfo = autofillInfo;
    this.currentRunCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    const shouldRefreshDependentAddress = !hasOracleSavedTimelineRecords();
    logOracleFlow("country:prefill:prepared", {
      hasFreshCountry: true,
      freshCountryLength: this.currentRunCountry.length,
      countryInputPresent: !!document.querySelector('input[name="country"], input[id="country-12"]'),
      refreshDependentAddress: shouldRefreshDependentAddress
    });
    const addressSection = document.querySelector('address-form-v2, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2, input[name="country"]');
    if (addressSection && addressSection.checkVisibility?.() !== false) await waitForCondition(() => {
      const countryInput = document.querySelector<HTMLInputElement>('input[name="country"]');
      return !!countryInput && countryInput.checkVisibility?.() !== false && !countryInput.disabled && !countryInput.matches?.(":disabled") && !countryInput.closest?.('[aria-disabled="true"]');
    }, {
      timeout: 8000,
      interval: 200,
      observeTarget: document.body
    });
    this.currentRunCountryCommitted = await fillCountry(this.currentRunCountry, undefined, {
      refreshDependentAddress: shouldRefreshDependentAddress
    });
    logOracleFlow("country:prefill:result", {
      committed: this.currentRunCountryCommitted,
      dependentAddressFieldsPresent: this.hasCountryDependentAddressFields()
    });
    if (this.currentRunCountryCommitted) await this.waitForOracleAddressFields();
  }
  async requestFormAnswers(rules, fromAgent, options: Record<string, any> = {}) {
    let recruitmentPostingUrl;
    logOracleFlow("answer:prepare", {
      ruleCount: rules.length,
      fromAgent,
      updateTimeTrace: options.updateTimeTrace !== false
    });
    await this.ensureToken();
    logOracleFlow("answer:token-ready", {
      hasToken: !!this.token
    });
    if (options.updateTimeTrace !== false) this.timeTrace.requestStartTime = Date.now();
    logOracleFlow("answer:request-send", {
      ruleCount: rules.length
    });
    const falconRun = this.captureFalconResponseRun();
    const response = await getElementRules(rules, "oraclecloud", this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
    this.recordFalconResponse(response, falconRun);
    checkpoint();
    if (needsOracleRecruitmentSourceFallback(response, rules)) {
      const pageUrl = window.location.href;
      const jobId = new URL(pageUrl).searchParams.get("ti_id");
      if (jobId && /^[a-f\d]{24}$/i.test(jobId)) {
        let timeoutId;
        try {
          const jobDetail = await Promise.race([sendToBackground({
            name: "getJobDetail",
            body: {
              jobId
            }
          }), new Promise(resolve => {
            timeoutId = setTimeout(() => resolve(null), 3000);
          })]);
          checkpoint();
          if (window.location.href === pageUrl) recruitmentPostingUrl = resolveOracleRecruitmentPostingUrl(pageUrl, jobDetail);
        } catch (error) {
          if (error instanceof CancelledError) throw error;
        } finally {
          clearTimeout(timeoutId);
        }
      }
    }
    const formattedAnswers = formatAnswer(response, rules, recruitmentPostingUrl);
    const locationFallbackFields = applyOracleAutofillLocationFallbacks(formattedAnswers, this.latestAutofillInfo);
    logOracleFlow("answer:request-settled", {
      regularCount: Object.keys(formattedAnswers.regular ?? {}).length,
      educationCount: formattedAnswers.education?.length ?? 0,
      workExperienceCount: formattedAnswers.workExperience?.length ?? 0,
      profileLocationFallbackFields: locationFallbackFields
    });
    checkpoint();
    if (options.updateTimeTrace !== false) this.timeTrace.fillStartTime = Date.now();
    return formattedAnswers;
  }
  getCurrentPageUrl() {
    return window.location.href;
  }
  async resolveAutofillOperation(operation, onLateResolution?) {
    let timeoutId;
    const startTime = Date.now();
    logOracleFlow("resolve:send", {
      fieldType: operation.field_type,
      hasOriginalAnswer: !!operation.original_answer,
      originalAnswerLength: operation.original_answer.length,
      endpoint: operation.search_request_schema.url
    });
    let timedOut = false;
    const timeoutPromise = new Promise(resolve => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        resolve(null);
      }, this.addressResolveTimeoutMs);
    });
    const requestPromise = Promise.resolve().then(() => sendToBackground({
      name: "resolveAutofillOperation",
      body: {
        operation,
        source: "oraclecloud"
      }
    })).catch(requestError => {
      logOracleFlow("resolve:error", {
        ms: Date.now() - startTime,
        message: String(requestError)
      });
      return null;
    });
    try {
      const result = await Promise.race([requestPromise, timeoutPromise]);
      logOracleFlow("resolve:settled", {
        ms: Date.now() - startTime,
        timedOut,
        hasResult: !!result,
        ...describeResolveResult(result)
      });
      if (timedOut) onLateResolution?.(requestPromise);
      return result ?? null;
    } catch (error) {
      logOracleFlow("resolve:error", {
        ms: Date.now() - startTime,
        message: String(error)
      });
      return null;
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }
  }
  async resolveAddressLine1Record(rules, record, dependentRules, addressRule) {
    const searchRule = rules.find(isOracleAddressLine1SearchRule);
    if (!searchRule) {
      logOracleFlow("address:resolve-skip", {
        reason: "no-searchable-address-rule",
        addressRules: rules.filter(isOracleAddressLine1Rule).map(describeOracleAddressLine1Rule)
      });
      return record;
    }
    logOracleFlow("address:resolve-candidate", {
      rule: describeOracleAddressLine1Rule(searchRule)
    });
    const resolveRun = this.activeOracleAddressResolveRun;
    return await resolveOracleAddressLine1Record({
      currentUrl: this.getCurrentPageUrl(),
      rule: searchRule,
      record,
      resolveOperation: operation => this.resolveAutofillOperation(operation, lateResolution => {
        if (resolveRun) this.applyLateAddressLine1Resolution({
          resolveRun,
          rule: addressRule,
          dependentRules,
          record,
          fallbackSearchValue: operation.original_answer,
          lateResolution
        });
      })
    });
  }
  async fillIndependentOracleStreet(rule, record, shouldFill) {
    const fillHandler = this.createOperationHandler(async () => {
      let resolvedStreet = "";
      let searchTerm = "";
      const {
        country: _country,
        ...recordWithoutCountry
      } = record;
      await resolveOracleAddressLine1Record({
        currentUrl: this.getCurrentPageUrl(),
        rule,
        record: {
          country: this.currentRunCountry,
          ...recordWithoutCountry
        },
        includeSearchTermInDiagnostics: false,
        resolveOperation: async operation => {
          searchTerm = operation.original_answer;
          const resolveResult = await this.resolveAutofillOperation(operation);
          if (resolveResult?.result?.action === "SELECT_OPTIONS" && resolveResult.result.selected_values.length === 1) resolvedStreet = getOracleResolvedAddressLine1Value(resolveResult);
          return resolveResult;
        }
      });
      checkpoint();
      return !!resolvedStreet && shouldFill() && (await fillOracleProtectedStreet(rule.$input, resolvedStreet, shouldFill, searchTerm));
    });
    return await fillHandler(rule, {
      [rule.label]: getOracleAddressLine1Value(rule, record)
    });
  }
  beginOracleAddressResolveRun() {
    let resolveNormalFillDone = () => {};
    const resolveRun = {
      id: ++this.oracleAddressResolveRunId,
      signal: this.fillCancel.signal ?? null,
      pageUrl: this.getCurrentPageUrl(),
      normalFillDone: new Promise(resolve => {
        resolveNormalFillDone = resolve;
      }),
      pendingLateApplies: [],
      allowLateApply: false,
      finished: false,
      finishNormalFill: allowLateApply => {
        if (!resolveRun.finished) {
          resolveRun.finished = true;
          resolveRun.allowLateApply = allowLateApply;
          resolveNormalFillDone();
        }
      }
    };
    this.activeOracleAddressResolveRun = resolveRun;
    return resolveRun;
  }
  applyLateAddressLine1Resolution({
    resolveRun,
    rule,
    dependentRules = [],
    record,
    fallbackSearchValue,
    lateResolution
  }) {
    const originalValue = String(record[rule.label] ?? "").trim();
    const safeLateResolution = lateResolution.catch(error => {
      logOracleFlow("resolve:late-error", {
        errorType: error instanceof Error ? error.name : typeof error
      });
      return null;
    });
    const lateApplyTask = resolveRun.normalFillDone.then(async () => {
      let timeoutId;
      let resolution;
      if (!resolveRun.allowLateApply) return;
      try {
        resolution = await Promise.race([safeLateResolution, new Promise(resolve => {
          timeoutId = setTimeout(() => resolve(null), this.addressResolveTimeoutMs);
        })]);
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
      const resolvedValue = getOracleResolvedAddressLine1Value(resolution);
      logOracleFlow("resolve:late-settled", {
        action: resolution?.result?.action ?? null,
        resolvedValueLength: resolvedValue.length
      });
      if (!resolvedValue) return;
      await resolveRun.normalFillDone;
      const isCurrentRun = resolveRun.id === this.oracleAddressResolveRunId;
      const isSamePage = this.getCurrentPageUrl() === resolveRun.pageUrl;
      if (!resolveRun.allowLateApply || !isCurrentRun || resolveRun.signal?.aborted || !isSamePage) {
        logOracleFlow("resolve:late-discard", {
          reason: resolveRun.allowLateApply ? isCurrentRun ? resolveRun.signal?.aborted ? "cancelled" : "page-changed" : "stale-run" : "normal-fill-not-complete"
        });
        return;
      }
      const currentValue = this.getRuleInputElement(rule)?.value?.trim() ?? "";
      const normalizeValue = text => text.replace(/\s+/g, " ").trim().toLowerCase();
      const normalizedCurrentValue = normalizeValue(currentValue);
      const expectedValues = new Set([normalizeValue(originalValue), normalizeValue(fallbackSearchValue)]);
      if (currentValue && !expectedValues.has(normalizedCurrentValue)) {
        logOracleFlow("resolve:late-discard", {
          reason: "address-value-changed",
          currentValueLength: currentValue.length,
          originalValueLength: originalValue.length,
          fallbackSearchValueLength: fallbackSearchValue.length
        });
        return;
      }
      const inputElement = this.getRuleInputElement(rule);
      if (!inputElement) {
        logOracleFlow("resolve:late-discard", {
          reason: "address-input-missing"
        });
        return;
      }
      const selectRule = {
        ...rule,
        $input: inputElement,
        type: FIELD_TYPE.SELECT
      };
      const lateRecord = {
        ...record,
        [rule.label]: resolvedValue
      };
      if (!isOracleAddressLine1SearchRule(selectRule)) return;
      const filled = await this.operationConfig[selectRule.type]?.(selectRule, lateRecord);
      if (filled === true && (await this.getCommittedOracleAddressValue(rule))) await this.resolveOracleAddressDependentRules(dependentRules, this.operationConfig, rule, record);
      logOracleFlow("resolve:late-apply", {
        resolvedValueLength: resolvedValue.length
      });
      await reportOracleFillingProgress(this.stopOracleFieldProgress, this.progressTracker.fieldStatus, this.timeTrace, "late-address-completed");
    }).catch(error => {
      logOracleFlow("resolve:late-error", {
        errorType: error instanceof Error ? error.name : typeof error
      });
    });
    resolveRun.pendingLateApplies.push(lateApplyTask);
  }
  getRuleInputElement(rule) {
    const input = rule.$input;
    if (!input) return null;
    const owner = this.oracleAddressOwners.get(rule);
    if (owner) return getOwnedOracleAddressInput(rule, owner);
    if (input.isConnected === false && typeof document !== "undefined" && typeof input.getAttribute === "function") {
      const inputName = input.getAttribute("name");
      const replacementInput = inputName ? document.querySelector(`input[name="${inputName}"], textarea[name="${inputName}"], select[name="${inputName}"]`) : null;
      return !replacementInput || input.tagName && (isOracleAddressLine1Rule(rule) || isOracleAddressDependentRule(rule)) ? null : replacementInput;
    }
    return input;
  }
  captureOracleAddressOwners(rules) {
    for (const rule of rules) {
      if (!isOracleAddressLine1Rule(rule) && !isOracleAddressDependentRule(rule)) continue;
      const owner = getOracleAddressOwner(rule);
      if (owner && !this.oracleAddressOwners.has(rule)) this.oracleAddressOwners.set(rule, owner);
    }
  }
  getRuleCurrentInputValue(rule) {
    const readValidInputValue = input => {
      const isInvalid = input?.isConnected === false || input?.validity?.valid === false || input?.getAttribute?.("aria-expanded") === "true" || input?.classList?.contains("cx-select-input--invalid") || input?.getAttribute?.("aria-invalid") === "true" || input?.closest?.(".input-row")?.classList?.contains("input-row--invalid");
      if (isInvalid) return "";
      const value = input && "value" in input ? input.value : "";
      return typeof value === "string" ? value.trim() : "";
    };
    return readValidInputValue(this.getRuleInputElement(rule));
  }
  async getCommittedOracleAddressValue(rule) {
    const input = this.getRuleInputElement(rule);
    const currentValue = this.getRuleCurrentInputValue(rule);
    if (!currentValue || !input || !isStaticSelectControl(input)) return currentValue;
    const isCommitted = await readOracleSelectCommit(input);
    return isCommitted === true && this.getRuleInputElement(rule) === input && this.getRuleCurrentInputValue(rule) === currentValue ? currentValue : "";
  }
  async clearSkippedOracleAddressDependentRules(rules) {
    const skippedRules = rules.filter(shouldSkipOracleAddressDependentFill);
    if (skippedRules.length !== 0) for (const rule of (logOracleFlow("deps:skip-clear", {
      labels: skippedRules.map(skippedRule => skippedRule.label)
    }), skippedRules)) {
      const input = this.getRuleInputElement(rule);
      const currentValue = input && "value" in input && typeof input.value === "string" ? input.value.trim() : "";
      if (currentValue) if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) await fillInputTextField(input, "");else if (input instanceof HTMLSelectElement) {
        input.value = "";
        input.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        input.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      }
      this.progressTracker.updateMissedProgress(rule.label);
    }
  }
  async waitForOracleAddressDependentAutofill(rules) {
    if (rules.length !== 0) await waitForCondition(() => rules.every(rule => !!this.getRuleCurrentInputValue(rule)), {
      timeout: 1500,
      interval: 150,
      observeTarget: document.body
    });
  }
  async getUnfilledOracleAddressDependentRules(rules) {
    const committedValues = await Promise.all(rules.map(rule => this.getCommittedOracleAddressValue(rule)));
    return rules.filter((_rule, index) => !committedValues[index]);
  }
  hasOracleRegularAnswer(rule) {
    try {
      findValueInRecord(rule.label, this.answer.regular);
      return true;
    } catch {
      return false;
    }
  }
  async fillOracleAddressDependentRules(rules, shouldTrackProgress = true, operationConfig = this.operationConfig, isIndependentFill = false, addressRecordsByOwner?, committedRules?) {
    if (rules.length !== 0) {
      for (const rule of rules) this.taskQueue.add(async () => {
        const addressOwner = this.oracleAddressOwners.get(rule);
        const answerRecord = addressOwner && addressRecordsByOwner?.get(addressOwner) || this.answer.regular;
        if (committedRules && (await this.oracleAddressAnswerIsCommitted(rule, answerRecord))) return;
        checkpoint();
        const input = isIndependentFill ? null : this.getRuleInputElement(rule);
        if (!isIndependentFill && (!input || addressOwner && (input.disabled || input.hasAttribute?.("readonly") || input.closest?.('[aria-disabled="true"], [inert]')))) {
          this.progressTracker.updateMissedProgress(rule.label);
          return;
        }
        const liveRule = input ? {
          ...rule,
          $input: input
        } : rule;
        const [operation] = getRegularOperations([liveRule], answerRecord, operationConfig, shouldTrackProgress);
        await operation?.();
        if (committedRules && (await this.getCommittedOracleAddressValue(rule))) committedRules.add(rule);
      });
      await this.taskQueue.run();
    }
  }
  async oracleAddressAnswerIsCommitted(rule, answerRecord) {
    const committedValue = await this.getCommittedOracleAddressValue(rule);
    if (!committedValue) return false;
    try {
      const expectedValue = findValueInRecord(rule.label, answerRecord);
      const input = this.getRuleInputElement(rule);
      const inputName = input?.getAttribute("name");
      return input?.getAttribute("role") === "combobox" ? findOracleSelectOptionIndex(expectedValue, [committedValue], inputName) === 0 : String(Array.isArray(expectedValue) ? expectedValue[0] : expectedValue).trim() === committedValue;
    } catch {
      return false;
    }
  }
  async fillOraclePlainUsAddress(addressOwner, geographyRules, answerRecord, addressFacts) {
    const rulesByName = new Map(geographyRules.map(rule => [rule.$input.getAttribute("name"), rule]));
    const stateRule = rulesByName.get("region2");
    const postalRule = rulesByName.get("postalCode");
    const pageUrl = addressOwner.ownerDocument.URL;
    const isOwnerActive = () => addressOwner.isConnected && addressOwner.ownerDocument.URL === pageUrl;
    const addressRecord = withOracleRegularAddressLocation(answerRecord, {
      ...addressFacts,
      requireCompositePostal: true
    });
    const addressRecordsByOwner = new Map([[addressOwner, addressRecord]]);
    const fillGeographyRule = async targetRule => {
      checkpoint();
      if (isOwnerActive()) {
        await this.fillOracleAddressDependentRules([targetRule], true, this.operationConfig, false, addressRecordsByOwner);
        await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      }
    };
    const isGeographyRuleCommitted = async geographyRule => {
      if (!isOwnerActive()) return false;
      const inputName = geographyRule.$input.getAttribute("name") || "";
      return matchesOracleUsAddressGeographyValue(inputName, await this.getCommittedOracleAddressValue(geographyRule), addressFacts);
    };
    const isStateConfirmed = async () => {
      const stateInput = this.getRuleInputElement(stateRule);
      if (!isOwnerActive() || !stateInput || stateInput.tagName !== "INPUT") return false;
      const stateSearchContext = getOracleUsStateSearchContext(stateInput, addressFacts.state);
      return !!stateSearchContext?.matchesCurrentValue() && (await readOracleSelectCommit(stateSearchContext.country)) === true && (await isGeographyRuleCommitted(stateRule)) && stateSearchContext.current() && stateSearchContext.matchesCurrentValue() && isOwnerActive();
    };
    this.oraclePlainAddressFacts.set(addressOwner, addressFacts);
    const stateWriteState = this.oraclePlainAddressStateWrites.get(addressOwner) ?? {
      initialValue: this.getRuleInputElement(stateRule)?.value.trim() ?? "",
      attempts: 0
    };
    this.oraclePlainAddressStateWrites.set(addressOwner, stateWriteState);
    let stateConfirmed = await isStateConfirmed();
    while (!stateConfirmed && isOwnerActive()) {
      const stateInput = this.getRuleInputElement(stateRule);
      const stateValue = stateInput?.value.trim();
      if (!stateInput || stateWriteState.attempts >= 2 || stateValue && stateValue !== stateWriteState.initialValue && !matchesOracleUsAddressGeographyValue("region2", stateValue, addressFacts)) break;
      const stateSearchContext = getOracleUsStateSearchContext(stateInput, addressFacts.state);
      if (!stateSearchContext || (await readOracleSelectCommit(stateSearchContext.country)) !== true || !stateSearchContext.current() || !isOwnerActive() || this.getRuleInputElement(stateRule) !== stateInput || stateInput.value.trim() !== stateValue) break;
      stateWriteState.attempts++;
      await fillGeographyRule(stateRule);
      stateConfirmed = await isStateConfirmed();
    }
    if (stateConfirmed) {
      if (!(await isGeographyRuleCommitted(postalRule)) && (await isStateConfirmed())) await fillGeographyRule(postalRule);
      if (await isGeographyRuleCommitted(postalRule)) for (const fieldName of ["city", "region1"]) {
        const fieldRule = rulesByName.get(fieldName);
        if (!(await isStateConfirmed())) break;
        if (!(await isGeographyRuleCommitted(fieldRule))) await fillGeographyRule(fieldRule);
      }
    } else logOracleFlow("address:state-unconfirmed", {
      attempts: stateWriteState.attempts
    });
    const finalStateConfirmed = await isStateConfirmed();
    const committedResults = await Promise.all(geographyRules.map(async rule => finalStateConfirmed && (await isGeographyRuleCommitted(rule))));
    for (const [index, rule] of (checkpoint(), geographyRules.entries())) if (committedResults[index] && isOwnerActive()) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
  }
  async reconcileOracleDependentProgress(rules) {
    const committedValues = await Promise.all(rules.map(rule => this.getCommittedOracleAddressValue(rule)));
    for (const [index, rule] of (checkpoint(), rules.entries())) {
      const normalizedLabel = normalizeFieldLabel(rule.label);
      const isCommitted = !!committedValues[index];
      const isMarkedFilled = this.progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === normalizedLabel);
      const isMarkedMissing = this.progressTracker.fieldStatus.missingFields.some(missingLabel => normalizeFieldLabel(missingLabel) === normalizedLabel);
      if (isCommitted && !isMarkedFilled) this.progressTracker.updateFilledProgress(rule.label);else if (!(isCommitted || isMarkedMissing)) this.progressTracker.updateMissedProgress(rule.label);
    }
  }
  async reconcileOracleSearchableUsAddress(addressLine1Rule, dependentRules, answerRecord, operationConfig) {
    const addressOwner = this.oracleAddressOwners.get(addressLine1Rule);
    logOracleFlow("search-address:scope", {
      hasOwner: !!addressOwner,
      ownerConnected: !!addressOwner?.isConnected,
      nativeOwner: addressOwner?.matches("address-form-v2") === true
    });
    if (!addressOwner?.matches("address-form-v2")) return;
    const countryInput = addressOwner.querySelector('input[name="country"]');
    const country = this.currentRunCountry || this.latestAutofillInfo?.location?.country || countryInput?.value;
    logOracleFlow("search-address:country", {
      hasRunCountry: !!this.currentRunCountry,
      hasProfileCountry: !!this.latestAutofillInfo?.location?.country,
      hasCountryInput: !!countryInput,
      nativeUs: resolveOracleCountryValue(countryInput?.value) === "United States",
      sourceUs: resolveOracleCountryValue(country) === "United States"
    });
    if (resolveOracleCountryValue(country) !== "United States") return;
    const geographyRules = dependentRules.filter(rule => this.oracleAddressOwners.get(rule) === addressOwner && ["region2", "postalCode", "city", "region1"].includes(rule.$input.getAttribute("name") ?? ""));
    const geographyRulesByName = new Map();
    const geographyAnswers = {};
    for (const geographyRule of geographyRules) {
      const inputName = geographyRule.$input.getAttribute("name");
      geographyRulesByName.set(inputName, geographyRule);
      try {
        geographyAnswers[inputName] = findValueInRecord(geographyRule.label, answerRecord);
      } catch {}
    }
    const profileSources = [this.latestAutofillInfo?.location, this.answer?.profile_data, this.answer?.profileData];
    const addressFacts = inspectOracleUsAddressFacts(country, geographyAnswers, profileSources, true);
    if (isOracleComboboxDebugEnabled()) {
      const perSourceFacts = profileSources.map(profileSource => inspectOracleUsAddressFacts(country, {}, [profileSource], true));
      const combinedProfileFacts = inspectOracleUsAddressFacts(country, {}, profileSources, true);
      logOracleFlow("search-address:facts", {
        fields: Object.fromEntries(["country", "state", "county", "city", "postCode"].map(factKey => [factKey, {
          profileSources: perSourceFacts.map(sourceFacts => !!sourceFacts[factKey]),
          profileAgrees: !!combinedProfileFacts[factKey],
          resolved: !!addressFacts[factKey]
        }]))
      });
    }
    this.oracleSearchAddressFacts.set(addressOwner, addressFacts);
    const ownerDocument = addressOwner.ownerDocument;
    const pageUrl = ownerDocument.URL;
    const streetValue = this.getRuleCurrentInputValue(addressLine1Rule);
    let isManuallyEdited = false;
    const handleUserInteraction = event => {
      if (event.isTrusted && (addressOwner.contains(event.target) || addressOwner.contains(ownerDocument.activeElement))) isManuallyEdited = true;
    };
    const getWriteGuardState = () => ({
      manuallyEdited: isManuallyEdited,
      ownerConnected: addressOwner.isConnected,
      currentPage: ownerDocument.URL === pageUrl,
      cancelled: this.fillCancel.signal?.aborted === true,
      streetUnchanged: !!streetValue && this.getRuleCurrentInputValue(addressLine1Rule) === streetValue
    });
    const canWrite = () => {
      const guardState = getWriteGuardState();
      return !guardState.manuallyEdited && guardState.ownerConnected && guardState.currentPage && !guardState.cancelled && guardState.streetUnchanged;
    };
    for (const eventType of ["pointerdown", "keydown", "input", "change"]) ownerDocument.addEventListener(eventType, handleUserInteraction, true);
    try {
      await this.waitForOracleAddressDependentAutofill(geographyRules);
      await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      const getNativeGeographyInput = rule => {
        const input = this.getRuleInputElement(rule);
        return input && isOracleNativeGeographyInput(input, addressOwner) ? input : null;
      };
      const isGeographyRuleCommitted = async rule => {
        const nativeInput = getNativeGeographyInput(rule);
        const currentValue = this.getRuleCurrentInputValue(rule);
        return !!nativeInput && matchesOracleUsAddressGeographyValue(nativeInput.name, currentValue, addressFacts) && (await readOracleSelectCommit(nativeInput)) === true && getNativeGeographyInput(rule) === nativeInput && this.getRuleCurrentInputValue(rule) === currentValue;
      };
      const stateRule = geographyRulesByName.get("region2");
      const countyRule = geographyRulesByName.get("region1");
      const postalRule = geographyRulesByName.get("postalCode");
      const isStateReady = async () => {
        if (!stateRule || !canWrite()) {
          logOracleFlow("search-address:state-preflight", {
            hasStateRule: !!stateRule,
            ...getWriteGuardState()
          });
          return false;
        }
        const stateInput = getNativeGeographyInput(stateRule);
        const stateSearchContext = stateInput && getOracleUsStateSearchContext(stateInput, addressFacts.state);
        const stateMatches = stateSearchContext?.matchesCurrentValue() === true;
        const countryCommitted = stateMatches && (await readOracleSelectCommit(stateSearchContext.country)) === true;
        const stateCommitted = countryCommitted && (await isGeographyRuleCommitted(stateRule));
        const isReady = !!stateCommitted && !!stateSearchContext && stateSearchContext.current() && stateSearchContext.matchesCurrentValue() && canWrite();
        logOracleFlow("search-address:state-preflight", {
          nativeState: !!stateInput,
          context: !!stateSearchContext,
          stateMatches,
          countryCommitted,
          stateCommitted,
          ready: isReady,
          ...getWriteGuardState()
        });
        return isReady;
      };
      const writeGeographyRule = async (targetRule, value, writeGuard = canWrite) => {
        checkpoint();
        const nativeInput = getNativeGeographyInput(targetRule);
        const shouldWrite = !!nativeInput && writeGuard();
        logOracleFlow("search-address:write", {
          county: targetRule === countyRule,
          postal: targetRule === postalRule,
          hasNativeInput: !!nativeInput,
          invoked: shouldWrite,
          ...getWriteGuardState()
        });
        if (!shouldWrite) return;
        const addressRecord = withOracleRegularAddressLocation({
          ...answerRecord,
          [targetRule.label]: value
        }, {
          ...addressFacts,
          requireExactCounty: true,
          requireCompositePostal: true,
          canWrite: writeGuard
        });
        await this.fillOracleAddressDependentRules([targetRule], true, operationConfig, false, new Map([[addressOwner, addressRecord]]));
        await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      };
      logOracleFlow("search-address:controls", {
        ruleCount: geographyRules.length,
        uniqueNames: geographyRulesByName.size,
        nativeState: !!stateRule && !!getNativeGeographyInput(stateRule),
        nativeCounty: !!countyRule && !!getNativeGeographyInput(countyRule),
        nativePostal: !!postalRule && !!getNativeGeographyInput(postalRule),
        nativeCity: geographyRules.some(rule => rule.$input.getAttribute("name") === "city" && !!getNativeGeographyInput(rule)),
        alreadyAttempted: this.oracleSearchAddressCorrections.has(addressOwner),
        ...getWriteGuardState()
      });
      if (addressFacts.country && addressFacts.state && addressFacts.city && addressFacts.county && addressFacts.postCode && geographyRulesByName.size === 4 && geographyRules.length === 4 && geographyRules.every(getNativeGeographyInput) && countyRule && postalRule && !this.oracleSearchAddressCorrections.has(addressOwner)) {
        const cityRule = geographyRulesByName.get("city");
        const [countyMatches, postalMatches, cityMatches] = await Promise.all([countyRule, postalRule, cityRule].map(isGeographyRuleCommitted));
        logOracleFlow("search-address:initial-proof", {
          countyMatches,
          postalMatches,
          cityMatches
        });
        if ((!countyMatches || !postalMatches || !cityMatches) && (await isStateReady())) {
          this.oracleSearchAddressCorrections.add(addressOwner);
          if (!countyMatches) await writeGeographyRule(countyRule, addressFacts.county);
          const canWritePostal = () => canWrite() && !!getNativeGeographyInput(countyRule) && matchesOracleUsAddressGeographyValue("region1", this.getRuleCurrentInputValue(countyRule), addressFacts);
          const countyCommitted = await isGeographyRuleCommitted(countyRule);
          logOracleFlow("search-address:county-proof", {
            countyCommitted,
            ...getWriteGuardState()
          });
          if (countyCommitted && (await isStateReady())) await writeGeographyRule(postalRule, addressFacts.postCode, canWritePostal);
        }
      }
      const finalResults = await Promise.all(geographyRules.map(isGeographyRuleCommitted));
      for (const [index, rule] of (logOracleFlow("search-address:final-proof", {
        state: finalResults[geographyRules.indexOf(stateRule)] === true,
        city: finalResults[geographyRules.indexOf(geographyRulesByName.get("city"))] === true,
        county: finalResults[geographyRules.indexOf(countyRule)] === true,
        postal: finalResults[geographyRules.indexOf(postalRule)] === true
      }), checkpoint(), geographyRules.entries())) if (finalResults[index] && addressOwner.isConnected && ownerDocument.URL === pageUrl) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
      return geographyRules;
    } finally {
      for (const eventType of ["pointerdown", "keydown", "input", "change"]) ownerDocument.removeEventListener(eventType, handleUserInteraction, true);
    }
  }
  async resolveOracleAddressDependentRules(dependentRules, operationConfig = this.operationConfig, addressLine1Rule, answerRecord = this.answer.regular) {
    if (dependentRules.length === 0) return;
    const reconciledRules = addressLine1Rule && (await this.reconcileOracleSearchableUsAddress(addressLine1Rule, dependentRules, answerRecord, operationConfig));
    if (reconciledRules) dependentRules = dependentRules.filter(rule => !reconciledRules.includes(rule));
    const fillableRules = dependentRules.filter(rule => !shouldSkipOracleAddressDependentFill(rule));
    const describeValues = () => dependentRules.map(rule => ({
      label: rule.label,
      valueLength: this.getRuleCurrentInputValue(rule).length
    }));
    logOracleFlow("deps:start", {
      values: describeValues()
    });
    await this.waitForOracleAddressDependentAutofill(fillableRules);
    logOracleFlow("deps:wait-done", {
      values: describeValues()
    });
    await this.clearSkippedOracleAddressDependentRules(dependentRules);
    const postalRules = fillableRules.filter(isOraclePostalCodeDependentRule);
    const unfilledPostalRules = await this.getUnfilledOracleAddressDependentRules(postalRules);
    const filledLabels = new Set();
    if (unfilledPostalRules.length > 0) {
      for (const rule of (logOracleFlow("deps:postal-first", {
        labels: unfilledPostalRules.map(postalRule => postalRule.label)
      }), await this.fillOracleAddressDependentRules(unfilledPostalRules, true, operationConfig), unfilledPostalRules)) filledLabels.add(rule.label);
      await this.waitForOracleAddressDependentAutofill(fillableRules);
      logOracleFlow("deps:postal-wait-done", {
        values: describeValues()
      });
    }
    const unfilledCityRules = (await this.getUnfilledOracleAddressDependentRules(fillableRules)).filter(isOracleCityDependentRule);
    if (unfilledCityRules.length > 0) {
      for (const rule of (logOracleFlow("deps:city-second", {
        labels: unfilledCityRules.map(cityRule => cityRule.label)
      }), await this.fillOracleAddressDependentRules(unfilledCityRules, true, operationConfig), unfilledCityRules)) filledLabels.add(rule.label);
      await this.waitForOracleAddressDependentAutofill(fillableRules);
      logOracleFlow("deps:city-wait-done", {
        values: describeValues()
      });
    }
    const remainingRules = (await this.getUnfilledOracleAddressDependentRules(fillableRules)).filter(rule => !filledLabels.has(rule.label));
    logOracleFlow("deps:unfilled", {
      labels: remainingRules.map(rule => rule.label)
    });
    if (remainingRules.length > 0) await this.fillOracleAddressDependentRules(remainingRules, true, operationConfig);
    await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
    const postalRetryRules = (await this.getUnfilledOracleAddressDependentRules(postalRules)).filter(rule => this.hasOracleRegularAnswer(rule));
    if (postalRetryRules.length > 0) {
      logOracleFlow("deps:postal-final", {
        labels: postalRetryRules.map(rule => rule.label)
      });
      await this.fillOracleAddressDependentRules(postalRetryRules, false, operationConfig);
      logOracleFlow("deps:postal-final-done", {
        values: describeValues()
      });
    }
    await this.reconcileOracleDependentProgress(fillableRules);
    logOracleFlow("deps:done", {
      fallback: remainingRules.length > 0,
      postalRefilled: postalRetryRules.length > 0
    });
  }
  getOracleSkillValues() {
    const answer = this.answer;
    const isSkillValue = value => typeof value === "string" || Array.isArray(value);
    const regularAnswers = answer?.regular ?? {};
    const regularSkills = regularAnswers.Skills ?? regularAnswers.Skill ?? regularAnswers.skills ?? regularAnswers.skill;
    if (isSkillValue(regularSkills)) return regularSkills;
    const profileData = answer?.profileData ?? answer?.profile_data ?? {};
    const profileSkills = profileData.Skills ?? profileData.Skill ?? profileData.skills ?? profileData.skill;
    return isSkillValue(profileSkills) ? profileSkills : answer?.skills ?? [];
  }
  getOracleLanguageValues() {
    const answer = this.answer;
    const regularAnswers = answer?.regular ?? {};
    const regularLanguages = regularAnswers.Languages ?? regularAnswers.Language ?? regularAnswers.languages ?? regularAnswers.language;
    if (regularLanguages != null) return regularLanguages;
    const profileData = answer?.profileData ?? answer?.profile_data ?? {};
    const profileLanguages = profileData.Languages ?? profileData.Language ?? profileData.languages ?? profileData.language;
    if (profileLanguages != null) return profileLanguages;
    const skillList = Array.isArray(profileData.skillList) ? profileData.skillList : [];
    const languageSkills = skillList.flatMap(skillGroup => {
      const category = typeof skillGroup?.category === "string" ? skillGroup.category.toLowerCase() : "";
      return category.includes("language") && Array.isArray(skillGroup?.skills) ? skillGroup.skills : [];
    });
    if (languageSkills.length > 0) return languageSkills;
    const profileSkills = profileData.skills;
    return profileSkills && typeof profileSkills === "object" && !Array.isArray(profileSkills) ? profileSkills.Language ?? profileSkills.Languages ?? profileSkills.language ?? profileSkills.languages ?? [] : [];
  }
  async getRulesAndAnswer(fromAgent) {
    logOracleFlow("rules:start", {
      fromAgent
    });
    if (isOracleQuickApplySectionPath(window.location.pathname)) {
      const readyState = await waitForOracleQuickApplyReady();
      if (readyState === "changed") throw new CancelledError();
      if (readyState === "timeout") {
        sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
        return CUSTOM_ERROR_CODES.NO_ELEMENTS;
      }
    }
    await recoverOracleEmptyInlineTimeline();
    await repairOracleConfirmedDisciplines();
    await this.prefillCountryBeforeRules();
    logOracleFlow("rules:country-prefill-done", {
      hasCountry: !!this.currentRunCountry,
      committed: this.currentRunCountryCommitted
    });
    let rules = this.prepareCoverLetterRules(await getRules(this.currentRunRuleReadContext));
    await recoverOracleEmptyInlineTimeline();
    captureOracleTextProgressScopes(rules);
    this.captureOracleAddressOwners(rules);
    const isEmailGate = this.isOracleEmailGatePage();
    const isVerificationStep = this.isOracleVerificationStep();
    const hasApplySurface = !!document.querySelector("apply-flow-block, quick-apply-flow-block");
    logOracleFlow("rules:extracted", {
      ruleCount: rules.length,
      isEmailGate,
      isVerificationStep,
      hasApplySurface,
      addressRules: rules.filter(isOracleAddressLine1Rule).map(describeOracleAddressLine1Rule)
    });
    if (rules.length === 0) return isOracleQuickApplySectionPath(window.location.pathname) && isOracleQuickApplyPassivePage() ? (this.answer = {
      education: [],
      workExperience: [],
      skills: [],
      regular: {}
    }, rules) : (logOracleFlow("rules:empty-local-failure", {
      ruleCount: rules.length,
      isEmailGate,
      isVerificationStep,
      hasApplySurface
    }), sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
    const updateRequiredStatus = () => {
      const resumeAttachment = getOracleResumeAttachmentProgress();
      this.progressTracker.setFieldsRequiredStatus(resumeAttachment ? [...rules, resumeAttachment.field] : rules);
      if (resumeAttachment) {
        const updateProgress = resumeAttachment.filled ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
        updateProgress(resumeAttachment.field.label);
      }
    };
    updateRequiredStatus();
    const wasCountryCommitted = this.currentRunCountryCommitted;
    const countryFilled = await this.fillCountryRulesAndUpdateProgress(rules.filter(isOracleProfileCountryRule));
    if (countryFilled && !wasCountryCommitted) {
      await this.waitForOracleAddressFields();
      rules = this.prepareCoverLetterRules(await getRules(this.currentRunRuleReadContext));
      captureOracleTextProgressScopes(rules);
      this.captureOracleAddressOwners(rules);
      updateRequiredStatus();
    }
    logOracleFlow("rules:country-fill-done");
    const answerRules = excludeOracleProfileCountryRules(rules);
    if (answerRules.length === 0) {
      logOracleFlow("rules:local-only-country", {
        ruleCount: rules.length,
        countryRuleCount: rules.length,
        countryCommitted: this.currentRunCountryCommitted
      });
      this.answer = {
        education: [],
        workExperience: [],
        skills: [],
        regular: {}
      };
    } else {
      this.answer = await this.requestFormAnswers(answerRules, fromAgent);
      logOracleFlow("rules:answer-ready", {
        regularCount: Object.keys(this.answer.regular ?? {}).length
      });
    }
    return rules;
  }
  async fillCountryRulesAndUpdateProgress(countryRules) {
    if (countryRules.length === 0) return false;
    const results = [];
    for (const countryRule of countryRules) results.push(await fillCountry(this.currentRunCountry, countryRule.$input));
    const firstLabel = countryRules[0].label;
    this.currentRunCountryCommitted = results.every(Boolean);
    if (this.currentRunCountryCommitted) this.progressTracker.updateFilledProgress(firstLabel);else this.progressTracker.updateMissedProgress(firstLabel);
    return this.currentRunCountryCommitted;
  }
  async prepareOracleLinkRules(rules, allRules = rules) {
    const linkRules = rules.filter(isOracleLinkRule);
    if (linkRules.length === 0) return rules;
    const linkAnswers = applyOracleProfileLinkAnswers(this.answer, this.latestAutofillInfo);
    if (linkAnswers.length === 0 || (await ensureOracleLinkRows(linkAnswers.length), linkAnswers.length <= linkRules.length)) return rules;
    const freshRules = await getRules(this.currentRunRuleReadContext);
    const linkRuleKeys = new Set(linkRules.map(getComboQuestionRuleKey));
    const knownRuleKeys = new Set(allRules.map(getComboQuestionRuleKey));
    const nextLinkRules = freshRules.filter(rule => isOracleLinkRule(rule) && (linkRuleKeys.has(getComboQuestionRuleKey(rule)) || !knownRuleKeys.has(getComboQuestionRuleKey(rule))));
    const linkLabels = new Set(linkRules.map(rule => rule.label));
    for (const linkRule of nextLinkRules) if (!linkLabels.has(linkRule.label)) this.progressTracker.updateFieldRequiredStatus(linkRule);
    return [...rules.filter(rule => !isOracleLinkRule(rule)), ...nextLinkRules];
  }
  async fillRegularRules(rules, allRules = rules, operationConfig = this.operationConfig, isIndependentFill = false) {
    if (isIndependentFill && rules.some(isOracleLinkRule)) applyOracleProfileLinkAnswers(this.answer, this.latestAutofillInfo);
    const preparedRules = isIndependentFill ? rules : await this.prepareOracleLinkRules(rules, allRules);
    const regularRules = excludeOracleProfileCountryRules(orderOracleRegularRules(preparedRules)).filter(rule => !isOracleSkillsRule(rule) && !isOracleLanguagesRule(rule));
    const isAddressRule = rule => isOracleAddressLine1Rule(rule) || isOracleAddressDependentRule(rule);
    const addressRules = isIndependentFill ? [] : regularRules.filter(isAddressRule);
    if (!isIndependentFill) this.captureOracleAddressOwners([...addressRules, ...allRules.filter(isAddressRule)]);
    const resolveLiveRule = rule => {
      const input = this.getRuleInputElement(rule);
      if (!input || input.disabled || input.hasAttribute?.("readonly") || input.closest?.('[aria-disabled="true"], [inert]')) return null;
      const liveRule = {
        ...rule,
        $input: input
      };
      if (isOracleAddressLine1SearchRule(liveRule)) liveRule.type = FIELD_TYPE.SELECT;else if (isOracleAddressLine1PlainInputRule(liveRule)) liveRule.type = FIELD_TYPE.TEXT;
      return liveRule;
    };
    const addressLine1Rules = addressRules.filter(isOracleAddressLine1Rule);
    const dependentRules = addressRules.filter(isOracleAddressDependentRule);
    const searchLine1Rules = addressLine1Rules.filter(line1Rule => {
      const liveRule = resolveLiveRule(line1Rule);
      return liveRule && isOracleAddressLine1SearchRule(liveRule);
    });
    const searchLine1Rule = searchLine1Rules.length === 1 ? searchLine1Rules[0] : undefined;
    const searchAddressOwner = searchLine1Rule && this.oracleAddressOwners.get(searchLine1Rule);
    const searchDependentRules = searchLine1Rule ? dependentRules.filter(dependentRule => searchAddressOwner ? this.oracleAddressOwners.get(dependentRule) === searchAddressOwner : !searchLine1Rule.$input?.tagName && !dependentRule.$input?.tagName) : [];
    const fillableSearchDependents = searchDependentRules.filter(dependentRule => !shouldSkipOracleAddressDependentFill(dependentRule));
    const isSearchAddressPrefilled = !!searchLine1Rule && fillableSearchDependents.length > 0 && (await this.getUnfilledOracleAddressDependentRules([searchLine1Rule, ...fillableSearchDependents])).length === 0;
    const liveSearchLine1Rule = searchLine1Rule && !isSearchAddressPrefilled ? resolveLiveRule(searchLine1Rule) : null;
    const regularAnswers = this.answer.regular;
    const line1RecordPromise = liveSearchLine1Rule ? this.resolveAddressLine1Record([liveSearchLine1Rule], regularAnswers, searchDependentRules, searchLine1Rule) : Promise.resolve(regularAnswers);
    const immediateRules = isIndependentFill ? regularRules : regularRules.filter(rule => !isAddressRule(rule));
    for (const operation of (logOracleFlow("regular:immediate", {
      labels: immediateRules.map(rule => rule.label)
    }), getRegularOperations(immediateRules, this.answer.regular, operationConfig))) this.taskQueue.add(operation);
    await this.taskQueue.run();
    logOracleFlow("regular:immediate-done");
    const phoneRetryRules = immediateRules.filter(rule => {
      let answerValue;
      const input = isIndependentFill ? rule.$input : this.getRuleInputElement(rule) ?? rule.$input;
      if (rule.type !== FIELD_TYPE.TEXT || input?.type !== "tel") return false;
      try {
        answerValue = findValueInRecord(rule.label, this.answer.regular);
      } catch {
        return false;
      }
      const expectedDigits = String(Array.isArray(answerValue) ? answerValue[0] : answerValue).replace(/\D/g, "");
      return expectedDigits.length > 0 && (String(input.value ?? "").replace(/\D/g, "") !== expectedDigits || input.getAttribute("aria-invalid") === "true" || input.checkValidity?.() === false);
    });
    if (phoneRetryRules.length > 0) await this.fillOracleAddressDependentRules([...phoneRetryRules, ...immediateRules.filter(rule => isOraclePhoneCountryCodeField(rule.label))], true, operationConfig, isIndependentFill);
    if (isIndependentFill) return preparedRules;
    const line1Record = await line1RecordPromise;
    checkpoint();
    let line1Committed = false;
    for (const line1Rule of addressLine1Rules) {
      if (line1Rule === searchLine1Rule && isSearchAddressPrefilled) {
        this.progressTracker.updateFilledProgress(line1Rule.label);
        continue;
      }
      const liveRule = resolveLiveRule(line1Rule);
      if (!liveRule) {
        this.progressTracker.updateMissedProgress(line1Rule.label);
        continue;
      }
      const baseOperation = operationConfig[liveRule.type];
      const isSearchLine1 = line1Rule === searchLine1Rule && isOracleAddressLine1SearchRule(liveRule);
      const [operation] = getRegularOperations([liveRule], isSearchLine1 ? line1Record : regularAnswers, {
        [liveRule.type]: async (operationRule, answerRecord, shouldTrackProgress) => {
          const didFill = await baseOperation?.(operationRule, answerRecord, shouldTrackProgress);
          if (isSearchLine1 && didFill === true && (await this.getCommittedOracleAddressValue(line1Rule))) line1Committed = true;
        }
      });
      if (operation) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    if (line1Committed) await this.resolveOracleAddressDependentRules(searchDependentRules, operationConfig, searchLine1Rule, regularAnswers);else if (isSearchAddressPrefilled) {
      const searchAddressFacts = searchAddressOwner && this.oracleSearchAddressFacts.get(searchAddressOwner);
      await this.reconcileOracleDependentProgress(fillableSearchDependents.filter(rule => !searchAddressFacts || !["region2", "postalCode", "city", "region1"].includes(rule.$input.getAttribute("name") ?? "")));
    }
    const handledDependentRules = line1Committed || isSearchAddressPrefilled ? searchDependentRules : [];
    const remainingDependentRules = dependentRules.filter(dependentRule => {
      const addressOwner = this.oracleAddressOwners.get(dependentRule);
      const inputName = dependentRule.$input.getAttribute?.("name") ?? "";
      return !shouldSkipOracleAddressDependentFill(dependentRule) && !handledDependentRules.includes(dependentRule) && !(addressOwner && this.oracleSearchAddressFacts.has(addressOwner) && ["region2", "postalCode", "city", "region1"].includes(inputName));
    });
    const ownedDependentRules = remainingDependentRules.filter(rule => this.oracleAddressOwners.has(rule));
    const unownedDependentRules = remainingDependentRules.filter(rule => !this.oracleAddressOwners.has(rule));
    const addressRecordsByOwner = new Map();
    const committedDependentRules = new Set();
    const plainAddressRules = new Set();
    if (operationConfig === this.operationConfig && this.currentRunCountryCommitted && resolveOracleCountryValue(this.currentRunCountry) === "United States") {
      const geographyAnswersByOwner = new Map();
      for (const rule of [...allRules, ...ownedDependentRules]) {
        const addressOwner = this.oracleAddressOwners.get(rule);
        const inputName = rule.$input?.getAttribute?.("name");
        if (!addressOwner || !inputName || !["city", "region1", "region2", "postalCode"].includes(inputName)) continue;
        const geographyAnswers = geographyAnswersByOwner.get(addressOwner) ?? {};
        try {
          geographyAnswers[inputName] = findValueInRecord(rule.label, regularAnswers);
        } catch {}
        geographyAnswersByOwner.set(addressOwner, geographyAnswers);
      }
      for (const [addressOwner, geographyAnswers] of geographyAnswersByOwner) {
        const addressFacts = buildOracleUsAddressFacts(this.currentRunCountry, geographyAnswers, this.latestAutofillInfo?.location, this.answer.profile_data, this.answer.profileData);
        addressRecordsByOwner.set(addressOwner, withOracleRegularAddressLocation(regularAnswers, addressFacts ?? null));
        const ownerDependentRules = ownedDependentRules.filter(rule => this.oracleAddressOwners.get(rule) === addressOwner);
        if (!addressFacts?.postCode || !ownerDependentRules.length || ![...addressLine1Rules, ...allRules].some(rule => {
          if (this.oracleAddressOwners.get(rule) !== addressOwner || !isOracleAddressLine1Rule(rule)) return false;
          const input = this.getRuleInputElement(rule);
          return !!input && isOracleAddressLine1PlainInputRule({
            ...rule,
            $input: input
          });
        })) continue;
        const geographyRulesByName = new Map();
        for (const rule of [...ownerDependentRules, ...allRules]) {
          if (this.oracleAddressOwners.get(rule) !== addressOwner || rule.type !== FIELD_TYPE.SELECT) continue;
          const input = this.getRuleInputElement(rule);
          const inputName = input?.getAttribute("name") ?? "";
          if (!(!input || geographyRulesByName.has(inputName)) && ["region2", "postalCode", "city", "region1"].includes(inputName) && isOracleNativeGeographyInput(input, addressOwner)) geographyRulesByName.set(inputName, rule);
        }
        if (geographyRulesByName.size === 4) {
          for (const dependentRule of ownerDependentRules) if (geographyRulesByName.has(dependentRule.$input.getAttribute("name") ?? "")) plainAddressRules.add(dependentRule);
          await this.fillOraclePlainUsAddress(addressOwner, Array.from(geographyRulesByName.values()), regularAnswers, addressFacts);
        }
      }
    }
    await this.fillOracleAddressDependentRules(ownedDependentRules.filter(rule => !plainAddressRules.has(rule)), true, operationConfig, false, addressRecordsByOwner, operationConfig === this.operationConfig ? committedDependentRules : undefined);
    await this.fillOracleAddressDependentRules(unownedDependentRules, true, operationConfig);
    if (addressLine1Rules.length || remainingDependentRules.length) {
      await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      const committedRetryRules = (await this.getUnfilledOracleAddressDependentRules([...committedDependentRules])).filter(rule => this.hasOracleRegularAnswer(rule));
      if (committedRetryRules.length) {
        await this.fillOracleAddressDependentRules(committedRetryRules, true, operationConfig, false, addressRecordsByOwner);
        await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      }
      await this.reconcileOracleDependentProgress([...addressLine1Rules, ...remainingDependentRules.filter(rule => !plainAddressRules.has(rule))]);
    }
    logOracleFlow("regular:done");
    return preparedRules;
  }
  shouldRetryOracleLinkRule(rule, previousRule) {
    let answerValue;
    if (!previousRule || rule.type !== FIELD_TYPE.TEXT || !isOracleLinkRule(rule)) return false;
    const input = rule.$input;
    if (!input || input.isConnected === false) return false;
    try {
      answerValue = findValueInRecord(rule.label, this.answer.regular);
    } catch {
      return false;
    }
    const expectedValue = String(Array.isArray(answerValue) ? answerValue[0] ?? "" : answerValue ?? "").trim();
    return !!expectedValue && (input !== previousRule.$input || String(input.value ?? "").trim() !== expectedValue || input.getAttribute("aria-invalid") === "true" || input.validity?.valid === false || input.checkValidity?.() === false);
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    let currentRules = [...rules];
    let countryAttempted = false;
    for (let round = 1; round <= this.comboQuestionMaxRounds; round++) {
      await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
      const latestRules = await getRules(this.currentRunRuleReadContext);
      const newComboRules = this.prepareCoverLetterRules(getNewComboQuestionRules(currentRules, latestRules));
      const previousRulesByKey = new Map(currentRules.map(rule => [getComboQuestionRuleKey(rule), rule]));
      const changedOptionRules = latestRules.filter(latestRule => {
        const previousRule = previousRulesByKey.get(getComboQuestionRuleKey(latestRule));
        if (!previousRule || isOracleProfileCountryRule(latestRule) || !latestRule.options?.length) return false;
        const toOptionSet = options => new Set(options.map(option => String(option).trim().replace(/\s+/g, " ")));
        const previousOptions = toOptionSet(previousRule.options || []);
        const currentOptions = toOptionSet(latestRule.options);
        return previousOptions.size !== currentOptions.size || [...currentOptions].some(option => !previousOptions.has(option));
      });
      const changedRulesByKey = new Map(changedOptionRules.map(rule => [getComboQuestionRuleKey(rule), rule]));
      for (const rule of (currentRules = currentRules.map(rule => changedRulesByKey.get(getComboQuestionRuleKey(rule)) || rule), changedOptionRules)) this.progressTracker.updateFieldRequiredStatus(rule);
      const filledLabels = new Set(this.progressTracker.fieldStatus.filledFields.map(normalizeFieldLabel));
      const linkRetryRules = latestRules.filter(rule => this.shouldRetryOracleLinkRule(rule, previousRulesByKey.get(getComboQuestionRuleKey(rule))));
      const pendingRules = [...newComboRules, ...changedOptionRules.filter(rule => !filledLabels.has(normalizeFieldLabel(rule.label))), ...linkRetryRules];
      const newCountryRules = newComboRules.filter(isOracleProfileCountryRule);
      const countryRules = newCountryRules.length > 0 ? newCountryRules : this.currentRunCountryCommitted || countryAttempted ? [] : latestRules.filter(isOracleProfileCountryRule);
      if (pendingRules.length === 0 && countryRules.length === 0) return currentRules;
      for (const rule of (countryRules.length > 0 && (countryAttempted = true), countryRules)) this.progressTracker.updateFieldRequiredStatus(rule);
      const countryCommitted = await this.fillCountryRulesAndUpdateProgress(countryRules);
      if (countryCommitted) currentRules = currentRules.filter(rule => !this.isCountryDependentAddressRule(rule));
      currentRules.push(...newCountryRules);
      const rulesToFill = excludeOracleProfileCountryRules(pendingRules).filter(rule => !countryCommitted || !this.isCountryDependentAddressRule(rule));
      for (const rule of rulesToFill) this.progressTracker.updateFieldRequiredStatus(rule);
      if (rulesToFill.length > 0) {
        const comboAnswer = await this.requestFormAnswers(rulesToFill, fromAgent, {
          updateTimeTrace: false
        });
        this.answer = mergeComboQuestionAnswer(this.answer, comboAnswer, rulesToFill);
      }
      const updatedRules = await this.fillRegularRules(rulesToFill, currentRules);
      const updatedRuleKeys = new Set(updatedRules.map(getComboQuestionRuleKey));
      currentRules = [...currentRules.filter(rule => !updatedRuleKeys.has(getComboQuestionRuleKey(rule))), ...updatedRules];
      if (countryCommitted) await this.waitForOracleAddressFields();
    }
    logOracleFlow("combo:round-limit", {
      maxRounds: this.comboQuestionMaxRounds
    });
    return currentRules;
  }
  finishOracleAlreadyApplied() {
    this.taskQueue.clear();
    this.progressTracker.clear();
    updateCurrentField(null);
    return this.progressTracker.generateFinalProgress();
  }
  async handleOracleEmailGate(fromAgent) {
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    try {
      if (isOracleAlreadyAppliedPage()) return this.finishOracleAlreadyApplied();
      if (this.isOraclePinPage()) return this.progressTracker.generateFinalProgress();
      if (!(await waitForOracleEmailGateReady()) || !isOracleQuickApplyStartPath(window.location.pathname) && !(await waitForOracleEmailFormReady())) {
        if (isOracleAlreadyAppliedPage()) return this.finishOracleAlreadyApplied();
        sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
        return CUSTOM_ERROR_CODES.NO_ELEMENTS;
      }
      const rules = await this.getRulesAndAnswer(fromAgent);
      if (typeof rules === "string") return rules;
      const operations = [...getRegularOperations(orderOracleRegularRules(excludeOracleProfileCountryRules(rules)).filter(rule => !shouldSkipOracleAddressDependentFill(rule) && !isOracleSkillsRule(rule) && !isOracleLanguagesRule(rule)), this.answer.regular, this.operationConfig)];
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      const proceeded = await proceedOracleEmailGateStep(this.answer.regular);
      if (!proceeded) return this.progressTracker.generateFinalProgress();
      const reachedNextStep = await waitForCondition(() => this.isOracleApplyFlowPage() && !this.isOracleEmailGatePage() && !!document.querySelector("apply-flow-block, quick-apply-flow-block") || this.isOracleVerificationStep() || isOracleAlreadyAppliedPage(), {
        timeout: 20000,
        interval: 200,
        observeTarget: document.body
      });
      if (isOracleAlreadyAppliedPage()) return this.finishOracleAlreadyApplied();
      if (!reachedNextStep) {
        console.warn("[oraclecloud] email-gate: no apply form or verification step detected after next");
        return this.progressTracker.generateFinalProgress();
      }
      if (this.isOracleVerificationStep() || requestOracleEmailContinuation(document, window.location.href)) return this.progressTracker.generateFinalProgress();
      return this.fillForm(fromAgent);
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
      return this.progressTracker.generateFinalProgress();
    }
  }
  async doFillForm(fromAgent = false) {
    this.oraclePlainAddressFacts = new WeakMap();
    this.oracleSearchAddressFacts = new WeakMap();
    this.oracleSearchAddressCorrections = new WeakSet();
    this.oraclePlainAddressStateWrites = new WeakMap();
    this.stopOracleFieldProgress?.();
    this.stopOracleFieldProgress = undefined;
    const phoneRecoveryResult = await recoverOraclePhoneValidation(condition => waitForCondition(condition, {
      timeout: 5000,
      interval: 100,
      observeTarget: document.body
    }));
    if (phoneRecoveryResult === "blocked") {
      sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
      return CUSTOM_ERROR_CODES.NO_ELEMENTS;
    }
    const ruleReadContext = createOracleRuleReadContext();
    this.currentRunRuleReadContext = ruleReadContext;
    try {
      return await this.doFillFormWithRuleReadContext(fromAgent);
    } finally {
      if (this.currentRunRuleReadContext === ruleReadContext) this.currentRunRuleReadContext = undefined;
    }
  }
  async doFillFormWithRuleReadContext(fromAgent) {
    const addressResolveRun = this.beginOracleAddressResolveRun();
    if (isOracleAlreadyAppliedPage()) {
      addressResolveRun.finishNormalFill(false);
      return this.finishOracleAlreadyApplied();
    }
    this.resetFalconResponseAccumulator();
    logOracleFlow("fill:entry", {
      fromAgent,
      isApplyFlow: this.isOracleApplyFlowPage(),
      isEmailGate: this.isOracleEmailGatePage(),
      isPinPage: this.isOraclePinPage()
    });
    const enteredApplyFlow = await proceedOracleJobDetailToApply();
    if (resumeOracleExpiredApplication()) {
      logOracleFlow("session:resume-native-dispatched", {});
      addressResolveRun.finishNormalFill(false);
      return this.progressTracker.generateFinalProgress();
    }
    if (isOracleAlreadyAppliedPage()) {
      addressResolveRun.finishNormalFill(false);
      return this.finishOracleAlreadyApplied();
    }
    if (isOracleQuickApplyStartPath(window.location.pathname)) {
      const quickApplyState = await waitForOracleQuickApplyReady();
      if (quickApplyState !== "ready") return (addressResolveRun.finishNormalFill(false), quickApplyState === "changed") ? this.progressTracker.generateFinalProgress() : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
      const manualEntryButton = getOracleQuickManualEntry() as HTMLButtonElement;
      if (manualEntryButton) {
        const previousUrl = window.location.href;
        manualEntryButton.click();
        const navigated = await waitForCondition(() => window.location.href !== previousUrl && (!!document.querySelector("apply-flow-block, quick-apply-flow-block") || this.isOracleEmailGatePage() || this.isOracleVerificationStep()), {
          timeout: 20000,
          interval: 200,
          observeTarget: document.body
        });
        return (addressResolveRun.finishNormalFill(false), navigated) ? requestOracleEmailContinuation(document, window.location.href) ? this.progressTracker.generateFinalProgress() : this.fillForm(fromAgent) : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
      }
    }
    logOracleFlow("fill:apply-flow-check", {
      enteredApplyFlow,
      isEmailGate: this.isOracleEmailGatePage()
    });
    if (enteredApplyFlow && this.isOracleEmailGatePage() || this.isOracleEmailGatePage()) {
      addressResolveRun.finishNormalFill(false);
      return this.handleOracleEmailGate(fromAgent);
    }
    if (this.isOraclePinPage()) {
      addressResolveRun.finishNormalFill(false);
      return this.progressTracker.generateFinalProgress();
    }
    if (hasOracleQuickResumeImportSlot()) {
      addressResolveRun.finishNormalFill(false);
      this.progressTracker.clear();
      this.taskQueue.clear();
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: false
      });
      updateCurrentField("Resume/CV");
      try {
        const uploaded = !this.disableUploadResume && (await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress));
        if (!uploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      } catch (error) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
          sendHttpStatusMessage(error.message);
          return error.message;
        }
        throw error;
      } finally {
        updateCurrentField(null);
      }
      return this.progressTracker.generateFinalProgress();
    }
    if (isOracleQuickApplySectionPath(window.location.pathname)) return this.fillOracleQuickApplySection(fromAgent, addressResolveRun);
    if (!(await waitForOracleApplyFormReady())) return (addressResolveRun.finishNormalFill(false), isOracleAlreadyAppliedPage()) ? this.finishOracleAlreadyApplied() : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
    const employmentDraft = getOracleEmploymentDraft();
    const preservedProgress = getPreservedOracleRecordProgress();
    if (preservedProgress && !employmentDraft) {
      addressResolveRun.finishNormalFill(false);
      return preservedProgress;
    }
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.savedEducationSnapshots = [];
    this.savedExperienceSnapshots = [];
    this.sectionResults = {};
    this.taskQueue.clear();
    const resumeAttachmentProgress = getOracleResumeAttachmentProgress();
    if (resumeAttachmentProgress) {
      this.progressTracker.updateFieldRequiredStatus(resumeAttachmentProgress.field);
      if (resumeAttachmentProgress.filled) this.progressTracker.updateFilledProgress(resumeAttachmentProgress.field.label);else this.progressTracker.updateMissedProgress(resumeAttachmentProgress.field.label);
    }
    try {
      let rules = await this.getRulesAndAnswer(fromAgent);
      if (typeof rules === "string") return rules;
      this.stopOracleFieldProgress = bindOracleCommittedFieldProgress(rules, this.progressTracker, this.matchesOracleAddressProgress);
      const stopRecordFill = async (recordType, recordIndex, sectionRule, reason, missingFields = []) => {
        this.markSectionResultRowMissed(recordType, recordIndex);
        this.progressTracker.updateMissedProgress(recordType === "education" ? "Education" : "Employment");
        this.taskQueue.clear();
        updateCurrentField(null);
        const isSavedRecordUnverified = reason === "saved-records-unverified" || reason === "school-repair-identity-unverified";
        if (isSavedRecordUnverified && !employmentDraft) {
          const committedCountryAnswers = this.currentRunCountryCommitted && hasExplicitAutofillCountry(this.latestAutofillInfo?.location?.country) ? this.answer.regular : undefined;
          const independentRules = getOracleIndependentRegularRules(rules, committedCountryAnswers).filter(rule => !rule.$input?.closest("address-form-v2"));
          if (independentRules.length) try {
            await this.fillRegularRules(independentRules, rules, createOracleIndependentRegularOperationConfig(independentRules, this.operationConfig, rules, committedCountryAnswers, (rule, record, shouldFill) => this.fillIndependentOracleStreet(rule, record, shouldFill)), true);
          } catch (error) {
            this.taskQueue.clear();
            if (error instanceof CancelledError) {
              addressResolveRun.finishNormalFill(false);
              throw error;
            }
            logOracleFlow("regular:protected-history-fill-failed", {
              errorType: error instanceof Error ? error.name : typeof error
            });
          }
          const regularAnswers = {
            ...this.answer.regular
          };
          const addressRecoveryContext = {
            countryCommitted: this.currentRunCountryCommitted,
            country: this.currentRunCountry,
            autofillInfo: this.latestAutofillInfo,
            readAnswer: label => findValueInRecord(label, regularAnswers)
          };
          const addressRules = getOracleIndependentAddressRules(rules, addressRecoveryContext);
          if (addressRules.length) try {
            await this.fillRegularRules(addressRules, rules, createOracleIndependentAddressOperationConfig(addressRules, addressRecoveryContext, this.operationConfig));
          } catch (error) {
            if (error instanceof CancelledError) {
              addressResolveRun.finishNormalFill(false);
              throw error;
            }
            logOracleFlow("address:recovery-failed", {
              errorType: error instanceof Error ? error.name : typeof error
            });
          }
        }
        addressResolveRun.finishNormalFill(false);
        logOracleFlow("record:stopped", {
          type: recordType,
          recordIndex,
          reason,
          fields: missingFields
        });
        const progressReport = await reportOracleFillingProgress(this.stopOracleFieldProgress, this.progressTracker.fieldStatus, this.timeTrace, reason);
        const finalProgress = this.progressTracker.generateFinalProgress();
        if (progressReport.verificationStatus !== "cancelled") preserveOracleRecordEditor(sectionRule, finalProgress);
        return finalProgress;
      };
      if (employmentDraft && !matchesOracleEmploymentDraft(employmentDraft, this.answer.workExperience)) return stopRecordFill("employment", 0, undefined, "active-record-unverified");
      const recruitmentSourceDetailRules = rules.filter(rule => {
        if (!isOracleRecruitmentSourceDetail(rule)) return false;
        const answerValue = this.answer.regular?.[rule.label];
        return typeof answerValue === "string" ? !!answerValue.trim() : Array.isArray(answerValue) && answerValue.some(item => typeof item === "string" && !!item.trim());
      });
      if (recruitmentSourceDetailRules.length === 1) {
        await this.fillRegularRules(recruitmentSourceDetailRules, rules);
        const sourceDetailRule = recruitmentSourceDetailRules[0];
        const sourceDetailAnswer = this.answer.regular[sourceDetailRule.label];
        const settled = await settleOracleRecruitmentSourceDetail(sourceDetailRule, Array.isArray(sourceDetailAnswer) ? sourceDetailAnswer[0] : sourceDetailAnswer);
        if (settled) this.progressTracker.updateFilledProgress(sourceDetailRule.label);else this.progressTracker.updateMissedProgress(sourceDetailRule.label);
      }
      const savedEducationByIndex = new Map();
      let emptyEducationDraftClasses = null;
      if (hasOracleSavedTimelineRecords("education")) {
        let savedEducation;
        try {
          savedEducation = await sendToBackground({
            name: "readOracleSavedEducation"
          });
        } catch {}
        if (savedEducation?.rows?.some(row => row.institutionOnlyCardId && (!row.fields.Major || !row.fields["Education Institution"]))) {
          const educationRecords = this.answer.education.map((record, index) => ({
            ...record,
            ...getOracleEducationRawValues(record, this.latestAutofillInfo?.education?.[index])
          }));
          const institutionMatch = matchOraclePartialInstitution(educationRecords, savedEducation);
          if (!institutionMatch) return stopRecordFill("education", 0, undefined, "institution-repair-identity-unverified");
          const matchingCards = Array.from(document.querySelectorAll(`article.apply-flow-profile-item-tile[id="${institutionMatch.cardId}"]`)).filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (matchingCards.length !== 1 || !(await openOracleTimelineEducationCard(matchingCards[0]))) return stopRecordFill("education", institutionMatch.index, undefined, "institution-repair-edit-unavailable");
          const educationRule = await getOracleExistingEducationRules();
          if (!educationRule) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-rules-unavailable");
          const snapshotBefore = getSectionRowSnapshot(educationRule);
          const savedFields = savedEducation.rows.find(row => row.institutionOnlyCardId === institutionMatch.cardId).fields;
          const changedLabels = new Set();
          for (const [label, value] of [["Education Institution", institutionMatch.school], ["Major", institutionMatch.major]]) {
            if (savedFields[label]) continue;
            const fieldRules = educationRule.children?.filter(child => child.label === label);
            if (fieldRules?.length !== 1 || snapshotBefore[label]?.trim()) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-field-unverified");
            const fieldRule = fieldRules[0];
            const selected = fieldRule.type === FIELD_TYPE.LISTBOX ? await fillListboxField(fieldRule.$input, [value]) : fieldRule.type === FIELD_TYPE.SELECT && (await fillSelectField(fieldRule.$input, value, label, {
              rawSchool: institutionMatch.school,
              rawMajor: institutionMatch.major
            }));
            if (!selected) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-selection-unconfirmed");
            changedLabels.add(label);
            const snapshotAfter = getSectionRowSnapshot(educationRule);
            if (Object.keys(snapshotBefore).some(key => !changedLabels.has(key) && snapshotBefore[key] !== snapshotAfter[key])) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-other-fields-changed");
          }
          if (!(await saveEducation())) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-save-unconfirmed");
          savedEducation = await sendToBackground({
            name: "readOracleSavedEducation"
          });
          if (!savedEducation?.ready || savedEducation.rows.length !== educationRecords.length || !planOracleEducationResume(educationRecords, savedEducation).ready) return stopRecordFill("education", institutionMatch.index, educationRule, "institution-repair-readback-unconfirmed");
        }
        if (savedEducation?.repairMajor) {
          const educationRecords = this.answer.education.map((record, index) => ({
            ...record,
            ...getOracleEducationRawValues(record, this.latestAutofillInfo?.education?.[index])
          }));
          const majorMatch = matchOracleMissingMajor(educationRecords, savedEducation);
          if (!majorMatch) return stopRecordFill("education", 0, undefined, "major-repair-identity-unverified");
          const matchingCards = Array.from(document.querySelectorAll(`article.apply-flow-profile-item-tile[id="${majorMatch.cardId}"]`)).filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (matchingCards.length !== 1 || !(await openOracleTimelineEducationCard(matchingCards[0]))) return stopRecordFill("education", majorMatch.index, undefined, "major-repair-edit-unavailable");
          const educationRule = await getOracleExistingEducationRules();
          const majorRules = educationRule?.children?.filter(child => child.label === "Major");
          if (!educationRule || majorRules?.length !== 1) return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-rules-unavailable");
          const snapshotBefore = getSectionRowSnapshot(educationRule);
          if (!(await fillSelectField(majorRules[0].$input, majorMatch.major, "Major", {
            ...getOracleEducationRawValues(educationRecords[majorMatch.index], this.latestAutofillInfo?.education?.[majorMatch.index]),
            rawMajor: majorMatch.major
          }))) return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-selection-unconfirmed");
          const snapshotAfter = getSectionRowSnapshot(educationRule);
          if (Object.keys(snapshotBefore).some(key => key !== "Major" && snapshotBefore[key] !== snapshotAfter[key])) return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-other-fields-changed");
          if (!(await saveEducation())) return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-save-unconfirmed");
          savedEducation = await sendToBackground({
            name: "readOracleSavedEducation"
          });
          if (!savedEducation?.ready || savedEducation.repairMajor) return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-readback-unconfirmed");
        }
        for (let attempt = 0; savedEducation?.rows?.some(row => row.missingSchoolCardClass || row.missingSchoolFlatCardId); attempt++) {
          const educationRecords = this.answer.education.map((record, index) => ({
            ...record,
            ...getOracleEducationRawValues(record, this.latestAutofillInfo?.education?.[index])
          }));
          const schoolMatch = matchOracleMissingSchool(educationRecords, savedEducation);
          if (!schoolMatch || attempt >= educationRecords.length) return stopRecordFill("education", 0, undefined, "school-repair-identity-unverified");
          const matchingCards = Array.from(document.querySelectorAll(schoolMatch.cardId ? `article.apply-flow-profile-item-tile[id="${schoolMatch.cardId}"]` : `.${schoolMatch.cardClass}`)).filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (matchingCards.length !== 1 || !(await openOracleTimelineEducationCard(matchingCards[0]))) return stopRecordFill("education", schoolMatch.index, undefined, "school-repair-edit-unavailable");
          const educationRule = await getOracleExistingEducationRules();
          const schoolRules = educationRule?.children?.filter(child => child.label === "School");
          if (!educationRule || schoolRules?.length !== 1) return stopRecordFill("education", schoolMatch.index, educationRule, "school-repair-rules-unavailable");
          const snapshotBefore = getSectionRowSnapshot(educationRule);
          if (!(await fillSelectField(schoolRules[0].$input, schoolMatch.school, "School", {
            rawSchool: schoolMatch.school
          }))) return stopRecordFill("education", schoolMatch.index, educationRule, "school-repair-selection-unconfirmed");
          const snapshotAfter = getSectionRowSnapshot(educationRule);
          if (Object.keys(snapshotBefore).some(key => key !== "School" && snapshotBefore[key] !== snapshotAfter[key])) return stopRecordFill("education", schoolMatch.index, educationRule, "school-repair-other-fields-changed");
          if (!(await saveEducation())) return stopRecordFill("education", schoolMatch.index, educationRule, "school-repair-save-unconfirmed");
          const previousSavedEducation = savedEducation;
          savedEducation = await sendToBackground({
            name: "readOracleSavedEducation"
          });
          if (!savedEducation?.ready || savedEducation.rows.length !== previousSavedEducation.rows.length || savedEducation.rows.some(row => schoolMatch.cardId ? row.missingSchoolFlatCardId === schoolMatch.cardId : row.missingSchoolCardClass === schoolMatch.cardClass)) return stopRecordFill("education", schoolMatch.index, educationRule, "school-repair-readback-unconfirmed");
        }
        emptyEducationDraftClasses = getOracleEmptyEducationDraftClasses(savedEducation);
        const degreeRepairIndex = matchOracleDegreeRepair(this.answer.education, savedEducation);
        if (emptyEducationDraftClasses)  { /* the reference's empty statement */ }else if (degreeRepairIndex >= 0) {
          const matchingCards = Array.from(document.querySelectorAll(`.${savedEducation.repairDegree.cardClass}`)).filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (matchingCards.length !== 1) return stopRecordFill("education", degreeRepairIndex, undefined, "repair-owner-unverified");
          if (!(await openOracleTimelineEducationCard(matchingCards[0]))) return stopRecordFill("education", degreeRepairIndex, undefined, "repair-edit-unavailable");
          const educationRule = await getOracleExistingEducationRules();
          if (!educationRule) return stopRecordFill("education", degreeRepairIndex, undefined, "repair-rules-not-ready");
          const degreeRules = educationRule?.children?.filter(child => child.label === "Degree" && child.type === FIELD_TYPE.LISTBOX);
          if (degreeRules?.length !== 1) return stopRecordFill("education", degreeRepairIndex, educationRule, "degree-rule-ambiguous");
          if (!(await fillListboxField(degreeRules[0].$input, this.answer.education[degreeRepairIndex].Degree))) return stopRecordFill("education", degreeRepairIndex, educationRule, "degree-repair-unconfirmed");
          const repairedSnapshot = getSectionRowSnapshot(educationRule);
          if (!(await saveEducation())) return stopRecordFill("education", degreeRepairIndex, educationRule, "repair-save-unconfirmed");
          savedEducationByIndex.set(degreeRepairIndex, repairedSnapshot);
        } else {
          const resumeRecords = this.answer.education.map((record, index) => prepareOracleEducationResumeRecord(record, this.latestAutofillInfo?.education?.[index]));
          const resumePlan = planOracleEducationResume(resumeRecords, savedEducation);
          if (!resumePlan.ready) return stopRecordFill("education", 0, undefined, "saved-records-unverified");
          for (const match of resumePlan.matched) savedEducationByIndex.set(match.index, match.fields);
        }
      }
      const savedEmploymentByIndex = new Map();
      if (!employmentDraft && hasOracleSavedTimelineRecords("employment")) {
        let savedEmployment;
        try {
          savedEmployment = await sendToBackground({
            name: "readOracleSavedEmployment"
          });
        } catch {}
        const startDateRepair = planOracleMissingEmploymentStart(this.answer.workExperience, savedEmployment);
        if (startDateRepair) {
          const editButton = getOracleSoleEmploymentEditButton() as HTMLButtonElement;
          if (!editButton) return stopRecordFill("employment", 0, undefined, "start-date-repair-owner-unverified");
          editButton.click();
          await waitForCondition(() => !!getOracleEmploymentDraft(), {
            timeout: 3000,
            interval: 100,
            observeTarget: document.body
          });
          if (!getOracleEmploymentDraft()) return stopRecordFill("employment", 0, undefined, "start-date-repair-editor-unavailable");
          const workRule: Record<string, any> = await addAndGetWorkRules();
          const startDateRules = workRule?.children?.filter(child => child.label === "Start Date");
          if (!workRule || startDateRules?.length !== 1) return stopRecordFill("employment", 0, workRule, "start-date-repair-rule-unverified");
          const snapshotBefore = getSectionRowSnapshot(workRule);
          const dateInputs = Array.from(startDateRules[0].$input.querySelectorAll("input"));
          if (!dateInputs.length || dateInputs.some(input => input.value.trim()) || !(await fillDateField(startDateRules[0], startDateRepair.startDate))) return stopRecordFill("employment", 0, workRule, "start-date-repair-fill-failed");
          const snapshotAfter = getSectionRowSnapshot(workRule);
          if (Object.keys(snapshotBefore).some(key => key !== "Start Date" && snapshotBefore[key] !== snapshotAfter[key])) return stopRecordFill("employment", 0, workRule, "start-date-repair-other-field-changed");
          if (!(await saveExperience())) return stopRecordFill("employment", 0, workRule, "start-date-repair-save-failed");
          savedEmployment = await sendToBackground({
            name: "readOracleSavedEmployment"
          });
        }
        const resumePlan = planOracleEmploymentResume(this.answer.workExperience, savedEmployment);
        if (!resumePlan.ready) return stopRecordFill("employment", 0, undefined, "saved-records-unverified");
        for (const match of resumePlan.matched) savedEmploymentByIndex.set(match.index, match.fields);
      }
      if (hasOracleSavedTimelineRecords()) for (const sectionRule of rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT)) {
        const sectionType = sectionRule.type === FIELD_TYPE.EDUCATION ? "education" : "employment";
        if (sectionType === "education" && savedEducationByIndex.size || sectionType === "employment" && savedEmploymentByIndex.size === this.answer.workExperience.length && savedEmploymentByIndex.size > 0) continue;
        const records = sectionType === "education" ? this.answer.education : this.answer.workExperience;
        if (!records.length && hasOracleSavedTimelineRecords(sectionType)) return stopRecordFill(sectionType, 0, undefined, "replacement-records-unavailable");
        for (const [recordIndex, record] of records.entries()) {
          if (sectionType === "employment" && savedEmploymentByIndex.has(recordIndex)) continue;
          const preparedRecord = sectionType === "education" ? prepareOracleEducationRecord(record, getOracleEducationRawValues(record, this.latestAutofillInfo?.education?.[recordIndex]), sectionRule) : record;
          const answerBlockers = getOracleRecordAnswerBlockers(sectionRule, preparedRecord, findValueInRecord);
          if (answerBlockers.length) {
            this.mergeSectionResult(sectionType, {
              type: sectionType,
              label: sectionType === "education" ? "Education" : "Employment",
              rows: [{
                index: 0,
                status: "missed",
                fields: answerBlockers.map(label => ({
                  label,
                  required: true,
                  status: "missed"
                }))
              }]
            }, recordIndex);
            return stopRecordFill(sectionType, recordIndex, undefined, "required-answers-before-cleanup", answerBlockers);
          }
        }
      }
      logOracleFlow("fill:cleanup-start");
      const sectionsOnForm = {
        education: rules.some(rule => rule.type === FIELD_TYPE.EDUCATION),
        experience: rules.some(rule => rule.type === FIELD_TYPE.EMPLOYMENT)
      };
      if (emptyEducationDraftClasses) {
        let currentSavedEducation;
        try {
          currentSavedEducation = await sendToBackground({
            name: "readOracleSavedEducation"
          });
        } catch {}
        const currentDraftClasses = getOracleEmptyEducationDraftClasses(currentSavedEducation);
        if (!sectionsOnForm.education || !currentDraftClasses || currentDraftClasses.join("|") !== emptyEducationDraftClasses.join("|")) return stopRecordFill("education", 0, undefined, "empty-drafts-changed-before-cleanup");
      }
      const cleanupResult = await cleanEduAndExp({
        ...sectionsOnForm,
        ...(emptyEducationDraftClasses ? {
          emptyEducationDraftClasses
        } : {}),
        experience: sectionsOnForm.experience && !employmentDraft && !savedEmploymentByIndex.size && !(savedEducationByIndex.size && !hasOracleSavedTimelineRecords("employment")),
        education: sectionsOnForm.education && savedEducationByIndex.size === 0
      });
      logOracleFlow("fill:cleanup-done", {
        education: cleanupResult?.education !== false,
        experience: cleanupResult?.experience !== false
      });
      const hasCoverLetterSlot = hasOracleCoverLetterSlot();
      const submitButtonText = getSubmitButtonText();
      bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
      rules = await this.fillRegularRules(rules);
      rules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
      this.stopOracleFieldProgress?.();
      this.stopOracleFieldProgress = bindOracleCommittedFieldProgress(rules, this.progressTracker, this.matchesOracleAddressProgress);
      const hasEducationSection = hasOracleEducationSection();
      const educationCleanupFailed = hasEducationSection && cleanupResult?.education === false;
      const educationRuleMissing = hasEducationSection && this.answer.education.length > 0 && !sectionsOnForm.education;
      const educationRecords = hasEducationSection && sectionsOnForm.education && !educationCleanupFailed ? this.answer.education : [];
      if (!hasEducationSection && this.answer.education.length > 0) logOracleFlow("education:skipped-no-section");
      let educationSkipped = false;
      const educationMissed = educationCleanupFailed || educationRuleMissing;
      for (let educationIndex = 0; educationIndex < educationRecords.length; educationIndex++) {
        const existingSnapshot = savedEducationByIndex.get(educationIndex);
        if (existingSnapshot) {
          this.savedEducationSnapshots.push(existingSnapshot);
          this.mergeSectionResult("education", {
            type: "education",
            label: "Education",
            rows: [{
              index: 0,
              title: existingSnapshot.School,
              subtitle: existingSnapshot.Degree,
              status: "filled",
              fields: Object.keys(existingSnapshot).map(label => ({
                label,
                value: existingSnapshot[label],
                required: !!rules.find(rule => rule.type === FIELD_TYPE.EDUCATION)?.children?.find(child => child.label === label)?.required,
                status: "filled"
              }))
            }]
          }, educationIndex);
          continue;
        }
        const educationRecord = educationRecords[educationIndex];
        let educationRule: Record<string, any> = await addAndGetEduRules();
        if (!educationRule) {
          logOracleFlow("education:rules-not-ready", {
            recordIndex: educationIndex
          });
          return stopRecordFill("education", educationIndex, undefined, "rules-not-ready");
        }
        const rawValues = getOracleEducationRawValues(educationRecord, this.latestAutofillInfo?.education?.[educationIndex]);
        let preparedRecord = prepareOracleEducationRecord(educationRecord, rawValues, educationRule);
        let fieldRules = educationRule.children || [];
        logOracleFlow("education:record-route", {
          recordIndex: educationIndex,
          recordKeys: Object.keys(educationRecord),
          rawSchoolLength: rawValues.rawSchool?.length || 0,
          rawMajorLength: rawValues.rawMajor?.length || 0,
          degreeAnswer: {
            type: Array.isArray(educationRecord.Degree) ? "array" : typeof educationRecord.Degree,
            lengths: (Array.isArray(educationRecord.Degree) ? educationRecord.Degree : [educationRecord.Degree]).map(degree => typeof degree === "string" ? degree.trim().length : 0),
            rawDegreeLength: rawValues.rawDegree?.length || 0
          },
          fields: fieldRules.map(field => ({
            label: field.label,
            fieldName: field.$input?.getAttribute?.("name") || "",
            type: field.type,
            isMajorText: isMajorRule(field)
          }))
        });
        const operations = getEducationOperations([educationRule], [preparedRecord], this.operationConfig, undefined, {
          onSkipped: () => {
            educationSkipped = true;
          },
          onSectionResultChanged: sectionResult => this.mergeSectionResult("education", sectionResult, educationIndex)
        }, {
          keepCurrentFieldOnExit: true
        });
        for (const operation of operations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        if (educationSkipped) return stopRecordFill("education", educationIndex, educationRule, "skipped");
        const countryRule = fieldRules.find(field => field.$input?.getAttribute?.("name") === "countryCode");
        const countryInput = countryRule?.$input;
        if (countryInput?.value?.trim() && countryInput.getAttribute("aria-invalid") !== "true" && countryInput.getAttribute("aria-expanded") !== "true") {
          const dependentResult = await fillOracleEducationDependentFields(educationRule, preparedRecord, {
            settle: () => waitForComboQuestionsToSettle(400, 150, 2000),
            readNewFields: getOracleEducationDependentFields,
            resolve: async newFields => {
              const cityInput = fieldRules.find(field => field.$input?.getAttribute?.("name") === "city")?.$input;
              const schoolContext = `School: ${rawValues.rawSchool || ""}; school country: ${countryInput.value}; school city: ${cityInput?.value || ""}.`;
              const describedFields = newFields.map(field => ({
                ...field,
                description: `${field.label} for the school in this education record, not the applicant's home address. ${schoolContext}`
              }));
              const dependentAnswer = await this.requestFormAnswers([{
                ...educationRule,
                children: describedFields,
                options: describedFields.map(field => ({
                  type: field.type,
                  label: field.label,
                  required: field.required,
                  description: field.description,
                  options: field.options
                }))
              }], fromAgent, {
                updateTimeTrace: false
              });
              return selectOracleEducationDependentAnswer(dependentAnswer.education || [], educationIndex, rawValues.rawSchool);
            },
            fill: async (dependentRule, dependentRecord, targetFields) => {
              const targetInputs = new Set(targetFields.map(field => field.$input));
              const currentRow = this.sectionResults.education?.rows.find(row => row.index === educationIndex);
              const scopedOperationConfig = Object.fromEntries(Object.entries(this.operationConfig).map(([operationType, operationHandler]) => [operationType, (rule, answer, record) => targetInputs.has(rule.$input) ? operationHandler(rule, answer, record) : Promise.resolve(currentRow?.fields.find(field => field.label === rule.label)?.status === "filled")]));
              let allTargetsFilled = false;
              for (const operation of getEducationOperations([dependentRule], [dependentRecord], scopedOperationConfig, undefined, {
                onSkipped: () => {
                  educationSkipped = true;
                },
                onSectionResultChanged: sectionResult => {
                  this.mergeSectionResult("education", sectionResult, educationIndex);
                  allTargetsFilled = targetFields.every(targetField => sectionResult.rows[0]?.fields.some(resultField => resultField.label === targetField.label && resultField.status === "filled"));
                }
              }, {
                keepCurrentFieldOnExit: true
              })) this.taskQueue.add(operation);
              await this.taskQueue.run();
              return allTargetsFilled && !educationSkipped;
            }
          });
          educationRule = dependentResult.rule;
          preparedRecord = dependentResult.record;
          fieldRules = educationRule.children || [];
          logOracleFlow("education:dependent-fields", {
            recordIndex: educationIndex,
            ready: dependentResult.ready,
            reason: dependentResult.reason,
            fields: fieldRules.map(field => field.label)
          });
          if (educationSkipped) return stopRecordFill("education", educationIndex, educationRule, "skipped");
          if (!dependentResult.ready) return stopRecordFill("education", educationIndex, educationRule, dependentResult.reason || "dependent-fields");
        }
        const saveBlockers = getOracleRecordSaveBlockers(educationRule, this.sectionResults.education?.rows.find(row => row.index === educationIndex));
        if (saveBlockers.length) return stopRecordFill("education", educationIndex, educationRule, "required-fields", saveBlockers);
        logOracleFlow("education:pre-save-state", {
          recordIndex: educationIndex,
          fields: fieldRules.map(field => ({
            label: field.label,
            valueLength: field.$input?.value?.length || 0,
            ariaInvalid: field.$input?.getAttribute?.("aria-invalid") || null,
            connected: field.$input?.isConnected !== false
          }))
        });
        const rowSnapshot = getSectionRowSnapshot(educationRule);
        const saved = await saveEducation();
        logOracleFlow("education:save-result", {
          recordIndex: educationIndex,
          saved
        });
        if (!saved) return stopRecordFill("education", educationIndex, educationRule, "save-unconfirmed");
        this.savedEducationSnapshots.push(rowSnapshot);
      }
      if (educationRecords.length > 0) updateCurrentField(null);
      if (educationSkipped || educationMissed) this.progressTracker.updateMissedProgress("Education");else if (educationRecords.length > 0) this.progressTracker.updateFilledProgress("Education");
      const hasExperienceSection = hasOracleExperienceSection();
      const experienceCleanupFailed = hasExperienceSection && cleanupResult?.experience === false;
      const experienceRuleMissing = hasExperienceSection && this.answer.workExperience.length > 0 && !sectionsOnForm.experience;
      const experienceRecords = hasExperienceSection && sectionsOnForm.experience && !experienceCleanupFailed ? this.answer.workExperience : [];
      if (!hasExperienceSection && this.answer.workExperience.length > 0) logOracleFlow("employment:skipped-no-section");
      let experienceSkipped = false;
      const experienceMissed = experienceCleanupFailed || experienceRuleMissing;
      for (let experienceIndex = 0; experienceIndex < experienceRecords.length; experienceIndex++) {
        const existingSnapshot = savedEmploymentByIndex.get(experienceIndex);
        if (existingSnapshot) {
          this.savedExperienceSnapshots.push(existingSnapshot);
          this.mergeSectionResult("employment", {
            type: "employment",
            label: "Employment",
            rows: [{
              index: 0,
              title: existingSnapshot["Employer Name"],
              subtitle: existingSnapshot["Job Title"],
              status: "filled",
              fields: Object.keys(existingSnapshot).map(label => ({
                label,
                value: existingSnapshot[label],
                required: !!rules.find(rule => rule.type === FIELD_TYPE.EMPLOYMENT)?.children?.find(child => child.label === label)?.required,
                status: "filled"
              }))
            }]
          }, experienceIndex);
          continue;
        }
        const experienceRecord = experienceRecords[experienceIndex];
        const workRule: Record<string, any> = await addAndGetWorkRules();
        if (!workRule) {
          logOracleFlow("employment:rules-not-ready", {
            recordIndex: experienceIndex
          });
          return stopRecordFill("employment", experienceIndex, undefined, "rules-not-ready");
        }
        const fieldRules = workRule.children || [];
        logOracleFlow("employment:record-route", {
          recordIndex: experienceIndex,
          recordKeys: Object.keys(experienceRecord),
          fields: fieldRules.map(field => ({
            label: field.label,
            fieldName: field.$input?.getAttribute?.("name") || "",
            type: field.type,
            isDate: field.type === FIELD_TYPE.DATE
          }))
        });
        const operations = getEmploymentOperations([workRule], [experienceRecord], this.getEmploymentOperationConfig(experienceIndex), undefined, {
          onSkipped: () => {
            experienceSkipped = true;
          },
          onSectionResultChanged: sectionResult => this.mergeSectionResult("employment", sectionResult, experienceIndex)
        }, {
          keepCurrentFieldOnExit: true
        });
        for (const operation of operations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        if (experienceSkipped) return stopRecordFill("employment", experienceIndex, workRule, "skipped");
        const saveBlockers = getOracleRecordSaveBlockers(workRule, this.sectionResults.employment?.rows.find(row => row.index === experienceIndex));
        if (saveBlockers.length) return stopRecordFill("employment", experienceIndex, workRule, "required-fields", saveBlockers);
        const rowSnapshot = getSectionRowSnapshot(workRule);
        const saved = await saveExperience();
        logOracleFlow("employment:save-result", {
          recordIndex: experienceIndex,
          saved
        });
        if (!saved) return stopRecordFill("employment", experienceIndex, workRule, "save-unconfirmed");
        this.savedExperienceSnapshots.push(rowSnapshot);
      }
      if (experienceRecords.length > 0) updateCurrentField(null);
      if (experienceSkipped || experienceMissed) this.progressTracker.updateMissedProgress("Employment");else if (experienceRecords.length > 0) this.progressTracker.updateFilledProgress("Employment");
      const skillsRule = rules.find(isOracleSkillsRule);
      logOracleFlow("profile-item:skills-plan", {
        ruleCount: rules.length,
        hasSkillsRule: !!skillsRule,
        skillsLabels: rules.filter(rule => /^skills?$/i.test(rule.label)).map(rule => ({
          type: rule.type,
          flagged: isOracleSkillsRule(rule)
        }))
      });
      if (skillsRule && isOracleAdditionalSkillsOnlyRule(skillsRule)) {
        this.progressTracker.updateMissedProgress(skillsRule.label);
        logOracleFlow("profile-item:skills-manual-supplement");
      } else if (skillsRule && !oracleSkillsWritable(skillsRule.required === true)) {
        // TailorIT (2026-12-16, §64): left as the person's Advanced settings say (operations.ts oracleSkillsWritable).
        logOracleFlow("profile-item:skills-left-by-setting");
      } else if (skillsRule) {
        this.taskQueue.add(async () => {
          updateCurrentField(skillsRule.label);
          try {
            const filled = await fillSkills(this.getOracleSkillValues());
            if (filled) this.progressTracker.updateFilledProgress(skillsRule.label);else this.progressTracker.updateMissedProgress(skillsRule.label);
          } finally {
            updateCurrentField(null);
          }
        });
        await this.taskQueue.run();
      }
      const languagesRule = rules.find(isOracleLanguagesRule);
      for (const missedLabel of (languagesRule && (this.taskQueue.add(async () => {
        updateCurrentField(languagesRule.label);
        try {
          const filled = await fillLanguages(this.getOracleLanguageValues());
          if (filled) this.progressTracker.updateFilledProgress(languagesRule.label);else this.progressTracker.updateMissedProgress(languagesRule.label);
        } finally {
          updateCurrentField(null);
        }
      }), await this.taskQueue.run()), this.disableUploadResume ? resumeAttachmentProgress?.filled || this.progressTracker.updateMissedProgress("Resume/CV") : this.taskQueue.add(async () => {
        const uploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!uploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      }), hasCoverLetterSlot && this.coverLetter?.coverLetterId && this.taskQueue.add(async () => {
        const uploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!uploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      }), await this.taskQueue.run(), await this.fillCoverLetterFields(), await this.bindSubmitButtonTracking(rules), await clearOracleOptedOutVisualRace())) this.progressTracker.updateMissedProgress(missedLabel);
      const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo().catch(() => null);
      const raceAnswer = autofillInfo?.employmentInfo?.race;
      for (const label of await clearOracleDeclinedRaceCheckboxes(raceAnswer)) this.progressTracker.updateMissedProgress(label);
      for (const label of await selectOracleExplicitRaceOptOut(raceAnswer)) this.progressTracker.updateFilledProgress(label);
      await reportOracleFillingProgress(this.stopOracleFieldProgress, this.progressTracker.fieldStatus, this.timeTrace);
      addressResolveRun.finishNormalFill(true);
      await Promise.all(addressResolveRun.pendingLateApplies);
      return this.progressTracker.generateFinalProgress();
    } catch (error) {
      addressResolveRun.finishNormalFill(false);
      logOracleFlow("fill:error", describeError(error));
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
      return this.progressTracker.generateFinalProgress();
    }
  }
  async fillOracleQuickApplySection(fromAgent, resolveRun) {
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    this.savedEducationSnapshots = [];
    this.savedExperienceSnapshots = [];
    this.sectionResults = {};
    try {
      let rules = await this.getRulesAndAnswer(fromAgent);
      if (typeof rules === "string") return rules;
      for (const recordType of (rules = await this.fillRegularRules(rules), rules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent), [FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT])) {
        const recordRules = rules.filter(rule => rule.type === recordType && rule.$quickRecordRoot);
        const profileRecords = recordType === FIELD_TYPE.EDUCATION ? this.answer.education : this.answer.workExperience;
        const sectionKey = recordType === FIELD_TYPE.EDUCATION ? "education" : "employment";
        for (let ruleIndex = 0; ruleIndex < recordRules.length; ruleIndex++) {
          const recordRule = recordRules[ruleIndex];
          const applyFlowBlock = recordRule.$quickRecordRoot?.querySelector?.(":scope > .apply-flow-block");
          const sectionNumber = Number(window.location.pathname.match(/\/section\/(\d+)/)?.[1]);
          const blockNumber = Number(applyFlowBlock?.getAttribute("data-block-number-index"));
          const recordIndexResult = await sendToBackground({
            name: "getOracleQuickRecordIndex",
            body: {
              sectionNumber,
              blockNumber,
              type: sectionKey,
              expectedUrl: window.location.href
            }
          });
          if (!recordIndexResult || !Number.isInteger(recordIndexResult.index) || recordIndexResult.index < 0 || !Number.isInteger(recordIndexResult.count) || recordIndexResult.index >= recordIndexResult.count) {
            this.progressTracker.updateMissedProgress(recordRule.label);
            continue;
          }
          const recordIndex = recordIndexResult.index;
          const profileRecord = profileRecords[recordIndex];
          if (!profileRecord) {
            this.progressTracker.updateMissedProgress(recordRule.label);
            continue;
          }
          const recordValues = recordType === FIELD_TYPE.EDUCATION ? {
            ...profileRecord,
            ...getOracleEducationRawValues(profileRecord, this.latestAutofillInfo?.education?.[recordIndex])
          } : getOracleQuickRecordValues(recordRule, profileRecord);
          let isSkipped = false;
          const recordCallbacks = {
            onSkipped: () => {
              isSkipped = true;
              this.progressTracker.updateMissedProgress(recordRule.label);
            },
            onSectionResultChanged: sectionResult => {
              this.mergeSectionResult(sectionKey, sectionResult, ruleIndex);
              const sectionRows = this.sectionResults[sectionKey]?.rows || [];
              if (sectionRows.length === recordRules.length && sectionRows.every(row => row.status === "filled")) this.progressTracker.updateFilledProgress(recordRule.label);else this.progressTracker.updateMissedProgress(recordRule.label);
            }
          };
          const recordOperations = recordType === FIELD_TYPE.EDUCATION ? getEducationOperations([recordRule], [recordValues], this.operationConfig, undefined, recordCallbacks) : getEmploymentOperations([recordRule], [recordValues], this.getEmploymentOperationConfig(recordIndex), undefined, recordCallbacks);
          for (const operation of recordOperations) this.taskQueue.add(operation);
          await this.taskQueue.run();
          if (isSkipped) break;
        }
      }
      this.stopOracleFieldProgress = bindOracleCommittedFieldProgress(rules, this.progressTracker, this.matchesOracleAddressProgress);
      await this.fillCoverLetterFields();
      await this.bindSubmitButtonTracking(rules);
      await reportOracleFillingProgress(this.stopOracleFieldProgress, this.progressTracker.fieldStatus, this.timeTrace);
      resolveRun.finishNormalFill(true);
      await Promise.all(resolveRun.pendingLateApplies);
      return this.progressTracker.generateFinalProgress();
    } catch (error) {
      logOracleFlow("quick:fill-error", {
        ...describeError(error),
        httpStatus: error instanceof HTTPError && /^\d+$/.test(error.message) ? Number(error.message) : undefined
      });
      resolveRun.finishNormalFill(false);
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      throw error;
    } finally {
      resolveRun.finishNormalFill(false);
      updateCurrentField(null);
    }
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.coverLetterSlotObserver = null;
    this.lastCoverLetterStatus = null;
    this.latestAutofillInfo = null;
    this.currentRunCountry = null;
    this.currentRunCountryCommitted = false;
    this.oracleAddressOwners = new WeakMap();
    this.oraclePlainAddressFacts = new WeakMap();
    this.oracleSearchAddressFacts = new WeakMap();
    this.oracleSearchAddressCorrections = new WeakSet();
    this.oraclePlainAddressStateWrites = new WeakMap();
    this.submitTrackingRules = [];
    this.submitTrackingRulesScope = null;
    this.submitSnapshotUrl = "";
    this.submitSnapshotScope = null;
    this.submitProfileSnapshotAvailable = false;
    this.savedEducationSnapshots = [];
    this.savedExperienceSnapshots = [];
    this.sectionResults = {};
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 4;
    this.addressResolveTimeoutMs = 20000;
    this.oracleAddressResolveRunId = 0;
    this.activeOracleAddressResolveRun = null;
    this.matchesOracleAddressProgress = input => {
      const addressForm = input.closest("address-form-v2");
      if (!addressForm || !["region2", "postalCode", "city", "region1"].includes(input.name)) return true;
      const searchAddressFacts = this.oracleSearchAddressFacts.get(addressForm);
      if (searchAddressFacts) return matchesOracleUsAddressGeographyValue(input.name, input.value, searchAddressFacts);
      const plainAddressFacts = this.oraclePlainAddressFacts.get(addressForm);
      if (!plainAddressFacts) return true;
      const region2Inputs = addressForm.querySelectorAll('input[name="region2"]');
      return region2Inputs.length === 1 && region2Inputs[0].getAttribute("aria-expanded") === "false" && region2Inputs[0].getAttribute("aria-invalid") !== "true" && region2Inputs[0].checkValidity() && matchesOracleUsAddressGeographyValue("region2", region2Inputs[0].value, plainAddressFacts) && matchesOracleUsAddressGeographyValue(input.name, input.value, plainAddressFacts);
    };
  }
}
