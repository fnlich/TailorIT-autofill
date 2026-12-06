var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AdpWorkforceNow", () => AdpWorkforceNow);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _http = require("~enums/http"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel"),
  _vsidRace = require("../adp-shared/vsid-race"),
  _address = require("./address"),
  _answer2 = require("./answer"),
  _applicationEntry = require("./application-entry"),
  _checkbox = require("./checkbox"),
  _dateAnswer = require("./date-answer"),
  _fieldValidation = require("./field-validation"),
  _jobCountry = require("./job-country"),
  _numberAnswer = require("./number-answer"),
  _nativeAddress = require("./native-address"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _rulesContract = require("./rules-contract"),
  _salary = require("./salary"),
  _salaryControls = require("./salary-controls");
function normalizeRuleLabel(rule) {
  return String(rule.label || "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isAnswerMissingForLabel(label, answers) {
  if (!label.trim() || !answers || "object" != typeof answers || Array.isArray(answers)) return false;
  let getSymbolSignature = text => (text.normalize("NFKC").match(/[+#$\u20ac\u00a3\u00a5%]/g) || []).join(""),
    matchingKeys = Object.prototype.hasOwnProperty.call(answers, label)
      ? [label]
      : Object.keys(answers)
        .filter(answerKey => (0, _answer.isMatched)(label, answerKey) && getSymbolSignature(label) === getSymbolSignature(answerKey));
  if (matchingKeys.length > 1) return false;
  if (0 === matchingKeys.length) return true;
  let answerValue = answers[matchingKeys[0]];
  return null == answerValue
    || "string" == typeof answerValue && !answerValue.trim()
    || Array.isArray(answerValue) && answerValue.every(item => "string" == typeof item && !item.trim())
}
function isCountryRule(rule) {
  return "country" === normalizeRuleLabel(rule)
}
function isStateRule(rule) {
  return /(^|[\s/])(state|province|territory)($|[\s/])/.test(normalizeRuleLabel(rule))
}
function isNativeAddressLineRule(rule) {
  let input = rule.$input;
  return "address line 1" === normalizeRuleLabel(rule)
    && input instanceof HTMLInputElement
    && (input.classList.contains("pac-target-input") || "Enter a location" === input.placeholder)
}
function firstAnswerText(answerValue) {
  return Array.isArray(answerValue)
    ? answerValue.map(firstAnswerText).find(Boolean) ?? ""
    : "string" == typeof answerValue ? answerValue.trim() : "number" == typeof answerValue ? String(answerValue) : ""
}
function summarizeRegularAnswers(rules, regularAnswers) {
  return rules.map(rule => {
    let normalizedLabel = normalizeRuleLabel(rule),
      answerEntry = Object.entries(regularAnswers)
        .find(([answerLabel]) => normalizeRuleLabel({ label: answerLabel }) === normalizedLabel),
      answerText = firstAnswerText(answerEntry?.[1]);
    return {
      label: rule.label,
      type: rule.type,
      present: !!answerText,
      valueLength: answerText.length,
      answerLabelMatch: answerEntry ? answerEntry[0] === rule.label ? "exact" : "normalized" : "missing"
    }
  })
}
function moveCountryRulesBeforeState(rules) {
  let countryIndex = rules.findIndex(isCountryRule),
    stateIndex = rules.findIndex(isStateRule);
  if (countryIndex < 0 || stateIndex < 0 || countryIndex < stateIndex) return rules;
  let countryRules = rules.filter(isCountryRule),
    otherRules = rules.filter(rule => !isCountryRule(rule)),
    stateInsertIndex = otherRules.findIndex(isStateRule);
  return [...otherRules.slice(0, stateInsertIndex), ...countryRules, ...otherRules.slice(stateInsertIndex)]
}
class AdpWorkforceNow extends _baseFiller.BaseFiller {
  buildOperationConfig() {
    let operationConfig = super.buildOperationConfig(),
      baseRadioOperation = operationConfig[_enums.FIELD_TYPE.RADIOGROUP],
      existingSelectionOperation = this.createOperationHandler(
        async rule => (0, _operations.hasCommittedAdpRadioSelection)(rule),
        { expectArray: true }
      );
    return operationConfig[_enums.FIELD_TYPE.RADIOGROUP] = async(radioRule, answers, shouldUpdateProgress) => {
      let isFilled = isAnswerMissingForLabel(radioRule.label, answers)
          ? await existingSelectionOperation(
            radioRule,
            { [radioRule.label]: ["existing selection"] },
            shouldUpdateProgress
          )
          : await baseRadioOperation?.(radioRule, answers, shouldUpdateProgress),
        radioParent = radioRule.$radioParent;
      return radioParent && false !== shouldUpdateProgress && this.radioOperationResults.set(radioParent, true === isFilled),
        isFilled
    },
      operationConfig
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, answer) => {
          if ((0, _answer2.isAdpWorkforceNowPhoneNumberLabel)(rule.label))
            return (0, _operations.fillAdpWorkforceNowPhoneInput)(rule.$input, answer, rule.label);
          let isDateInput = (0, _dateAnswer.isAdpDateInput)(rule.$input),
            normalizedAnswer = isDateInput ? (0, _dateAnswer.normalizeAdpDateAnswer)(answer) : answer;
          if (null === normalizedAnswer) return false;
          let isFilled = await (0, _operations.fillAdpWorkforceNowTextInput)(
            rule.$input,
            normalizedAnswer,
            rule.label,
            { beforeWrite: this.addressFallbackGuards.get(rule) }
          );
          return isFilled && (!isDateInput || (0, _fieldValidation.isAdpInputAccepted)(rule.$input))
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: async(rule, answer) => {
          let normalizedNumber = (0, _numberAnswer.normalizeAdpNumberAnswer)(answer, rule.label);
          if (null === normalizedNumber) return false;
          let questionContainer = rule.$input.closest(".qMainDiv, .additional-question"),
            isFilled = await (0, _operations.fillAdpWorkforceNowTextInput)(rule.$input, normalizedNumber, rule.label, {
              matchesCommittedValue: _operations.isAdpNumericValueCommitted,
              beforeWrite: this.addressFallbackGuards.get(rule)
            }),
            isAccepted = isFilled && (0, _numberAnswer.isAdpNumberInputAccepted)(rule.$input);
          if (questionContainer && rule.$input.id) {
            let currentInput = (0, _operations.getCurrentAdpWorkforceNowTextInput)(rule.$input),
              containerWrites = this.salaryAmountWrites.get(questionContainer) ?? new Map;
            containerWrites.set(rule.$input.id, {
              expected: normalizedNumber,
              accepted: isAccepted,
              verifiedInvalidInput: isAccepted
                && currentInput instanceof HTMLInputElement
                && currentInput.closest(".qMainDiv, .additional-question") === questionContainer
                && "true" === currentInput.getAttribute("aria-invalid")
                ? currentInput
                : undefined
            }),
              this.salaryAmountWrites.set(questionContainer, containerWrites)
          }
          return isAccepted
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _checkbox.fillAdpWorkforceNowCheckbox)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _answer2.isAdpWorkforceNowPhoneCountryCodeLabel)(rule.label)
          ? (0, _operations.fillAdpWorkforceNowPhoneCountryCode)(rule.$input, answer, rule.label)
          : (0, _operations.fillCustomSelectField)(
            rule?.$input,
            answer,
            (0, _rulesContract.getMdfLabelSelector)(),
            this.addressFallbackGuards.get(rule)
          ),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => (0, _operations.fillRadioGroupField)(rule, answer),
        options: { expectArray: true }
      }
    }
  }
  async checkCoverLetter() {
    this.coverLetterAdvanceObserverBound
      || ((0, _operations.bindCoverLetterAdvanceRecheckObserver)(() => void this.checkCoverLetter()),
        this.coverLetterAdvanceObserverBound = true);
    let checkVersion = ++this.coverLetterCheckVersion,
      hasSeenAdvanceButton = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (checkVersion !== this.coverLetterCheckVersion) return;
      let advanceButton = (0, _operations.getAdpWorkforceNowAdvanceButton)();
      if (advanceButton && (hasSeenAdvanceButton = true),
        hasSeenAdvanceButton) {
        let coverLetterStatus = (0, _operations.getCoverLetterFieldStatus)();
        if ("required" === coverLetterStatus) {
          checkVersion === this.coverLetterCheckVersion && (0, _dom.postCoverLetterStatus)(coverLetterStatus);
          return
        }
      }
      await (0, _delay.delay)(hasSeenAdvanceButton ? 200 : 250)
    }
    checkVersion === this.coverLetterCheckVersion && (0, _dom.postCoverLetterStatus)("")
  }
  async runPreFillForm() {
    this.currentJobCountry = null,
      await (0, _operations.preclickAddButtons)();
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    (0, _cancellation.checkpoint)(),
      this.currentRunCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      this.currentRunCountryCommitted = await (0, _operations.prefillCountry)(this.currentRunCountry),
      (0, _cancellation.checkpoint)(),
      console.info(
        "[AdpWorkforceNowCountryDebug] prefill-result",
        JSON.stringify({
          hasCountry: !!this.currentRunCountry,
          committed: this.currentRunCountryCommitted
        })
      ),
      await (0, _operations.preselectDesiredSalaryControls)()
  }
  async extractFormRules() {
    let rules = await (0, _rules.getRules)((0, _rulesContract.getMdfLabelSelector)());
    return rules.some(_jobCountry.needsAdpJobCountry)
      ? (this.currentJobCountry ??= (0, _jobCountry.loadAdpJobCountry)(window.location.href),
        (0, _jobCountry.addAdpJobCountryContext)(rules, await this.currentJobCountry))
      : rules
  }
  async extractComboQuestionRules() {
    let{ readyRules: readyRules } = (0, _rules.partitionAdpWorkforceNowVsidRaceRules)(await this.extractFormRules());
    return this.getAnswerRules(readyRules)
  }
  async filterNewComboQuestionRules(newRules) {
    newRules = this.skipAmbiguousCountyRules(newRules);
    let addressRun = this.addressRun;
    if (!addressRun) return newRules;
    let addressRules = newRules.filter(rule => this.ownsAddressRule(rule, addressRun));
    if (!addressRules.length) return newRules;
    for (let addressRule of addressRules)
      this.progressTracker.updateFieldRequiredStatus(addressRule);
    return await this.fillRegularFields(
      this.reconcileAddressRules(addressRules, addressRun),
      this.addressFallbackRecords
    ),
      newRules.filter(newRule => !addressRules.includes(newRule))
  }
  getSiteName() {
    return "adp-workforcenow"
  }
  async handleResumeUpload() {
    await this.uploadCurrentFileSlots()
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)((0, _rulesContract.getMdfLabelSelector)())
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)((0, _rulesContract.getMdfLabelSelector)())
  }
  getSubmitButtonSelector() {
    return './/button[@id="ja_sv_cw_next_footer_btn" and normalize-space(.)="Submit"] | .//button[@type="submit" or contains(@class, "submit") or contains(normalize-space(.), "Submit")]'
  }
  async executeSiteSpecificSteps(rules) {
    this.bindNextSnapshotHandler(),
      await super.executeSiteSpecificSteps(rules)
  }
  async doFillForm(fromAgent = false) {
    if (this.addressRun = null,
      this.ambiguousAddressOwners = [],
      this.addressFallbackRecords.clear(),
      this.addressFallbackGuards = new WeakMap,
      !await (0, _applicationEntry.enterAdpWorkforceNowApplication)())
      return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
        _http.CUSTOM_ERROR_CODES.NO_ELEMENTS;
    this.radioOperationResults = new WeakMap,
      this.salaryAmountWrites = new WeakMap,
      await this.initializeFillForm();
    let preparedRules = moveCountryRulesBeforeState(await this.extractAndPrepareFormRules());
    (0, _cancellation.checkpoint)();
    let{ readyRules: readyRules, deferredRaceRules: deferredRaceRules } = (0, _rules.partitionAdpWorkforceNowVsidRaceRules)(preparedRules),
      hasVsidRaceDependency = (0, _rules.hasAdpWorkforceNowVsidRaceDependency)(),
      answerRules = this.getAnswerRules(readyRules);
    if (this.logPhoneRules(answerRules),
      this.progressTracker.setFieldsRequiredStatus(readyRules),
      this.taskQueue.add(_operations.fillDisabilityStatusIfPresent),
      await this.taskQueue.run(),
      await this.handleResumeUpload(),
      answerRules.length > 0) {
      let answerError = await this.fetchFormAnswers(answerRules, fromAgent);
      if ((0, _cancellation.checkpoint)(), "string" == typeof answerError) return answerError;
      this.logPhoneAnswerResult(),
        this.logRegularAnswerSummary(answerRules)
    } else
      this.answer = (0, _answer2.formatAnswer)({ regular: {}, education: [], workExperience: [], skills: [] });
    let hasFilledCountry = await this.fillCountryFields(readyRules),
      refreshedAnswerRules = hasFilledCountry
        ? this.getAnswerRules((0, _rules.partitionAdpWorkforceNowVsidRaceRules)(moveCountryRulesBeforeState(await this.extractAndPrepareFormRules())).readyRules)
        : answerRules,
      activeAnswerRules = hasFilledCountry ? refreshedAnswerRules : answerRules;
    hasFilledCountry
      && console.info(
        "[AdpWorkforceNowDebug] rules-refreshed-after-country",
        JSON.stringify({
          originalRuleCount: answerRules.length,
          refreshedRuleCount: activeAnswerRules.length
        })
      );
    let addressPreparedRules = await this.prepareAddressRules(activeAnswerRules);
    (0, _cancellation.checkpoint)(),
      await this.fillRegularFields(addressPreparedRules, this.addressFallbackRecords),
      (0, _salary.reconcileAdpSalaryProgress)(
        activeAnswerRules,
        this.progressTracker,
        this.readSalaryAmountWrite
      ),
      await this.fillDeferredAdpWorkforceNowVsidRace(
        deferredRaceRules,
        hasVsidRaceDependency,
        fromAgent
      ),
      await this.fillCoverLetterFields();
    let finalRules = await this.runComboQuestionAutofillIfNeeded(readyRules, fromAgent);
    if ("string" == typeof finalRules) return finalRules;
    await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(finalRules),
      (0, _salary.reconcileAdpSalaryProgress)(
        finalRules,
        this.progressTracker,
        this.readSalaryAmountWrite
      );
    let personalCheckboxRules = finalRules.filter(finalRule => undefined !== (0, _checkbox.getAdpPersonalCheckboxState)(finalRule)),
      selfAttestationRules = readyRules.filter(_rules.isAdpWorkforceNowSelfAttestationRule);
    for (let attestationRule of selfAttestationRules) {
      let hasCommittedValue = attestationRule.type === _enums.FIELD_TYPE.CHECKBOX
        ? attestationRule.$checkboxs?.[0]?.checked
        : attestationRule.$input?.value.trim();
      hasCommittedValue
        ? this.progressTracker.updateFilledProgress(attestationRule.label)
        : this.progressTracker.updateMissedProgress(attestationRule.label)
    }
    for (let checkboxRule of personalCheckboxRules)
      (0, _checkbox.getAdpPersonalCheckboxState)(checkboxRule)
        && this.progressTracker.updateFilledProgress(checkboxRule.label);
    await this.fillCoverLetterFields(),
      this.watchManualFieldProgress(
        [...personalCheckboxRules, ...selfAttestationRules],
        { hasCommittedCheckboxValue: _checkbox.getAdpPersonalCheckboxState }
      );
    let radioRulesByLabel = new Map;
    for (let rule of finalRules) {
      if (rule.type !== _enums.FIELD_TYPE.RADIOGROUP) continue;
      let radioRule = rule,
        normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(radioRule.label);
      if (!normalizedLabel || !radioRule.$radioParent) continue;
      let sameLabelRules = radioRulesByLabel.get(normalizedLabel) ?? [];
      sameLabelRules.some(existingRule => existingRule.$radioParent === radioRule.$radioParent)
        || sameLabelRules.push(radioRule),
        radioRulesByLabel.set(normalizedLabel, sameLabelRules)
    }
    for (let radioGroupRules of radioRulesByLabel.values())
      radioGroupRules.length > 1
        && radioGroupRules.some(groupRule => {
          let operationResult = this.radioOperationResults.get(groupRule.$radioParent);
          return false === operationResult
            || undefined === operationResult && !(0, _operations.hasCommittedAdpRadioSelection)(groupRule)
        })
        && this.progressTracker.updateMissedProgress(radioGroupRules[0].label);
    for (let salaryCompletion of (0, _salaryControls.getAdpDesiredSalaryCompletion)(this.readSalaryAmountWrite))
      salaryCompletion.complete || this.progressTracker.updateMissedProgress(salaryCompletion.label);
    return this.finalizeFillForm()
  }
  submitApplication() {
    let advanceButton = (0, _operations.getAdpWorkforceNowAdvanceButton)();
    if (!advanceButton?.isConnected) return;
    let buttonText = advanceButton.innerText?.trim() ?? "",
      buttonType = advanceButton.getAttribute("type")?.toLowerCase() ?? "";
    ("Submit" === buttonText || "submit" === buttonType) && advanceButton.click()
  }
  async uploadCurrentFileSlots() {
    let resumeUploadDom = (0, _operations.getResumeUploadDom)();
    if (resumeUploadDom.container
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateMissedProgress("Resume/CV"),
        this.disableUploadResume
          ? this.progressTracker.updateMissedProgress("Resume/CV")
          : this.taskQueue.add(async() => {
            let isResumeUploaded = await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            isResumeUploaded || this.progressTracker.updateMissedProgress("Resume/CV")
          })),
      (0, _operations.hasCoverLetterUploadSlot)()) {
      let isCoverLetterRequired = "required" === (0, _operations.getCoverLetterFieldStatus)();
      this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: isCoverLetterRequired, type: "file" });
      let coverLetterPayload = this.getCoverLetterFilePayload();
      coverLetterPayload
        ? this.taskQueue.add(async() => {
          let isCoverLetterUploaded = await (0, _operations.uploadCoverLetter)(
            coverLetterPayload,
            fieldStatus => this.progressTracker.updateFieldRequiredStatus({ ...fieldStatus, required: isCoverLetterRequired }),
            this.progressTracker.updateFilledProgress
          );
          isCoverLetterUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
        })
        : isCoverLetterRequired && this.progressTracker.updateMissedProgress("Cover Letter")
    }
    await this.taskQueue.run()
  }
  getCoverLetterFilePayload() {
    return this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
      ? {
        coverLetterId: this.coverLetter.coverLetterId,
        coverLetterName: this.coverLetter.coverLetterName,
        markdown: this.coverLetter.markdown,
        useLegacyDownload: this.coverLetter.useLegacyDownload
      }
      : null
  }
  async fillCountryFields(rules) {
    let countryRules = rules.filter(rule => {
        let input = rule.$input;
        return isCountryRule(rule) && input instanceof HTMLElement
      }),
      hasFilledCountry = false;
    for (let countryRule of countryRules) {
      let countryInput = countryRule.$input;
      this.taskQueue.add(async() => {
        if (this.currentRunCountryCommitted) {
          this.progressTracker.updateFilledProgress(countryRule.label),
            console.info(
              "[AdpWorkforceNowCountryDebug] progress",
              JSON.stringify({ label: countryRule.label, outcome: "prefill-committed" })
            );
          return
        }
        let isCommitted = await (0, _operations.fillCountry)(countryInput, this.currentRunCountry);
        console.info(
          "[AdpWorkforceNowCountryDebug] progress",
          JSON.stringify({
            label: countryRule.label,
            hasCountry: !!this.currentRunCountry,
            outcome: isCommitted ? "filled-after-prefill" : "not-committed"
          })
        ),
          isCommitted
            ? (hasFilledCountry = true,
              this.progressTracker.updateFilledProgress(countryRule.label))
            : this.progressTracker.updateMissedProgress(countryRule.label)
      })
    }
    return countryRules.length > 0 && await this.taskQueue.run(),
      hasFilledCountry
  }
  getAnswerRules(rules) {
    return rules.filter(rule => !isCountryRule(rule)
      && !(0, _rules.isAdpWorkforceNowManualPersonalCheckboxRule)(rule)
      && !(0, _rules.isAdpWorkforceNowSelfAttestationRule)(rule))
  }
  async fillDeferredAdpWorkforceNowVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent) {
    await (0, _vsidRace.fillDeferredAdpVsidRace)({
      logPrefix: "[AdpWorkforceNow]",
      deferredRaceRules: deferredRaceRules,
      hasVsidRaceDependency: hasVsidRaceDependency,
      isRaceRequiredAfterEthnicity: _rules.isAdpWorkforceNowVsidRaceRequiredAfterEthnicity,
      getEnabledRaceRule: _rules.getEnabledAdpWorkforceNowVsidRaceRule,
      markRequired: rule => this.progressTracker.updateFieldRequiredStatus(rule),
      markMissed: label => this.progressTracker.updateMissedProgress(label),
      requestRaceAnswer: raceRule => this.requestFormAnswers([raceRule], fromAgent, { updateTimeTrace: false }),
      mergeRaceAnswer: raceAnswer => {
        this.answer.regular = { ...this.answer.regular, ...raceAnswer.regular },
          this.answer.fillDataList = [...this.answer.fillDataList || [], ...raceAnswer.fillDataList || []]
      },
      getOperation: operationRule => this.operationConfig[operationRule.type],
      getRegularAnswers: () => this.answer.regular
    })
  }
  logRegularAnswerSummary(rules) {
    let fieldSummaries = summarizeRegularAnswers(rules, this.answer?.regular ?? {});
    console.info(
      "[AdpWorkforceNowDebug] answer-summary",
      JSON.stringify({
        totalFields: fieldSummaries.length,
        answeredFields: fieldSummaries.filter(field => field.present).length,
        fields: fieldSummaries
      })
    )
  }
  async prepareAddressRules(rules) {
    let addressLineRules = rules.filter(isNativeAddressLineRule);
    if (!addressLineRules.length || !(addressLineRules[0].$input instanceof HTMLInputElement)) return rules;
    let streetRule = addressLineRules[0],
      streetInput = streetRule.$input,
      owner = streetInput.closest(".personal-step-container");
    if (!owner) return rules;
    if (addressLineRules.length > 1)
      return this.ambiguousAddressOwners = addressLineRules.flatMap(addressLineRule => {
        let addressLineInput = addressLineRule.$input;
        if (!(addressLineInput instanceof HTMLElement)) return [];
        let ownerContainer = addressLineInput.closest(".personal-step-container");
        return ownerContainer
          ? [{
            owner: ownerContainer,
            ownerParent: ownerContainer.parentElement,
            streetId: addressLineInput.id
          }]
          : []
      }),
        this.skipAmbiguousCountyRules(rules);
    let dependentRules = rules.filter(rule => rule.$input instanceof HTMLElement
        && rule.$input.closest(".personal-step-container") === owner
        && (0, _address.isAdpAddressDependentLabel)(rule.label)),
      countyRule = dependentRules.find(dependentRule => "county" === normalizeRuleLabel(dependentRule)),
      previousCounty = countyRule?.$input instanceof HTMLElement ? (0, _nativeAddress.adpAddressFieldValue)(countyRule.$input) : "",
      addressTarget = (0, _address.getAdpAddressTarget)(this.answer);
    addressTarget && !addressTarget.country && (addressTarget.country = this.currentRunCountry);
    let addressRun = {
      owner: owner,
      ownerParent: owner.parentElement,
      street: streetInput,
      streetId: streetInput.id,
      country: (0, _nativeAddress.adpAddressCountryValue)(owner),
      target: addressTarget,
      outcome: "unconfirmed",
      previousCounty: previousCounty
    };
    this.addressRun = addressRun,
      (0, _cancellation.updateCurrentField)(streetRule.label);
    try {
      addressRun.outcome = addressTarget
        ? await (0, _cancellation.withSkip)(() => (0, _nativeAddress.selectAdpNativeAddress)(streetInput, addressTarget, dependentRules, owner))
        : "unavailable"
    } catch (error) {
      if (!(error instanceof _cancellation.SkippedError)) throw error
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
    console.info(
      "[AdpWorkforceNowAddressDebug] native-selection",
      JSON.stringify({ outcome: addressRun.outcome })
    );
    let ownedRules = new Set([streetRule, ...dependentRules]);
    return this.reconcileAddressRules(rules, addressRun, ownedRules)
  }
  skipAmbiguousCountyRules(rules) {
    return this.ambiguousAddressOwners.length
      ? rules.filter(rule => !("county" === normalizeRuleLabel(rule)
          && this.ambiguousAddressOwners.some(addressOwner => this.inAddressOwner(rule, addressOwner)))
        || (this.progressTracker.updateMissedProgress(rule.label), false))
      : rules
  }
  inAddressOwner(rule, addressOwner) {
    if (!(rule.$input instanceof HTMLElement)) return false;
    let ruleContainer = rule.$input.closest(".personal-step-container"),
      { owner: owner, ownerParent: ownerParent, streetId: streetId } = addressOwner,
      currentOwner = (0, _nativeAddress.currentAdpAddressOwner)(owner, ownerParent, streetId);
    return currentOwner
      ? ruleContainer === currentOwner
      : !!ruleContainer && !!ownerParent && ruleContainer.parentElement === ownerParent
  }
  ownsAddressRule(rule, addressRun) {
    let normalizedLabel = normalizeRuleLabel(rule);
    return this.inAddressOwner(rule, addressRun)
      && ("county" === normalizedLabel
        || "unavailable" !== addressRun.outcome
          && ("address line 1" === normalizedLabel || (0, _address.isAdpAddressDependentLabel)(rule.label)))
  }
  reconcileAddressRules(rules, addressRun, ownedRules) {
    let{ outcome: outcome, target: target, previousCounty: previousCounty } = addressRun,
      currentOwner = (0, _nativeAddress.currentAdpAddressOwner)(
        addressRun.owner,
        addressRun.ownerParent,
        addressRun.streetId
      );
    return rules.flatMap(rule => {
      let normalizedLabel = normalizeRuleLabel(rule);
      if (!ownedRules?.has(rule) && !this.ownsAddressRule(rule, addressRun)
        || "unavailable" === outcome && "county" !== normalizedLabel
        || !(rule.$input instanceof HTMLElement))
        return [rule];
      let currentControl = currentOwner && (0, _nativeAddress.currentAdpAddressControl)(rule.$input, currentOwner),
        currentValue = currentControl ? (0, _nativeAddress.adpAddressFieldValue)(currentControl) : "",
        isCounty = "county" === normalizedLabel;
      if (target && "committed" === outcome) {
        if (currentValue) {
          let isValueMatched = isCounty
            ? currentValue.toLowerCase() !== previousCounty.toLowerCase()
            : (0, _address.matchesAdpAddressTargetValue)(rule.label, currentValue, target);
          return currentControl && isValueMatched && (0, _nativeAddress.isAdpAddressFieldAccepted)(currentControl)
            ? this.progressTracker.updateFilledProgress(rule.label)
            : this.progressTracker.updateMissedProgress(rule.label),
            []
        }
        let targetValue = (0, _address.getAdpAddressTargetValue)(rule.label, target);
        if ("address line 1" !== normalizedLabel && currentControl && targetValue) {
          let fallbackRule = { ...rule, $input: currentControl };
          return this.addressFallbackRecords.set(fallbackRule, { [rule.label]: targetValue }),
            this.addressFallbackGuards.set(fallbackRule, controlToWrite => {
              let liveOwner = (0, _nativeAddress.currentAdpAddressOwner)(
                  addressRun.owner,
                  addressRun.ownerParent,
                  addressRun.streetId
                ),
                streetControl = liveOwner && (0, _nativeAddress.currentAdpAddressControl)(addressRun.street, liveOwner),
                countryValue = liveOwner ? (0, _nativeAddress.adpAddressCountryValue)(liveOwner) : "";
              return !!(liveOwner
                && (0, _nativeAddress.currentAdpAddressControl)(currentControl, liveOwner) === controlToWrite
                && !(0, _nativeAddress.adpAddressFieldValue)(controlToWrite)
                && streetControl instanceof HTMLInputElement
                && countryValue === addressRun.country
                && (0, _address.isAdpAddressCountryCompatible)(countryValue, target.country)
                && (0, _nativeAddress.isAdpAddressFieldAccepted)(streetControl)
                && (0, _address.matchesAdpAddressTargetValue)("Address Line 1", streetControl.value, target))
            }),
            [fallbackRule]
        }
      }
      return this.progressTracker.updateMissedProgress(rule.label), []
    })
  }
  logPhoneRules(rules) {
    let phoneRules = rules.filter(rule => (0, _answer2.isAdpWorkforceNowPhoneNumberLabel)(rule.label)
        || (0, _answer2.isAdpWorkforceNowPhoneCountryCodeLabel)(rule.label))
      .map(phoneRule => ({
        label: phoneRule.label,
        type: phoneRule.type,
        hasDescription: !!phoneRule.description,
        optionCount: Array.isArray(phoneRule.options) ? phoneRule.options.length : 0
      }));
    console.info("[AdpWorkforceNowPhoneDebug] rules", JSON.stringify({ phoneRules: phoneRules }))
  }
  logPhoneAnswerResult() {
    let regularAnswers = this.answer?.regular || {},
      phoneLabels = [
        "Mobile Number",
        "Home Phone Number",
        (0, _answer2.getAdpWorkforceNowPhoneCountryCodeLabel)("Mobile Number"),
        (0, _answer2.getAdpWorkforceNowPhoneCountryCodeLabel)("Home Phone Number")
      ].filter(label => !!label),
      fields = phoneLabels.map(phoneLabel => {
        let answerValue = regularAnswers[phoneLabel],
          answerText = Array.isArray(answerValue)
            ? String(answerValue.find(item => String(item ?? "").trim()) ?? "").trim()
            : String(answerValue ?? "").trim();
        return {
          label: phoneLabel,
          present: !!answerText,
          valueLength: answerText.length,
          digitsLength: answerText.replace(/\D/g, "").length,
          prefixOnly: /^\+\d{1,4}$/.test(answerText)
        }
      });
    console.info("[AdpWorkforceNowPhoneDebug] answer", JSON.stringify({ fields: fields }))
  }
  bindNextSnapshotHandler() {
    let nextButton = document.getElementById("ja_sv_cw_next_footer_btn");
    if (!nextButton?.isConnected) return;
    let buttonText = nextButton.innerText?.trim() ?? "";
    "Submit" !== buttonText
      && (this.continueButtonHandler && nextButton.removeEventListener("click", this.continueButtonHandler),
        this.continueButtonHandler = (0, _rules.createNextSnapshotHandler)(
          (0, _rulesContract.getMdfLabelSelector)(),
          (0, _autofillFieldReporting.snapshotAutofillReportingFields)(this.progressTracker.fieldStatus.fieldRequiredStatus)
        ),
        nextButton.addEventListener("click", this.continueButtonHandler))
  }
  constructor(...args) {
    super(...args),
      this.radioOperationResults = new WeakMap,
      this.salaryAmountWrites = new WeakMap,
      this.readSalaryAmountWrite = amountInput => {
        let questionContainer = amountInput.closest(".qMainDiv, .additional-question"),
          amountWrite = questionContainer && this.salaryAmountWrites.get(questionContainer)?.get(amountInput.id);
        if (amountWrite)
          return amountWrite.accepted
            && (amountWrite.verifiedInvalidInput === amountInput || "true" !== amountInput.getAttribute("aria-invalid"))
            && (0, _operations.isAdpNumericValueCommitted)(amountInput.value, amountWrite.expected)
            && (0, _numberAnswer.isAdpNumberInputAccepted)(amountInput)
      },
      this.formatAnswer = _answer2.formatAnswer,
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 3,
      this.comboQuestionQuietPeriodMs = 300,
      this.comboQuestionSettleMaxWaitMs = 2e3,
      this.continueButtonHandler = null,
      this.coverLetterCheckVersion = 0,
      this.coverLetterAdvanceObserverBound = false,
      this.currentRunCountry = "",
      this.currentRunCountryCommitted = false,
      this.addressRun = null,
      this.ambiguousAddressOwners = [],
      this.addressFallbackRecords = new Map,
      this.addressFallbackGuards = new WeakMap,
      this.currentJobCountry = null
  }
}
