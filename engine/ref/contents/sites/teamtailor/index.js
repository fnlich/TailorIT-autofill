var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TeamTailor", () => TeamTailor);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom = require("~contents/methods/dom"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _operations = require("./operations"),
  _answer = require("./answer"),
  _rules = require("./rules"),
  _xpath = require("~core/xpath"),
  _url = require("~store/url");
class TeamTailor extends _baseFiller.BaseFiller {
  async checkCoverLetter() {
    this.bindCoverLetterStatusObserver(),
      await this.syncCoverLetterStatus(true)
  }
  getApplicationFormFrame() {
    return document.querySelector(_rules.TEAMTAILOR_APPLICATION_FORM_SELECTOR)
  }
  async syncCoverLetterStatus(force = false) {
    await (0, _rules.waitForApplicationFormReady)();
    let coverLetterStatus = (0, _rules.getCoverLetterStatus)();
    (force || coverLetterStatus !== this.lastCoverLetterStatus)
      && (this.lastCoverLetterStatus = coverLetterStatus,
        (0, _dom.postCoverLetterStatus)(coverLetterStatus))
  }
  scheduleCoverLetterStatusSync(force = false) {
    this.coverLetterStatusTimer && window.clearTimeout(this.coverLetterStatusTimer),
      this.coverLetterStatusTimer = window.setTimeout(() => {
        this.syncCoverLetterStatus(force)
      }, 150)
  }
  isRelevantCoverLetterMutation(mutations) {
    let formFrame = this.getApplicationFormFrame();
    return mutations.some(mutation => {
      let affectedNodes = [mutation.target, ...mutation.addedNodes, ...mutation.removedNodes];
      return affectedNodes.some(node => node instanceof Element
        && (!!(node.matches(_rules.TEAMTAILOR_APPLICATION_FORM_SELECTOR)
            || node.querySelector(_rules.TEAMTAILOR_APPLICATION_FORM_SELECTOR))
          || !!formFrame && formFrame.contains(node)))
    })
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver) {
      this.scheduleCoverLetterStatusSync(true);
      return
    }
    let observerRoot = document.body || document.documentElement;
    if (!observerRoot) {
      this.syncCoverLetterStatus(true);
      return
    }
    this.coverLetterStatusObserver = new MutationObserver(mutations => {
      if (!this.isRelevantCoverLetterMutation(mutations)) return;
      let formFrame = this.getApplicationFormFrame();
      formFrame && formFrame.scrollIntoView({ block: "center", inline: "nearest" }),
        this.scheduleCoverLetterStatusSync()
    }),
      this.coverLetterStatusObserver.observe(observerRoot, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["loading", "src", "class", "style", "hidden", "aria-hidden"]
      }),
      this.scheduleCoverLetterStatusSync(true)
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answerValues) => {
        let textValue = answerValues?.[0];
        if (null != textValue && "" !== textValue)
          return (0, _operations.fillInputTextField)(
            rule.$input,
            String(textValue ?? ""),
            (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(this.answer)
          )
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answerValues) => (0, _operations.fillSelectField)(rule, answerValues),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answerValues) => (0, _operations.fillCheckboxField)(rule, answerValues),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answerValues) => (0, _operations.fillRadioGroupFiled)(rule, answerValues)
    }
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
      }),
      await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(fields) {
    let consentRules = (0, _rules.getRequiredConsentRules)();
    for (let consentRule of consentRules)
      this.progressTracker.updateFieldRequiredStatus(consentRule),
        consentRule.$input.checked
          ? this.progressTracker.updateFilledProgress(consentRule.label)
          : this.progressTracker.updateMissedProgress(consentRule.label);
    this.watchManualFieldProgress(consentRules),
      await this.fillCoverLetterFields();
    let autofillSnapshot = (0, _rules.getFormSnapshot)(),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...fields, ...this.progressTracker.fieldStatus?.fieldRequiredStatus ?? []]),
      submitButton = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="submit"]');
    if (submitButton) {
      function handleSubmitClick() {
        let submitSnapshot = (0, _rules.getFormSnapshot)();
        (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
          fields: reportingFields,
          formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
          autofillSnapshot: autofillSnapshot,
          submitSnapshot: submitSnapshot,
          source: "teamtailor"
        })
      }
      submitButton.addEventListener("click", handleSubmitClick)
    }
    await super.executeSiteSpecificSteps(fields)
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "teamtailor"
  }
  async getAutofillSnapshot(_fields) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitXpath = './input[@type="submit"]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitXpath);
    submitButton && submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.coverLetterStatusObserver = null,
      this.coverLetterStatusTimer = null,
      this.lastCoverLetterStatus = "",
      this.formatAnswer = answer => (0, _answer.formatAnswer)(answer)
  }
}
