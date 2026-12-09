import { sendToBackground } from "../../platform/messaging";
import { BaseFiller, getComboQuestionRuleKey } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { getFirstOrderedNode } from "../../core/xpath";
import { normalizeFieldLabel } from "../../utils/field-label";
import { bindSmartRecruitersSameLabelAnswers } from "./screening-answer";
import { captureSmartRecruitersInstitutionCandidates, fillSmartRecruitersInstitutionOriginalValue, fillSmartRecruitersInstitutionCandidate, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, fillMultiSelectField, captureSmartRecruitersCityRequest, clearSmartRecruitersCityField, fillResolvedSmartRecruitersCityField, clearSmartRecruitersInstitutionField, clickAddButton, clickSaveButton, getSmartRecruitersResumeSlot, uploadResume } from "./operations";
import { SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL, normalizeSmartRecruitersPhoneCountryText, processEduOrWorkExpAnwser, getAllExpOrEduContainers, isSmartRecruitersFiniteChoiceRule, isSmartRecruitersProfileCityRule, getSmartRecruitersRuleControl, getSmartRecruitersRuleLabelKey, getMissingSmartRecruitersRecords, getSmartRecruitersEditorRule, getSavedSmartRecruitersSectionFocusRules, extractRules, getAmbiguousSmartRecruitersLabels, getFormSnapshot } from "./rules";
import { getRegularOperations, findValueInRecord, getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { normalizeSmartRecruitersDateRecordForRule, formatAnswer } from "./answer";
import { isSmartRecruitersCityAutocompleteRule, getSmartRecruitersCityOriginalAnswer, buildSmartRecruitersCityOperation, getSmartRecruitersResolvedCityValue, runDeferredSmartRecruitersCityResolution } from "./location-operation";
import { isSmartRecruitersInstitutionRule, fillSmartRecruitersInstitution, getSmartRecruitersInstitutionOriginalAnswer } from "./education-operation";
import { V119_OPTION_RESOLVE_ROLLOUT } from "../../constants/option-resolve-rollout";
import { readSmartRecruitersCommittedMultiSelect } from "./multiselect";
import { SUBMIT_BUTTON_X_PATH } from "../../constants/sites/shared";
import { SUBMIT_BUTTON_TEXT_RE } from "../../constants/sites/smartrecruiters";
function getButtonText(button) {
  return (button.textContent || button.getAttribute("aria-label") || button.getAttribute("title") || "").replace(/\s+/g, " ").trim();
}
function isButtonDisabled(button) {
  return button instanceof HTMLButtonElement && button.disabled || button.getAttribute("aria-disabled") === "true";
}
const institutionClientSearchHandlers = {
  requestStep: async stepRequest => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body: stepRequest
  }),
  captureCandidates: captureSmartRecruitersInstitutionCandidates,
  fillOriginalValue: fillSmartRecruitersInstitutionOriginalValue,
  commitCandidate: (institutionInput, candidate, searchInput) => fillSmartRecruitersInstitutionCandidate(institutionInput, candidate, searchInput)
};
function findAnswerValueByLabel(answer, label) {
  const normalizedLabel = normalizeFieldLabel(label);
  const regularAnswers = answer?.regular || {};
  for (const [answerLabel, answerValue] of Object.entries(regularAnswers)) if (normalizeFieldLabel(answerLabel) === normalizedLabel) return answerValue;
  const fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [];
  for (const fillData of fillDataList) if (normalizeFieldLabel(fillData?.name) === normalizedLabel) return fillData.value;
}
function isPhoneCountryCodeLabel(label) {
  return normalizeFieldLabel(label) === normalizeFieldLabel(SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL);
}
function normalizeSnapshotValue(rule, value) {
  return isPhoneCountryCodeLabel(rule.label) ? normalizeSmartRecruitersPhoneCountryText(value) : value;
}
function buildAnswerSnapshot(rules, answer) {
  const snapshot = {};
  for (const rule of rules) {
    if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) continue;
    const answerValue = findAnswerValueByLabel(answer, rule.label);
    if (answerValue !== undefined) snapshot[rule.label] = normalizeSnapshotValue(rule, answerValue);
  }
  return snapshot;
}
function findDateNormalizedValue(record, label) {
  const normalizedRecord = normalizeSmartRecruitersDateRecordForRule(record, label);
  const normalizedLabel = normalizeFieldLabel(label);
  for (const [recordKey, recordValue] of Object.entries(normalizedRecord)) if (normalizeFieldLabel(recordKey) === normalizedLabel) return recordValue;
}
function buildSectionRecordsSnapshot(sectionRules, records) {
  const firstSectionRule = sectionRules[0];
  return records.map((record, recordIndex) => {
    const sectionRule = sectionRules[recordIndex] || firstSectionRule;
    const childRules = sectionRule?.children || [];
    const snapshotRecord = {};
    for (const childRule of childRules) {
      const childValue = findDateNormalizedValue(record, childRule.label);
      if (childValue !== undefined) snapshotRecord[childRule.label] = childValue;
    }
    return snapshotRecord;
  });
}
function getOptionText(option) {
  return option && (option.textContent?.replace?.(/\s+/g, " ")?.trim?.() || option.getAttribute?.("label")?.trim?.() || option.getAttribute?.("value")?.trim?.()) || "";
}
function getSelectOptions(select) {
  const lightOptions = Array.from(select.querySelectorAll?.("spl-select-option") || []);
  const shadowOptions = Array.from(select.shadowRoot?.querySelectorAll?.("spl-select-option") || []);
  return [...lightOptions, ...shadowOptions];
}
function getSplSelectValue(select) {
  const selectedValue = select.getAttribute?.("value")?.trim?.() || (typeof select.value === "string" ? select.value.trim() : "");
  const options = getSelectOptions(select);
  if (selectedValue) {
    const selectedOption = options.find(option => option.getAttribute?.("value") === selectedValue);
    const selectedOptionText = getOptionText(selectedOption || null);
    if (selectedOptionText) return selectedOptionText;
  }
  const selectedNode = select.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  const selectedText = getOptionText(selectedNode);
  if (selectedText) return selectedText;
  const shadowSelectedNode = select.shadowRoot?.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  const shadowSelectedText = getOptionText(shadowSelectedNode);
  if (shadowSelectedText) return shadowSelectedText;
  const triggerButton = select.shadowRoot?.querySelector?.("button");
  return triggerButton?.textContent?.trim() ? triggerButton.textContent.trim() : selectedValue || select.textContent?.trim?.() || "";
}
function readControlValue(control) {
  if (!control) return "";
  if (control.tagName?.toLowerCase?.() === "spl-select") return getSplSelectValue(control);
  if (control.value !== undefined) return control.value;
  const innerInput = control.shadowRoot?.querySelector?.("input, textarea");
  if (innerInput && innerInput.value !== undefined) return innerInput.value;
  const selectedNode = control.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  if (selectedNode?.textContent?.trim()) return selectedNode.textContent.trim();
  const shadowSelectedNode = control.shadowRoot?.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  if (shadowSelectedNode?.textContent?.trim()) return shadowSelectedNode.textContent.trim();
  const triggerButton = control.shadowRoot?.querySelector?.("button");
  return triggerButton?.textContent?.trim() ? triggerButton.textContent.trim() : control.textContent?.trim?.() || "";
}
function readCheckboxValue(rule) {
  const checkboxes = rule.$checkboxs || [];
  return checkboxes.some(checkbox => checkbox.checked) ? "Yes" : "No";
}
function readRadioGroupValue(rule) {
  const radioParent = rule.$radioParent;
  const radios = Array.from(radioParent?.querySelectorAll?.("spl-radio") || []);
  for (const radio of radios) {
    const radioInput = radio.shadowRoot?.querySelector('input[type="radio"]');
    if (!radioInput?.checked) continue;
    const radioLabel = radio.shadowRoot?.querySelector('span[class*="c-spl-form-field-label-wrapper"]');
    return radioLabel?.textContent?.trim() || radioInput.value || "";
  }
  return "";
}
function readRuleValue(rule) {
  let value;
  value = rule.type === FIELD_TYPE.CHECKBOX ? readCheckboxValue(rule) : rule.type === FIELD_TYPE.RADIOGROUP ? readRadioGroupValue(rule) : rule.type === FIELD_TYPE.MULTI_SELECT ? readSmartRecruitersCommittedMultiSelect(rule.$input).join(", ") : readControlValue(rule.$input);
  return normalizeSnapshotValue(rule, value);
}
function buildRulesSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = readRuleValue(rule);
  return snapshot;
}
function buildSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => buildRulesSnapshot(sectionRule.children || []));
}
function getCurrentSectionRules(isEmployment) {
  try {
    return processEduOrWorkExpAnwser(isEmployment) || [];
  } catch {
    return [];
  }
}
function hasAnyValue(record) {
  return Object.values(record).some(value => String(value ?? "").trim());
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getRenderedEntryTexts(isEmployment) {
  if (typeof document === "undefined") return [];
  const sectionSelector = isEmployment ? "oc-experience" : "oc-education";
  const entrySelector = isEmployment ? "oc-experience-entry" : "oc-education-entry";
  const entries = Array.from(document.querySelector(sectionSelector)?.querySelectorAll(entrySelector) || []);
  return entries.map(entry => normalizeText(entry.textContent)).filter(Boolean);
}
function countMatchingFields(record, entryText, isEmployment) {
  const fieldKeys = isEmployment ? ["Title", "Company", "Office location"] : ["Institution", "Major", "Degree"];
  return fieldKeys.reduce((matchCount, fieldKey) => {
    const normalizedFieldValue = normalizeText(record[fieldKey]);
    return normalizedFieldValue && entryText.includes(normalizedFieldValue) ? matchCount + 1 : matchCount;
  }, 0);
}
function orderRecordsByRenderedEntries(records, isEmployment) {
  const entryTexts = getRenderedEntryTexts(isEmployment);
  if (entryTexts.length === 0) return [];
  const usedIndexes = new Set();
  return entryTexts.map((entryText, entryIndex) => {
    let bestIndex = -1;
    let bestScore = 0;
    records.forEach((record, recordIndex) => {
      if (usedIndexes.has(recordIndex)) return;
      const score = countMatchingFields(record, entryText, isEmployment);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = recordIndex;
      }
    });
    if (bestIndex >= 0) {
      usedIndexes.add(bestIndex);
      return records[bestIndex];
    }
    const fallbackRecord = records[entryIndex];
    if (fallbackRecord) {
      usedIndexes.add(entryIndex);
      return fallbackRecord;
    }
  }).filter(Boolean);
}
function readSectionSnapshot(isEmployment, trackingRules) {
  const currentRules = getCurrentSectionRules(isEmployment);
  const connectedRules = trackingRules.filter(rule => "$input" in rule && rule.$input);
  if (connectedRules.length > 0) {
    const rulesByInput = new Map([...connectedRules, ...currentRules].flatMap(rule => "$input" in rule && rule.$input ? [[rule.$input, rule]] : []));
    const orderedRules = getAllExpOrEduContainers(isEmployment).flatMap(container => {
      const matchedRule = rulesByInput.get(container);
      return matchedRule ? [matchedRule] : [];
    });
    return buildSectionSnapshots(orderedRules).filter(hasAnyValue);
  }
  const currentSnapshots = buildSectionSnapshots(currentRules);
  if (currentSnapshots.some(hasAnyValue)) {
    const orderedSnapshots = orderRecordsByRenderedEntries(currentSnapshots, isEmployment);
    return orderedSnapshots.length > 0 ? orderedSnapshots : currentSnapshots;
  }
  return orderRecordsByRenderedEntries(buildSectionSnapshots(trackingRules), isEmployment).filter(hasAnyValue);
}
function buildTrackedSectionSnapshot(isEmployment, sectionRules, records) {
  if (sectionRules.some(rule => "$input" in rule && rule.$input)) {
    const containers = getAllExpOrEduContainers(isEmployment);
    const recordSnapshots = buildSectionRecordsSnapshot(sectionRules, records);
    return recordSnapshots.filter((snapshot, index) => hasAnyValue(snapshot) && containers.includes(sectionRules[index].$input));
  }
  const snapshots = buildSectionRecordsSnapshot(sectionRules, records);
  const orderedSnapshots = orderRecordsByRenderedEntries(snapshots, isEmployment);
  return orderedSnapshots.length > 0 ? orderedSnapshots : snapshots;
}
export class SmartRecruiters extends BaseFiller {
  declare ambiguousScreeningLabels: any;
  declare autocompleteOptions: any;
  declare currentScreeningRules: any;
  declare deferredSmartRecruitersCityValues: any;
  declare disableUploadResume: any;
  declare educationInstitutionFailed: any;
  declare probedAutocompleteInputs: any;
  declare screeningAnswerRecords: any;
  declare screeningRetryRules: any;
  declare trackedEducationRecords: any;
  declare trackedEmploymentRecords: any;
  declare trackingEducationRules: any;
  declare trackingEmploymentRules: any;
  declare trackingRules: any;
  isSmartRecruitersInstitutionResolveEnabled() {
    return V119_OPTION_RESOLVE_ROLLOUT.smartRecruitersEducationInstitution;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, values) => {
        const answerValue = values?.[0];
        if (isSmartRecruitersCityAutocompleteRule(rule)) return this.fillSmartRecruitersCity(rule, String(answerValue ?? ""));
        if (this.isSmartRecruitersInstitutionResolveEnabled() && isSmartRecruitersInstitutionRule(rule)) try {
          const fillResult = await fillSmartRecruitersInstitution(rule.$input, String(answerValue ?? ""), institutionClientSearchHandlers);
          if (!fillResult.success) {
            this.educationInstitutionFailed = true;
            console.warn("[SmartRecruiters][Institution] client-search-failed", {
              reason: fillResult.failureReason || "unknown-error",
              roundCount: fillResult.rounds.length
            });
            await this.markSmartRecruitersEducationInstitutionFailed(rule.$input, {
              error: Error("client-search-failed"),
              stage: "commit"
            });
          }
          return fillResult.success;
        } catch (error) {
          await this.markSmartRecruitersEducationInstitutionFailed(rule.$input, {
            error,
            stage: "commit"
          });
          return false;
        }
        if (answerValue) return fillInputTextField(rule.$input, String(answerValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: async (rule, values) => isSmartRecruitersCityAutocompleteRule(rule) ? this.fillSmartRecruitersCity(rule, String(values?.[0] ?? "")) : fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values),
      [FIELD_TYPE.MULTI_SELECT]: (rule, values) => fillMultiSelectField(rule, values)
    };
  }
  async fillSmartRecruitersCity(rule, answerValue) {
    const cityInput = rule.$input;
    if (this.deferredSmartRecruitersCityValues.has(cityInput)) {
      const deferredCity = this.deferredSmartRecruitersCityValues.get(cityInput);
      this.deferredSmartRecruitersCityValues.delete(cityInput);
      console.info("[SmartRecruiters][City] commit-resumed", {
        hasResolvedCity: !!deferredCity
      });
      return this.commitSmartRecruitersCity(cityInput, deferredCity ?? "");
    }
    const resolvedCity = await this.resolveSmartRecruitersCity(cityInput, answerValue);
    return this.commitSmartRecruitersCity(cityInput, resolvedCity);
  }
  async resolveSmartRecruitersCity(cityInput, answerValue, capturedRequestUrl?) {
    const originalAnswer = getSmartRecruitersCityOriginalAnswer(this.answer, answerValue);
    const startedAt = Date.now();
    if (capturedRequestUrl === undefined) {
      cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "started");
      console.info("[SmartRecruiters][City] resolve-start", {
        answerSource: originalAnswer.source,
        hasOriginalAnswer: !!originalAnswer.value
      });
    }
    if (!originalAnswer.value) return null;
    try {
      const requestUrl = capturedRequestUrl === undefined ? await captureSmartRecruitersCityRequest(cityInput, originalAnswer.value) : capturedRequestUrl;
      if (!requestUrl) {
        console.warn("[SmartRecruiters][City] resolve-skipped", {
          reason: "autocomplete-request-not-captured"
        });
        cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "request-missing");
        return null;
      }
      const operation = buildSmartRecruitersCityOperation({
        requestUrl,
        originalAnswer: originalAnswer.value
      });
      const response = await sendToBackground({
        name: "resolveAutofillOperation",
        body: {
          operation,
          source: "smartrecruiters"
        }
      });
      const resolvedCity = getSmartRecruitersResolvedCityValue(response);
      console.info("[SmartRecruiters][City] resolve-result", {
        action: response?.result?.action ?? "missing",
        selectedCount: response?.result?.selected_values?.length ?? 0,
        elapsedMs: Date.now() - startedAt
      });
      return resolvedCity || null;
    } catch (error) {
      cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "failed");
      console.warn("[SmartRecruiters][City] resolve-failed", {
        reason: error instanceof Error ? error.message : "unknown-error",
        elapsedMs: Date.now() - startedAt
      });
      return null;
    }
  }
  async commitSmartRecruitersCity(cityInput, resolvedCity) {
    if (!resolvedCity) {
      const wasResolveFailed = cityInput.getAttribute("data-ti-smartrecruiters-city-resolve-stage") === "failed";
      await clearSmartRecruitersCityField(cityInput);
      cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", wasResolveFailed ? "failed" : "empty-result");
      return false;
    }
    const committed = await fillResolvedSmartRecruitersCityField(cityInput, resolvedCity);
    cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", committed ? "committed" : "commit-failed");
    return committed;
  }
  async fillRegularFields(rules) {
    this.deferredSmartRecruitersCityValues.clear();
    this.queueRepeatedScreeningFields(rules);
    const retryRules = rules.filter(candidateRule => this.screeningRetryRules.has(candidateRule) && !this.hasAmbiguousScreeningLabel(candidateRule));
    for (const retryRule of retryRules) {
      const answerRecord = this.screeningAnswerRecords.get(retryRule);
      if (answerRecord) for (const operation of getRegularOperations([retryRule], answerRecord, this.operationConfig)) this.taskQueue.add(operation);else this.progressTracker.updateMissedProgress(retryRule.label);
    }
    rules = rules.filter(rule => !(this.screeningRetryRules.has(rule) || this.hasAmbiguousScreeningLabel(rule)) && (!isSmartRecruitersFiniteChoiceRule(rule) || rule.options.length > 0 || (this.progressTracker.updateMissedProgress(rule.label), false)));
    const cityRules = rules.filter(isSmartRecruitersProfileCityRule);
    if (cityRules.length !== 1) {
      await super.fillRegularFields(rules);
      return;
    }
    const [cityRule] = cityRules;
    const cityControl = getSmartRecruitersRuleControl(cityRule);
    const cityAnswer = String(findValueInRecord(cityRule.label, this.answer.regular) ?? "");
    const otherRules = rules.filter(rule => !isSmartRecruitersProfileCityRule(rule));
    const originalAnswer = getSmartRecruitersCityOriginalAnswer(this.answer, cityAnswer);
    const startedAt = Date.now();
    let capturedRequestUrl = null;
    if (originalAnswer.value) {
      cityControl.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "started");
      console.info("[SmartRecruiters][City] resolve-start", {
        answerSource: originalAnswer.source,
        hasOriginalAnswer: true
      });
      try {
        capturedRequestUrl = await captureSmartRecruitersCityRequest(cityControl, originalAnswer.value, 2);
      } catch (error) {
        cityControl.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "failed");
        console.warn("[SmartRecruiters][City] resolve-failed", {
          reason: error instanceof Error ? error.message : "unknown-error",
          elapsedMs: Date.now() - startedAt
        });
      }
    }
    console.info("[SmartRecruiters][City] resolve-deferred", {
      immediateRuleCount: otherRules.length,
      hasCapturedRequest: !!capturedRequestUrl
    });
    await runDeferredSmartRecruitersCityResolution({
      startResolve: () => capturedRequestUrl ? this.resolveSmartRecruitersCity(cityControl, cityAnswer, capturedRequestUrl) : Promise.resolve(null),
      fillOtherFields: async () => {
        for (const otherOperation of getRegularOperations(otherRules, this.answer.regular, this.operationConfig)) this.taskQueue.add(otherOperation);
        await this.taskQueue.run();
      },
      commitResolvedCity: async resolvedCity => {
        for (const cityOperation of (this.deferredSmartRecruitersCityValues.set(cityControl, resolvedCity), console.info("[SmartRecruiters][City] resolve-ready", {
          hasResolvedCity: !!resolvedCity,
          elapsedMs: Date.now() - startedAt
        }), getRegularOperations([cityRule], this.answer.regular, this.operationConfig))) this.taskQueue.add(cityOperation);
        await this.taskQueue.run();
      }
    });
  }
  hasAmbiguousScreeningLabel(rule) {
    return this.ambiguousScreeningLabels.size > 0 && this.ambiguousScreeningLabels.has(getSmartRecruitersRuleLabelKey(rule));
  }
  queueRepeatedScreeningFields(rules) {
    for (const labelKey of this.ambiguousScreeningLabels) {
      const sameLabelRules = rules.filter(rule => getSmartRecruitersRuleLabelKey(rule) === labelKey);
      if (!sameLabelRules.length) continue;
      const label = sameLabelRules[0].label;
      if (sameLabelRules.some(sameLabelRule => !this.screeningAnswerRecords.has(sameLabelRule))) {
        this.progressTracker.updateMissedProgress(label);
        continue;
      }
      this.taskQueue.add(async () => {
        let allFilled = true;
        for (const repeatedRule of sameLabelRules) {
          const answerRecord = this.screeningAnswerRecords.get(repeatedRule);
          const control = getSmartRecruitersRuleControl(repeatedRule);
          if (!answerRecord || !control?.isConnected) {
            allFilled = false;
            continue;
          }
          const filled = await this.operationConfig[repeatedRule.type]?.(repeatedRule, answerRecord, false);
          if (filled !== true) allFilled = false;
        }
        if (allFilled) this.progressTracker.updateFilledProgress(label);else this.progressTracker.updateMissedProgress(label);
      });
    }
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    const answers = await super.requestFormAnswers(rules, fromAgent, options);
    if (!answers || typeof answers === "string") return answers;
    for (const labelKey of this.ambiguousScreeningLabels) {
      const sameLabelRules = this.currentScreeningRules.filter(rule => getSmartRecruitersRuleLabelKey(rule) === labelKey);
      if (sameLabelRules.some(sameLabelRule => isSmartRecruitersProfileCityRule(sameLabelRule) || isSmartRecruitersFiniteChoiceRule(sameLabelRule) && !sameLabelRule.options.length)) continue;
      const boundAnswers = bindSmartRecruitersSameLabelAnswers(sameLabelRules, rules, answers);
      if (boundAnswers) for (const [boundRule, boundValue] of boundAnswers) {
        const formattedAnswer = formatAnswer({
          education: [],
          workExperience: [],
          skills: [],
          regular: {
            [boundRule.label]: boundValue
          }
        }, [boundRule]);
        this.screeningAnswerRecords.set(boundRule, formattedAnswer.regular);
      }
    }
    for (const rule of rules) {
      if (!this.screeningRetryRules.has(rule) || this.hasAmbiguousScreeningLabel(rule)) continue;
      const matchingEntries = Object.entries(answers.regular ?? {}).filter(([answerLabel]) => normalizeFieldLabel(answerLabel) === normalizeFieldLabel(rule.label));
      if (matchingEntries.length === 1) this.screeningAnswerRecords.set(rule, {
        [rule.label]: matchingEntries[0][1]
      });
    }
    return answers;
  }
  async markSmartRecruitersEducationInstitutionFailed(institutionInput, failure?) {
    this.educationInstitutionFailed = true;
    if (failure) console.warn(`[SmartRecruiters][Institution] ${failure.stage}-failed`, {
      reason: failure.error instanceof Error ? failure.error.name : "unknown-error"
    });
    try {
      await clearSmartRecruitersInstitutionField(institutionInput);
    } catch (error) {
      console.warn("[SmartRecruiters][Institution] cleanup-failed", {
        reason: error instanceof Error ? error.name : "unknown-error"
      });
    }
  }
  async transformSmartRecruitersEducationRecordByRule(rule, record) {
    const normalizedRecord = normalizeSmartRecruitersDateRecordForRule(record, rule.label);
    if (!isSmartRecruitersInstitutionRule(rule)) return normalizedRecord;
    const institutionInput = rule.$input;
    const institutionAnswer = getSmartRecruitersInstitutionOriginalAnswer(normalizedRecord);
    return institutionAnswer ? {
      ...normalizedRecord,
      [rule.label]: institutionAnswer
    } : (await this.markSmartRecruitersEducationInstitutionFailed(institutionInput), {
      ...normalizedRecord,
      [rule.label]: ""
    });
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    this.autocompleteOptions = new WeakMap();
    this.probedAutocompleteInputs = new WeakSet();
    this.screeningRetryRules = new WeakSet();
    this.screeningAnswerRecords = new WeakMap();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    await this.handleResumeUpload();
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    this.answer = formatAnswer(this.answer, rules);
    await this.fillRegularFields(rules);
    const comboRules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboRules === "string" ? comboRules : (rules = [...new Map(comboRules.map(rule => [getSmartRecruitersRuleControl(rule) ?? rule, rule])).values()], await this.executeSiteSpecificSteps(rules), this.finalizeFillForm());
  }
  async executeSiteSpecificSteps(rules) {
    this.trackingEducationRules = [];
    this.trackingEmploymentRules = [];
    this.trackedEducationRecords = [];
    this.trackedEmploymentRecords = [];
    this.educationInstitutionFailed = false;
    await this.fillSmartRecruitersSection(true, this.answer.workExperience ?? []);
    await this.fillSmartRecruitersSection(false, this.answer.education ?? []);
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
  }
  async fillSmartRecruitersSection(isEmployment, records) {
    if (!records.length) return;
    const recordStatus = getMissingSmartRecruitersRecords(isEmployment, records);
    if (!recordStatus) return;
    const sectionType = isEmployment ? "employment" : "education";
    const sectionLabel = isEmployment ? "Employment" : "Education";
    if (!recordStatus.missing.length) {
      if (recordStatus.incomplete) this.progressTracker.updateMissedProgress(sectionLabel);else this.progressTracker.updateFilledProgress(sectionLabel);
      return;
    }
    const addedEditors = await clickAddButton(isEmployment, recordStatus.missing.length);
    const writableEditors = [];
    const editorRules = [];
    const editorRecords = [];
    let hasIssues = recordStatus.incomplete || addedEditors.length !== recordStatus.missing.length;
    let completed = false;
    try {
      for (const [recordIndex, addedEditor] of addedEditors.entries()) {
        const editorRule = getSmartRecruitersEditorRule(addedEditor.entry, isEmployment);
        const requiredLabels = isEmployment ? ["Title", "Company"] : ["Institution"];
        if (!addedEditor.isWritable() || !requiredLabels.every(requiredLabel => editorRule.children.some(childRule => childRule.label === requiredLabel))) {
          hasIssues = true;
          continue;
        }
        writableEditors.push(addedEditor);
        editorRules.push(editorRule);
        const missingRecord = recordStatus.missing[recordIndex];
        editorRecords.push(isEmployment ? {
          ...missingRecord,
          Company: missingRecord.Company || missingRecord.rawCompany
        } : {
          ...missingRecord,
          Institution: missingRecord.Institution || getSmartRecruitersInstitutionOriginalAnswer(missingRecord)
        });
      }
      if (!editorRules.length) {
        for (const unusedEditor of [...addedEditors].reverse()) unusedEditor.cancel();
        this.progressTracker.updateMissedProgress(sectionLabel);
        return;
      }
      setSectionResultFocusRules(sectionType, editorRules);
      const editorByChildRule = new Map(writableEditors.flatMap((writableEditor, editorIndex) => {
        const sectionRule = editorRules[editorIndex];
        return "children" in sectionRule ? sectionRule.children.map(childRule => [childRule, writableEditor]) : [];
      }));
      const fieldSkipOptions = {
        shouldSkipField: childRule => {
          const isWritable = (editorByChildRule.get(childRule) as any)?.isWritable() ?? false;
          if (!isWritable) hasIssues = true;
          return !isWritable;
        }
      };
      const sectionCallbacks = {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => {
          completed = true;
        },
        onSkipped: () => {
          hasIssues = true;
        }
      };
      const operations = isEmployment ? getEmploymentOperations(editorRules, editorRecords, this.operationConfig, normalizeEmploymentRecordForRule, sectionCallbacks, fieldSkipOptions) : getEducationOperations(editorRules, editorRecords, this.operationConfig, (rule, record) => this.isSmartRecruitersInstitutionResolveEnabled() ? this.transformSmartRecruitersEducationRecordByRule(rule, record) : normalizeSmartRecruitersDateRecordForRule(record, rule.label), sectionCallbacks, fieldSkipOptions);
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      let focusRules = editorRules;
      if (completed && !this.educationInstitutionFailed) {
        if (!(await clickSaveButton(writableEditors))) hasIssues = true;
        const savedFocusRules = getSavedSmartRecruitersSectionFocusRules(isEmployment, editorRules);
        if (savedFocusRules) focusRules = savedFocusRules;else {
          hasIssues = true;
          console.debug("[Autofill][smartrecruiters-section-focus] saved targets unavailable", {
            type: sectionType,
            expectedRecords: editorRules.length
          });
        }
      } else completed = false;
      for (const editor of [...addedEditors].reverse()) if (!(completed && writableEditors.includes(editor))) editor.cancel();
      const connectedRules = focusRules.map(focusRule => focusRule.$input?.isConnected ? focusRule : null);
      if (isEmployment) {
        this.trackingEmploymentRules = connectedRules.filter(connectedRule => connectedRule !== null);
        this.trackedEmploymentRecords = editorRecords.filter((_record, index) => connectedRules[index] !== null);
      } else {
        this.trackingEducationRules = connectedRules.filter(connectedRule => connectedRule !== null);
        this.trackedEducationRecords = editorRecords.filter((_record, index) => connectedRules[index] !== null);
      }
      setSectionResultFocusRules(sectionType, connectedRules.map(connectedRule => connectedRule ?? {}));
      if (completed && !hasIssues) this.progressTracker.updateFilledProgress(sectionLabel);else this.progressTracker.updateMissedProgress(sectionLabel);
    } catch (error) {
      for (const pendingEditor of [...addedEditors].reverse()) pendingEditor.cancel();
      throw error;
    } finally {
      for (const disposableEditor of addedEditors) disposableEditor.dispose();
    }
  }
  prepareCoverLetterRules(rules) {
    const isUnambiguous = rule => !this.hasAmbiguousScreeningLabel(rule);
    if (this.coverLetterFillTask) this.coverLetterFillTask.rules = this.coverLetterFillTask.rules.filter(isUnambiguous);
    const unambiguousRules = rules.filter(isUnambiguous);
    const preparedRules = super.prepareCoverLetterRules(unambiguousRules);
    let preparedIndex = 0;
    return rules.map(rule => isUnambiguous(rule) ? preparedRules[preparedIndex++] : rule);
  }
  async extractFormRules() {
    const rules = await extractRules(this.autocompleteOptions, this.probedAutocompleteInputs);
    this.currentScreeningRules = rules;
    this.ambiguousScreeningLabels = getAmbiguousSmartRecruitersLabels(rules);
    return rules;
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    const newRules = new Set(super.getNewComboQuestionRules(existingRules, extractedRules));
    const existingRulesByKey = new Map(existingRules.map(rule => [getComboQuestionRuleKey(rule), rule]));
    const existingRulesByControl = new Map(existingRules.map(rule => [getSmartRecruitersRuleControl(rule), rule]));
    const extractedControls = new Set(extractedRules.map(getSmartRecruitersRuleControl));
    for (const rule of extractedRules) {
      const ruleKey = getComboQuestionRuleKey(rule);
      const control = getSmartRecruitersRuleControl(rule);
      const existingByControl = control ? existingRulesByControl.get(control) : null;
      const existingRule: any = existingByControl && getComboQuestionRuleKey(existingByControl) === ruleKey ? existingByControl : existingRulesByKey.get(ruleKey);
      const labelKey = getSmartRecruitersRuleLabelKey(rule);
      if (this.hasAmbiguousScreeningLabel(rule)) {
        const existingControl = existingRule ? getSmartRecruitersRuleControl(existingRule) : null;
        if (control && !existingRulesByControl.has(control) && (!existingRule || extractedControls.has(existingControl))) newRules.add(rule);
      }
      if (existingRule && isSmartRecruitersFiniteChoiceRule(rule) && rule.options.length && isSmartRecruitersFiniteChoiceRule(existingRule) && !existingRule.options.length) {
        if (this.hasAmbiguousScreeningLabel(rule)) {
          const sameLabelRules = extractedRules.filter(candidateRule => getSmartRecruitersRuleLabelKey(candidateRule) === labelKey);
          if (sameLabelRules.some(sameLabelRule => isSmartRecruitersProfileCityRule(sameLabelRule) || isSmartRecruitersFiniteChoiceRule(sameLabelRule) && !sameLabelRule.options.length)) continue;
          for (const sameLabelRuleToAdd of sameLabelRules) newRules.add(sameLabelRuleToAdd);
        }
        this.screeningRetryRules.add(rule);
        newRules.add(rule);
      }
    }
    return [...newRules];
  }
  getSiteName() {
    return "smartrecruiters";
  }
  async handleResumeUpload() {
    const resumeSlot = getSmartRecruitersResumeSlot();
    if (resumeSlot) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeSlot.required
      });
      if (this.disableUploadResume) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        return;
      }
      this.taskQueue.add(async () => {
        const uploadResult = await uploadResume(this.resumeInfo, resumeSlot);
        if (uploadResult === "assigned") this.progressTracker.updateFilledProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
      });
      await this.taskQueue.run();
    }
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or normalize-space(.)="Submit" or normalize-space(.)="Next" or normalize-space(.)="Continue" or normalize-space(.)="Continue To The Next Page"]';
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.closest("button");
    if (button instanceof HTMLButtonElement) {
      if (isButtonDisabled(button)) return null;
      const buttonText = getButtonText(button);
      return SUBMIT_BUTTON_TEXT_RE.test(buttonText) ? button : null;
    }
    const splButton = target.closest("spl-button");
    if (!splButton || isButtonDisabled(splButton)) return null;
    const splButtonText = getButtonText(splButton);
    if (!SUBMIT_BUTTON_TEXT_RE.test(splButtonText)) return null;
    const innerButton = splButton.shadowRoot?.querySelector("button");
    return innerButton instanceof HTMLButtonElement ? isButtonDisabled(innerButton) ? null : innerButton : splButton;
  }
  async getAutofillSnapshot(rules) {
    this.trackingRules = rules;
    const unambiguousRules = rules.filter(rule => !this.hasAmbiguousScreeningLabel(rule));
    const snapshot = buildRulesSnapshot(unambiguousRules);
    return hasAnyValue(snapshot) ? snapshot : buildAnswerSnapshot(unambiguousRules, this.answer);
  }
  async getSubmitSnapshot() {
    return this.trackingRules.length > 0 ? buildRulesSnapshot(this.trackingRules.filter(rule => !this.hasAmbiguousScreeningLabel(rule))) : await getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    const snapshotData: Record<string, any> = {};
    if (this.trackingEducationRules.length > 0) {
      const educationSnapshots = readSectionSnapshot(false, this.trackingEducationRules);
      if (educationSnapshots.length > 0) snapshotData.education = educationSnapshots;else if (!this.educationInstitutionFailed && this.trackedEducationRecords.length > 0) snapshotData.education = buildSectionRecordsSnapshot(this.trackingEducationRules, this.trackedEducationRecords);
    }
    if (this.trackingEmploymentRules.length > 0) {
      const employmentSnapshots = readSectionSnapshot(true, this.trackingEmploymentRules);
      if (employmentSnapshots.length > 0) snapshotData.employment = employmentSnapshots;else if (this.trackedEmploymentRecords.length > 0) snapshotData.employment = buildSectionRecordsSnapshot(this.trackingEmploymentRules, this.trackedEmploymentRecords);
    }
    return snapshotData;
  }
  getAdditionalSubmitSnapshotData() {
    const snapshotData: Record<string, any> = {};
    if (this.trackingEducationRules.length > 0) {
      const educationSnapshots = readSectionSnapshot(false, this.trackingEducationRules);
      if (educationSnapshots.length > 0) snapshotData.education = educationSnapshots;else if (!this.educationInstitutionFailed && this.trackedEducationRecords.length > 0) snapshotData.education = buildTrackedSectionSnapshot(false, this.trackingEducationRules, this.trackedEducationRecords);
    }
    if (this.trackingEmploymentRules.length > 0) {
      const employmentSnapshots = readSectionSnapshot(true, this.trackingEmploymentRules);
      if (employmentSnapshots.length > 0) snapshotData.employment = employmentSnapshots;else if (this.trackedEmploymentRecords.length > 0) snapshotData.employment = buildTrackedSectionSnapshot(true, this.trackingEmploymentRules, this.trackedEmploymentRecords);
    }
    return snapshotData;
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_X_PATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 4;
    this.comboQuestionSettleDelayMs = 600;
    this.comboQuestionQuietPeriodMs = 200;
    this.comboQuestionSettleMaxWaitMs = 1600;
    this.ambiguousScreeningLabels = new Set();
    this.currentScreeningRules = [];
    this.screeningRetryRules = new WeakSet();
    this.screeningAnswerRecords = new WeakMap();
    this.autocompleteOptions = new WeakMap();
    this.probedAutocompleteInputs = new WeakSet();
    this.trackingRules = [];
    this.trackingEducationRules = [];
    this.trackingEmploymentRules = [];
    this.educationInstitutionFailed = false;
    this.trackedEducationRecords = [];
    this.trackedEmploymentRecords = [];
    this.deferredSmartRecruitersCityValues = new Map();
  }
}
const normalizeEmploymentRecordForRule = (rule, record) => normalizeSmartRecruitersDateRecordForRule(record, rule.label);
