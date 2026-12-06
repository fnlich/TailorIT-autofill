var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Taleo", () => Taleo);
var _executor = require("~contents/crawler/utils/executor"),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _http = require("~enums/http"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer2 = require("./answer"),
  _countryPrefill = require("./country-prefill"),
  _operations = require("./operations"),
  _rules = require("./rules");
class Taleo extends _baseFiller.BaseFiller {
  async extractComboQuestionRules() {
    let rules = await this.extractFormRules(false);
    return console.info("[Taleo][Conditional] rescanned-fields", { ruleCount: rules.length }),
      rules
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, value) => {
          let isFilled = await (0, _operations.fillTaleoTextField)(rule.$input, value);
          if (!isFilled) throw new _filler.ValueError(`Failed to fill ${rule.label}`)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: async(rule, value) => {
          let isFilled = await (0, _operations.fillTaleoTextField)(rule.$input, value);
          if (!isFilled) throw new _filler.ValueError(`Failed to fill ${rule.label}`)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: async(rule, value) => {
          let isFilled = await (0, _operations.fillTaleoCheckboxField)(rule, value);
          if (!isFilled) throw new _filler.ValueError(`Failed to fill ${rule.label}`)
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: async(rule, value) => {
          let isFilled = await (0, _operations.fillTaleoSelectField)(rule.$input, value);
          if (!isFilled) throw new _filler.ValueError(`Failed to fill ${rule.label}`)
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DROPDOWN]: {
        handler: async(rule, value) => {
          let isFilled = await (0, _operations.fillTaleoDropdownField)(
            rule.$input,
            value,
            rule.label,
            this.answer?.country || this.answer?.regular?.Country
          );
          if (!isFilled) throw new _filler.ValueError(`Failed to fill ${rule.label}`)
        },
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "taleo"
  }
  async runPreFillForm() {
    if (this.typeIndex = (0, _rules.getTaleoTypeIndex)(),
      this.residenceCountry = null,
      this.countryPrefillFailed = false,
      !(0, _countryPrefill.getTaleoResidenceCountry)())
      return;
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      prefillResult = await (0, _countryPrefill.prefillTaleoResidenceCountry)(autofillInfo?.location?.country);
    ("ready" === prefillResult.status || "unchanged" === prefillResult.status)
      && prefillResult.countryId
      && prefillResult.selectedValue
      ? this.residenceCountry = {
        countryId: prefillResult.countryId,
        selectedValue: prefillResult.selectedValue
      }
      : ("state-timeout" === prefillResult.status || "selection-failed" === prefillResult.status)
        && (this.countryPrefillFailed = true)
  }
  async checkCoverLetter() {
    await (0, _observer.waitForCondition)(
      () => !!(0, _rules.getCwsV2CoverLetterTextarea)({ requireVisible: false }),
      { timeout: 4e3, interval: 100, observeTarget: document.body }
    ),
      (0, _dom.postCoverLetterStatus)((0, _rules.getCwsV2CoverLetterTextarea)({ requireVisible: false }) ? "optional" : "")
  }
  async extractFormRules(initializeSections = true) {
    let[rules] = await (0, _rules.extractRules)({ typeIndex: this.typeIndex, initializeSections: initializeSections });
    return this.lastRules = rules, rules
  }
  async doFillForm(fromAgent = false) {
    if (!this.disableUploadResume
      && this.resumeInfo
      && await (0, _operations.startTaleoSaveTimeResumeUpload)(this.resumeInfo))
      return this.progressTracker.clear(),
        this.progressTracker.generateFinalProgress();
    if (await this.initializeFillForm(), this.countryPrefillFailed)
      return (0, _track.sendHttpStatusMessage)(_http.HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT),
        _http.HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT;
    let rules = await this.extractAndPrepareFormRules();
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      0 === rules.length)
      return console.info(
        "[TaleoResumeUpload] resume-only-page",
        { disableUploadResume: this.disableUploadResume }
      ),
        await this.handleResumeUpload(),
        await this.finalizeFillForm();
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    await this.handleResumeUpload(),
      await this.fillRegularFields(rules),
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
  async fillRegularFields(rules) {
    let regularRules = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.SECTION
        && rule.type !== _enums.FIELD_TYPE.EDUCATION
        && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
        && rule.type !== _enums.FIELD_TYPE.COVER_LETTER),
      rulesToFill = regularRules.filter(rule => {
        if (rule.type === _enums.FIELD_TYPE.SELECT) {
          let answerValue = this.answer?.regular?.[rule.label],
            hasAnswer = (Array.isArray(answerValue) ? answerValue : [answerValue]).some(answerItem => null != answerItem && "" !== String(answerItem).trim()),
            selectInput = rule.$input,
            currentSelect = document.getElementById(selectInput.id),
            selectedOption = currentSelect?.options?.[currentSelect.selectedIndex];
          if (!hasAnswer
            && selectInput.id !== this.residenceCountry?.countryId
            && currentSelect?.tagName === "SELECT"
            && !currentSelect.disabled
            && currentSelect.value
            && "-1" !== currentSelect.value
            && selectedOption?.value === currentSelect.value
            && selectedOption.textContent?.trim()
            && !/^(?:please\s+)?select\b|^choose\b/i.test(selectedOption.textContent.trim()))
            return this.progressTracker.updateFilledProgress(rule.label), false
        }
        if (rule.type !== _enums.FIELD_TYPE.SELECT || !this.residenceCountry) return true;
        let countryInput = rule.$input;
        if (countryInput.id !== this.residenceCountry.countryId) return true;
        let currentCountrySelect = document.getElementById(countryInput.id);
        if (currentCountrySelect?.value !== this.residenceCountry.selectedValue)
          throw new _filler.ValueError("Taleo residence country changed after extraction");
        return this.progressTracker.updateFilledProgress(rule.label), false
      }),
      operations = (0, _answer.getRegularOperations)(rulesToFill, this.answer.regular, this.operationConfig);
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async fillEducationAndEmployment(rules) {
    let hasEducation = false, hasEmployment = false;
    for (let rule of rules)
      rule.type === _enums.FIELD_TYPE.EDUCATION && (hasEducation = true),
        rule.type === _enums.FIELD_TYPE.EMPLOYMENT && (hasEmployment = true);
    let educationOperations = hasEducation
          && await (0, _operations.fillTaleoHardCodeSection)(
            _operations.TALEO_HARDCODE_CONFIG.education,
            this.answer?.education || [],
            this.typeIndex,
            this.progressTracker
          )
        || [],
      employmentOperations = hasEmployment
          && await (0, _operations.fillTaleoHardCodeSection)(
            _operations.TALEO_HARDCODE_CONFIG.workExperience,
            this.answer?.workExperience || [],
            this.typeIndex,
            this.progressTracker
          )
        || [],
      hasEducationOperations = educationOperations.length > 0,
      hasEmploymentOperations = employmentOperations.length > 0;
    (hasEducationOperations || hasEmploymentOperations)
      && await (0, _executor.executeSequentially)(...educationOperations, ...employmentOperations),
      hasEducationOperations
        ? this.progressTracker.updateFilledProgress("Education")
        : hasEducation && this.progressTracker.updateMissedProgress("Education"),
      hasEmploymentOperations
        ? this.progressTracker.updateFilledProgress("Employment")
        : hasEmployment && this.progressTracker.updateMissedProgress("Employment")
  }
  async handleResumeUpload() {
    await (0, _operations.uploadTaleoFiles)({
      disableUploadResume: this.disableUploadResume,
      progressTracker: this.progressTracker,
      resumeInfo: this.resumeInfo
    })
  }
  async executeSiteSpecificSteps(rules) {
    await (0, _executor.delay)(1e3),
      await (0, _operations.clickSuggestInputSpan)(),
      await super.executeSiteSpecificSteps(rules)
  }
  async getAutofillSnapshot(_formRules) {
    let[extractedRules] = await (0, _rules.extractRules)({ typeIndex: this.typeIndex });
    this.lastRules = extractedRules;
    let snapshot = await (0, _rules.getFormSnapshot)(extractedRules),
      { education: educationSnapshot, employment: employmentSnapshot, ...regularSnapshot } = snapshot;
    return this.lastEducationSnapshot = Array.isArray(educationSnapshot) ? educationSnapshot : [],
      this.lastEmploymentSnapshot = Array.isArray(employmentSnapshot) ? employmentSnapshot : [],
      regularSnapshot
  }
  async getSubmitSnapshot() {
    let[extractedRules] = await (0, _rules.extractRules)({ typeIndex: this.typeIndex });
    this.lastRules = extractedRules;
    let snapshot = await (0, _rules.getFormSnapshot)(extractedRules),
      { education: educationSnapshot, employment: employmentSnapshot, ...regularSnapshot } = snapshot;
    return this.lastEducationSnapshot = Array.isArray(educationSnapshot) ? educationSnapshot : [],
      this.lastEmploymentSnapshot = Array.isArray(employmentSnapshot) ? employmentSnapshot : [],
      regularSnapshot
  }
  getAdditionalAutofillSnapshotData() {
    return {
      education: this.lastEducationSnapshot,
      employment: this.lastEmploymentSnapshot
    }
  }
  getAdditionalSubmitSnapshotData() {
    return {
      education: this.lastEducationSnapshot,
      employment: this.lastEmploymentSnapshot
    }
  }
  getSubmitButtonSelector() {
    return ".//button[@test-id='application-next-step'] | .//input[@value='Save and Continue'] | .//input[@value='Submit']"
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNode)(this.getSubmitButtonSelector());
    submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 3,
      this.comboQuestionQuietPeriodMs = 300,
      this.comboQuestionSettleMaxWaitMs = 2e3,
      this.typeIndex = 0,
      this.residenceCountry = null,
      this.countryPrefillFailed = false,
      this.lastRules = [],
      this.lastEducationSnapshot = [],
      this.lastEmploymentSnapshot = [],
      this.formatAnswer = answer => (0, _answer2.formatAnswer)(answer, this.typeIndex)
  }
}
