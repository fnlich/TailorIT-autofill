var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Paylocity", () => Paylocity);
var _filler = require("~contents/shared/filler"),
  _cancellation = require("~contents/methods/cancellation"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _rules = require("~contents/methods/rules"),
  _track = require("~contents/methods/track"),
  _answer2 = require("~contents/sites/paylocity/answer"),
  _salaryNumeric = require("./salary-numeric"),
  _operations = require("~contents/sites/paylocity/operations"),
  _rules2 = require("~contents/sites/paylocity/rules"),
  _enums = require("~core/enums"),
  _dom2 = require("~core/dom"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay");
let normalizeLabel = label => (0, _answer.removeSpecialCharacters)(label).toLowerCase().trim(),
  findLooseRecordValue = (label, record) => {
    let normalizedLabel = normalizeLabel(label),
      recordKeys = Object
        .keys(record || {})
        .filter(key => key && undefined !== record[key] && null !== record[key])
        .map(key => ({ key: key, normalizedKey: normalizeLabel(key) }))
        .filter(({ normalizedKey: normalizedKey }) => normalizedKey),
      matchedKey = recordKeys.find(({ normalizedKey: normalizedKey }) => normalizedKey === normalizedLabel
        || normalizedLabel.includes(normalizedKey)
        || normalizedKey.includes(normalizedLabel));
    if (matchedKey) return record[matchedKey.key];
    if (/degreeobtained/i.test(normalizedLabel)) {
      let degreeKey = recordKeys.find(({ normalizedKey: normalizedKey }) => normalizedKey.includes("degree"));
      if (degreeKey) return record[degreeKey.key]
    }
  },
  hasGraduated = record => {
    try {
      let graduatedValue;
      let graduatedKeys = [
          "Did you graduate?", "Did you Graduate?", "didGraduate", "Did You Graduate?", "graduated",
          "Graduated", "Did you graduate", "didYouGraduate"
        ],
        matchedKey = "";
      for (let candidateKey of graduatedKeys)
        try {
          if (null != (graduatedValue = (0, _answer.findValueInRecord)(candidateKey, record)) && "" !== graduatedValue) {
            matchedKey = candidateKey;
            break
          }
        } catch {
          continue
        }
      if (null == graduatedValue || "" === graduatedValue) {
        for (let[key, value]of Object.entries(record))
          if (/did.*graduate/i.test(key) || /graduate/i.test(key)) {
            graduatedValue = value, matchedKey = key;
            break
          }
      }
      let firstValue = Array.isArray(graduatedValue) ? graduatedValue[0] : graduatedValue,
        normalizedValue = String(firstValue).trim().toLowerCase(),
        isGraduated = "yes" === normalizedValue || "y" === normalizedValue || "true" === normalizedValue || "1" === normalizedValue;
      return isGraduated
    } catch (error) {
      return true
    }
  };
function getRuleContainer(rule) {
  let container = rule?.$container ?? rule?.$input;
  return container instanceof HTMLElement ? container : null
}
function coerceAnswerValue(value, expectArray) {
  return expectArray ? (0, _answer.ensureArray)(value) : Array.isArray(value) ? value[0] : value
}
class Paylocity extends _baseFiller.BaseFiller {
  doFillForm(fromAgent = false) {
    return this.runDoFillFormSingleFlight(fromAgent)
  }
  getSiteName() {
    return "paylocity"
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.waitPageClean),
      await this.taskQueue.run();
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.personalAddressCountry = autofillInfo?.location?.country || "",
      this.taskQueue.add(async() => {
        await (0, _operations.fillCountry)(autofillInfo?.location?.country)
      }),
      await this.taskQueue.run(),
      this.taskQueue.add(async() => {
        await (0, _operations.preclickAddButtons)()
      }),
      await this.taskQueue.run(),
      this.taskQueue.add(async() => {
        await (0, _operations.expandFormFromProfile)({ expandEmployment: false })
      }),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    let rules = await (0, _rules2.getRules)();
    return this.taskQueue.add(_operations.blurPage),
      await this.taskQueue.run(),
      rules
  }
  formatAnswer(rawAnswer) {
    return (0, _answer2.formatAnswer)(rawAnswer)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)(await (0, _operations.getPaylocityCoverLetterStatus)())
  }
  async fetchFormAnswers(rules, fromAgent) {
    try {
      this.token || (this.token = await (0, _answer.getSiteToken)()),
        this.timeTrace.requestStartTime = Date.now();
      let filteredRules = (0, _rules.filterRulesByLabel)(rules, [
          "Security Code", "Country", "Country / Territory", "United States of America", "Date",
          "Employee ID (if applicable)", "What is your desired start date?",
          "What is your date of availability?"
        ]),
        falconRun = this.captureFalconResponseRun(),
        elementRules = await (0, _answer.getElementRules)(
          filteredRules,
          this.getSiteName(),
          this.token,
          fromAgent,
          this.resumeInfo.id,
          this.resumeInfo.tailorId
        );
      this.recordFalconResponse(elementRules, falconRun),
        this.answer = this.formatAnswer(elementRules),
        this.timeTrace.fillStartTime = Date.now()
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      console.error("Unknown error occurred:", error)
    }
    (0, _cancellation.checkpoint)()
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, value, record) => {
          if ((0, _salaryNumeric.isPaylocitySalaryEndpoint)(rule)) {
            let salaryValue = record ? (0, _answer.findValueInRecord)(rule.label, record) : value,
              salaryAmount = (0, _salaryNumeric.getPaylocitySalaryAmount)(salaryValue);
            return null !== salaryAmount && (0, _dom.fillInputTextField)(rule.$input, salaryAmount)
          }
          return console.info(
            "[Paylocity][SalaryRange] filling field",
            { id: rule.$input?.id, label: rule.label, hasValue: null != value && "" !== value }
          ),
            (0, _dom.fillInputTextField)(rule.$input, value)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _dom.fillCheckBoxesField)(rule, values),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, values) => (0, _operations.fillSearchBoxInputField)(rule.$input, values),
      [_enums.FIELD_TYPE.SEARCH]: (rule, values) => (0, _operations.fillSearchBoxInputField)(rule.$input, values),
      [_enums.FIELD_TYPE.LISTBOX]: (rule, values) => (0, _operations.fillListboxButtonField)(rule.$input, values)
    }
  }
  buildOperationConfig() {
    let operationConfig = super.buildOperationConfig(),
      textHandler = this.createOperationHandler(
        async(rule, value) => {
          if ((0, _operations.isPaylocityPersonalAddressInput)(rule.$input))
            return await (0, _operations.fillPaylocityPersonalAddressField)(
              rule.$input,
              String(value),
              { record: { ...this.answer.regular, Country: this.personalAddressCountry } }
            );
          let isFilled = await (0, _dom.fillInputTextField)(rule.$input, value);
          return false !== isFilled && (await (0, _delay.delay)(_operations.PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS),
            true)
        },
        { expectArray: true }
      ),
      selectHandler = this.createOperationHandler(
        (rule, values) => (0, _operations.fillListboxSelectButtonField)(rule.$input, values),
        { expectArray: true }
      );
    return operationConfig[_enums.FIELD_TYPE.TEXT] = async(rule, record, shouldTrackProgress = true) => {
      if (/^Graduation Date$/i.test(rule.label)) {
        if (!hasGraduated(record)) return;
        let container = getRuleContainer(rule);
        await this.runCustomHandler(
          rule,
          record,
          async value => {
            if (!container) return false;
            let isFilled = await (0, _operations.fillPaylocityEducationGraduationDate)(container, String(value));
            return isFilled
          },
          { expectArray: false },
          shouldTrackProgress
        );
        return
      }
      await textHandler(rule, record, shouldTrackProgress)
    },
      operationConfig[_enums.FIELD_TYPE.SELECT] = async(rule, record, shouldTrackProgress = true) => {
        if (/^Degree Obtained$/i.test(rule.label)) {
          if (!hasGraduated(record)) return;
          let container = getRuleContainer(rule);
          await this.runCustomHandler(
            rule,
            record,
            async values => {
              if (!container) return false;
              let isFilled = await (0, _operations.fillPaylocityEducationDegreeObtained)(container, values);
              return isFilled
            },
            { expectArray: true },
            shouldTrackProgress
          );
          return
        }
        await selectHandler(rule, record, shouldTrackProgress)
      },
      operationConfig[_enums.FIELD_TYPE.DATE] = async(rule, record, shouldTrackProgress = true) => {
        if (/^Available to Start$/i.test(rule.label)) {
          await this.runCustomHandler(
            rule,
            record,
            async value => {
              let input = rule.$input;
              return !!input && (await (0, _operations.fillAvailableToStartField)(input, String(value)),
                true)
            },
            { expectArray: false },
            shouldTrackProgress
          );
          return
        }
        let dateHandler = this.createOperationHandler((dateRule, dateValue) => (0, _operations.fillPaylocityDateField)(dateRule.$input, dateValue));
        await dateHandler(rule, record, shouldTrackProgress)
      },
      operationConfig
  }
  async runCustomHandler(rule, record, fillValue, options = {}, shouldTrackProgress = true) {
    try {
      let rawValue;
      try {
        rawValue = (0, _answer.findValueInRecord)(rule.label, record)
      } catch (error) {
        if (error instanceof _filler.ValueError && /^Degree Obtained$/i.test(rule.label)) {
          let fallbackValue = findLooseRecordValue(rule.label, record);
          if (undefined === fallbackValue) throw error;
          rawValue = fallbackValue
        } else throw error
      }
      let value = coerceAnswerValue(rawValue, options.expectArray),
        result = await fillValue(value);
      if (false === result) throw new _filler.ValueError(`No target found for label: ${rule.label}`);
      shouldTrackProgress && this.progressTracker.updateFilledProgress(rule.label)
    } catch (error) {
      _filler.ValueError,
        shouldTrackProgress && this.progressTracker.updateMissedProgress(rule.label)
    }
  }
  async fillRegularFields(rules) {
    let nonSkillRules = rules.filter(rule => "skills" !== normalizeLabel(rule.label)),
      addressRules = (0, _operations.orderPaylocityPersonalAddressRules)(nonSkillRules.filter(_operations.isPaylocityPersonalAddressRule)),
      otherRules = nonSkillRules.filter(rule => !(0, _operations.isPaylocityPersonalAddressRule)(rule));
    for (let addressRule of (await super.fillRegularFields(otherRules), addressRules)) {
      await super.fillRegularFields([addressRule]);
      let input = addressRule.$input,
        controlId = input?.id || input?.querySelector("input")?.id;
      if ("public-site-address-address-1" === controlId) {
        let addressSection = document.querySelector('[data-automation-id="public-site-address"]');
        if (addressSection) {
          let isQuiet = await (0, _operations.waitForPaylocityPersonalAddressQuiet)(addressSection);
          console.info("[Paylocity][PersonalAddress] native update settled", { quiet: isQuiet })
        }
      }
    }
  }
  async fillEducationAndEmployment(rules) {
    await (0, _operations.expandForm)(this.answer);
    let eduRules = await (0, _rules2.getEduRules)(),
      expRules = await (0, _rules2.getExpRules)(),
      educationRules = eduRules.length > 0 ? eduRules : rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      employmentRules = expRules.length > 0 ? expRules : rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    (0, _dom2.setSectionResultFocusRules)("employment", employmentRules);
    let employmentOperations = (0, _answer.getEmploymentOperations)(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => {
        employmentRules.length > 0 && this.progressTracker.updateFilledProgress("Employment")
      },
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
    });
    (0, _dom2.setSectionResultFocusRules)("education", educationRules);
    let educationOperations = (0, _answer.getEducationOperations)(educationRules, this.answer.education, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => {
          educationRules.length > 0 && this.progressTracker.updateFilledProgress("Education")
        },
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      }),
      operations = [...employmentOperations, ...educationOperations];
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async handleResumeUpload() {
    let removeResumeButton = document.querySelector("#remove-resume");
    removeResumeButton
      ? this.progressTracker.updateFilledProgress("Resume/CV")
      : this.disableUploadResume
        ? this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          let useAttachedResumeCheckbox = document.querySelector("#useAttachedResumeToFillOutApplication"),
            isChecked = useAttachedResumeCheckbox?.hasAttribute("checked") || useAttachedResumeCheckbox?.checked;
          isChecked && useAttachedResumeCheckbox.click(),
            await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            )
        }),
      this.taskQueue.add(async() => {
        let isSkillsFilled = await (0, _operations.fillSkills)(this.answer.skills);
        isSkillsFilled
          ? this.progressTracker.updateFilledProgress("Skills")
          : this.progressTracker.updateMissedProgress("Skills")
      })
  }
  async executeSiteSpecificSteps(rules) {
    let smsConsentRule = (0, _rules2.getPaylocitySmsConsentRule)();
    if (smsConsentRule) {
      if (this.progressTracker.updateFieldRequiredStatus({ label: smsConsentRule.label, required: smsConsentRule.required }),
        smsConsentRule.required && !(0, _rules2.hasPaylocitySmsConsentSelection)()) {
        let smsConsentHandler = this.createOperationHandler(async(_rule, values) => (await (0, _operations.fillPaylocitySmsConsentDefault)(smsConsentRule.$input, values),
          (0, _rules2.hasPaylocitySmsConsentSelection)()));
        await smsConsentHandler(smsConsentRule, { [smsConsentRule.label]: "Yes" })
      }
      (0, _rules2.hasPaylocitySmsConsentSelection)()
        ? this.progressTracker.updateFilledProgress(smsConsentRule.label)
        : this.progressTracker.updateMissedProgress(smsConsentRule.label),
        this.watchManualFieldProgress(
          [smsConsentRule],
          { hasCommittedValue: _rules2.hasPaylocitySmsConsentSelection }
        )
    }
    let reconcileResult = await (0, _operations.reconcilePaylocityPersonalAddress)({
        rules: rules,
        record: this.answer.regular,
        fillRule: async(rule, value) => {
          let input = rule.$input;
          if (!input) return false;
          let controlId = input.id || input.querySelector("input")?.id || "";
          return (0, _operations.isPaylocityPersonalStateControlId)(controlId)
            ? await (0, _operations.fillPaylocityPersonalStateField)(controlId, (0, _answer.ensureArray)(value))
            : (0, _operations.isPaylocityPersonalAddressInput)(input)
              ? await (0, _operations.fillPaylocityPersonalAddressField)(
                input,
                String(value ?? ""),
                { record: { ...this.answer.regular, Country: this.personalAddressCountry } }
              )
              : await (0, _operations.fillListboxSelectButtonField)(input, (0, _answer.ensureArray)(value))
        },
        waitForQuiet: async() => {
          let addressSection = document.querySelector('[data-automation-id="public-site-address"]');
          return !!addressSection && await (0, _operations.waitForPaylocityPersonalAddressQuiet)(addressSection)
        }
      }),
      locationRules = [...rules],
      countryControl = document.getElementById("public-site-address-country-select-wrapper")
        || document.getElementById("public-site-address-country");
    if (countryControl) {
      let countryRule = locationRules.find(rule => rule.$input?.id === countryControl.id);
      countryRule
        || (countryRule = { label: "Country", type: _enums.FIELD_TYPE.SELECT, $input: countryControl },
          locationRules.push(countryRule));
      let countryInput = countryControl.querySelector("input");
      this.progressTracker.updateFieldRequiredStatus({
        label: countryRule.label,
        required: countryInput?.required === true
          || "true" === countryControl.getAttribute("aria-required")
          || countryInput?.getAttribute("aria-required") === "true"
          || null
      })
    }
    let locationProgress = (0, _operations.getPaylocityPersonalLocationProgress)(locationRules);
    for (let rule of locationRules) {
      let input = rule.$input,
        controlId = input?.id || input?.querySelector("input")?.id;
      controlId && locationProgress.filledControlIds.includes(controlId)
        ? this.progressTracker.updateFilledProgress(rule.label)
        : controlId
          && locationProgress.missingControlIds.includes(controlId)
          && this.progressTracker.updateMissedProgress(rule.label)
    }
    console.info("[Paylocity][PersonalAddress] final validation", {
      attemptedControlIds: reconcileResult.attemptedControlIds,
      filledControlIds: locationProgress.filledControlIds,
      missingControlIds: locationProgress.missingControlIds
    }),
      (0, _operations.hasPaylocityCoverLetterSlot)()
        && (this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: true, type: "file" }),
          this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
            ? this.taskQueue.add(async() => {
              let isUploaded = await (0, _operations.uploadCoverLetter)(
                {
                  coverLetterId: this.coverLetter.coverLetterId,
                  coverLetterName: this.coverLetter.coverLetterName,
                  markdown: this.coverLetter.markdown,
                  useLegacyDownload: this.coverLetter.useLegacyDownload
                },
                this.progressTracker.updateFieldRequiredStatus,
                this.progressTracker.updateFilledProgress
              );
              isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
            })
            : (0, _operations.hasUploadedPaylocityCoverLetter)()
              ? this.progressTracker.updateFilledProgress("Cover Letter")
              : this.progressTracker.updateMissedProgress("Cover Letter")),
      this.taskQueue.add(async() => {
        await (0, _operations.blurPage)()
      }),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields();
    let submitButtonText = (0, _rules2.getSubmitButtonText)();
    (0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace
    );
    let nextButton = document.querySelector('button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"], button#btn-submit[data-automation-id="btnNext"]');
    if (nextButton && "Submit" !== nextButton.innerText) {
      this.continueButtonHandler && nextButton.removeEventListener("click", this.continueButtonHandler);
      let snapshot = await this.getAutofillSnapshot(rules);
      this.continueButtonHandler = (0, _operations.submitHandler).bind(null, snapshot, rules, this.answer),
        nextButton.addEventListener("click", this.continueButtonHandler)
    }
  }
  async getAutofillSnapshot(rules) {
    return (0, _rules2.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return (0, _rules2.getFormSnapshot)()
  }
  submitApplication() {
    let snapshot = (0, _rules2.getFormSnapshot)();
    (0, _operations.submitHandler)(snapshot, [], this.answer)
  }
  constructor(...args) {
    super(...args),
      this.personalAddressCountry = "",
      this.continueButtonHandler = null,
      this.runDoFillFormSingleFlight = (0, _operations.createPaylocitySingleFlight)((fromAgent = false) => super.doFillForm(fromAgent))
  }
}
