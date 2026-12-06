var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SmartRecruiters", () => SmartRecruiters);
var _messaging = require("@plasmohq/messaging"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _dom = require("~core/dom"),
  _xpath = require("~core/xpath"),
  _fieldLabel = require("~utils/fieldLabel"),
  _screeningAnswer = require("./screening-answer"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _answer = require("~contents/methods/answer"),
  _answer2 = require("./answer"),
  _locationOperation = require("./location-operation"),
  _educationOperation = require("./education-operation"),
  _optionResolveRollout = require("../option-resolve-rollout"),
  _multiselect = require("./multiselect");
let SUBMIT_BUTTON_TEXT_RE = /^(?:continue(?:\s+to\s+the\s+next\s+page|\s+application)?|next|submit(?:\s+application)?|apply(?:\s+now)?|review\s+and\s+submit|finish)$/i;
function getButtonText(button) {
  return (button.textContent || button.getAttribute("aria-label") || button.getAttribute("title") || "").replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isButtonDisabled(button) {
  return button instanceof HTMLButtonElement && button.disabled || "true" === button.getAttribute("aria-disabled")
}
let institutionClientSearchHandlers = {
  requestStep: async stepRequest => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepRequest }),
  captureCandidates: _operations.captureSmartRecruitersInstitutionCandidates,
  fillOriginalValue: _operations.fillSmartRecruitersInstitutionOriginalValue,
  commitCandidate: (institutionInput, candidate, searchInput) => (0, _operations.fillSmartRecruitersInstitutionCandidate)(
    institutionInput,
    candidate,
    searchInput
  )
};
function findAnswerValueByLabel(answer, label) {
  let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label),
    regularAnswers = answer?.regular || {};
  for (let[answerLabel, answerValue]of Object.entries(regularAnswers))
    if ((0, _fieldLabel.normalizeFieldLabel)(answerLabel) === normalizedLabel) return answerValue;
  let fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [];
  for (let fillData of fillDataList)
    if ((0, _fieldLabel.normalizeFieldLabel)(fillData?.name) === normalizedLabel) return fillData.value
}
function isPhoneCountryCodeLabel(label) {
  return (0, _fieldLabel.normalizeFieldLabel)(label) === (0, _fieldLabel.normalizeFieldLabel)(_rules.SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL)
}
function normalizeSnapshotValue(rule, value) {
  return isPhoneCountryCodeLabel(rule.label) ? (0, _rules.normalizeSmartRecruitersPhoneCountryText)(value) : value
}
function buildAnswerSnapshot(rules, answer) {
  let snapshot = {};
  for (let rule of rules) {
    if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let answerValue = findAnswerValueByLabel(answer, rule.label);
    undefined !== answerValue && (snapshot[rule.label] = normalizeSnapshotValue(rule, answerValue))
  }
  return snapshot
}
function findDateNormalizedValue(record, label) {
  let normalizedRecord = (0, _answer2.normalizeSmartRecruitersDateRecordForRule)(record, label),
    normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(label);
  for (let[recordKey, recordValue]of Object.entries(normalizedRecord))
    if ((0, _fieldLabel.normalizeFieldLabel)(recordKey) === normalizedLabel) return recordValue
}
function buildSectionRecordsSnapshot(sectionRules, records) {
  let firstSectionRule = sectionRules[0];
  return records.map((record, recordIndex) => {
    let sectionRule = sectionRules[recordIndex] || firstSectionRule,
      childRules = sectionRule?.children || [],
      snapshotRecord = {};
    for (let childRule of childRules) {
      let childValue = findDateNormalizedValue(record, childRule.label);
      undefined !== childValue && (snapshotRecord[childRule.label] = childValue)
    }
    return snapshotRecord
  })
}
function getOptionText(option) {
  return option
      && (option.textContent?.replace?.(/\s+/g, " ")?.trim?.()
        || option.getAttribute?.("label")?.trim?.()
        || option.getAttribute?.("value")?.trim?.())
    || ""
}
function getSelectOptions(select) {
  let lightOptions = Array.from(select.querySelectorAll?.("spl-select-option") || []),
    shadowOptions = Array.from(select.shadowRoot?.querySelectorAll?.("spl-select-option") || []);
  return [...lightOptions, ...shadowOptions]
}
function getSplSelectValue(select) {
  let selectedValue = select.getAttribute?.("value")?.trim?.() || ("string" == typeof select.value ? select.value.trim() : ""),
    options = getSelectOptions(select);
  if (selectedValue) {
    let selectedOption = options.find(option => option.getAttribute?.("value") === selectedValue),
      selectedOptionText = getOptionText(selectedOption || null);
    if (selectedOptionText) return selectedOptionText
  }
  let selectedNode = select.querySelector?.('[aria-selected="true"], spl-select-option[selected]'),
    selectedText = getOptionText(selectedNode);
  if (selectedText) return selectedText;
  let shadowSelectedNode = select.shadowRoot?.querySelector?.('[aria-selected="true"], spl-select-option[selected]'),
    shadowSelectedText = getOptionText(shadowSelectedNode);
  if (shadowSelectedText) return shadowSelectedText;
  let triggerButton = select.shadowRoot?.querySelector?.("button");
  return triggerButton?.textContent?.trim()
    ? triggerButton.textContent.trim()
    : selectedValue || select.textContent?.trim?.() || ""
}
function readControlValue(control) {
  if (!control) return "";
  if (control.tagName?.toLowerCase?.() === "spl-select") return getSplSelectValue(control);
  if (undefined !== control.value) return control.value;
  let innerInput = control.shadowRoot?.querySelector?.("input, textarea");
  if (innerInput && undefined !== innerInput.value) return innerInput.value;
  let selectedNode = control.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  if (selectedNode?.textContent?.trim()) return selectedNode.textContent.trim();
  let shadowSelectedNode = control.shadowRoot?.querySelector?.('[aria-selected="true"], spl-select-option[selected]');
  if (shadowSelectedNode?.textContent?.trim()) return shadowSelectedNode.textContent.trim();
  let triggerButton = control.shadowRoot?.querySelector?.("button");
  return triggerButton?.textContent?.trim() ? triggerButton.textContent.trim() : control.textContent?.trim?.() || ""
}
function readCheckboxValue(rule) {
  let checkboxes = rule.$checkboxs || [];
  return checkboxes.some(checkbox => checkbox.checked) ? "Yes" : "No"
}
function readRadioGroupValue(rule) {
  let radioParent = rule.$radioParent,
    radios = Array.from(radioParent?.querySelectorAll?.("spl-radio") || []);
  for (let radio of radios) {
    let radioInput = radio.shadowRoot?.querySelector('input[type="radio"]');
    if (!radioInput?.checked) continue;
    let radioLabel = radio.shadowRoot?.querySelector('span[class*="c-spl-form-field-label-wrapper"]');
    return radioLabel?.textContent?.trim() || radioInput.value || ""
  }
  return ""
}
function readRuleValue(rule) {
  let value;
  return value = rule.type === _enums.FIELD_TYPE.CHECKBOX
    ? readCheckboxValue(rule)
    : rule.type === _enums.FIELD_TYPE.RADIOGROUP
      ? readRadioGroupValue(rule)
      : rule.type === _enums.FIELD_TYPE.MULTI_SELECT
        ? (0, _multiselect.readSmartRecruitersCommittedMultiSelect)(rule.$input).join(", ")
        : readControlValue(rule.$input),
    normalizeSnapshotValue(rule, value)
}
function buildRulesSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = readRuleValue(rule));
  return snapshot
}
function buildSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => buildRulesSnapshot(sectionRule.children || []))
}
function getCurrentSectionRules(isEmployment) {
  try {
    return (0, _rules.processEduOrWorkExpAnwser)(isEmployment) || []
  } catch {
    return []
  }
}
function hasAnyValue(record) {
  return Object.values(record).some(value => String(value ?? "").trim())
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getRenderedEntryTexts(isEmployment) {
  if ("undefined" == typeof document) return [];
  let sectionSelector = isEmployment ? "oc-experience" : "oc-education",
    entrySelector = isEmployment ? "oc-experience-entry" : "oc-education-entry",
    entries = Array.from(document.querySelector(sectionSelector)?.querySelectorAll(entrySelector) || []);
  return entries.map(entry => normalizeText(entry.textContent)).filter(Boolean)
}
function countMatchingFields(record, entryText, isEmployment) {
  let fieldKeys = isEmployment ? ["Title", "Company", "Office location"] : ["Institution", "Major", "Degree"];
  return fieldKeys.reduce(
    (matchCount, fieldKey) => {
      let normalizedFieldValue = normalizeText(record[fieldKey]);
      return normalizedFieldValue && entryText.includes(normalizedFieldValue) ? matchCount + 1 : matchCount
    },
    0
  )
}
function orderRecordsByRenderedEntries(records, isEmployment) {
  let entryTexts = getRenderedEntryTexts(isEmployment);
  if (0 === entryTexts.length) return [];
  let usedIndexes = new Set;
  return entryTexts.map((entryText, entryIndex) => {
      let bestIndex = -1, bestScore = 0;
      if (records.forEach((record, recordIndex) => {
        if (usedIndexes.has(recordIndex)) return;
        let score = countMatchingFields(record, entryText, isEmployment);
        score > bestScore && (bestScore = score, bestIndex = recordIndex)
      }),
        bestIndex >= 0)
        return usedIndexes.add(bestIndex), records[bestIndex];
      let fallbackRecord = records[entryIndex];
      if (fallbackRecord) return usedIndexes.add(entryIndex), fallbackRecord
    })
    .filter(Boolean)
}
function readSectionSnapshot(isEmployment, trackingRules) {
  let currentRules = getCurrentSectionRules(isEmployment),
    connectedRules = trackingRules.filter(rule => "$input" in rule && rule.$input);
  if (connectedRules.length > 0) {
    let rulesByInput = new Map([...connectedRules, ...currentRules].flatMap(rule => "$input" in rule && rule.$input ? [[rule.$input, rule]] : [])),
      orderedRules = (0, _rules.getAllExpOrEduContainers)(isEmployment)
        .flatMap(container => {
          let matchedRule = rulesByInput.get(container);
          return matchedRule ? [matchedRule] : []
        });
    return buildSectionSnapshots(orderedRules).filter(hasAnyValue)
  }
  let currentSnapshots = buildSectionSnapshots(currentRules);
  if (currentSnapshots.some(hasAnyValue)) {
    let orderedSnapshots = orderRecordsByRenderedEntries(currentSnapshots, isEmployment);
    return orderedSnapshots.length > 0 ? orderedSnapshots : currentSnapshots
  }
  return orderRecordsByRenderedEntries(buildSectionSnapshots(trackingRules), isEmployment).filter(hasAnyValue)
}
function buildTrackedSectionSnapshot(isEmployment, sectionRules, records) {
  if (sectionRules.some(rule => "$input" in rule && rule.$input)) {
    let containers = (0, _rules.getAllExpOrEduContainers)(isEmployment),
      recordSnapshots = buildSectionRecordsSnapshot(sectionRules, records);
    return recordSnapshots.filter((snapshot, index) => hasAnyValue(snapshot) && containers.includes(sectionRules[index].$input))
  }
  let snapshots = buildSectionRecordsSnapshot(sectionRules, records),
    orderedSnapshots = orderRecordsByRenderedEntries(snapshots, isEmployment);
  return orderedSnapshots.length > 0 ? orderedSnapshots : snapshots
}
class SmartRecruiters extends _baseFiller.BaseFiller {
  isSmartRecruitersInstitutionResolveEnabled() {
    return _optionResolveRollout.V119_OPTION_RESOLVE_ROLLOUT.smartRecruitersEducationInstitution
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, values) => {
        let answerValue = values?.[0];
        if ((0, _locationOperation.isSmartRecruitersCityAutocompleteRule)(rule))
          return this.fillSmartRecruitersCity(rule, String(answerValue ?? ""));
        if (this.isSmartRecruitersInstitutionResolveEnabled()
          && (0, _educationOperation.isSmartRecruitersInstitutionRule)(rule))
          try {
            let fillResult = await (0, _educationOperation.fillSmartRecruitersInstitution)(
              rule.$input,
              String(answerValue ?? ""),
              institutionClientSearchHandlers
            );
            return fillResult.success
              || (this.educationInstitutionFailed = true,
                console.warn("[SmartRecruiters][Institution] client-search-failed", {
                  reason: fillResult.failureReason || "unknown-error",
                  roundCount: fillResult.rounds.length
                }),
                await this.markSmartRecruitersEducationInstitutionFailed(
                  rule.$input,
                  { error: Error("client-search-failed"), stage: "commit" }
                )),
              fillResult.success
          } catch (error) {
            return await this.markSmartRecruitersEducationInstitutionFailed(
              rule.$input,
              { error: error, stage: "commit" }
            ),
              false
          }
        if (answerValue) return (0, _operations.fillInputTextField)(rule.$input, String(answerValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: async(rule, values) => (0, _locationOperation.isSmartRecruitersCityAutocompleteRule)(rule)
        ? this.fillSmartRecruitersCity(rule, String(values?.[0] ?? ""))
        : (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, values) => (0, _operations.fillMultiSelectField)(rule, values)
    }
  }
  async fillSmartRecruitersCity(rule, answerValue) {
    let cityInput = rule.$input;
    if (this.deferredSmartRecruitersCityValues.has(cityInput)) {
      let deferredCity = this.deferredSmartRecruitersCityValues.get(cityInput);
      return this.deferredSmartRecruitersCityValues.delete(cityInput),
        console.info("[SmartRecruiters][City] commit-resumed", { hasResolvedCity: !!deferredCity }),
        this.commitSmartRecruitersCity(cityInput, deferredCity ?? "")
    }
    let resolvedCity = await this.resolveSmartRecruitersCity(cityInput, answerValue);
    return this.commitSmartRecruitersCity(cityInput, resolvedCity)
  }
  async resolveSmartRecruitersCity(cityInput, answerValue, capturedRequestUrl) {
    let originalAnswer = (0, _locationOperation.getSmartRecruitersCityOriginalAnswer)(this.answer, answerValue),
      startedAt = Date.now();
    if (undefined === capturedRequestUrl
      && (cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "started"),
        console.info("[SmartRecruiters][City] resolve-start", {
          answerSource: originalAnswer.source,
          hasOriginalAnswer: !!originalAnswer.value
        })),
      !originalAnswer.value)
      return null;
    try {
      let requestUrl = undefined === capturedRequestUrl
        ? await (0, _operations.captureSmartRecruitersCityRequest)(cityInput, originalAnswer.value)
        : capturedRequestUrl;
      if (!requestUrl)
        return console.warn(
          "[SmartRecruiters][City] resolve-skipped",
          { reason: "autocomplete-request-not-captured" }
        ),
          cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "request-missing"),
          null;
      let operation = (0, _locationOperation.buildSmartRecruitersCityOperation)({ requestUrl: requestUrl, originalAnswer: originalAnswer.value }),
        response = await (0, _messaging.sendToBackground)({
          name: "resolveAutofillOperation",
          body: { operation: operation, source: "smartrecruiters" }
        }),
        resolvedCity = (0, _locationOperation.getSmartRecruitersResolvedCityValue)(response);
      return console.info("[SmartRecruiters][City] resolve-result", {
        action: response?.result?.action ?? "missing",
        selectedCount: response?.result?.selected_values?.length ?? 0,
        elapsedMs: Date.now() - startedAt
      }),
        resolvedCity || null
    } catch (error) {
      return cityInput.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "failed"),
        console.warn("[SmartRecruiters][City] resolve-failed", {
          reason: error instanceof Error ? error.message : "unknown-error",
          elapsedMs: Date.now() - startedAt
        }),
        null
    }
  }
  async commitSmartRecruitersCity(cityInput, resolvedCity) {
    if (!resolvedCity) {
      let wasResolveFailed = "failed" === cityInput.getAttribute("data-ti-smartrecruiters-city-resolve-stage");
      return await (0, _operations.clearSmartRecruitersCityField)(cityInput),
        cityInput.setAttribute(
          "data-ti-smartrecruiters-city-resolve-stage",
          wasResolveFailed ? "failed" : "empty-result"
        ),
        false
    }
    let committed = await (0, _operations.fillResolvedSmartRecruitersCityField)(cityInput, resolvedCity);
    return cityInput.setAttribute(
      "data-ti-smartrecruiters-city-resolve-stage",
      committed ? "committed" : "commit-failed"
    ),
      committed
  }
  async fillRegularFields(rules) {
    this.deferredSmartRecruitersCityValues.clear(),
      this.queueRepeatedScreeningFields(rules);
    let retryRules = rules.filter(candidateRule => this.screeningRetryRules.has(candidateRule) && !this.hasAmbiguousScreeningLabel(candidateRule));
    for (let retryRule of retryRules) {
      let answerRecord = this.screeningAnswerRecords.get(retryRule);
      if (answerRecord)
        for (let operation of (0, _answer.getRegularOperations)([retryRule], answerRecord, this.operationConfig))
          this.taskQueue.add(operation);
      else this.progressTracker.updateMissedProgress(retryRule.label)
    }
    rules = rules.filter(rule => !(this.screeningRetryRules.has(rule) || this.hasAmbiguousScreeningLabel(rule))
      && (!(0, _rules.isSmartRecruitersFiniteChoiceRule)(rule)
        || rule.options.length > 0
        || (this.progressTracker.updateMissedProgress(rule.label), false)));
    let cityRules = rules.filter(_rules.isSmartRecruitersProfileCityRule);
    if (1 !== cityRules.length) {
      await super.fillRegularFields(rules);
      return
    }
    let[cityRule] = cityRules,
      cityControl = (0, _rules.getSmartRecruitersRuleControl)(cityRule),
      cityAnswer = String((0, _answer.findValueInRecord)(cityRule.label, this.answer.regular) ?? ""),
      otherRules = rules.filter(rule => !(0, _rules.isSmartRecruitersProfileCityRule)(rule)),
      originalAnswer = (0, _locationOperation.getSmartRecruitersCityOriginalAnswer)(this.answer, cityAnswer),
      startedAt = Date.now(),
      capturedRequestUrl = null;
    if (originalAnswer.value) {
      cityControl.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "started"),
        console.info(
          "[SmartRecruiters][City] resolve-start",
          { answerSource: originalAnswer.source, hasOriginalAnswer: true }
        );
      try {
        capturedRequestUrl = await (0, _operations.captureSmartRecruitersCityRequest)(cityControl, originalAnswer.value, 2)
      } catch (error) {
        cityControl.setAttribute("data-ti-smartrecruiters-city-resolve-stage", "failed"),
          console.warn("[SmartRecruiters][City] resolve-failed", {
            reason: error instanceof Error ? error.message : "unknown-error",
            elapsedMs: Date.now() - startedAt
          })
      }
    }
    console.info("[SmartRecruiters][City] resolve-deferred", {
      immediateRuleCount: otherRules.length,
      hasCapturedRequest: !!capturedRequestUrl
    }),
      await (0,
        _locationOperation.runDeferredSmartRecruitersCityResolution)({
        startResolve: () => capturedRequestUrl
          ? this.resolveSmartRecruitersCity(cityControl, cityAnswer, capturedRequestUrl)
          : Promise.resolve(null),
        fillOtherFields: async() => {
          for (let otherOperation of (0, _answer.getRegularOperations)(otherRules, this.answer.regular, this.operationConfig))
            this.taskQueue.add(otherOperation);
          await this.taskQueue.run()
        },
        commitResolvedCity: async resolvedCity => {
          for (let cityOperation of (this.deferredSmartRecruitersCityValues.set(cityControl, resolvedCity),
            console.info(
              "[SmartRecruiters][City] resolve-ready",
              { hasResolvedCity: !!resolvedCity, elapsedMs: Date.now() - startedAt }
            ),
            (0, _answer.getRegularOperations)([cityRule], this.answer.regular, this.operationConfig)))
            this.taskQueue.add(cityOperation);
          await this.taskQueue.run()
        }
      })
  }
  hasAmbiguousScreeningLabel(rule) {
    return this.ambiguousScreeningLabels.size > 0
      && this.ambiguousScreeningLabels.has((0, _rules.getSmartRecruitersRuleLabelKey)(rule))
  }
  queueRepeatedScreeningFields(rules) {
    for (let labelKey of this.ambiguousScreeningLabels) {
      let sameLabelRules = rules.filter(rule => (0, _rules.getSmartRecruitersRuleLabelKey)(rule) === labelKey);
      if (!sameLabelRules.length) continue;
      let label = sameLabelRules[0].label;
      if (sameLabelRules.some(sameLabelRule => !this.screeningAnswerRecords.has(sameLabelRule))) {
        this.progressTracker.updateMissedProgress(label);
        continue
      }
      this.taskQueue.add(async() => {
        let allFilled = true;
        for (let repeatedRule of sameLabelRules) {
          let answerRecord = this.screeningAnswerRecords.get(repeatedRule),
            control = (0, _rules.getSmartRecruitersRuleControl)(repeatedRule);
          if (!answerRecord || !control?.isConnected) {
            allFilled = false;
            continue
          }
          let filled = await this.operationConfig[repeatedRule.type]?.(repeatedRule, answerRecord, false);
          true !== filled && (allFilled = false)
        }
        allFilled ? this.progressTracker.updateFilledProgress(label) : this.progressTracker.updateMissedProgress(label)
      })
    }
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    let answers = await super.requestFormAnswers(rules, fromAgent, options);
    if (!answers || "string" == typeof answers) return answers;
    for (let labelKey of this.ambiguousScreeningLabels) {
      let sameLabelRules = this.currentScreeningRules.filter(rule => (0, _rules.getSmartRecruitersRuleLabelKey)(rule) === labelKey);
      if (sameLabelRules.some(sameLabelRule => (0, _rules.isSmartRecruitersProfileCityRule)(sameLabelRule)
        || (0, _rules.isSmartRecruitersFiniteChoiceRule)(sameLabelRule) && !sameLabelRule.options.length))
        continue;
      let boundAnswers = (0, _screeningAnswer.bindSmartRecruitersSameLabelAnswers)(sameLabelRules, rules, answers);
      if (boundAnswers)
        for (let[boundRule, boundValue]of boundAnswers) {
          let formattedAnswer = (0, _answer2.formatAnswer)(
            {
              education: [],
              workExperience: [],
              skills: [],
              regular: { [boundRule.label]: boundValue }
            },
            [boundRule]
          );
          this.screeningAnswerRecords.set(boundRule, formattedAnswer.regular)
        }
    }
    for (let rule of rules) {
      if (!this.screeningRetryRules.has(rule) || this.hasAmbiguousScreeningLabel(rule)) continue;
      let matchingEntries = Object.entries(answers.regular ?? {})
        .filter(([answerLabel]) => (0, _fieldLabel.normalizeFieldLabel)(answerLabel) === (0, _fieldLabel.normalizeFieldLabel)(rule.label));
      1 === matchingEntries.length && this.screeningAnswerRecords.set(rule, { [rule.label]: matchingEntries[0][1] })
    }
    return answers
  }
  async markSmartRecruitersEducationInstitutionFailed(institutionInput, failure) {
    this.educationInstitutionFailed = true,
      failure
        && console.warn(`[SmartRecruiters][Institution] ${failure.stage}-failed`, {
          reason: failure.error instanceof Error ? failure.error.name : "unknown-error"
        });
    try {
      await (0, _operations.clearSmartRecruitersInstitutionField)(institutionInput)
    } catch (error) {
      console.warn(
        "[SmartRecruiters][Institution] cleanup-failed",
        { reason: error instanceof Error ? error.name : "unknown-error" }
      )
    }
  }
  async transformSmartRecruitersEducationRecordByRule(rule, record) {
    let normalizedRecord = (0, _answer2.normalizeSmartRecruitersDateRecordForRule)(record, rule.label);
    if (!(0, _educationOperation.isSmartRecruitersInstitutionRule)(rule)) return normalizedRecord;
    let institutionInput = rule.$input,
      institutionAnswer = (0,
        _educationOperation.getSmartRecruitersInstitutionOriginalAnswer)(normalizedRecord);
    return institutionAnswer
      ? { ...normalizedRecord, [rule.label]: institutionAnswer }
      : (await this.markSmartRecruitersEducationInstitutionFailed(institutionInput),
        { ...normalizedRecord, [rule.label]: "" })
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm(),
      this.autocompleteOptions = new WeakMap,
      this.probedAutocompleteInputs = new WeakSet,
      this.screeningRetryRules = new WeakSet,
      this.screeningAnswerRecords = new WeakMap;
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules),
      await this.handleResumeUpload();
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    this.answer = (0, _answer2.formatAnswer)(this.answer, rules),
      await this.fillRegularFields(rules);
    let comboRules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboRules
      ? comboRules
      : (rules = [
        ...new Map(comboRules.map(rule => [(0, _rules.getSmartRecruitersRuleControl)(rule) ?? rule, rule])).values()
      ],
        await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm())
  }
  async executeSiteSpecificSteps(rules) {
    this.trackingEducationRules = [],
      this.trackingEmploymentRules = [],
      this.trackedEducationRecords = [],
      this.trackedEmploymentRecords = [],
      this.educationInstitutionFailed = false,
      await this.fillSmartRecruitersSection(true, this.answer.workExperience ?? []),
      await this.fillSmartRecruitersSection(false, this.answer.education ?? []),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules)
  }
  async fillSmartRecruitersSection(isEmployment, records) {
    if (!records.length) return;
    let recordStatus = (0, _rules.getMissingSmartRecruitersRecords)(isEmployment, records);
    if (!recordStatus) return;
    let sectionType = isEmployment ? "employment" : "education",
      sectionLabel = isEmployment ? "Employment" : "Education";
    if (!recordStatus.missing.length) {
      recordStatus.incomplete
        ? this.progressTracker.updateMissedProgress(sectionLabel)
        : this.progressTracker.updateFilledProgress(sectionLabel);
      return
    }
    let addedEditors = await (0, _operations.clickAddButton)(isEmployment, recordStatus.missing.length),
      writableEditors = [],
      editorRules = [],
      editorRecords = [],
      hasIssues = recordStatus.incomplete || addedEditors.length !== recordStatus.missing.length,
      completed = false;
    try {
      for (let[recordIndex, addedEditor]of addedEditors.entries()) {
        let editorRule = (0, _rules.getSmartRecruitersEditorRule)(addedEditor.entry, isEmployment),
          requiredLabels = isEmployment ? ["Title", "Company"] : ["Institution"];
        if (!addedEditor.isWritable()
          || !requiredLabels.every(requiredLabel => editorRule.children.some(childRule => childRule.label === requiredLabel))) {
          hasIssues = true;
          continue
        }
        writableEditors.push(addedEditor),
          editorRules.push(editorRule);
        let missingRecord = recordStatus.missing[recordIndex];
        editorRecords.push(isEmployment
          ? {
            ...missingRecord,
            Company: missingRecord.Company || missingRecord.rawCompany
          }
          : {
            ...missingRecord,
            Institution: missingRecord.Institution || (0,
              _educationOperation.getSmartRecruitersInstitutionOriginalAnswer)(missingRecord)
          })
      }
      if (!editorRules.length) {
        for (let unusedEditor of [...addedEditors].reverse()) unusedEditor.cancel();
        this.progressTracker.updateMissedProgress(sectionLabel);
        return
      }
      (0, _dom.setSectionResultFocusRules)(sectionType, editorRules);
      let editorByChildRule = new Map(writableEditors.flatMap((writableEditor, editorIndex) => {
          let sectionRule = editorRules[editorIndex];
          return "children" in sectionRule ? sectionRule.children.map(childRule => [childRule, writableEditor]) : []
        })),
        fieldSkipOptions = {
          shouldSkipField: childRule => {
            let isWritable = editorByChildRule.get(childRule)?.isWritable() ?? false;
            return isWritable || (hasIssues = true), !isWritable
          }
        },
        sectionCallbacks = {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => {
            completed = true
          },
          onSkipped: () => {
            hasIssues = true
          }
        },
        operations = isEmployment
          ? (0, _answer.getEmploymentOperations)(
            editorRules,
            editorRecords,
            this.operationConfig,
            normalizeEmploymentRecordForRule,
            sectionCallbacks,
            fieldSkipOptions
          )
          : (0, _answer.getEducationOperations)(
            editorRules,
            editorRecords,
            this.operationConfig,
            (rule, record) => this.isSmartRecruitersInstitutionResolveEnabled()
              ? this.transformSmartRecruitersEducationRecordByRule(rule, record)
              : (0, _answer2.normalizeSmartRecruitersDateRecordForRule)(record, rule.label),
            sectionCallbacks,
            fieldSkipOptions
          );
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      let focusRules = editorRules;
      if (completed && !this.educationInstitutionFailed) {
        await (0, _operations.clickSaveButton)(writableEditors) || (hasIssues = true);
        let savedFocusRules = (0, _rules.getSavedSmartRecruitersSectionFocusRules)(isEmployment, editorRules);
        savedFocusRules
          ? focusRules = savedFocusRules
          : (hasIssues = true,
            console.debug(
              "[Autofill][smartrecruiters-section-focus] saved targets unavailable",
              { type: sectionType, expectedRecords: editorRules.length }
            ))
      } else completed = false;
      for (let editor of [...addedEditors].reverse())
        completed && writableEditors.includes(editor) || editor.cancel();
      let connectedRules = focusRules.map(focusRule => focusRule.$input?.isConnected ? focusRule : null);
      isEmployment
        ? (this.trackingEmploymentRules = connectedRules.filter(connectedRule => null !== connectedRule),
          this.trackedEmploymentRecords = editorRecords.filter((_record, index) => null !== connectedRules[index]))
        : (this.trackingEducationRules = connectedRules.filter(connectedRule => null !== connectedRule),
          this.trackedEducationRecords = editorRecords.filter((_record, index) => null !== connectedRules[index])),
        (0, _dom.setSectionResultFocusRules)(
          sectionType,
          connectedRules.map(connectedRule => connectedRule ?? {})
        ),
        completed && !hasIssues
          ? this.progressTracker.updateFilledProgress(sectionLabel)
          : this.progressTracker.updateMissedProgress(sectionLabel)
    } catch (error) {
      for (let pendingEditor of [...addedEditors].reverse()) pendingEditor.cancel();
      throw error
    } finally {
      for (let disposableEditor of addedEditors) disposableEditor.dispose()
    }
  }
  prepareCoverLetterRules(rules) {
    let isUnambiguous = rule => !this.hasAmbiguousScreeningLabel(rule);
    this.coverLetterFillTask
      && (this.coverLetterFillTask.rules = this.coverLetterFillTask.rules.filter(isUnambiguous));
    let unambiguousRules = rules.filter(isUnambiguous),
      preparedRules = super.prepareCoverLetterRules(unambiguousRules),
      preparedIndex = 0;
    return rules.map(rule => isUnambiguous(rule) ? preparedRules[preparedIndex++] : rule)
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)(this.autocompleteOptions, this.probedAutocompleteInputs);
    return this.currentScreeningRules = rules,
      this.ambiguousScreeningLabels = (0, _rules.getAmbiguousSmartRecruitersLabels)(rules),
      rules
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    let newRules = new Set(super.getNewComboQuestionRules(existingRules, extractedRules)),
      existingRulesByKey = new Map(existingRules.map(rule => [(0, _baseFiller.getComboQuestionRuleKey)(rule), rule])),
      existingRulesByControl = new Map(existingRules.map(rule => [(0, _rules.getSmartRecruitersRuleControl)(rule), rule])),
      extractedControls = new Set(extractedRules.map(_rules.getSmartRecruitersRuleControl));
    for (let rule of extractedRules) {
      let ruleKey = (0, _baseFiller.getComboQuestionRuleKey)(rule),
        control = (0, _rules.getSmartRecruitersRuleControl)(rule),
        existingByControl = control ? existingRulesByControl.get(control) : null,
        existingRule = existingByControl && (0, _baseFiller.getComboQuestionRuleKey)(existingByControl) === ruleKey
          ? existingByControl
          : existingRulesByKey.get(ruleKey),
        labelKey = (0, _rules.getSmartRecruitersRuleLabelKey)(rule);
      if (this.hasAmbiguousScreeningLabel(rule)) {
        let existingControl = existingRule ? (0, _rules.getSmartRecruitersRuleControl)(existingRule) : null;
        control
          && !existingRulesByControl.has(control)
          && (!existingRule || extractedControls.has(existingControl))
          && newRules.add(rule)
      }
      if (existingRule
        && (0, _rules.isSmartRecruitersFiniteChoiceRule)(rule)
        && rule.options.length
        && (0, _rules.isSmartRecruitersFiniteChoiceRule)(existingRule)
        && !existingRule.options.length) {
        if (this.hasAmbiguousScreeningLabel(rule)) {
          let sameLabelRules = extractedRules.filter(candidateRule => (0, _rules.getSmartRecruitersRuleLabelKey)(candidateRule) === labelKey);
          if (sameLabelRules.some(sameLabelRule => (0, _rules.isSmartRecruitersProfileCityRule)(sameLabelRule)
            || (0, _rules.isSmartRecruitersFiniteChoiceRule)(sameLabelRule) && !sameLabelRule.options.length))
            continue;
          for (let sameLabelRuleToAdd of sameLabelRules) newRules.add(sameLabelRuleToAdd)
        }
        this.screeningRetryRules.add(rule), newRules.add(rule)
      }
    }
    return [...newRules]
  }
  getSiteName() {
    return "smartrecruiters"
  }
  async handleResumeUpload() {
    let resumeSlot = (0, _operations.getSmartRecruitersResumeSlot)();
    if (resumeSlot) {
      if (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeSlot.required }),
        this.disableUploadResume) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        return
      }
      this.taskQueue.add(async() => {
        let uploadResult = await (0, _operations.uploadResume)(this.resumeInfo, resumeSlot);
        "assigned" === uploadResult
          ? this.progressTracker.updateFilledProgress("Resume/CV")
          : this.progressTracker.updateMissedProgress("Resume/CV")
      }),
        await this.taskQueue.run()
    }
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or normalize-space(.)="Submit" or normalize-space(.)="Next" or normalize-space(.)="Continue" or normalize-space(.)="Continue To The Next Page"]'
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = target.closest("button");
    if (button instanceof HTMLButtonElement) {
      if (isButtonDisabled(button)) return null;
      let buttonText = getButtonText(button);
      return SUBMIT_BUTTON_TEXT_RE.test(buttonText) ? button : null
    }
    let splButton = target.closest("spl-button");
    if (!splButton || isButtonDisabled(splButton)) return null;
    let splButtonText = getButtonText(splButton);
    if (!SUBMIT_BUTTON_TEXT_RE.test(splButtonText)) return null;
    let innerButton = splButton.shadowRoot?.querySelector("button");
    return innerButton instanceof HTMLButtonElement ? isButtonDisabled(innerButton) ? null : innerButton : splButton
  }
  async getAutofillSnapshot(rules) {
    this.trackingRules = rules;
    let unambiguousRules = rules.filter(rule => !this.hasAmbiguousScreeningLabel(rule)),
      snapshot = buildRulesSnapshot(unambiguousRules);
    return hasAnyValue(snapshot) ? snapshot : buildAnswerSnapshot(unambiguousRules, this.answer)
  }
  async getSubmitSnapshot() {
    return this.trackingRules.length > 0
      ? buildRulesSnapshot(this.trackingRules.filter(rule => !this.hasAmbiguousScreeningLabel(rule)))
      : await (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    let snapshotData = {};
    if (this.trackingEducationRules.length > 0) {
      let educationSnapshots = readSectionSnapshot(false, this.trackingEducationRules);
      educationSnapshots.length > 0
        ? snapshotData.education = educationSnapshots
        : !this.educationInstitutionFailed
          && this.trackedEducationRecords.length > 0
          && (snapshotData.education = buildSectionRecordsSnapshot(this.trackingEducationRules, this.trackedEducationRecords))
    }
    if (this.trackingEmploymentRules.length > 0) {
      let employmentSnapshots = readSectionSnapshot(true, this.trackingEmploymentRules);
      employmentSnapshots.length > 0
        ? snapshotData.employment = employmentSnapshots
        : this.trackedEmploymentRecords.length > 0
          && (snapshotData.employment = buildSectionRecordsSnapshot(this.trackingEmploymentRules, this.trackedEmploymentRecords))
    }
    return snapshotData
  }
  getAdditionalSubmitSnapshotData() {
    let snapshotData = {};
    if (this.trackingEducationRules.length > 0) {
      let educationSnapshots = readSectionSnapshot(false, this.trackingEducationRules);
      educationSnapshots.length > 0
        ? snapshotData.education = educationSnapshots
        : !this.educationInstitutionFailed
          && this.trackedEducationRecords.length > 0
          && (snapshotData.education = buildTrackedSectionSnapshot(
            false,
            this.trackingEducationRules,
            this.trackedEducationRecords
          ))
    }
    if (this.trackingEmploymentRules.length > 0) {
      let employmentSnapshots = readSectionSnapshot(true, this.trackingEmploymentRules);
      employmentSnapshots.length > 0
        ? snapshotData.employment = employmentSnapshots
        : this.trackedEmploymentRecords.length > 0
          && (snapshotData.employment = buildTrackedSectionSnapshot(
            true,
            this.trackingEmploymentRules,
            this.trackedEmploymentRecords
          ))
    }
    return snapshotData
  }
  submitApplication() {
    let submitXPath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitXPath);
    submitButton && submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 4,
      this.comboQuestionSettleDelayMs = 600,
      this.comboQuestionQuietPeriodMs = 200,
      this.comboQuestionSettleMaxWaitMs = 1600,
      this.ambiguousScreeningLabels = new Set,
      this.currentScreeningRules = [],
      this.screeningRetryRules = new WeakSet,
      this.screeningAnswerRecords = new WeakMap,
      this.autocompleteOptions = new WeakMap,
      this.probedAutocompleteInputs = new WeakSet,
      this.trackingRules = [],
      this.trackingEducationRules = [],
      this.trackingEmploymentRules = [],
      this.educationInstitutionFailed = false,
      this.trackedEducationRecords = [],
      this.trackedEmploymentRecords = [],
      this.deferredSmartRecruitersCityValues = new Map
  }
}
let normalizeEmploymentRecordForRule = (rule, record) => (0, _answer2.normalizeSmartRecruitersDateRecordForRule)(record, rule.label)
