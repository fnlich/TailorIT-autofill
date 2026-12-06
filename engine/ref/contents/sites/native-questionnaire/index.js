var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "NativeQuestionnaire", () => NativeQuestionnaire);
var _observer = require("~contents/methods/observer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _continuation = require("./continuation"),
  _operations = require("./operations"),
  _progress = require("./progress"),
  _readiness = require("./readiness"),
  _rules = require("./rules"),
  _transition = require("./transition");
class NativeQuestionnaire extends _baseFiller.BaseFiller {
  async prepareExplicitFields() {}
  afterFill() {}
  supportsInPageContinuation() {
    return false
  }
  signature() {
    let rules = this.readRules();
    return rules.length ? JSON.stringify(rules.map(rule => [rule.$input?.id, rule.label])) : ""
  }
  armContinuation() {
    let survey = this.identifySurvey(location.href),
      signature = this.signature();
    this.continuationActive
      && survey
      && signature
      && (console.info("[NativeQuestionnaireContinuation] armed"),
        this.stopTransition?.(),
        (0, _continuation.saveContinuation)(sessionStorage, {
          survey: survey,
          signature: signature,
          at: Date.now(),
          fromAgent: this.continuationFromAgent,
          resumeId: this.resumeInfo?.id,
          tailorId: this.resumeInfo?.tailorId
        }),
        this.supportsInPageContinuation()
          && (this.stopTransition = (0, _transition.watchFormTransition)(document, signature, () => this.signature(), () => {
            this.restoreContinuation(true)
              .catch(() => {
                this.restoring = false,
                  (0, _continuation.clearContinuation)(sessionStorage)
              })
          })))
  }
  constructor() {
    super(),
      this.continuationActive = false,
      this.continuationFromAgent = false,
      this.restoring = false;
    let originalCancel = this.cancel;
    this.cancel = async() => {
      this.stopTransition?.(),
        this.restoring = false,
        this.continuationActive = false,
        (0, _continuation.clearContinuation)(sessionStorage),
        await originalCancel()
    },
      document.addEventListener(
        "click",
        event => {
          let navigationButton = this.navigationButton();
          navigationButton
            && (event.target === navigationButton || navigationButton.contains(event.target))
            && this.armContinuation()
        },
        true
      ),
      this.restoreContinuation()
        .catch(() => {
          console.info("[NativeQuestionnaireContinuation] restore-error"),
            this.restoring = false,
            (0, _continuation.clearContinuation)(sessionStorage)
        })
  }
  async restoreContinuation(isInPage = false) {
    let isFormReady = await (0, _observer.waitForCondition)(() => !!this.signature(), { timeout: 12e4, interval: 200 });
    if (!isFormReady) {
      console.info("[NativeQuestionnaireContinuation] form-not-ready");
      return
    }
    let navigationType = performance.getEntriesByType("navigation")[0]?.type || "navigate",
      continuation = (0, _continuation.takeContinuation)(
        sessionStorage,
        location.href,
        this.signature(),
        isInPage ? "navigate" : navigationType,
        Date.now(),
        url => this.identifySurvey(url)
      );
    if (!continuation) {
      console.info("[NativeQuestionnaireContinuation] no-matching-intent");
      return
    }
    this.restoring = true;
    let sidebarReady = await (0, _observer.waitForCondition)(
      () => (0, _readiness.isSidebarReady)(),
      { timeout: 12e4, interval: 200 }
    );
    if (!sidebarReady) {
      console.info("[NativeQuestionnaireContinuation] sidebar-not-ready"),
        this.restoring = false;
      return
    }
    if (this.restoring) {
      this.resumeInfo = { id: continuation.resumeId, tailorId: continuation.tailorId },
        window.top?.postMessage({ type: _enums.MESSAGE_EVENTS.autoFillStartFromIframe }, "*");
      try {
        console.info("[NativeQuestionnaireContinuation] resume-autofill"),
          await this.fillForm(continuation.fromAgent)
      } finally {
        this.restoring = false,
          window.top?.postMessage({ type: _enums.MESSAGE_EVENTS.autoFillCompleteFromIframe }, "*")
      }
    }
  }
  getFieldHandlers() {
    return Object.fromEntries([
      (0, _enums.FIELD_TYPE).TEXT,
      (0, _enums.FIELD_TYPE).SELECT,
      (0, _enums.FIELD_TYPE).RADIOGROUP,
      (0, _enums.FIELD_TYPE).CHECKBOX
    ].map(fieldType => [
      fieldType,
      {
        handler: (rule, answer) => (0, _operations.fillField)(rule, answer, () => this.armContinuation()),
        options: { expectArray: true }
      }
    ]))
  }
  async extractFormRules() {
    return this.readRules()
  }
  canFillRegularAnswersIncrementally() {
    return false
  }
  getElementRulesRequestUrl() {
    return location.origin + location.pathname
  }
  async doFillForm(fromAgent = false) {
    this.stopTransition?.(),
      this.restoring = false,
      (0, _continuation.clearContinuation)(sessionStorage),
      this.continuationActive = true,
      this.continuationFromAgent = fromAgent,
      await this.initializeFillForm(),
      await this.prepareExplicitFields();
    let rules = await this.extractFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let fillableRules = rules.filter(rule => !rule.manualOnly && !(0, _rules.hasValue)(rule));
    if (fillableRules.length) {
      let answersResult = await this.fetchFormAnswers(fillableRules, fromAgent);
      if ("string" == typeof answersResult) return answersResult;
      await this.fillRegularFields(fillableRules)
    }
    for (let rule of (this.afterFill(), rules))
      (0, _rules.hasValue)(rule)
        ? this.progressTracker.updateFilledProgress(rule.label)
        : this.progressTracker.updateMissedProgress(rule.label);
    return this.watchManualFieldProgress(
      rules,
      (0, _progress.questionnaireProgressOptions)(() => this.readRules(), this.progressTracker)
    ),
      this.finalizeFillForm()
  }
  submitApplication() {
    this.navigationButton()?.click()
  }
}
