var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Recruiterflow", () => Recruiterflow);
var _navigation = require("./navigation"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _rules = require("~contents/methods/rules"),
  _track = require("~contents/methods/track"),
  _answer2 = require("~contents/sites/recruiterflow/answer"),
  _operations = require("~contents/sites/recruiterflow/operations"),
  _phoneCountryCode = require("~contents/sites/recruiterflow/phone-country-code"),
  _rules2 = require("~contents/sites/recruiterflow/rules"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _dom2 = require("~core/dom"),
  _phoneCountryCode2 = require("~core/phone-country-code"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel");
class Recruiterflow extends _baseFiller.BaseFiller {
  constructor() {
    super()
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, value) => await (0, _operations.fillInputTextField)(rule.$input, value),
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: async(rule, values) => await (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: async(rule, values) => "select" === rule.$input.tagName.toLowerCase()
          ? await (0, _operations.fillSelectField)(rule.$input, values)
          : await (0, _operations.fillCustomSelect)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: async(rule, values) => await (0, _operations.fillCustomSelect)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: async(rule, value) => await (0, _operations.fillDatePicker)(rule.$input, value),
        options: { expectArray: false }
      }
    }
  }
  getSiteName() {
    return "recruiterflow"
  }
  async extractFormRules() {
    return await (0, _rules2.getRules)()
  }
  async getAutofillSnapshot(_rules) {
    return (0, _rules2.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules2.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return (0, _rules2.getAdditionalFormSnapshotData)()
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules2.getAdditionalFormSnapshotData)()
  }
  getSubmitButtonSelector() {
    return './/button[@id="submit-application-button"] | .//button[contains(@class, "submit-application-button")]'
  }
  submitApplication() {
    let submitButton = (0, _navigation.getRecruiterflowSubmitButton)();
    submitButton && submitButton.click()
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getRecruiterflowCoverLetterStatus)())
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.waitPageClean),
      await this.taskQueue.run(),
      this.taskQueue.add(_operations.expandAllSections),
      await this.taskQueue.run()
  }
  async handleResumeUpload() {
    !this.disableUploadResume && this.resumeInfo
      ? (this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
        await this.taskQueue.run(),
        await (0, _delay.delay)(2e3))
      : this.progressTracker.updateMissedProgress("Resume/CV")
  }
  async handleCoverLetterUpload() {
    let coverLetterStatus = (0, _operations.getRecruiterflowCoverLetterStatus)();
    if (!coverLetterStatus) return;
    if (this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: "required" === coverLetterStatus,
      type: "file"
    }),
      !this.coverLetter?.coverLetterId || !this.coverLetter.coverLetterName) {
      this.progressTracker.updateMissedProgress("Cover Letter");
      return
    }
    let isUploaded = await (0, _operations.uploadCoverLetter)(
      this.coverLetter,
      this.progressTracker.updateFieldRequiredStatus,
      this.progressTracker.updateFilledProgress
    );
    isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
  }
  async getEducationAndEmploymentRules() {
    let eduRules = await (0, _rules2.getEduRules)(),
      expRules = await (0, _rules2.getExpRules)();
    return [...expRules, ...eduRules]
  }
  async fillEducationAndEmployment(_rules) {}
  async executeSiteSpecificSteps(rules) {
    let eduRules = await (0, _rules2.getEduRules)(),
      expRules = await (0, _rules2.getExpRules)();
    (0, _dom2.setSectionResultFocusRules)("education", eduRules),
      (0, _dom2.setSectionResultFocusRules)("employment", expRules),
      console.info("[Recruiterflow][Experience] fill-plan", {
        domRowCount: expRules.length,
        answerRecordCount: this.answer.workExperience?.length ?? 0,
        recordFieldCounts: (this.answer.workExperience || []).map(record => Object.keys(record || {}).length)
      });
    let employmentOperations = (0, _answer.getEmploymentOperations)(expRules, this.answer.workExperience, this.operationConfig, undefined, {
        onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      }),
      educationOperations = (0, _answer.getEducationOperations)(eduRules, this.answer.education, this.operationConfig, undefined, {
        onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      }),
      regularRules = rules.filter(rule => !["phone", "phone number", "phone country code"].includes((0, _fieldLabel.normalizeFieldLabel)(rule.label))),
      regularOperations = (0, _answer.getRegularOperations)(regularRules, this.answer.regular, this.operationConfig),
      operations = [...regularOperations, ...employmentOperations, ...educationOperations];
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      await this.handleCountrySelection(rules),
      await this.handlePhoneNumber(rules),
      this.taskQueue.add(async() => {
        await (0, _operations.blurPage)()
      }),
      await this.taskQueue.run()
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm();
    let formRules = await this.extractAndPrepareFormRules(),
      eduAndExpRules = await this.getEducationAndEmploymentRules(),
      allRules = [...formRules, ...eduAndExpRules];
    this.progressTracker.setFieldsRequiredStatus(allRules),
      this.taskQueue.add(_operations.blurPage),
      await this.taskQueue.run();
    let rulesToAnswer = (0, _rules.filterRulesByLabel)(
        allRules,
        ["Upload Resume", "Cover Letter", "Country Phone Code", "Date"]
      ),
      answerResult = await this.fetchFormAnswers(rulesToAnswer, isRefill);
    if ("string" == typeof answerResult) return answerResult;
    this.taskQueue.add(async() => {
      await (0, _operations.expandForm)(this.answer)
    }),
      await this.taskQueue.run(),
      await (0, _delay.delay)(500),
      await this.handleResumeUpload(),
      await this.handleCoverLetterUpload(),
      await this.executeSiteSpecificSteps(formRules),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(formRules);
    let submitButtonText = (0, _rules2.getSubmitButtonText)();
    return (0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace
    ),
      await this.finalizeFillForm()
  }
  async handlePhoneNumber(rules = []) {
    let hasPhoneField = rules.some(rule => ["phone", "phone number"].includes((0, _fieldLabel.normalizeFieldLabel)(rule.label))),
      hasPhoneCountryCodeField = rules.some(rule => "phone country code" === (0, _fieldLabel.normalizeFieldLabel)(rule.label));
    try {
      let phoneNumber = this.answer.regular?.Phone || this.answer.regular?.phone || this.answer.regular?.["Phone Number"];
      if (!phoneNumber) {
        hasPhoneField && this.progressTracker.updateMissedProgress("Phone"),
          hasPhoneCountryCodeField && this.progressTracker.updateMissedProgress("Phone Country Code");
        return
      }
      let regularPhoneCountryCode = this.getRegularPhoneCountryCode(),
        phoneCountrySource = this.getPhoneCountrySource(),
        phoneResult = await (0, _operations.fillPhoneNumber)(
          (0, _phoneCountryCode2.resolveDualControlPhoneValue)(phoneNumber, phoneCountrySource) || String(phoneNumber),
          phoneCountrySource
        );
      phoneResult.phoneFilled
        ? this.progressTracker.updateFilledProgress("Phone")
        : this.progressTracker.updateMissedProgress("Phone"),
        (hasPhoneCountryCodeField || regularPhoneCountryCode)
          && (phoneResult.phoneCountryFilled
            ? this.progressTracker.updateFilledProgress("Phone Country Code")
            : this.progressTracker.updateMissedProgress("Phone Country Code"))
    } catch (error) {
      hasPhoneField && this.progressTracker.updateMissedProgress("Phone"),
        hasPhoneCountryCodeField && this.progressTracker.updateMissedProgress("Phone Country Code")
    }
  }
  async handleCountrySelection(rules) {
    try {
      let profileCountry = this.getProfileCountry(),
        countryRule = this.getCountryRule(rules);
      if (!countryRule) return;
      let isFilled = await (0, _operations.fillReactSelect)(profileCountry, countryRule);
      if (!isFilled) {
        this.progressTracker.updateMissedProgress("Country");
        return
      }
      this.progressTracker.updateFilledProgress("Country")
    } catch (error) {
      this.progressTracker.updateMissedProgress("Country")
    }
  }
  getProfileCountry() {
    return this.answer.profile_data?.country
      || this.answer.profileData?.country
      || this.answer.country
      || this.answer.regular?.Country
      || this.answer.regular?.country
      || "United States"
  }
  getPhoneCountrySource() {
    return this.getRegularPhoneCountryCode() || this.getProfilePhoneCountryCode() || this.getProfileCountry()
  }
  getProfilePhoneCountryCode() {
    return (0, _phoneCountryCode.normalizePhoneCountryCodeSource)(this.answer.profileData?.phoneCountryCode
        ?? this.answer.profileData?.phone_country_code
        ?? this.answer.profile_data?.phoneCountryCode
        ?? this.answer.profile_data?.phone_country_code)
      || ""
  }
  getRegularPhoneCountryCode() {
    let regularAnswers = this.answer.regular || {},
      countryCodeKeys = ["Phone Country Code", "Country Phone Code", "Country Code", "phoneCountryCode", "phone_country_code"];
    for (let countryCodeKey of countryCodeKeys) {
      let countryCode = (0, _phoneCountryCode.normalizePhoneCountryCodeSource)(regularAnswers[countryCodeKey]);
      if (countryCode) return countryCode
    }
    return ""
  }
  getCountryRule(rules) {
    return rules.find(rule => "country" === (0, _fieldLabel.normalizeFieldLabel)(rule.label))
  }
}
