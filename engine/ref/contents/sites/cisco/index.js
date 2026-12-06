var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "reconcileCiscoSchemaProgress",
    () => reconcileCiscoSchemaProgress
  ),
  parcelHelpers.export(exports, "Cisco", () => Cisco);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
function reconcileCiscoSchemaProgress(previousRules, currentRules, fieldStatus) {
  let normalizeLabel = label => label.trim().replace(/\s+/g, " ").toLowerCase(),
    currentLabels = new Set(currentRules.map(rule => normalizeLabel(rule.label))),
    removedLabels = new Set(previousRules.filter(rule => !currentLabels.has(normalizeLabel(rule.label)))
      .map(rule => normalizeLabel(rule.label))),
    retainedStatuses = fieldStatus.fieldRequiredStatus.filter(status => !previousRules.some(rule => normalizeLabel(rule.label) === normalizeLabel(status.label))
      && !currentLabels.has(normalizeLabel(status.label)));
  if (fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !removedLabels.has(normalizeLabel(filledLabel))),
    fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !removedLabels.has(normalizeLabel(missingLabel))),
    fieldStatus.fieldItemResults)
    for (let resultLabel of Object.keys(fieldStatus.fieldItemResults))
      removedLabels.has(normalizeLabel(resultLabel)) && delete fieldStatus.fieldItemResults[resultLabel];
  return fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(status => !removedLabels.has(normalizeLabel(status.label))),
    [...currentRules, ...retainedStatuses]
}
class Cisco extends _baseFiller.BaseFiller {
  syncResumeTrackingField() {
    (0, _operations.isInitialStep)()
      && (0, _operations.hasResumeInput)()
      && this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true })
  }
  syncCoverLetterTrackingField() {
    (0, _operations.hasCoverLetterInput)()
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" })
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let answer = answers?.[0];
        if (null != answer) return (0, _operations.fillInputTextField)(rule.$input, String(answer))
      },
      [_enums.FIELD_TYPE.DATE]: (rule, answers) => {
        let answer = answers?.[0];
        if (null != answer) return (0, _operations.fillDateField)(rule.$input, String(answer), rule.description)
      },
      [_enums.FIELD_TYPE.SEARCH]: (rule, answers) => {
        let answer = answers?.[0];
        if (null != answer) return (0, _operations.fillSearchField)(rule.$input, String(answer))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.EDUCATION]: () => Promise.resolve(),
      [_enums.FIELD_TYPE.EMPLOYMENT]: () => Promise.resolve()
    }
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "cisco"
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm(),
      await this.handleResumeUpload(),
      await this.handleCoverLetterUpload();
    let rules = await this.extractAndPrepareFormRules();
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      this.syncResumeTrackingField(),
      this.syncCoverLetterTrackingField(),
      rules.length > 0) {
      let fetchResult = await this.fetchFormAnswers(rules, isRefill);
      if ("string" == typeof fetchResult) return fetchResult;
      await this.fillRegularFields(rules),
        await (0, _operations.preserveCiscoLegalNameFields)(rules, this.answer);
      let comboRules = await this.runComboQuestionAutofillIfNeeded(rules, isRefill);
      if ("string" == typeof comboRules) return comboRules;
      rules = comboRules
    }
    let refreshedRules = await this.extractAndPrepareFormRules();
    return this.progressTracker.setFieldsRequiredStatus(reconcileCiscoSchemaProgress(rules, refreshedRules, this.progressTracker.fieldStatus)),
      rules = refreshedRules,
      await this.fillEducationAndEmployment(rules),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      await this.finalizeFillForm()
  }
  async handleResumeUpload() {
    if ((0, _operations.isInitialStep)() && (0, _operations.hasResumeInput)()) {
      if (this.disableUploadResume) {
        this.syncResumeTrackingField(),
          this.progressTracker.updateMissedProgress("Resume/CV");
        return
      }
      this.taskQueue.add(async() => {
        let isUploaded = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || this.progressTracker.updateMissedProgress("Resume/CV")
      }),
        await this.taskQueue.run()
    }
  }
  async handleCoverLetterUpload() {
    if (!(0, _operations.hasCoverLetterInput)()) return;
    if (this.syncCoverLetterTrackingField(),
      !this.coverLetter?.coverLetterId || !this.coverLetter?.coverLetterName) {
      this.progressTracker.updateMissedProgress("Cover Letter");
      return
    }
    let coverLetter = this.coverLetter;
    this.taskQueue.add(async() => {
      let isUploaded = await (0, _operations.uploadCoverLetter)(
        {
          coverLetterId: coverLetter.coverLetterId,
          coverLetterName: coverLetter.coverLetterName,
          markdown: coverLetter.markdown,
          useLegacyDownload: coverLetter.useLegacyDownload
        },
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      );
      isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
    }),
      await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(rules) {
    let autofillSnapshot = (0, _rules.getFormSnapshot)(),
      additionalAutofillData = (0, _rules.getAdditionalFormSnapshotData)(),
      continueButton = (0, _operations.getContinueButton)();
    if (continueButton && "continue" === (0, _operations.getAdvanceButtonType)(continueButton)) {
      this.continueButtonHandler && continueButton.removeEventListener("click", this.continueButtonHandler),
        this.continueButtonHandler = (0, _operations.submitHandler).bind(
          null,
          autofillSnapshot,
          additionalAutofillData,
          this.answer,
          rules,
          (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus])
        ),
        continueButton.addEventListener("click", this.continueButtonHandler);
      return
    }
    await super.executeSiteSpecificSteps(rules)
  }
  async fillRegularFields(rules) {
    await super.fillRegularFields((0, _rules.getCiscoRegularFillRules)(rules))
  }
  async fillEducationAndEmployment(rules) {
    let hasEducation = rules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      hasEmployment = rules.some(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT),
      educationContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EDUCATION),
      employmentContainer = (0, _rules.getArrayContainer)(_enums.FIELD_TYPE.EMPLOYMENT);
    hasEducation
      && educationContainer
      && Array.isArray(this.answer?.education)
      && this.answer.education.length > 0
      && (await (0, _operations.processCompositeBlocks)(
        this.answer.education,
        _enums.FIELD_TYPE.EDUCATION,
        this.operationConfig,
        this.taskQueue,
        { onSectionResultChanged: this.progressTracker.updateSectionResult }
      ),
        this.progressTracker.updateFilledProgress("Education")),
      hasEmployment
        && employmentContainer
        && Array.isArray(this.answer?.workExperience)
        && this.answer.workExperience.length > 0
        && (await (0, _operations.processCompositeBlocks)(
          this.answer.workExperience,
          _enums.FIELD_TYPE.EMPLOYMENT,
          this.operationConfig,
          this.taskQueue,
          { onSectionResultChanged: this.progressTracker.updateSectionResult }
        ),
          this.progressTracker.updateFilledProgress("Employment"))
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData(_snapshot) {
    return (0, _rules.getAdditionalFormSnapshotData)()
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules.getAdditionalFormSnapshotData)()
  }
  submitApplication() {
    _operations.getContinueButton()?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 500,
      this.continueButtonHandler = null,
      this.formatAnswer = _answer.formatAnswer
  }
}
