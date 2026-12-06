var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AdpTaxCredits", () => AdpTaxCredits);
var _messaging = require("@plasmohq/messaging"),
  _baseFiller = require("~contents/sites/base-filler"),
  _ssn = require("~contents/sites/jobcredits/ssn"),
  _enums = require("~core/enums"),
  _continuation = require("./continuation"),
  _operations = require("./operations"),
  _progress = require("./progress"),
  _rules = require("./rules"),
  _ssn2 = require("./ssn");
class AdpTaxCredits extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 800;
    let baseCancel = this.cancel;
    this.cancel = async() => {
      this.stopContinuation?.(),
        this.stopProgress?.(),
        await baseCancel()
    },
      window.addEventListener(
        "pagehide",
        () => {
          this.stopProgress?.(), this.stopContinuation?.()
        },
        { once: true }
      )
  }
  getSiteName() {
    return "adpTaxCredits"
  }
  getElementRulesRequestUrl() {
    return location.origin + location.pathname
  }
  canFillRegularAnswersIncrementally() {
    return false
  }
  getFieldHandlers() {
    return Object.fromEntries([(0, _enums.FIELD_TYPE).TEXT, (0, _enums.FIELD_TYPE).DATE, (0, _enums.FIELD_TYPE).RADIOGROUP].map(fieldType => [fieldType, { handler: _operations.fillField, options: { expectArray: true } }]))
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  async filterNewComboQuestionRules(rules) {
    return rules.filter(rule => !rule.manualOnly && !(0, _rules.hasValue)(rule))
  }
  async doFillForm(fromAgent = false) {
    this.stopContinuation?.(),
      this.stopProgress?.(),
      await this.initializeFillForm();
    let rules = (0, _rules.extractRules)();
    if (this.progressTracker.setFieldsRequiredStatus(rules),
      rules.some(rule => /^(SSN|ConfirmSSN)$/.test(rule.questionId) && !(0, _rules.hasValue)(rule))) {
      let autofillInfo = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null);
      await (0, _ssn2.fillExplicitSsn)(
        (0, _ssn.readExplicitSsn)(autofillInfo),
        document,
        () => this.fillCancel.signal.aborted
      )
    }
    let pendingRules = rules.filter(rule => !rule.manualOnly && !(0, _rules.hasValue)(rule));
    if (pendingRules.length) {
      let answersResult = await this.fetchFormAnswers(pendingRules, fromAgent);
      if ("string" == typeof answersResult) return answersResult;
      await this.fillRegularFields(pendingRules)
    }
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    if ("string" == typeof comboResult) return comboResult;
    for (let rule of (0, _rules.extractRules)())
      (0, _rules.hasValue)(rule)
        ? this.progressTracker.updateFilledProgress(rule.label)
        : this.progressTracker.updateMissedProgress(rule.label);
    return this.stopProgress = (0, _progress.watchProgress)(this.progressTracker),
      this.stopContinuation = (0, _continuation.watchNextPage)(async() => {
        window.top?.postMessage({ type: _enums.MESSAGE_EVENTS.autoFillStartFromIframe }, "*");
        try {
          await this.fillForm(fromAgent)
        } finally {
          window.top?.postMessage({ type: _enums.MESSAGE_EVENTS.autoFillCompleteFromIframe }, "*")
        }
      }),
      this.finalizeFillForm()
  }
  submitApplication() {
    _rules.getNavigationButton()?.element.click()
  }
}
