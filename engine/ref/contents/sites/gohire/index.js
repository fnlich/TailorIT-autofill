var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "GoHire", () => GoHire);
var _react = require("react"),
  _client = require("react-dom/client"),
  _textareaGenerateButton = require("~components/TextareaGenerateButton"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _enums2 = require("~enums"),
  _currentJobId = require("~utils/current-job-id"),
  _delay = require("~utils/delay"),
  _iframeData = require("./iframe-data"),
  _checkbox = require("./checkbox"),
  _operations = require("./operations"),
  _rules = require("./rules");
let WIDGET_IFRAME_SELECTOR = 'iframe[src*="app.gohire.io/widget/"]',
  EDIT_AI_ROOT_ID = "tailorit-gohire-edit-ai-root",
  APPLY_BUTTON_XPATH = '//a[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")] | //button[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")]';
function isInGoHireWidgetIframe() {
  let url = new URL(window.location.href);
  return window.top !== window.self && "app.gohire.io" === url.hostname && url.pathname.startsWith("/widget/")
}
function mountTextareaGenerateButtonLayer() {
  if (!isInGoHireWidgetIframe() || document.getElementById(EDIT_AI_ROOT_ID)) return;
  let rootElement = document.createElement("div");
  rootElement.id = EDIT_AI_ROOT_ID,
    rootElement.style.display = "contents",
    (document.body || document.documentElement).appendChild(rootElement),
    (0, _client.createRoot)(rootElement)
      .render((0, _react.createElement)(_textareaGenerateButton.TextareaGenerateButtonLayer))
}
class GoHire extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.iframeFillPromise = null,
      (0, _rules.installGoHireTextareaLabelObserver)(),
      mountTextareaGenerateButtonLayer()
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputField)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _checkbox.fillCheckboxField)(rule, values)
    }
  }
  async doFillForm(fromAgent = false) {
    return window.top === window.self
      ? this.fillFormInWidgetIframe(fromAgent)
      : (this.iframeFillPromise
        || (this.iframeFillPromise = (async() => (await this.waitForFillingData(), super.doFillForm(fromAgent)))()
          .finally(() => {
            this.iframeFillPromise = null
          })),
        this.iframeFillPromise)
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "gohire"
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _rules.getCoverLetterStatus)())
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
  getSubmitButtonSelector() {
    return '//button[contains(normalize-space(.), "Submit") and not(@disabled)]'
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(this.getSubmitButtonSelector());
    submitButton?.click()
  }
  async fillFormInWidgetIframe(fromAgent) {
    await this.waitForFillingData();
    let widgetIframe = await this.openAndWaitForWidgetIframe();
    if (!widgetIframe?.contentWindow || !widgetIframe.src) return this.progressTracker.generateFinalProgress();
    await this.waitForIframeReady(widgetIframe),
      await this.syncIframeAutofillData(widgetIframe);
    let fillResult = await this.waitForIframeAutofillResult(widgetIframe, fromAgent);
    return fillResult || this.progressTracker.generateFinalProgress()
  }
  async waitForFillingData() {
    for (let attempt = 0; attempt < 50; attempt++) {
      if (this.resumeInfo) return;
      await (0, _delay.delay)(100)
    }
  }
  async openAndWaitForWidgetIframe() {
    let existingIframe = this.getWidgetIframe();
    if (existingIframe) return existingIframe;
    let applyButton = (0, _xpath.getFirstOrderedNodeSafe)(APPLY_BUTTON_XPATH);
    applyButton?.click();
    for (let attempt = 0; attempt < 60; attempt++) {
      let widgetIframe = this.getWidgetIframe();
      if (widgetIframe?.contentWindow && widgetIframe.src) return widgetIframe;
      await (0, _delay.delay)(250)
    }
    return null
  }
  getWidgetIframe() {
    return document.querySelector(WIDGET_IFRAME_SELECTOR)
  }
  async waitForIframeReady(iframe) {
    await new Promise(resolve => {
      let isSettled = false,
        pingTimer = null,
        finish = () => {
          isSettled
            || (isSettled = true,
              window.removeEventListener("message", handleMessage),
              pingTimer && clearInterval(pingTimer),
              resolve())
        },
        handleMessage = event => {
          event.source === iframe.contentWindow && event.data?.type === _enums2.IFRAME_EVENTS.IFRAME_LOADED && finish()
        };
      window.addEventListener("message", handleMessage);
      let startTime = Date.now();
      pingTimer = setInterval(
        () => {
          iframe.contentWindow?.postMessage(
            { type: _enums2.IFRAME_EVENTS.REQUEST_IFRAME_LOADED, url: iframe.src },
            "*"
          ),
            Date.now() - startTime > 1e4 && finish()
        },
        300
      )
    })
  }
  async syncIframeAutofillData(iframe) {
    for (let attempt = 0; attempt < 3; attempt++)
      iframe.contentWindow?.postMessage(
        {
          type: _enums2.IFRAME_EVENTS.UPDATE_IFRAME_DATA,
          data: _iframeData.buildGoHireIframeAutofillData({
            resumeInfo: this.resumeInfo,
            disableUploadResume: this.disableUploadResume,
            coverLetter: this.coverLetter,
            token: this.token,
            currentJobId: _currentJobId.resolveCurrentJobId()
          }),
          url: iframe.src
        },
        "*"
      ),
        await (0, _delay.delay)(200)
  }
  async waitForIframeAutofillResult(iframe, fromAgent) {
    return new Promise(resolve => {
      let isSettled = false,
        executeTimer = null,
        timeoutTimer = null,
        finish = result => {
          isSettled
            || (isSettled = true,
              window.removeEventListener("message", handleMessage),
              executeTimer && clearTimeout(executeTimer),
              timeoutTimer && clearTimeout(timeoutTimer),
              resolve(result))
        },
        requestExecute = () => {
          iframe.contentWindow?.postMessage(
            {
              type: _enums2.IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
              data: { timestamp: Date.now(), fromAgent: fromAgent },
              url: iframe.src
            },
            "*"
          )
        },
        handleMessage = event => {
          event.source === iframe.contentWindow
            && event.data?.type === _enums.MESSAGE_EVENTS.autoFillResultFromIframe
            && finish(event.data.data)
        };
      window.addEventListener("message", handleMessage),
        executeTimer = setTimeout(requestExecute, 300),
        timeoutTimer = setTimeout(() => finish(null), 7e4)
    })
  }
}
