var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Brassring", () => Brassring);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _messaging = require("@plasmohq/messaging"),
  _autofillSignupInformation = require("~api/autofill-signup-information"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _sectionResults = require("~contents/methods/section-results"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _answer2 = require("./answer"),
  _country = require("./country"),
  _credentials = require("./credentials"),
  _operations = require("./operations"),
  _rules = require("./rules");
function normalizeLabel(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase()
}
function getGeographicRulePriority(rule) {
  let normalizedLabel = normalizeLabel(rule.label),
    flattenedLabel = normalizedLabel.replace(/[\/]+/g, " ").replace(/\s+/g, " ");
  return /^country(?:\/region)?$/.test(normalizedLabel) || "country region" === flattenedLabel
    ? 0
    : [
      "state", "province", "state province", "state region province", "state region province county",
      "current state", "current province", "current state province"
    ].includes(flattenedLabel)
      ? 2
      : 1
}
function isGeographicCountryRule(rule) {
  let normalizedLabel = normalizeLabel(rule.label);
  if (!/^country(?:\s*\/\s*|\s+)region$/.test(normalizedLabel) || rule.type !== _enums.FIELD_TYPE.SEARCH) return false;
  let input = rule.$input,
    inputIdentity = [input?.id, input?.getAttribute("name") || "", input?.getAttribute("dbfieldname") || ""].join(" ")
      .toLowerCase();
  return /(?:^|\s|[_-])profile(?:\s|[_-]|$)/.test(inputIdentity)
}
function partitionGeographicCountryRules(rules) {
  let geographicCountryRules = [], regularRules = [];
  for (let rule of rules)
    isGeographicCountryRule(rule) ? geographicCountryRules.push(rule) : regularRules.push(rule);
  return {
    geographicCountryRules: geographicCountryRules,
    regularRules: regularRules
  }
}
function summarizeStateRules(rules) {
  return rules.filter(rule => 2 === getGeographicRulePriority(rule))
    .map(stateRule => ({
      label: stateRule.label,
      type: stateRule.type,
      optionCount: Array.isArray(stateRule.options) ? stateRule.options.length : 0
    }))
}
function sortRulesByGeographicPriority(rules) {
  return rules
    .map((rule, index) => ({ rule: rule, index: index }))
    .sort((entryA, entryB) => {
      let priorityDiff = getGeographicRulePriority(entryA.rule) - getGeographicRulePriority(entryB.rule);
      return priorityDiff || entryA.index - entryB.index
    })
    .map(({ rule: sortedRule }) => sortedRule)
}
function isDisabilitySignatureDateRule(rule) {
  let description = String(rule.description || "");
  return rule.type === _enums.FIELD_TYPE.DATE
    && /^date$/i.test(rule.label.trim())
    && /Voluntary Self-Identification of Disability/i.test(description)
    && /signature date/i.test(description)
    && /today/i.test(description)
}
function cleanText(value) {
  return String(value ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
function isElementVisible(element) {
  let currentElement = element;
  for (; currentElement && currentElement !== document.documentElement;) {
    let computedStyle = "undefined" != typeof window && window.getComputedStyle ? window.getComputedStyle(currentElement) : null,
      className = String(currentElement.className || "");
    if (currentElement.hidden
      || "true" === currentElement.getAttribute("aria-hidden")
      || /\b(hidden|hiddenField|hide|ng-hide)\b/.test(className)
      || computedStyle?.display === "none"
      || computedStyle?.visibility === "hidden"
      || computedStyle?.visibility === "collapse")
      return false;
    currentElement = currentElement.parentElement
  }
  return true
}
function getVisibleFieldLabels() {
  let labels = Array
    .from(document.querySelectorAll(".fieldcontain"))
    .filter(isElementVisible)
    .map(fieldContainer => cleanText(fieldContainer.querySelector("label.ListView, label[id$='-label'], label")?.textContent))
    .filter(label => label && !/^(yes|no)$/i.test(label));
  return Array.from(new Set(labels)).slice(0, 40)
}
function getFilledUploadKeys() {
  return Object
    .entries((0, _operations.getUploadSnapshotValues)())
    .filter(([, uploadValue]) => cleanText(uploadValue))
    .map(([uploadKey]) => uploadKey)
    .sort()
}
function buildSubmitTrackingScopeKey() {
  let heading = cleanText(document.querySelector("#ApplyPageHead")?.textContent),
    progress = cleanText(document.querySelector(".progressBarContainer")?.textContent),
    labels = getVisibleFieldLabels(),
    uploadKeys = getFilledUploadKeys();
  return heading || progress || 0 !== labels.length || 0 !== uploadKeys.length
    ? JSON.stringify({ heading: heading, progress: progress, labels: labels, uploadKeys: uploadKeys })
    : null
}
function hasEmptyAnswerForLabel(label, regularAnswers) {
  return Object.entries(regularAnswers || {})
    .some(([answerKey, answerValue]) => !!(0, _answer.isMatched)(label, answerKey)
      && (Array.isArray(answerValue)
        ? answerValue.every(item => "" === String(item ?? "").trim())
        : "" === String(answerValue ?? "").trim()))
}
async function clearUnansweredOtherTextFields(rules, regularAnswers) {
  for (let rule of rules) {
    if (rule.type !== _enums.FIELD_TYPE.TEXT
      || !/\bother\b/i.test(rule.label)
      || !hasEmptyAnswerForLabel(rule.label, regularAnswers)) continue;
    let input = rule.$input;
    (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)
      && await (0, _operations.fillInputTextField)(input, "")
  }
}
let RESUME_PARSER_TIMEOUT_MESSAGE = "BrassRing resume parsing did not complete. Please retry Autofill.";
class Brassring extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => {
          let firstValue = Array.isArray(value) ? value[0] : value;
          if (null != firstValue && "" !== firstValue) return (0, _operations.fillInputTextField)(rule.$input, String(firstValue))
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => {
          let firstValue = Array.isArray(value) ? value[0] : value;
          if (null != firstValue && "" !== firstValue) return (0, _operations.fillInputTextField)(rule.$input, String(firstValue))
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillSelectField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SEARCH]: {
        handler: (rule, value) => (0, _operations.fillSearchField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, value) => (0, _operations.fillMultiselectField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => (0, _operations.fillCheckboxField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => (0, _operations.fillRadioGroupField)(rule, value),
        options: { expectArray: true }
      }
    }
  }
  async runPreFillForm() {
    this.currentRunCountryCommitted = false,
      console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({ stage: "prefill-start" })}`),
      await (0, _operations.preFillForm)(),
      console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({ stage: "prefill-complete" })}`)
  }
  async preFillCountryAndRefreshStateRules(rules) {
    let{ geographicCountryRules: geographicCountryRules } = partitionGeographicCountryRules(rules),
      prefillResult = await (0, _country.runBrassringCountryPrefill)({
        fetchAutofillInfo: () => (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
        fillCountry: async country => {
          if (1 !== geographicCountryRules.length)
            return console.info(`[BrassRingAutofill] country-prefill-skipped ${JSON.stringify({
              reason: "country-control-not-unique",
              controlCount: geographicCountryRules.length
            })}`),
              false;
          try {
            return await (0, _operations.fillSearchField)(geographicCountryRules[0], [country]),
              true
          } catch {
            return console.info(`[BrassRingAutofill] country-prefill-skipped ${JSON.stringify({ reason: "country-commit-rejected" })}`),
              false
          }
        },
        waitForDependentFields: async() => true
      });
    return this.currentRunCountryCommitted = prefillResult.committed,
      console.info(`[BrassRingAutofill] country-prefill-result ${JSON.stringify({
        hasCountry: !!prefillResult.country,
        committed: prefillResult.committed,
        dependentSettled: prefillResult.dependentSettled
      })}`),
      prefillResult.committed ? await (0, _rules.extractRules)() : rules
  }
  async doFillForm(fromAgent = false) {
    let credentialFields = (0, _credentials.findBrassringCredentialFields)();
    if (credentialFields) {
      this.progressTracker.clear(), this.taskQueue.clear();
      let[autofillInfo, password] = await Promise.all([
          (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
          (0, _credentials.loadBrassringPassword)()
        ]),
        credentialFillResult = await (0, _credentials.fillBrassringCredentials)({
          fields: credentialFields,
          email: (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(autofillInfo),
          password: password
        }),
        credentialKeys = credentialFields.confirmPassword ? ["email", "password", "confirmPassword"] : ["email", "password"];
      for (let credentialKey of (this.progressTracker.setFieldsRequiredStatus(credentialKeys.map(fieldKey => ({
        label: "email" === fieldKey ? "Email address" : "password" === fieldKey ? "Password" : "Confirm password",
        required: true
      }))),
        credentialKeys)) {
        let fieldLabel = "email" === credentialKey ? "Email address" : "password" === credentialKey ? "Password" : "Confirm password";
        credentialFillResult[credentialKey]
          ? this.progressTracker.updateFilledProgress(fieldLabel)
          : this.progressTracker.updateMissedProgress(fieldLabel)
      }
      return this.finalizeFillForm()
    }
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({ stage: "initial-rules-extracted", stateRules: summarizeStateRules(rules) })}`);
    let resumeUploadResult = await this.handleResumeUpload();
    if (resumeUploadResult?.newUpload
      && (rules = await this.extractAndPrepareFormRules(),
        console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
          stage: "post-parser-rules-extracted",
          parserDetected: resumeUploadResult.parserDetected,
          parserReady: resumeUploadResult.parserReady,
          ruleCount: rules.length
        })}`)),
      resumeUploadResult?.parserDetected && !resumeUploadResult.parserReady)
      return console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
        stage: "resume-parser-abort",
        parserDetected: true,
        parserReady: false,
        reason: "parser-timeout"
      })}`),
        RESUME_PARSER_TIMEOUT_MESSAGE;
    rules = await this.seedEmptyCompositeRules(rules),
      rules = await this.preFillCountryAndRefreshStateRules(rules),
      console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({
        stage: "country-prefill-complete",
        countryCommitted: this.currentRunCountryCommitted,
        stateRules: summarizeStateRules(rules)
      })}`),
      rules = this.prepareCoverLetterRules(rules);
    let{ geographicCountryRules: geographicCountryRules, regularRules: regularRules } = partitionGeographicCountryRules(rules);
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      resumeUploadResult?.hasSection
        && !resumeUploadResult.uploaded
        && (this.progressTracker.updateFieldRequiredStatus({ label: _operations.BRASSRING_RESUME_LABEL, required: true, type: "file" }),
          this.progressTracker.updateMissedProgress(_operations.BRASSRING_RESUME_LABEL)),
      this.currentRunCountryCommitted)
      for (let countryRule of geographicCountryRules)
        this.progressTracker.updateFilledProgress(countryRule.label);
    console.info(`[BrassRingAutofill] fill-stage ${JSON.stringify({ stage: "fill-v2-request", stateRules: summarizeStateRules(regularRules) })}`);
    let fetchError = await this.fetchFormAnswers(regularRules, fromAgent);
    if ("string" == typeof fetchError) return fetchError;
    await this.fillRegularFields(regularRules),
      await this.fillEducationAndEmployment(rules),
      await this.fillCoverLetterFields();
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboResult
      ? comboResult
      : (rules = comboResult,
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  async seedEmptyCompositeRules(rules) {
    let hasEducationRule = rules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      hasEmploymentRule = rules.some(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    if (hasEducationRule && hasEmploymentRule) return rules;
    let autofillInfo = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
      educationCount = hasEducationRule ? 0 : Array.isArray(autofillInfo?.education) ? autofillInfo.education.length : 0,
      employmentCount = hasEmploymentRule ? 0 : Array.isArray(autofillInfo?.workExperience) ? autofillInfo.workExperience.length : 0;
    if (0 === educationCount && 0 === employmentCount) return rules;
    let sectionRowCounts = await (0, _operations.waitForCompositeSectionRows)({ educationCount: educationCount, employmentCount: employmentCount }),
      preparedRules = [...rules],
      prepareCompositeRule = async(kind, rowCount, getCompositeRule) => {
        if (0 === rowCount) return;
        let isOpened = await (0, _operations.openSectionForEdit)(kind, 0),
          compositeRule = isOpened ? getCompositeRule() : null;
        console.info("[BrassRingAutofill] composite-rule-prepare", {
          kind: kind,
          rowCount: rowCount,
          opened: isOpened,
          childCount: compositeRule?.children?.length ?? 0
        }),
          compositeRule && preparedRules.push(compositeRule)
      };
    hasEducationRule
      || await prepareCompositeRule(
        "education",
        sectionRowCounts.educationCount,
        () => (0, _rules.getEducationRule)(0)
      ),
      hasEmploymentRule
        || await prepareCompositeRule(
          "experience",
          sectionRowCounts.employmentCount,
          () => (0, _rules.getExperienceRule)(0)
        );
    let hasPreparedEducationRule = preparedRules.some(preparedRule => preparedRule.type === _enums.FIELD_TYPE.EDUCATION),
      hasPreparedEmploymentRule = preparedRules.some(preparedRule => preparedRule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    if (hasPreparedEducationRule && hasPreparedEmploymentRule) return preparedRules;
    let hasSeededSections = await (0, _operations.seedEmptyCompositeSections)({
      educationCount: hasPreparedEducationRule ? 0 : educationCount,
      employmentCount: hasPreparedEmploymentRule ? 0 : employmentCount
    });
    if (!hasSeededSections) return preparedRules;
    let refreshedRules = await (0, _rules.extractRules)();
    for (let fieldType of [_enums.FIELD_TYPE.EDUCATION, _enums.FIELD_TYPE.EMPLOYMENT]) {
      if (preparedRules.some(preparedRule => preparedRule.type === fieldType)) continue;
      let matchedRule = refreshedRules.find(refreshedRule => refreshedRule.type === fieldType);
      matchedRule && preparedRules.push(matchedRule)
    }
    return preparedRules
  }
  getSiteName() {
    return "brassring"
  }
  async fetchFormAnswers(rules, fromAgent) {
    if (0 === rules.length) {
      let now = Date.now();
      this.timeTrace.requestStartTime = now,
        this.timeTrace.fillStartTime = now,
        this.answer = { education: [], workExperience: [], skills: [], regular: {}, fillDataList: [] };
      return
    }
    return await super.fetchFormAnswers(rules, fromAgent)
  }
  async fillRegularFields(rules) {
    let sortedRules = sortRulesByGeographicPriority(rules),
      operations = sortedRules.flatMap(rule => isDisabilitySignatureDateRule(rule)
        ? [
          async() => {
            await this.operationConfig[rule.type]?.(
              rule,
              { [rule.label]: _dayjsDefault.default().format("M/D/YYYY") }
            )
          }
        ]
        : (0, _answer.getRegularOperations)([rule], this.answer.regular, this.operationConfig));
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      await clearUnansweredOtherTextFields(sortedRules, this.answer.regular)
  }
  async checkCoverLetter() {
    this.ensureCoverLetterDetectionObserver(),
      this.postCoverLetterDetectionStatus()
  }
  postCoverLetterDetectionStatus() {
    if (!(0, _operations.hasCoverLetterUploadSlot)()) {
      (0, _dom.postCoverLetterStatus)("");
      return
    }
    (0, _dom.postCoverLetterStatus)((0, _operations.isCoverLetterRequired)() ? "required" : "optional")
  }
  registerCoverLetterProgress() {
    if (!(0, _operations.hasCoverLetterUploadSlot)()) return null;
    let isRequired = (0, _operations.isCoverLetterRequired)();
    return this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: isRequired, type: "file" }),
      isRequired
  }
  ensureCoverLetterDetectionObserver() {
    !this.coverLetterDetectionObserver
      && document.body
      && (this.coverLetterDetectionObserver = new MutationObserver(() => {
        this.coverLetterDetectionTimer && clearTimeout(this.coverLetterDetectionTimer),
          this.coverLetterDetectionTimer = setTimeout(() => {
            this.postCoverLetterDetectionStatus()
          }, 500)
      }),
        this.coverLetterDetectionObserver.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "class", "aria-hidden"]
        }))
  }
  async handleResumeUpload() {
    let uploadState = (0, _operations.getResumeUploadState)();
    if (!uploadState.hasSection)
      return {
        hasSection: false,
        newUpload: false,
        uploaded: false,
        parserDetected: false,
        parserReady: true
      };
    if (this.progressTracker.updateFieldRequiredStatus({ label: _operations.BRASSRING_RESUME_LABEL, required: true, type: "file" }),
      this.disableUploadResume)
      return this.progressTracker.updateMissedProgress(_operations.BRASSRING_RESUME_LABEL),
        {
          hasSection: true,
          newUpload: false,
          uploaded: false,
          parserDetected: false,
          parserReady: true
        };
    if (uploadState.uploaded)
      return this.progressTracker.updateFilledProgress(_operations.BRASSRING_RESUME_LABEL),
        {
          hasSection: true,
          newUpload: false,
          uploaded: true,
          parserDetected: false,
          parserReady: true
        };
    if (!uploadState.canUpload)
      return this.progressTracker.updateMissedProgress(_operations.BRASSRING_RESUME_LABEL),
        {
          hasSection: true,
          newUpload: false,
          uploaded: false,
          parserDetected: false,
          parserReady: true
        };
    let uploadResult = await (0, _operations.uploadResume)(
      this.resumeInfo,
      this.progressTracker.updateFieldRequiredStatus,
      this.progressTracker.updateFilledProgress
    );
    return uploadResult.uploaded || this.progressTracker.updateMissedProgress(_operations.BRASSRING_RESUME_LABEL),
      { hasSection: true, newUpload: uploadResult.uploaded, ...uploadResult }
  }
  async executeSiteSpecificSteps(rules) {
    let isCoverLetterRequired = this.registerCoverLetterProgress(),
      isCoverLetterMissed = null != isCoverLetterRequired
        && (this.coverLetter?.coverLetterId
          ? !await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
          : isCoverLetterRequired);
    isCoverLetterMissed && isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter"),
      await super.executeSiteSpecificSteps(rules)
  }
  async fillEducationAndEmployment() {
    await this.fillCompositeSection(
      "education",
      this.answer.education || [],
      _rules.getEducationRule,
      "Education"
    ),
      await this.fillCompositeSection(
        "experience",
        this.answer.workExperience || [],
        _rules.getExperienceRule,
        "Employment"
      )
  }
  async fillCompositeSection(sectionKind, records, getSectionRule, sectionLabel) {
    let recordCount = records.length;
    if (0 === recordCount) return;
    let sectionCount = await (0, _operations.ensureSectionCount)(sectionKind, recordCount),
      availableRuleCount = 0 === sectionCount ? this.countAvailableCompositeRules(getSectionRule, recordCount) : 0;
    if (0 === sectionCount && 0 === availableRuleCount) return;
    let fillCount = Math.min(records.length, sectionCount || availableRuleCount),
      usesInlineRows = 0 === sectionCount,
      recordIndexes = usesInlineRows
        ? Array.from({ length: fillCount }, (_item, index) => index)
        : Array.from({ length: fillCount }, (_item, index) => fillCount - 1 - index),
      resultReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education" === sectionKind ? "education" : "employment",
        this.progressTracker,
        sectionLabel
      ),
      hasRegisteredRequiredStatus = false,
      wasSkipped = false;
    try {
      for (let recordIndex of recordIndexes) {
        usesInlineRows || await (0, _operations.openSectionForEdit)(sectionKind, recordIndex);
        let sectionRule = getSectionRule(recordIndex);
        if (!sectionRule?.children?.length) continue;
        hasRegisteredRequiredStatus
          || (this.progressTracker.updateFieldRequiredStatus({
            label: sectionLabel,
            required: !!sectionRule.required,
            type: "education" === sectionKind ? "education" : "employment"
          }),
            hasRegisteredRequiredStatus = true);
        let resultCallbacks = {
            ...resultReporter.forRecord(recordIndex, [sectionRule]),
            onSkipped: () => {
              wasSkipped = true
            }
          },
          operations = "education" === sectionKind
            ? (0, _answer.getEducationOperations)(
              [sectionRule],
              [records[recordIndex]],
              this.operationConfig,
              undefined,
              resultCallbacks,
              { keepCurrentFieldOnExit: true }
            )
            : (0, _answer.getEmploymentOperations)(
              [sectionRule],
              [records[recordIndex]],
              this.operationConfig,
              undefined,
              resultCallbacks,
              { keepCurrentFieldOnExit: true }
            );
        for (let operation of operations) this.taskQueue.add(operation);
        if (await this.taskQueue.run(), wasSkipped) break;
        usesInlineRows
          || (await (0, _operations.saveSection)(sectionKind, recordIndex),
            resultReporter.clearRecordFocus(recordIndex))
      }
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
    if (wasSkipped) {
      this.progressTracker.updateMissedProgress(sectionLabel);
      return
    }
    this.progressTracker.updateFilledProgress(sectionLabel)
  }
  countAvailableCompositeRules(getSectionRule, maxCount) {
    let availableCount = 0;
    for (let i = 0; i < maxCount; i++) {
      let sectionRule = getSectionRule(i);
      if (!sectionRule?.children?.length) break;
      availableCount += 1
    }
    return availableCount
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  getSubmitTrackingScopeKey() {
    return buildSubmitTrackingScopeKey()
  }
  resolveDelegatedSubmitButton(target) {
    let button = target.closest("button, input[type='submit'], input[type='button'], a");
    return button && this.isTrackedNavigationButton(button) ? button : null
  }
  isTrackedNavigationButton(button) {
    if (!this.isVisibleNavigationButton(button)) return false;
    let buttonText = this.getNavigationButtonText(button),
      buttonId = button.id.toLowerCase(),
      ngClickHandler = (button.getAttribute("ng-click") || button.getAttribute("data-ng-click") || "").toLowerCase();
    return !("saveasdraft" === buttonId
        || buttonText.includes("save and finish later")
        || buttonText.includes("finish later")
        || buttonText.includes("draft"))
      && ("shownext" === buttonId
        || "showstart" === buttonId
        || ngClickHandler.includes("gonext")
        || ngClickHandler.includes("gostart")
        || ngClickHandler.includes("submit")
        || buttonText.includes("save and continue")
        || buttonText.includes("let's get started")
        || buttonText.includes("submit")
        || "next" === buttonText
        || "continue" === buttonText
        || "apply" === buttonText
        || "submit application" === buttonText)
  }
  isVisibleNavigationButton(button) {
    let computedStyle = window.getComputedStyle(button);
    return "none" !== computedStyle.display
      && "hidden" !== computedStyle.visibility
      && "true" !== button.getAttribute("aria-hidden")
      && !button.disabled
  }
  getNavigationButtonText(button) {
    return (button.textContent || button.value || button.getAttribute("aria-label") || "")
      .replace(
        /\s+/g,
        " "
      )
      .trim()
      .toLowerCase()
  }
  getSubmitButtonSelector() {
    return "//*[self::button or self::input or self::a][contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'submit') or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'submit') or contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'save and continue') or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'save and continue') or contains(translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), \"let's get started\") or contains(translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), \"let's get started\") or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'next' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'next' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'continue' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'continue' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'apply' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'apply' or translate(normalize-space(string(.)), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'submit application' or translate(normalize-space(@value), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'submit application']"
  }
  async getAutofillSnapshot() {
    return {
      ...await (0, _rules.getFormSnapshot)(),
      ...(0, _operations.getUploadSnapshotValues)()
    }
  }
  async getSubmitSnapshot() {
    return {
      ...await (0, _rules.getFormSnapshot)(),
      ...(0, _operations.getUploadSnapshotValues)()
    }
  }
  submitApplication() {
    (0, _operations.submitApplication)()
  }
  constructor(...args) {
    super(...args),
      this.currentRunCountryCommitted = false,
      this.formatAnswer = _answer2.formatAnswer
  }
}
