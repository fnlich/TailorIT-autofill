import dayjs from "dayjs";
import { sendToBackground } from "../../platform/messaging";
import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { isMatched, getRegularOperations, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { updateCurrentField } from "../../fill/methods/cancellation";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { formatAnswer } from "./answer";
import { runBrassringCountryPrefill } from "./country";
import { findBrassringCredentialFields, loadBrassringPassword, fillBrassringCredentials } from "./credentials";
import { getUploadSnapshotValues, fillInputTextField, fillSelectField, fillSearchField, fillMultiselectField, fillCheckboxField, fillRadioGroupField, preFillForm, BRASSRING_RESUME_LABEL, waitForCompositeSectionRows, openSectionForEdit, seedEmptyCompositeSections, hasCoverLetterUploadSlot, isCoverLetterRequired as isCoverLetterRequiredFromOperations, getResumeUploadState, uploadResume, uploadCoverLetter, ensureSectionCount, saveSection, submitApplication } from "./operations";
import { extractRules, getEducationRule, getExperienceRule, getFormSnapshot } from "./rules";
import { RESUME_PARSER_TIMEOUT_MESSAGE } from "../../constants/sites/brassring";
function normalizeLabel(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
function getGeographicRulePriority(rule) {
  const normalizedLabel = normalizeLabel(rule.label);
  const flattenedLabel = normalizedLabel.replace(/[\/]+/g, " ").replace(/\s+/g, " ");
  return /^country(?:\/region)?$/.test(normalizedLabel) || flattenedLabel === "country region" ? 0 : ["state", "province", "state province", "state region province", "state region province county", "current state", "current province", "current state province"].includes(flattenedLabel) ? 2 : 1;
}
function isGeographicCountryRule(rule) {
  const normalizedLabel = normalizeLabel(rule.label);
  if (!/^country(?:\s*\/\s*|\s+)region$/.test(normalizedLabel) || rule.type !== FIELD_TYPE.SEARCH) return false;
  const input = rule.$input;
  const inputIdentity = [input?.id, input?.getAttribute("name") || "", input?.getAttribute("dbfieldname") || ""].join(" ").toLowerCase();
  return /(?:^|\s|[_-])profile(?:\s|[_-]|$)/.test(inputIdentity);
}
function partitionGeographicCountryRules(rules) {
  const geographicCountryRules = [];
  const regularRules = [];
  for (const rule of rules) if (isGeographicCountryRule(rule)) geographicCountryRules.push(rule);else regularRules.push(rule);
  return {
    geographicCountryRules,
    regularRules
  };
}
function summarizeStateRules(rules) {
  return rules.filter(rule => getGeographicRulePriority(rule) === 2).map(stateRule => ({
    label: stateRule.label,
    type: stateRule.type,
    optionCount: Array.isArray(stateRule.options) ? stateRule.options.length : 0
  }));
}
function sortRulesByGeographicPriority(rules) {
  return rules.map((rule, index) => ({
    rule,
    index
  })).sort((entryA, entryB) => {
    const priorityDiff = getGeographicRulePriority(entryA.rule) - getGeographicRulePriority(entryB.rule);
    return priorityDiff || entryA.index - entryB.index;
  }).map(({
    rule: sortedRule
  }) => sortedRule);
}
function isDisabilitySignatureDateRule(rule) {
  const description = String(rule.description || "");
  return rule.type === FIELD_TYPE.DATE && /^date$/i.test(rule.label.trim()) && /Voluntary Self-Identification of Disability/i.test(description) && /signature date/i.test(description) && /today/i.test(description);
}
function cleanText(value) {
  return String(value ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
function isElementVisible(element) {
  let currentElement = element;
  while (currentElement && currentElement !== document.documentElement) {
    const computedStyle = typeof window !== "undefined" && window.getComputedStyle ? window.getComputedStyle(currentElement) : null;
    const className = String(currentElement.className || "");
    if (currentElement.hidden || currentElement.getAttribute("aria-hidden") === "true" || /\b(hidden|hiddenField|hide|ng-hide)\b/.test(className) || computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || computedStyle?.visibility === "collapse") return false;
    currentElement = currentElement.parentElement;
  }
  return true;
}
function getVisibleFieldLabels() {
  const labels = Array.from(document.querySelectorAll(".fieldcontain")).filter(isElementVisible).map(fieldContainer => cleanText(fieldContainer.querySelector("label.ListView, label[id$='-label'], label")?.textContent)).filter(label => label && !/^(yes|no)$/i.test(label));
  return Array.from(new Set(labels)).slice(0, 40);
}
function getFilledUploadKeys() {
  return Object.entries(getUploadSnapshotValues()).filter(([, uploadValue]) => cleanText(uploadValue)).map(([uploadKey]) => uploadKey).sort();
}
function buildSubmitTrackingScopeKey() {
  const heading = cleanText(document.querySelector("#ApplyPageHead")?.textContent);
  const progress = cleanText(document.querySelector(".progressBarContainer")?.textContent);
  const labels = getVisibleFieldLabels();
  const uploadKeys = getFilledUploadKeys();
  return heading || progress || labels.length !== 0 || uploadKeys.length !== 0 ? JSON.stringify({
    heading,
    progress,
    labels,
    uploadKeys
  }) : null;
}
function hasEmptyAnswerForLabel(label, regularAnswers) {
  return Object.entries(regularAnswers || {}).some(([answerKey, answerValue]) => !!isMatched(label, answerKey) && (Array.isArray(answerValue) ? answerValue.every(item => String(item ?? "").trim() === "") : String(answerValue ?? "").trim() === ""));
}
async function clearUnansweredOtherTextFields(rules, regularAnswers) {
  for (const rule of rules) {
    if (rule.type !== FIELD_TYPE.TEXT || !/\bother\b/i.test(rule.label) || !hasEmptyAnswerForLabel(rule.label, regularAnswers)) continue;
    const input = rule.$input;
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) await fillInputTextField(input, "");
  }
}
export class Brassring extends BaseFiller {
  declare coverLetterDetectionObserver: any;
  declare coverLetterDetectionTimer: any;
  declare currentRunCountryCommitted: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => {
          const firstValue = Array.isArray(value) ? value[0] : value;
          if (firstValue != null && firstValue !== "") return fillInputTextField(rule.$input, String(firstValue));
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => {
          const firstValue = Array.isArray(value) ? value[0] : value;
          if (firstValue != null && firstValue !== "") return fillInputTextField(rule.$input, String(firstValue));
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillSelectField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SEARCH]: {
        handler: (rule, value) => fillSearchField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, value) => fillMultiselectField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => fillCheckboxField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => fillRadioGroupField(rule, value),
        options: {
          expectArray: true
        }
      }
    };
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false;
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
      stage: "prefill-start"
    })}`);
    await preFillForm();
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
      stage: "prefill-complete"
    })}`);
  }
  async preFillCountryAndRefreshStateRules(rules) {
    const {
      geographicCountryRules
    } = partitionGeographicCountryRules(rules);
    const prefillResult = await runBrassringCountryPrefill({
      fetchAutofillInfo: () => sendToBackground({
        name: "getAutofillInfo",
        body: {
          forceRefresh: true
        }
      }).catch(() => null),
      fillCountry: async country => {
        if (geographicCountryRules.length !== 1) {
          console.info(`[BrassRingAutofill] country-prefill-skipped ${JSON.stringify({
            reason: "country-control-not-unique",
            controlCount: geographicCountryRules.length
          })}`);
          return false;
        }
        try {
          await fillSearchField(geographicCountryRules[0], [country]);
          return true;
        } catch {
          console.info(`[BrassRingAutofill] country-prefill-skipped ${JSON.stringify({
            reason: "country-commit-rejected"
          })}`);
          return false;
        }
      },
      waitForDependentFields: async () => true
    });
    this.currentRunCountryCommitted = prefillResult.committed;
    console.info(`[BrassRingAutofill] country-prefill-result ${JSON.stringify({
      hasCountry: !!prefillResult.country,
      committed: prefillResult.committed,
      dependentSettled: prefillResult.dependentSettled
    })}`);
    return prefillResult.committed ? await extractRules() : rules;
  }
  async doFillForm(fromAgent = false) {
    const credentialFields = findBrassringCredentialFields();
    if (credentialFields) {
      this.progressTracker.clear();
      this.taskQueue.clear();
      const [autofillInfo, password] = await Promise.all([sendToBackground({
        name: "getAutofillInfo",
        body: {
          forceRefresh: true
        }
      }).catch(() => null), loadBrassringPassword()]);
      const credentialFillResult = await fillBrassringCredentials({
        fields: credentialFields,
        email: resolveSignupRegistrationEmail(autofillInfo),
        password
      });
      const credentialKeys = credentialFields.confirmPassword ? ["email", "password", "confirmPassword"] : ["email", "password"];
      for (const credentialKey of (this.progressTracker.setFieldsRequiredStatus(credentialKeys.map(fieldKey => ({
        label: fieldKey === "email" ? "Email address" : fieldKey === "password" ? "Password" : "Confirm password",
        required: true
      }))), credentialKeys)) {
        const fieldLabel = credentialKey === "email" ? "Email address" : credentialKey === "password" ? "Password" : "Confirm password";
        if (credentialFillResult[credentialKey]) this.progressTracker.updateFilledProgress(fieldLabel);else this.progressTracker.updateMissedProgress(fieldLabel);
      }
      return this.finalizeFillForm();
    }
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
      stage: "initial-rules-extracted",
      stateRules: summarizeStateRules(rules)
    })}`);
    const resumeUploadResult = await this.handleResumeUpload();
    if (resumeUploadResult?.newUpload) {
      rules = await this.extractAndPrepareFormRules();
      console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
        stage: "post-parser-rules-extracted",
        parserDetected: resumeUploadResult.parserDetected,
        parserReady: resumeUploadResult.parserReady,
        ruleCount: rules.length
      })}`);
    }
    if (resumeUploadResult?.parserDetected && !resumeUploadResult.parserReady) {
      console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
        stage: "resume-parser-abort",
        parserDetected: true,
        parserReady: false,
        reason: "parser-timeout"
      })}`);
      return RESUME_PARSER_TIMEOUT_MESSAGE;
    }
    rules = await this.seedEmptyCompositeRules(rules);
    rules = await this.preFillCountryAndRefreshStateRules(rules);
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
      stage: "country-prefill-complete",
      countryCommitted: this.currentRunCountryCommitted,
      stateRules: summarizeStateRules(rules)
    })}`);
    rules = this.prepareCoverLetterRules(rules);
    const {
      geographicCountryRules,
      regularRules
    } = partitionGeographicCountryRules(rules);
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (resumeUploadResult?.hasSection && !resumeUploadResult.uploaded) {
      this.progressTracker.updateFieldRequiredStatus({
        label: BRASSRING_RESUME_LABEL,
        required: true,
        type: "file"
      });
      this.progressTracker.updateMissedProgress(BRASSRING_RESUME_LABEL);
    }
    if (this.currentRunCountryCommitted) for (const countryRule of geographicCountryRules) this.progressTracker.updateFilledProgress(countryRule.label);
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
      stage: "fill-v2-request",
      stateRules: summarizeStateRules(regularRules)
    })}`);
    const fetchError = await this.fetchFormAnswers(regularRules, fromAgent);
    if (typeof fetchError === "string") return fetchError;
    await this.fillRegularFields(regularRules);
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? comboResult : (rules = comboResult, await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async extractFormRules() {
    return await extractRules();
  }
  async seedEmptyCompositeRules(rules) {
    const hasEducationRule = rules.some(rule => rule.type === FIELD_TYPE.EDUCATION);
    const hasEmploymentRule = rules.some(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    if (hasEducationRule && hasEmploymentRule) return rules;
    const autofillInfo = await sendToBackground({
      name: "getAutofillInfo",
      body: {
        forceRefresh: true
      }
    }).catch(() => null);
    const educationCount = hasEducationRule ? 0 : Array.isArray(autofillInfo?.education) ? autofillInfo.education.length : 0;
    const employmentCount = hasEmploymentRule ? 0 : Array.isArray(autofillInfo?.workExperience) ? autofillInfo.workExperience.length : 0;
    if (educationCount === 0 && employmentCount === 0) return rules;
    const sectionRowCounts = await waitForCompositeSectionRows({
      educationCount,
      employmentCount
    });
    const preparedRules = [...rules];
    const prepareCompositeRule = async (kind, rowCount, getCompositeRule) => {
      if (rowCount === 0) return;
      const isOpened = await openSectionForEdit(kind, 0);
      const compositeRule = isOpened ? getCompositeRule() : null;
      console.info("[BrassRingAutofill] composite-rule-prepare", {
        kind,
        rowCount,
        opened: isOpened,
        childCount: compositeRule?.children?.length ?? 0
      });
      if (compositeRule) preparedRules.push(compositeRule);
    };
    if (!hasEducationRule) await prepareCompositeRule("education", sectionRowCounts.educationCount, () => getEducationRule(0));
    if (!hasEmploymentRule) await prepareCompositeRule("experience", sectionRowCounts.employmentCount, () => getExperienceRule(0));
    const hasPreparedEducationRule = preparedRules.some(preparedRule => preparedRule.type === FIELD_TYPE.EDUCATION);
    const hasPreparedEmploymentRule = preparedRules.some(preparedRule => preparedRule.type === FIELD_TYPE.EMPLOYMENT);
    if (hasPreparedEducationRule && hasPreparedEmploymentRule) return preparedRules;
    const hasSeededSections = await seedEmptyCompositeSections({
      educationCount: hasPreparedEducationRule ? 0 : educationCount,
      employmentCount: hasPreparedEmploymentRule ? 0 : employmentCount
    });
    if (!hasSeededSections) return preparedRules;
    const refreshedRules = await extractRules();
    for (const fieldType of [FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT]) {
      if (preparedRules.some(preparedRule => preparedRule.type === fieldType)) continue;
      const matchedRule = refreshedRules.find(refreshedRule => refreshedRule.type === fieldType);
      if (matchedRule) preparedRules.push(matchedRule);
    }
    return preparedRules;
  }
  getSiteName() {
    return "brassring";
  }
  async fetchFormAnswers(rules, fromAgent) {
    if (rules.length === 0) {
      const now = Date.now();
      this.timeTrace.requestStartTime = now;
      this.timeTrace.fillStartTime = now;
      this.answer = {
        education: [],
        workExperience: [],
        skills: [],
        regular: {},
        fillDataList: []
      };
      return;
    }
    return await super.fetchFormAnswers(rules, fromAgent);
  }
  async fillRegularFields(rules) {
    const sortedRules = sortRulesByGeographicPriority(rules);
    const operations = sortedRules.flatMap(rule => isDisabilitySignatureDateRule(rule) ? [async () => {
      await this.operationConfig[rule.type]?.(rule, {
        [rule.label]: dayjs().format("M/D/YYYY")
      });
    }] : getRegularOperations([rule], this.answer.regular, this.operationConfig));
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    await clearUnansweredOtherTextFields(sortedRules, this.answer.regular);
  }
  async checkCoverLetter() {
    this.ensureCoverLetterDetectionObserver();
    this.postCoverLetterDetectionStatus();
  }
  postCoverLetterDetectionStatus() {
    if (!hasCoverLetterUploadSlot()) {
      postCoverLetterStatus("");
      return;
    }
    postCoverLetterStatus(isCoverLetterRequiredFromOperations() ? "required" : "optional");
  }
  registerCoverLetterProgress() {
    if (!hasCoverLetterUploadSlot()) return null;
    const isRequired = isCoverLetterRequiredFromOperations();
    this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: isRequired,
      type: "file"
    });
    return isRequired;
  }
  ensureCoverLetterDetectionObserver() {
    if (!this.coverLetterDetectionObserver && document.body) {
      this.coverLetterDetectionObserver = new MutationObserver(() => {
        if (this.coverLetterDetectionTimer) clearTimeout(this.coverLetterDetectionTimer);
        this.coverLetterDetectionTimer = setTimeout(() => {
          this.postCoverLetterDetectionStatus();
        }, 500);
      });
      this.coverLetterDetectionObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class", "aria-hidden"]
      });
    }
  }
  async handleResumeUpload() {
    const uploadState = getResumeUploadState();
    if (!uploadState.hasSection) return {
      hasSection: false,
      newUpload: false,
      uploaded: false,
      parserDetected: false,
      parserReady: true
    };
    this.progressTracker.updateFieldRequiredStatus({
      label: BRASSRING_RESUME_LABEL,
      required: true,
      type: "file"
    });
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress(BRASSRING_RESUME_LABEL);
      return {
        hasSection: true,
        newUpload: false,
        uploaded: false,
        parserDetected: false,
        parserReady: true
      };
    }
    if (uploadState.uploaded) {
      this.progressTracker.updateFilledProgress(BRASSRING_RESUME_LABEL);
      return {
        hasSection: true,
        newUpload: false,
        uploaded: true,
        parserDetected: false,
        parserReady: true
      };
    }
    if (!uploadState.canUpload) {
      this.progressTracker.updateMissedProgress(BRASSRING_RESUME_LABEL);
      return {
        hasSection: true,
        newUpload: false,
        uploaded: false,
        parserDetected: false,
        parserReady: true
      };
    }
    const uploadResult = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    if (!uploadResult.uploaded) this.progressTracker.updateMissedProgress(BRASSRING_RESUME_LABEL);
    return {
      hasSection: true,
      newUpload: uploadResult.uploaded,
      ...uploadResult
    };
  }
  async executeSiteSpecificSteps(rules) {
    const isCoverLetterRequired = this.registerCoverLetterProgress();
    const isCoverLetterMissed = isCoverLetterRequired != null && (this.coverLetter?.coverLetterId ? !(await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress)) : isCoverLetterRequired);
    if (isCoverLetterMissed && isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
    await super.executeSiteSpecificSteps(rules);
  }
  fillEducationAndEmployment(...args: any[]): any;
  async fillEducationAndEmployment() {
    await this.fillCompositeSection("education", this.answer.education || [], getEducationRule, "Education");
    await this.fillCompositeSection("experience", this.answer.workExperience || [], getExperienceRule, "Employment");
  }
  async fillCompositeSection(sectionKind, records, getSectionRule, sectionLabel) {
    const recordCount = records.length;
    if (recordCount === 0) return;
    const sectionCount = await ensureSectionCount(sectionKind, recordCount);
    const availableRuleCount = sectionCount === 0 ? this.countAvailableCompositeRules(getSectionRule, recordCount) : 0;
    if (sectionCount === 0 && availableRuleCount === 0) return;
    const fillCount = Math.min(records.length, sectionCount || availableRuleCount);
    const usesInlineRows = sectionCount === 0;
    const recordIndexes = usesInlineRows ? Array.from({
      length: fillCount
    }, (_item, index) => index) : Array.from({
      length: fillCount
    }, (_item, index) => fillCount - 1 - index);
    const resultReporter = createSequentialSectionResultReporter(sectionKind === "education" ? "education" : "employment", this.progressTracker, sectionLabel);
    let hasRegisteredRequiredStatus = false;
    let wasSkipped = false;
    try {
      for (const recordIndex of recordIndexes) {
        if (!usesInlineRows) await openSectionForEdit(sectionKind, recordIndex);
        const sectionRule = getSectionRule(recordIndex);
        if (!sectionRule?.children?.length) continue;
        if (!hasRegisteredRequiredStatus) {
          this.progressTracker.updateFieldRequiredStatus({
            label: sectionLabel,
            required: !!sectionRule.required,
            type: sectionKind === "education" ? "education" : "employment"
          });
          hasRegisteredRequiredStatus = true;
        }
        const resultCallbacks = {
          ...resultReporter.forRecord(recordIndex, [sectionRule]),
          onSkipped: () => {
            wasSkipped = true;
          }
        };
        const operations = sectionKind === "education" ? getEducationOperations([sectionRule], [records[recordIndex]], this.operationConfig, undefined, resultCallbacks, {
          keepCurrentFieldOnExit: true
        }) : getEmploymentOperations([sectionRule], [records[recordIndex]], this.operationConfig, undefined, resultCallbacks, {
          keepCurrentFieldOnExit: true
        });
        for (const operation of operations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        if (wasSkipped) break;
        if (!usesInlineRows) {
          await saveSection(sectionKind, recordIndex);
          resultReporter.clearRecordFocus(recordIndex);
        }
      }
    } finally {
      updateCurrentField(null);
    }
    if (wasSkipped) {
      this.progressTracker.updateMissedProgress(sectionLabel);
      return;
    }
    this.progressTracker.updateFilledProgress(sectionLabel);
  }
  countAvailableCompositeRules(getSectionRule, maxCount) {
    let availableCount = 0;
    for (let i = 0; i < maxCount; i++) {
      const sectionRule = getSectionRule(i);
      if (!sectionRule?.children?.length) break;
      availableCount += 1;
    }
    return availableCount;
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  getSubmitTrackingScopeKey() {
    return buildSubmitTrackingScopeKey();
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.closest("button, input[type='submit'], input[type='button'], a");
    return button && this.isTrackedNavigationButton(button) ? button : null;
  }
  isTrackedNavigationButton(button) {
    if (!this.isVisibleNavigationButton(button)) return false;
    const buttonText = this.getNavigationButtonText(button);
    const buttonId = button.id.toLowerCase();
    const ngClickHandler = (button.getAttribute("ng-click") || button.getAttribute("data-ng-click") || "").toLowerCase();
    return !(buttonId === "saveasdraft" || buttonText.includes("save and finish later") || buttonText.includes("finish later") || buttonText.includes("draft")) && (buttonId === "shownext" || buttonId === "showstart" || ngClickHandler.includes("gonext") || ngClickHandler.includes("gostart") || ngClickHandler.includes("submit") || buttonText.includes("save and continue") || buttonText.includes("let's get started") || buttonText.includes("submit") || buttonText === "next" || buttonText === "continue" || buttonText === "apply" || buttonText === "submit application");
  }
  isVisibleNavigationButton(button) {
    const computedStyle = window.getComputedStyle(button);
    return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && button.getAttribute("aria-hidden") !== "true" && !button.disabled;
  }
  getNavigationButtonText(button) {
    return (button.textContent || button.value || button.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  getSubmitButtonSelector() {
    return "//*[self::button or self::input or self::a][contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'submit') or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'submit') or contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'save and continue') or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'save and continue') or contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), \"let's get started\") or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), \"let's get started\") or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'next' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'next' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'continue' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'continue' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'apply' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'apply' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'submit application' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'submit application']";
  }
  async getAutofillSnapshot() {
    return {
      ...(await getFormSnapshot()),
      ...getUploadSnapshotValues()
    };
  }
  async getSubmitSnapshot() {
    return {
      ...(await getFormSnapshot()),
      ...getUploadSnapshotValues()
    };
  }
  submitApplication() {
    submitApplication();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.currentRunCountryCommitted = false;
    this.formatAnswer = formatAnswer;
  }
}
