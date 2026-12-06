var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildWalmartCompositeTemplateRule",
    () => _composite.buildWalmartCompositeTemplateRule
  ),
  parcelHelpers.export(
    exports,
    "getWalmartCompositeKindFromText",
    () => _composite.getWalmartCompositeKindFromText
  ),
  parcelHelpers.export(exports, "clickAdvanceButton", () => _navigation.clickAdvanceButton),
  parcelHelpers.export(
    exports,
    "getCurrentAdvanceButton",
    () => _navigation.getCurrentAdvanceButton
  ),
  parcelHelpers.export(
    exports,
    "getWalmartAdvanceButtonType",
    () => _navigation.getWalmartAdvanceButtonType
  ),
  parcelHelpers.export(
    exports,
    "hasVisibleWalmartCompositeDialog",
    () => _navigation.hasVisibleWalmartCompositeDialog
  ),
  parcelHelpers.export(
    exports,
    "isWalmartAdvanceButtonCandidate",
    () => _navigation.isWalmartAdvanceButtonCandidate
  ),
  parcelHelpers.export(exports, "Walmart", () => Walmart);
var _sectionResults = require("~contents/methods/section-results"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer2 = require("./answer"),
  _composite = require("./composite"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _navigation = require("./navigation");
class Walmart extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answer) => (0, _operations.fillInputTextField)(rule.$input, answer),
      [_enums.FIELD_TYPE.SELECT]: (rule, answer) => (0, _operations.fillSelectField)(rule, answer),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => (0, _operations.fillRadioGroupFiled)(rule, answer)
    }
  }
  async runPreFillForm() {
    await (0, _operations.preFillForm)()
  }
  async extractFormRules() {
    return [...(0, _rules.extractRules)(), ...(0, _composite.getWalmartCompositeTemplateRules)()]
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    return (0, _rules.getWalmartComboQuestionRules)(existingRules, extractedRules)
  }
  async fetchFormAnswers(rules, fromAgent) {
    if (0 === rules.length) {
      this.answer = { education: [], workExperience: [], skills: [], regular: {} };
      return
    }
    let fetchResult = await super.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof fetchResult) return fetchResult;
    this.answer = (0, _answer2.applyWalmartUrlFallbacks)(
      this.answer,
      rules,
      (0, _autofillInfo.useAutofillInfoStore).getState().autofillInfo
    )
  }
  getSiteName() {
    return "walmart"
  }
  async handleResumeUpload() {
    let resumeInput = (0, _operations.getResumeInput)();
    if (!resumeInput) return;
    let isResumeRequired = resumeInput.required || "true" === resumeInput.getAttribute("aria-required");
    if (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: isResumeRequired }),
      this.disableUploadResume) {
      await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV");
      return
    }
    this.taskQueue.add(async() => {
      await (0, _operations.removeResume)(),
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
    }),
      await this.taskQueue.run()
  }
  async fillEducationAndEmployment(_rules) {
    await this.fillWalmartCompositeRecords("employment", this.answer?.workExperience ?? []),
      await this.fillWalmartCompositeRecords("education", this.answer?.education ?? [])
  }
  async fillWalmartCompositeRecords(kind, records) {
    if (!Array.isArray(records) || 0 === records.length) return;
    let savedCount = 0,
      sectionLabel = "employment" === kind ? "Employment" : "Education",
      dedupedRecords = (0, _composite.dedupeWalmartCompositeRecords)(kind, records),
      sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        kind,
        this.progressTracker,
        sectionLabel
      );
    for (let[recordIndex, record]of dedupedRecords.entries()) {
      let dialog = await (0, _composite.openWalmartCompositeDialog)(kind, record, recordIndex);
      if (!dialog) break;
      let dialogRule = (0, _composite.getWalmartCompositeDialogRule)(kind, dialog);
      if (!dialogRule) break;
      let operations = "employment" === kind
        ? (0, _answer.getEmploymentOperations)(
          [dialogRule],
          [record],
          this.operationConfig,
          undefined,
          sectionReporter.forRecord(recordIndex, [dialogRule])
        )
        : (0, _answer.getEducationOperations)(
          [dialogRule],
          [record],
          this.operationConfig,
          undefined,
          sectionReporter.forRecord(recordIndex, [dialogRule])
        );
      if (0 === operations.length) break;
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      let isSaved = false;
      try {
        isSaved = await (0, _composite.saveWalmartCompositeDialog)(dialog)
      } finally {
        sectionReporter.clearRecordFocus(recordIndex),
          isSaved || sectionReporter.markRecordMissed(recordIndex)
      }
      if (!isSaved) break;
      savedCount += 1
    }
    savedCount > 0
      ? this.progressTracker.updateFilledProgress(sectionLabel)
      : this.progressTracker.updateMissedProgress(sectionLabel)
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    return (0, _composite.getWalmartAdditionalFormSnapshotData)(this.answer)
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _composite.getWalmartAdditionalFormSnapshotData)(this.answer)
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = "BUTTON" === target.tagName ? target : target.closest("button");
    if (!button) return null;
    let buttonText = button.textContent?.trim().toLowerCase() ?? "",
      buttonType = button.getAttribute("type"),
      isSubmitLike = "submit" === buttonType
        || buttonText.includes("submit")
        || buttonText.includes("apply")
        || buttonText.includes("continue");
    return isSubmitLike ? button : null
  }
  submitApplication() {
    let submitButton = Array.from(document.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim().toLowerCase() ?? "";
        return !button.disabled
          && ("submit" === button.type
            || buttonText.includes("submit")
            || buttonText.includes("apply")
            || buttonText.includes("continue"))
      });
    submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 500
  }
}
