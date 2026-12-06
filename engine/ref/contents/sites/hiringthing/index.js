var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HiringThing", () => HiringThing),
  parcelHelpers.export(
    exports,
    "formatHiringThingEmploymentRecord",
    () => formatHiringThingEmploymentRecord
  ),
  parcelHelpers.export(
    exports,
    "formatHiringThingEducationRecord",
    () => formatHiringThingEducationRecord
  );
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
function isDateTextInput(input) {
  let fieldName = input?.name || input?.id || "";
  return /\.(?:st_date|end_date)$/.test(fieldName)
}
class HiringThing extends _baseFiller.BaseFiller {
  async extractComboQuestionRules() {
    let allRules = await this.extractFormRules(),
      readyRules = this.skippedDependentStateRules.length > 0
        ? allRules.filter(rule => !(0, _operations.isHiringThingStateProvinceRule)(rule))
        : allRules;
    return console.info("[HiringThing][Conditional] rescanned-fields", {
      ruleCount: readyRules.length,
      skippedUnreadyStateCount: allRules.length - readyRules.length
    }),
      readyRules
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answer) => {
        let value = Array.isArray(answer) ? answer[0] : answer;
        return rule.$input?.getAttribute("role") === "combobox"
          ? (0, _operations.fillReactSelectField)(rule, [String(value ?? "")])
          : rule.$input?.id === "user.phone"
            ? (0, _operations.fillPhoneField)(rule.$input, String(value ?? ""))
            : isDateTextInput(rule.$input)
              ? (0, _operations.fillDateTextField)(rule.$input, String(value ?? ""))
              : (0, _operations.fillInputTextField)(rule.$input, String(value ?? ""))
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => (0, _operations.fillRadioGroupField)(rule, answer),
      [_enums.FIELD_TYPE.SEARCH]: (rule, answer) => (0, _operations.fillReactSelectField)(rule, answer),
      [_enums.FIELD_TYPE.SELECT]: (rule, answer) => "Country Phone Code" === rule.label
        ? (0, _operations.fillHiringThingPhoneCountryCodeField)(rule, answer)
        : (0, _operations.fillNativeSelectField)(rule, answer),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer)
    }
  }
  async runPreFillForm() {
    this.autofillCountry = "", this.autofillPhoneCountryCode = "";
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.autofillCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      this.autofillPhoneCountryCode = autofillInfo?.phoneCountryCode,
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async preFillCountryAndRefreshStateRules(rules) {
    this.skippedDependentStateRules = [];
    let country = String(this.autofillCountry || "").trim(),
      countryRules = rules.filter(_operations.isHiringThingCountryRule);
    if (!country || 0 === countryRules.length) return rules;
    let stateRules = rules.filter(_operations.isHiringThingStateProvinceRule),
      previousCountryValue = (0, _operations.getHiringThingCountrySelectionValue)();
    for (let countryRule of countryRules)
      this.taskQueue.add(() => (0, _operations.fillReactSelectField)(countryRule, [country]));
    await this.taskQueue.run();
    let hasCountryChanged = previousCountryValue !== (0, _operations.getHiringThingCountrySelectionValue)();
    if (!hasCountryChanged || 0 === stateRules.length) return rules;
    let hasStateOptions = await (0, _operations.waitForHiringThingStateOptions)(stateRules.flatMap(stateRule => stateRule.options || []));
    if (!hasStateOptions)
      return this.skippedDependentStateRules = stateRules,
        rules.filter(rule => !(0, _operations.isHiringThingStateProvinceRule)(rule));
    let refreshedRules = (0, _rules.extractRules)(),
      refreshedStateRules = refreshedRules.filter(_operations.isHiringThingStateProvinceRule);
    return console.info("[HiringThing][State] dependent-region-rules-refreshed", {
      optionCount: refreshedStateRules.flatMap(stateRule => stateRule.options || []).length
    }),
      refreshedRules
  }
  async preFillPhoneCountryCode(rules) {
    let phoneCountryCode = String(this.autofillPhoneCountryCode ?? "").trim(),
      phoneCountryCodeRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT && "Country Phone Code" === rule.label);
    if (!phoneCountryCode || 0 === phoneCountryCodeRules.length) return;
    let committedCount = 0;
    for (let phoneCountryCodeRule of phoneCountryCodeRules)
      this.taskQueue.add(async() => {
        await (0, _operations.fillHiringThingPhoneCountryCodeField)(
            phoneCountryCodeRule,
            phoneCountryCode
          )
          && (committedCount += 1)
      });
    await this.taskQueue.run(),
      console.info(
        "[HiringThing][PhoneCountry] prefill",
        { ruleCount: phoneCountryCodeRules.length, committedCount: committedCount }
      )
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    for (let skippedRule of (await this.preFillPhoneCountryCode(rules),
      rules = await this.preFillCountryAndRefreshStateRules(rules),
      rules = this.prepareCoverLetterRules(rules),
      this.progressTracker.setFieldsRequiredStatus([...rules, ...this.skippedDependentStateRules]),
      this.skippedDependentStateRules))
      this.progressTracker.updateMissedProgress(skippedRule.label);
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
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
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "hiringthing"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatHiringThingAnswer)(
      answer,
      this.autofillCountry,
      this.autofillPhoneCountryCode
    )
  }
  async fillRegularFields(rules) {
    let countryRules = rules.filter(_operations.isHiringThingCountryRule);
    if (0 === countryRules.length) {
      await super.fillRegularFields(rules);
      return
    }
    let stateRules = rules.filter(_operations.isHiringThingStateProvinceRule),
      previousCountryValue = (0, _operations.getHiringThingCountrySelectionValue)();
    for (let operation of (0, _answer.getRegularOperations)(countryRules, this.answer.regular, this.operationConfig))
      this.taskQueue.add(operation);
    await this.taskQueue.run();
    let hasCountryChanged = previousCountryValue !== (0, _operations.getHiringThingCountrySelectionValue)(),
      remainingRules = rules.filter(rule => !(0, _operations.isHiringThingCountryRule)(rule));
    if (hasCountryChanged && stateRules.length > 0) {
      let hasStateOptions = await (0, _operations.waitForHiringThingStateOptions)(stateRules.flatMap(stateRule => stateRule.options || []));
      if (hasStateOptions)
        remainingRules = this.prepareCoverLetterRules((0, _rules.extractRules)().filter(rule => !(0, _operations.isHiringThingCountryRule)(rule)));
      else
        for (let stateRule of (remainingRules = remainingRules.filter(rule => !(0, _operations.isHiringThingStateProvinceRule)(rule)),
          stateRules))
          this.progressTracker.updateMissedProgress(stateRule.label)
    }
    for (let operation of (0, _answer.getRegularOperations)(remainingRules, this.answer.regular, this.operationConfig))
      this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getHiringThingCoverLetterStatus)())
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    this.taskQueue.add(async() => {
      await (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      )
    }),
      await this.taskQueue.run()
  }
  async fillEducationAndEmployment(rules) {
    if (rules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION) && this.answer?.education?.length > 0) {
      await (0, _operations.ensureHiringThingStructuredRows)("education", this.answer.education.length);
      let educationRules = (0, _rules.extractRules)().filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
      for (let operation of ((0, _dom2.setSectionResultFocusRules)("education", educationRules),
        (0, _answer.getEducationOperations)(educationRules, this.answer.education.map(formatHiringThingEducationRecord), this.operationConfig, undefined, {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Education")
        })))
        this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    if (rules.some(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT) && this.answer?.workExperience?.length > 0) {
      await (0, _operations.ensureHiringThingStructuredRows)(
        "employment",
        this.answer.workExperience.length
      );
      let employmentRules = (0, _rules.extractRules)().filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
      for (let operation of ((0, _dom2.setSectionResultFocusRules)("employment", employmentRules),
        (0, _answer.getEmploymentOperations)(
          employmentRules,
          this.answer.workExperience.map(formatHiringThingEmploymentRecord),
          this.operationConfig,
          undefined,
          {
            onSectionResultChanged: this.progressTracker.updateSectionResult,
            onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
            onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
          }
        )))
        this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterStatus = (0, _operations.getHiringThingCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" });
    let coverLetter = this.coverLetter;
    coverLetter?.coverLetterId
      && (this.taskQueue.add(async() => {
        let isUploaded = await (0, _operations.uploadCoverLetter)(
          {
            coverLetterId: coverLetter.coverLetterId,
            coverLetterName: (0, _rules.getHiringThingCoverLetterName)(coverLetter.coverLetterName),
            markdown: coverLetter.markdown,
            useLegacyDownload: coverLetter.useLegacyDownload
          },
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
      }),
        await this.taskQueue.run()),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitButtonSelector() {
    return '//button[@type="submit" and contains(normalize-space(.), "Submit Application")]'
  }
  async getAutofillSnapshot(rules) {
    return (0, _rules.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = document.querySelector('button[type="submit"].submit-app-button, button[type="submit"]');
    submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 3,
      this.comboQuestionQuietPeriodMs = 300,
      this.comboQuestionSettleMaxWaitMs = 2e3,
      this.autofillCountry = "",
      this.autofillPhoneCountryCode = "",
      this.skippedDependentStateRules = []
  }
}
function pickFirstValue(record, paths) {
  for (let path of paths) {
    let value = path.split(".").reduce((current, key) => current?.[key], record);
    if (null != value && "" !== value) return value
  }
  return ""
}
function formatHiringThingEmploymentRecord(record) {
  let startDate = pickFirstValue(record, [
      "Dates of Employment Start", "Start", "startDate", "start_date", "dates.startDate",
      "dates.start_date", "dates.start"
    ]),
    endDate = pickFirstValue(record, [
      "Dates of Employment End", "End", "endDate", "end_date", "dates.endDate", "dates.end_date",
      "dates.end", "dates.completionDate", "dates.completion_date"
    ]);
  return console.info(
    "[HiringThing][Employment] normalized date record",
    { hasStartDate: !!startDate, hasEndDate: !!endDate }
  ),
    {
      ...record,
      Phone: Object.prototype.hasOwnProperty.call(record, "Phone") ? record.Phone : pickFirstValue(record, ["phone"]),
      "Company Name": pickFirstValue(
        record,
        ["Company Name", "companyName", "company", "employer", "organization", "name"]
      ),
      "Your Position": pickFirstValue(record, ["Your Position", "position", "title", "jobTitle", "role"]),
      Duties: pickFirstValue(record, ["Duties", "duties", "description", "summary", "responsibilities"]),
      "Reason for Leaving": pickFirstValue(record, ["Reason for Leaving", "reasonForLeaving", "leavingReason", "reason"]),
      "Dates of Employment Start": (0, _rules.formatHiringThingDate)(startDate),
      "Dates of Employment End": (0, _rules.formatHiringThingDate)(endDate)
    }
}
function formatHiringThingEducationRecord(record) {
  let startDate = pickFirstValue(record, [
      "Education Start", "Start", "startDate", "start_date", "dates.startDate", "dates.start_date",
      "dates.start"
    ]),
    endDate = pickFirstValue(record, [
      "Education End", "End", "completionDate", "completion_date", "dates.completionDate",
      "dates.completion_date", "endDate", "end_date", "dates.endDate", "dates.end_date", "dates.end"
    ]);
  return {
    ...record,
    "Education Start": (0, _rules.formatHiringThingDate)(startDate),
    "Education End": (0, _rules.formatHiringThingDate)(endDate),
    "Institution Name": pickFirstValue(
      record,
      ["Institution Name", "institution", "school", "schoolName", "organization", "name"]
    ),
    "Degree/Subject": pickFirstValue(
      record,
      ["Degree/Subject", "degree", "major", "discipline", "field", "fieldOfStudy"]
    ),
    "Degree obtained?": pickFirstValue(record, ["Degree obtained?", "degreeObtained", "completed", "isCompleted"]) || (endDate ? "Yes" : "")
  }
}
