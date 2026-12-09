import { sendToBackground } from "../../platform/messaging";
import { findValueInRecord } from "../../fill/methods/answer";
import { updateCurrentField, withSkip, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { ValueError } from "../../fill/shared/filler";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { prepareRipplehireApplication } from "./entry-navigation";
import { isRipplehireLocationClientSearchRule, getRipplehireLocationOriginalAnswer, resolveRipplehireLocationClientSearch, getRipplehireLocationClientSearchSurface } from "./location-client-search";
import { captureRipplehireLocationCandidates, commitRipplehireLocationCandidate, clearRipplehireLocationTemporaryValue } from "./location-typeahead";
import { fillInputTextField, fillSelectField, fillPhoneCountryCode, fillCheckboxField, fillRadioGroupField, fillCountryFromStateFallback, agreementCheckboxField, preselectExpectedSalaryCurrencyToUsd, uploadResume } from "./operations";
import { resolveRipplehirePhoneCountryCode, RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL } from "./phone-country-code";
import { extractRules, getFormSnapshot } from "./rules";
import { normalizeRipplehireSkillItems, createRipplehireSkillsDomAdapter, fillRipplehireSkillItems } from "./skills-operation";
import { resolveRipplehireSubmitButton, getRipplehireSubmitButton } from "./submit-tracking";
import { LOCATION_CLIENT_SEARCH_LOG_PREFIX, LOCATION_CLIENT_SEARCH_STEP_LOG_PREFIX, MAX_LOGGED_ROUNDS, MAX_LOGGED_CANDIDATES, MAX_LOGGED_ELAPSED_MS, MAX_FAILURE_REASON_LENGTH, KNOWN_FAILURE_REASONS } from "../../constants/sites/ripplehire";
function logFillStage(stage, details = {}) {
  console.debug(`[RippleHire][fill] ${JSON.stringify({
    stage,
    ...details
  })}`);
}
function getContactFieldDiagnostics() {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return {
    contactEmailLength: 0,
    contactPhoneLength: 0
  };
  const emailInput = document.getElementById("emailAddr") as HTMLInputElement;
  const phoneInput = document.getElementById("phoneNo") as HTMLInputElement;
  return {
    contactEmailLength: emailInput?.value?.length || 0,
    contactPhoneLength: phoneInput?.value?.length || 0
  };
}
function getCityFieldDiagnostics() {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return {
    cityValueLength: 0,
    cityConnected: false,
    cityFocused: false
  };
  const cityInput = document.getElementById("currentLocation") as HTMLInputElement;
  return {
    cityValueLength: cityInput?.value?.length || 0,
    cityConnected: cityInput?.isConnected === true,
    cityFocused: document.activeElement === cityInput
  };
}
function getTextFieldKind(rule) {
  const input = rule.$input;
  return input?.id === "currentLocation" ? "city" : input?.id === "custom16" ? "postal-code" : input?.id === "currentCTC" ? "current-salary" : "other";
}
function isSkillsRule(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.MULTI_SELECT && (input?.id === "primarySkills" || input?.id === "secondarySkills" || rule.label.replace(/\s+/g, " ").trim().toLowerCase() === "skills");
}
function partitionRules(rules) {
  const regularRules = [];
  const locationRules = [];
  const skillsRules = [];
  const seenSkillKeys = new Set();
  for (const rule of rules) {
    const input = rule.$input;
    if (isSkillsRule(rule)) {
      const skillKey = input?.id ? `id:${input.id}` : `label:${rule.label.replace(/\s+/g, " ").trim().toLowerCase()}`;
      if (!seenSkillKeys.has(skillKey)) {
        seenSkillKeys.add(skillKey);
        skillsRules.push(rule);
      }
    } else if (isRipplehireLocationClientSearchRule(rule)) locationRules.push(rule);else regularRules.push(rule);
  }
  return {
    regularRules,
    locationRules,
    skillsRules
  };
}
const locationClientSearchAdapter = {
  requestStep: async stepBody => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body: stepBody
  }),
  captureCandidates: captureRipplehireLocationCandidates,
  commitCandidate: commitRipplehireLocationCandidate,
  clearTemporaryValue: clearRipplehireLocationTemporaryValue,
  onDiagnostic: diagnostic => console.debug(`${LOCATION_CLIENT_SEARCH_STEP_LOG_PREFIX} ${JSON.stringify(diagnostic)}`)
};
function clampCount(value, max) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}
function summarizeLocationSearchResult(result, startTime) {
  const rounds = Array.isArray(result.rounds) ? result.rounds.slice(0, MAX_LOGGED_ROUNDS) : [];
  const summary = {
    action: result.success ? "committed" : "failed",
    roundCount: rounds.length,
    candidateCounts: rounds.map(round => clampCount(round?.options?.length, MAX_LOGGED_CANDIDATES)),
    elapsedMs: clampCount(Date.now() - startTime, MAX_LOGGED_ELAPSED_MS)
  };
  if (!("failureReason" in result)) return summary;
  const failureReason = KNOWN_FAILURE_REASONS.has(result.failureReason) ? result.failureReason : "resolver-failed";
  return {
    ...summary,
    failureReason: failureReason.slice(0, MAX_FAILURE_REASON_LENGTH)
  };
}
export class Ripplehire extends BaseFiller {
  declare disableUploadResume: any;
  declare entryAbortReason: any;
  buildOperationConfig() {
    const baseConfig = super.buildOperationConfig();
    return {
      ...baseConfig,
      [FIELD_TYPE.MULTI_SELECT]: async (rule, answerRecord, shouldTrackProgress = true) => {
        if (shouldTrackProgress) updateCurrentField(rule.label);
        let isProgressUpdated = false;
        try {
          await withSkip(async () => {
            const isSkillsField = rule.label.replace(/\s+/g, " ").trim().toLowerCase() === "skills";
            const profileSkills = normalizeRipplehireSkillItems(isSkillsField ? this.answer?.skills : undefined);
            let falconSkills = [];
            try {
              falconSkills = normalizeRipplehireSkillItems(findValueInRecord(rule.label, answerRecord));
            } catch (error) {
              if (!(error instanceof ValueError)) throw error;
            }
            const requestedSkills = profileSkills.length > 0 ? profileSkills : falconSkills;
            const skillSource = profileSkills.length > 0 ? "profile" : "falcon";
            const domAdapter = createRipplehireSkillsDomAdapter(rule.$input);
            const profileSkillSet = new Set(profileSkills.map(skill => skill.toLowerCase()));
            const falconSkillSet = new Set(falconSkills.map(skill => skill.toLowerCase()));
            const isSameSet = profileSkillSet.size === falconSkillSet.size && [...profileSkillSet].every(skill => falconSkillSet.has(skill));
            console.debug(`[RipplehireSkills] ${JSON.stringify({
              reason: "source-selected",
              inputId: rule.$input?.id,
              source: skillSource,
              requestedCount: requestedSkills.length,
              profileCount: profileSkills.length,
              falconCount: falconSkills.length,
              sameSet: isSameSet
            })}`);
            const fillResult = await fillRipplehireSkillItems(requestedSkills, domAdapter, {
              maxItems: rule.$input?.id === "primarySkills" ? 1 : 20,
              isInterruption: interruption => interruption instanceof CancelledError || interruption instanceof SkippedError,
              onInterruptedResult: interruptedResult => {
                if (shouldTrackProgress) {
                  this.progressTracker.updateFieldItemProgress(rule.label, interruptedResult);
                  isProgressUpdated = true;
                }
              }
            });
            if (shouldTrackProgress) {
              this.progressTracker.updateFieldItemProgress(rule.label, fillResult);
              isProgressUpdated = true;
            }
          });
        } catch (error) {
          if (error instanceof CancelledError) throw error;
          if (error instanceof SkippedError) {
            if (!shouldTrackProgress) throw error;
            if (!isProgressUpdated) this.progressTracker.updateMissedProgress(rule.label);
            return;
          }
          console.error("[RipplehireSkills] operation failed", {
            fieldLabel: rule.label,
            errorName: error instanceof Error ? error.name : typeof error
          });
          if (shouldTrackProgress) this.progressTracker.updateMissedProgress(rule.label);
        }
      }
    };
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, answer) => {
          if (isRipplehireLocationClientSearchRule(rule)) {
            let searchResult;
            const startTime = Date.now();
            const originalAnswer = getRipplehireLocationOriginalAnswer(this.answer, answer).value;
            try {
              searchResult = await resolveRipplehireLocationClientSearch(rule.$input, originalAnswer, locationClientSearchAdapter);
            } catch (error) {
              if (error instanceof CancelledError || error instanceof SkippedError) throw error;
              searchResult = {
                success: false,
                rounds: [],
                failureReason: "resolver-exception"
              };
            }
            console.info(LOCATION_CLIENT_SEARCH_LOG_PREFIX, {
              surface: getRipplehireLocationClientSearchSurface(rule.$input),
              ...summarizeLocationSearchResult(searchResult, startTime)
            });
            logFillStage("location-field-complete", {
              committed: searchResult.success,
              ...getCityFieldDiagnostics()
            });
            return searchResult.success;
          }
          const fieldKind = getTextFieldKind(rule);
          logFillStage("text-field-start", {
            fieldKind,
            ...getCityFieldDiagnostics()
          });
          const isFilled = await fillInputTextField(rule, answer, resolveRipplehirePhoneCountryCode(this.answer));
          logFillStage("text-field-complete", {
            fieldKind,
            ...getCityFieldDiagnostics()
          });
          return isFilled;
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, answer) => fillInputTextField(rule, answer),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: async (rule, answer) => {
          if (rule.label !== RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL) return fillSelectField(rule, answer);
          const contactBefore = getContactFieldDiagnostics();
          const isCommitted = await fillPhoneCountryCode(rule, answer);
          logFillStage("phone-country", {
            ...contactBefore,
            afterEmailLength: getContactFieldDiagnostics().contactEmailLength,
            afterPhoneLength: getContactFieldDiagnostics().contactPhoneLength,
            committed: isCommitted
          });
          return isCommitted;
        },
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
      }
    };
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    logFillStage("initialized");
    if (this.entryAbortReason) return this.entryAbortReason;
    const rules = await this.extractAndPrepareFormRules();
    logFillStage("rules-extracted", {
      ruleCount: rules.length,
      requiredCount: rules.filter(rule => rule.required).length
    });
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerRules = rules.filter(rule => !isSkillsRule(rule) || rule.label.replace(/\s+/g, " ").trim().toLowerCase() !== "skills");
    logFillStage("answers-requested", {
      ruleCount: answerRules.length,
      filteredSkillsCount: rules.length - answerRules.length
    });
    const answerResult = await this.requestFormAnswers(answerRules, fromAgent);
    logFillStage("answers-resolved", {
      resultType: answerResult === null ? "null" : typeof answerResult
    });
    if (typeof answerResult === "string") return answerResult;
    if (answerResult) this.answer = answerResult;
    await this.handleResumeUpload();
    logFillStage("resume-complete");
    const {
      regularRules,
      locationRules,
      skillsRules
    } = partitionRules(rules);
    logFillStage("skills-deferred", {
      extractedCount: rules.filter(rule => rule.type === FIELD_TYPE.MULTI_SELECT).length,
      uniqueCount: skillsRules.length
    });
    await this.fillRegularFields(regularRules);
    logFillStage("ordinary-fields-complete", {
      ruleCount: regularRules.length,
      locationRuleCount: locationRules.length,
      ...getCityFieldDiagnostics()
    });
    const country = this.answer?.country || this.answer?.profileData?.country || this.answer?.profile_data?.country;
    if (await fillCountryFromStateFallback(country)) this.progressTracker.updateFilledProgress("Country");
    logFillStage("country-fallback-complete", getCityFieldDiagnostics());
    agreementCheckboxField();
    logFillStage("agreement-complete", getCityFieldDiagnostics());
    await this.fillRegularFields(skillsRules);
    logFillStage("skills-complete", {
      executedCount: skillsRules.length,
      ...getCityFieldDiagnostics()
    });
    await this.fillRegularFields(locationRules);
    logFillStage("regular-fields-complete", {
      ruleCount: rules.length,
      ...getContactFieldDiagnostics(),
      ...getCityFieldDiagnostics()
    });
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
    const finalResult = await this.finalizeFillForm();
    logFillStage("finalized", {
      resultType: finalResult === null ? "null" : typeof finalResult,
      ...getContactFieldDiagnostics(),
      ...getCityFieldDiagnostics()
    });
    return finalResult;
  }
  async runPreFillForm() {
    this.entryAbortReason = null;
    this.entryAbortReason = await prepareRipplehireApplication();
    if (!this.entryAbortReason) preselectExpectedSalaryCurrencyToUsd();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "ripplehire";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async getAutofillSnapshot(rules) {
    return getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveRipplehireSubmitButton(target);
  }
  submitApplication() {
    (getRipplehireSubmitButton() as HTMLButtonElement)?.click();
  }
  cancelAutoFill() {
    this.taskQueue.clear();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.entryAbortReason = null;
  }
}
