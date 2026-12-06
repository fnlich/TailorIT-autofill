var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Pinpointhq", () => Pinpointhq);
var _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _sectionResults = require("~contents/methods/section-results"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _addressSearch = require("./address-search"),
  _answer2 = require("./answer"),
  _country = require("./country"),
  _customMultiselect = require("./custom-multiselect"),
  _history = require("./history"),
  _navigation = require("./navigation"),
  _operations = require("./operations"),
  _phoneCountryCode = require("./phone-country-code"),
  _rules = require("./rules");
class Pinpointhq extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, answer) => {
          if ((0, _history.isPinpointHistoryControl)(rule.$input)) {
            let liveInput = (0, _history.getPinpointHistoryLiveInput)(rule),
              isFilled = await (0, _operations.fillInputTextField)(liveInput, answer);
            return isFilled && _history.getPinpointHistoryLiveInput(rule)?.value === answer
          }
          return (0, _addressSearch.isPinpointAddressLine1Rule)(rule) && (0, _addressSearch.hasPinpointFindAddress)()
            ? await (0, _addressSearch.fillPinpointAddressLine1Search)({
              rule: rule,
              value: answer,
              currentUrl: window.location.href,
              addressContext: (0, _addressSearch.getPinpointAddressSearchContext)(this.answer)
            })
            : await (0, _operations.fillInputTextField)(
              rule.$input,
              answer,
              (0, _operations.resolvePinpointPhoneCountryCode)(this.answer)
            )
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => rule.label === _phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL
          ? (0, _operations.fillPhoneCountryCode)(rule, answers)
          : (0, _operations.fillSelectField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: _customMultiselect.fillPinpointCustomMultiselect,
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => rule.$input?.name?.endsWith("[is_current_date_answer]")
          ? (0, _history.fillPinpointHistoryCurrent)(rule, answers)
          : (0, _operations.fillCheckboxField)(rule, answers),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: { handler: _history.fillPinpointHistoryDate, options: { expectArray: false } },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answers) => (0, _operations.fillRadioGroupField)(rule, answers),
        options: { expectArray: true }
      }
    }
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return console.info("[PinpointHQ][Country] pre-crawl-extract", {
      countryControlPresent: this.hasAddressCountryControl,
      countryCommitted: this.countryPrefillResult.committed,
      ruleCount: rules.length,
      addressFieldCount: rules.filter(rule => /^(country|street address|address line [12]|city|state(?: \/ province)?|zipcode|zip code|postcode)$/i.test(rule.label)).length
    }),
      rules
  }
  async runPreFillForm() {
    this.autofillHistorySnapshot = null,
      this.submitHistorySnapshot = null,
      this.countryReadinessError = null,
      this.countryPrefillResult = { country: null, countryCode: "", committed: false };
    let readiness = await (0, _country.waitForPinpointAddressCountryReadiness)();
    if (this.hasAddressCountryControl = "absent" !== readiness,
      "timeout" === readiness || "cancelled" === readiness) {
      this.countryReadinessError = "Country controls did not finish loading before address fields were read. Please retry Autofill.";
      return
    }
    if (!this.hasAddressCountryControl) {
      console.info("[PinpointHQ][Country] pre-crawl-skipped reason=missing-address-country-control");
      return
    }
    this.countryPrefillResult = await (0, _country.runPinpointCountryPrefill)({
      fetchAutofillInfo: () => (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
      fillCountry: _operations.prefillPinpointCountry
    }),
      console.info(`[PinpointHQ][Country] pre-crawl-result countryProvided=${!!this.countryPrefillResult.country} countryCode=${this.countryPrefillResult.countryCode || "none"} committed=${this.countryPrefillResult.committed}`)
  }
  getPreExtractionAbortReason() {
    return this.countryReadinessError
      ? this.countryReadinessError
      : !this.hasAddressCountryControl || this.countryPrefillResult.committed
        ? null
        : (console.info(`[PinpointHQ][Country] pre-crawl-blocked reason=country-not-committed countryProvided=${!!this.countryPrefillResult.country}`),
          "Country from Autofill Information could not be set before address fields were read.")
  }
  async fillRegularFields(rules) {
    let countryRule = rules.find(_country.isMainPinpointCountryRule);
    if (countryRule) {
      let countrySelect = countryRule.$input;
      countrySelect.value
        ? this.progressTracker.updateFilledProgress(countryRule.label)
        : this.progressTracker.updateMissedProgress(countryRule.label)
    }
    await super.fillRegularFields(rules.filter(rule => rule !== countryRule))
  }
  getSiteName() {
    return "pinpointhq"
  }
  async fillEducationAndEmployment(rules) {
    for (let sectionType of ["education", "employment"]) {
      let fieldType = "education" === sectionType ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT;
      if (!rules.some(rule => rule.type === fieldType)) continue;
      let sectionLabel = "education" === sectionType ? "Education" : "Employment",
        records = "education" === sectionType ? this.answer.education : this.answer.workExperience;
      if (!(0, _history.getPinpointHistoryRules)().some(rule => rule.type === fieldType)) continue;
      if (!records?.length) {
        this.progressTracker.updateMissedProgress(sectionLabel);
        continue
      }
      let sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
          sectionType,
          this.progressTracker,
          sectionLabel
        ),
        allFilled = true,
        wasSkipped = false;
      (0, _cancellation.updateCurrentField)(sectionLabel);
      try {
        for (let recordIndex = 0; recordIndex < records.length; recordIndex++) {
          (0, _cancellation.checkpoint)();
          let hasRow = await (0, _cancellation.withSkip)(() => (0, _history.ensurePinpointHistoryRows)(sectionType, recordIndex + 1));
          if (!hasRow) {
            allFilled = false;
            break
          }
          let sectionRules = (0, _history.getPinpointHistoryRules)().filter(rule => rule.type === fieldType),
            sectionRule = sectionRules[recordIndex];
          if (!sectionRule || !("children" in sectionRule)) {
            allFilled = false;
            break
          }
          let normalizedRecord = (0, _history.normalizePinpointHistoryRecord)(sectionRule, records[recordIndex]),
            recordFilled = true,
            operationConfig = {};
          for (let childRule of sectionRule.children) {
            let operationHandler = this.operationConfig[childRule.type];
            operationConfig[childRule.type] = async(rule, answer, shouldUpdateProgress) => {
              let fillResult = "function" == typeof operationHandler && await operationHandler(rule, answer, shouldUpdateProgress);
              return false === fillResult && (recordFilled = false), fillResult
            }
          }
          let callbacks = {
              ...sectionReporter.forRecord(recordIndex, [sectionRule]),
              onSkipped: () => {
                wasSkipped = true, recordFilled = false
              }
            },
            getOperations = "education" === sectionType ? _answer.getEducationOperations : _answer.getEmploymentOperations;
          for (let operation of getOperations(
            [sectionRule],
            [normalizedRecord],
            operationConfig,
            undefined,
            callbacks,
            { keepCurrentFieldOnExit: true }
          ))
            this.taskQueue.add(operation);
          if (await this.taskQueue.run(),
            (0, _cancellation.checkpoint)(),
            allFilled = allFilled && recordFilled,
            wasSkipped) break
        }
      } catch (error) {
        if (!(error instanceof _cancellation.SkippedError)) throw error;
        allFilled = false
      } finally {
        (0, _cancellation.updateCurrentField)(null)
      }
      (0, _cancellation.checkpoint)(),
        allFilled && !wasSkipped
          ? this.progressTracker.updateFilledProgress(sectionLabel)
          : this.progressTracker.updateMissedProgress(sectionLabel)
    }
  }
  async executeSiteSpecificSteps(rules) {
    await (0, _operations.agreementCheckboxField)(),
      this.disableUploadResume
        ? this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
      await this.taskQueue.run(),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitButtonSelector() {
    return _navigation.PINPOINT_SUBMIT_BUTTON_XPATH
  }
  async getAutofillSnapshot(_formRules) {
    return this.autofillHistorySnapshot = (0, _history.getPinpointHistorySnapshot)(),
      (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return this.submitHistorySnapshot = (0, _history.getPinpointHistorySnapshot)(),
      (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    return (0, _history.getPinpointHistoryRules)().length && this.autofillHistorySnapshot || {}
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _history.getPinpointHistoryRules)().length && this.submitHistorySnapshot || {}
  }
  submitApplication() {
    let submitButton = (0, _navigation.getPinpointSubmitButton)();
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 3,
      this.comboQuestionQuietPeriodMs = 300,
      this.comboQuestionSettleMaxWaitMs = 2e3,
      this.countryPrefillResult = { country: null, countryCode: "", committed: false },
      this.hasAddressCountryControl = false,
      this.countryReadinessError = null,
      this.autofillHistorySnapshot = null,
      this.submitHistorySnapshot = null,
      this.formatAnswer = _answer2.formatAnswer
  }
}
