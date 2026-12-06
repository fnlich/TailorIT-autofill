var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Adobe", () => Adobe);
var _messaging = require("@plasmohq/messaging"),
  _filler = require("~contents/shared/filler"),
  _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _rules = require("~contents/methods/rules"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _siteRulesSession = require("~contents/shared/site-rules-session"),
  _resolve = require("~core/site-rules/resolve"),
  _trace = require("~utils/trace"),
  _track = require("~contents/methods/track"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _string = require("~utils/string"),
  _falconResponseAccumulator = require("~contents/sites/falcon-response-accumulator"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules2 = require("./rules"),
  _style = require("./style"),
  _trackingSnapshot = require("./tracking-snapshot");
let SITE_NAME = "adobe";
class Adobe {
  constructor() {
    this.timeTrace = { rulesParseStartTime: 0, requestStartTime: 0, fillStartTime: 0 },
      this.lastAutofillTrackingBaseline = { formSnapshot: {}, additionalFormSnapshotData: {} },
      this.submitSnapshotAbortController = null,
      this.falconResponseAccumulator = new _falconResponseAccumulator.FalconResponseAccumulator,
      (0, _style.injectAdobeApplyPageLayoutFix)(),
      this.progressTracker = new _filler.ProgressTracker,
      this.taskQueue = new _filler.TaskQueue,
      this.fillCancel = (0, _cancellation.createCancellation)(
        () => this.taskQueue.clear(),
        this.progressTracker.setCurrentField
      ),
      this.cancel = this.fillCancel.cancel,
      this.skip = this.fillCancel.skip,
      this.createOperationHandler = (0, _answer.createOperationHandlerFactory)(
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      ),
      this.operationConfig = {
        [_enums.FIELD_TYPE.TEXT]: this.createOperationHandler((rule, value) => (0, _operations.fillInputTextField)(rule.$input, value)),
        [_enums.FIELD_TYPE.DATE]: this.createOperationHandler((rule, value) => (0, _operations.fillDateField)(rule.$input, value)),
        [_enums.FIELD_TYPE.SELECT]: this.createOperationHandler(
          (rule, values) => (0, _operations.fillSelectField)(rule, values),
          { expectArray: true }
        ),
        [_enums.FIELD_TYPE.CHECKBOX]: this.createOperationHandler(
          (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
          { expectArray: true }
        ),
        [_enums.FIELD_TYPE.RADIOGROUP]: this.createOperationHandler(
          (rule, values) => (0, _operations.fillRadioGroupField)(rule, values),
          { expectArray: true }
        )
      }
  }
  getSiteName() {
    return SITE_NAME
  }
  async fillForm(forceRefresh = false) {
    return this.fillCancel.wrap(async() => {
      let session = await (0, _siteRulesSession.beginSiteRulesSession)(this.getSiteName());
      return ((0, _cancellation.checkpoint)(),
        "off" === session.killswitchMode)
        ? ((0, _trace.trackEvent)("autofill_killswitch_block", {
          site: this.getSiteName(),
          mode: "off",
          rule_version: session.trackingParams.rule_version
        }),
          _resolve.KILLSWITCH_BLOCKED)
        : this.doFillForm(forceRefresh)
    })
  }
  async doFillForm(forceRefresh) {
    this.resetFalconResponseAccumulator(),
      this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear();
    let{ rules: rules, task: coverLetterTask } = (0, _coverLetter.prepareCoverLetterFillTask)({
      rules: (0, _rules2.extractRules)(),
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId
    });
    this.progressTracker.setFieldsRequiredStatus(rules);
    try {
      if (!this.token) {
        let pageUrl = (0, _utils.removeEndStrings)(window.location.href);
        try {
          let parsedUrl = new URL(pageUrl);
          parsedUrl.hostname.includes("adobe.com")
            && (parsedUrl.searchParams.delete("stepname"),
              parsedUrl.searchParams.delete("step"),
              pageUrl = parsedUrl.toString())
        } catch (error) {
          console.error("Error parsing URL:", error)
        }
        this.token = await (0, _messaging.sendToBackground)({ name: "getSiteToken", body: { url: pageUrl } })
      }
      this.timeTrace.requestStartTime = Date.now();
      let falconRunEpoch = this.captureFalconResponseRun(),
        elementRulesResponse = await (0, _answer.getElementRules)(
          (0, _rules.filterRulesByLabel)(rules, ["Country", "Country / Territory", "Today’s Date"]),
          "adobe",
          this.token,
          forceRefresh,
          this.resumeInfo.id,
          this.resumeInfo.tailorId
        );
      this.recordFalconResponse(elementRulesResponse, falconRunEpoch),
        this.answer = (0, _answer2.formatAnswer)(elementRulesResponse),
        this.timeTrace.fillStartTime = Date.now()
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      console.error("Unknown error occurred:", error)
    }
    (0, _cancellation.checkpoint)(),
      this.bindAdobeSnapshotTrackingButtons();
    let eduRules = (0, _rules2.getEduRules)();
    (0, _dom.setSectionResultFocusRules)("education", eduRules);
    let educationOperations = (0, _answer.getEducationOperations)(eduRules, this.answer.education || [], this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => {
          eduRules.length > 0 && this.progressTracker.updateFilledProgress("Education")
        },
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      }),
      currentPageField = (0, _rules2.getCurrencyPageField)(),
      isMyInformationPage = !currentPageField || currentPageField.includes("My Information"),
      regularRules = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT),
      orderedRules = regularRules;
    if (isMyInformationPage) {
      let radioRules = regularRules.filter(rule => rule.type === _enums.FIELD_TYPE.RADIOGROUP),
        selectRules = regularRules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT),
        otherRules = regularRules.filter(rule => rule.type !== _enums.FIELD_TYPE.RADIOGROUP && rule.type !== _enums.FIELD_TYPE.SELECT);
      orderedRules = [...radioRules, ...selectRules, ...otherRules]
    }
    let operations = [
      ...(0, _answer.getRegularOperations)(
        (0, _coverLetter.withoutCoverLetterRules)(orderedRules),
        this.answer.regular,
        this.operationConfig
      ),
      ...educationOperations
    ];
    for (let i = 0; i < operations.length; i++) {
      let operation = operations[i];
      this.taskQueue.add(async() => {
        await operation(),
          i < operations.length - 1 && await (0, _delay.delay)(200 + 200 * Math.random())
      })
    }
    await this.taskQueue.run(),
      this.progressTracker.updateFilledProgress("Country"),
      this.progressTracker.updateFilledProgress("Country Phone Code"),
      this.progressTracker.updateFilledProgress("Employment"),
      this.progressTracker.updateFilledProgress("Today’s Date"),
      await (0, _delay.delay)(300),
      this.taskQueue.add(_operations.fillAgreementCheckbox),
      await this.taskQueue.run(),
      !this.disableUploadResume && isMyInformationPage
        ? this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        })
        : this.progressTracker.updateMissedProgress("Resume/CV"),
      await this.taskQueue.run(),
      (0, _cancellation.checkpoint)(),
      await (0, _coverLetter.fillPreparedCoverLetterTask)({
        task: coverLetterTask,
        coverLetter: this.coverLetter,
        answer: this.answer,
        operationConfig: this.operationConfig,
        updateMissedProgress: this.progressTracker.updateMissedProgress
      }),
      await this.scrollToLastFilledSection(orderedRules),
      this.lastAutofillTrackingBaseline = (0, _trackingSnapshot.buildAdobeAutofillTrackingBaseline)(
        await (0, _trackingSnapshot.waitForSettledAdobeTrackingSnapshot)(),
        this.getFalconResponseAnswerForTracking()
      );
    let{ formSnapshot: formSnapshot, additionalFormSnapshotData: additionalFormSnapshotData } = this.lastAutofillTrackingBaseline;
    (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace);
    let finalProgress = this.progressTracker.generateFinalProgress();
    return window.top?.postMessage(
      _string.cleanObject({
        type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
        data: _string.cleanObject({
          ...finalProgress,
          formSnapshot: { ...formSnapshot, ...additionalFormSnapshotData }
        })
      }),
      { targetOrigin: "*" }
    ),
      finalProgress
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(
      '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]',
      document.body
    );
    submitButton && submitButton.click()
  }
  cancelAutoFill() {
    this.submitSnapshotAbortController?.abort(),
      this.submitSnapshotAbortController = null,
      this.taskQueue.clear()
  }
  bindAdobeSnapshotTrackingButtons() {
    this.submitSnapshotAbortController?.abort(),
      this.submitSnapshotAbortController = (0, _trackingSnapshot.bindAdobeSnapshotTracking)({
        getAnswer: () => this.getFalconResponseAnswerForTracking(),
        getAutofillSnapshot: () => this.lastAutofillTrackingBaseline,
        setAutofillSnapshot: snapshot => {
          this.lastAutofillTrackingBaseline = snapshot
        },
        fieldStatus: this.progressTracker.fieldStatus,
        timeTrace: this.timeTrace
      })
  }
  resetFalconResponseAccumulator() {
    this.falconResponseAccumulator.reset()
  }
  captureFalconResponseRun() {
    return this.falconResponseAccumulator.captureEpoch()
  }
  recordFalconResponse(response, epoch) {
    this.falconResponseAccumulator.record(response, epoch)
  }
  getFalconResponseAnswerForTracking() {
    return this.falconResponseAccumulator.current()
  }
  async scrollToLastFilledSection(rules) {
    let lastFilledRule = null;
    for (let i = rules.length - 1; i >= 0; i--) {
      let rule = rules[i];
      if (rule.$input || rule.$label) {
        let input = rule.$input;
        if (input) {
          let hasValue = input.value || input.checked;
          if (hasValue) {
            lastFilledRule = rule;
            break
          }
        }
        if (rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
          let checkboxes = rule.$checkboxs || [];
          if (checkboxes.some(checkbox => checkbox.checked)) {
            lastFilledRule = rule;
            break
          }
        }
      }
    }
    if (lastFilledRule) {
      let targetElement = lastFilledRule.$input || lastFilledRule.$label;
      if (targetElement) {
        let sectionContainer = targetElement.closest('div.form-group, fieldset, div[class*="field-"]');
        sectionContainer
          ? (await (0, _delay.delay)(200),
            sectionContainer.scrollIntoView({ behavior: "smooth", block: "center" }))
          : (await (0, _delay.delay)(200),
            targetElement.scrollIntoView({ behavior: "smooth", block: "center" }))
      }
    }
  }
}
