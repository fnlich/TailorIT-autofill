import { createElement, createRoot } from "../../platform/react-stub";
import { TextareaGenerateButtonLayer } from "../../platform/textarea-generate-button";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { IFRAME_EVENTS } from "../../constants/enums";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { delay } from "../../utils/delay";
import { buildGoHireIframeAutofillData } from "./iframe-data";
import { fillCheckboxField } from "./checkbox";
import { fillInputField, fillSelectField, uploadResume } from "./operations";
import { installGoHireTextareaLabelObserver, extractRules, getCoverLetterStatus, getFormSnapshot } from "./rules";
import { WIDGET_IFRAME_SELECTOR, EDIT_AI_ROOT_ID, APPLY_BUTTON_XPATH } from "../../constants/sites/gohire";
function isInGoHireWidgetIframe() {
  const url = new URL(window.location.href);
  return window.top !== window.self && url.hostname === "app.gohire.io" && url.pathname.startsWith("/widget/");
}
function mountTextareaGenerateButtonLayer() {
  if (!isInGoHireWidgetIframe() || document.getElementById(EDIT_AI_ROOT_ID)) return;
  const rootElement = document.createElement("div");
  rootElement.id = EDIT_AI_ROOT_ID;
  rootElement.style.display = "contents";
  (document.body || document.documentElement).appendChild(rootElement);
  createRoot(rootElement).render(createElement(TextareaGenerateButtonLayer));
}
export class GoHire extends BaseFiller {
  declare disableUploadResume: any;
  declare iframeFillPromise: any;
  constructor() {
    super();
    this.iframeFillPromise = null;
    installGoHireTextareaLabelObserver();
    mountTextareaGenerateButtonLayer();
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputField(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values)
    };
  }
  async doFillForm(fromAgent = false) {
    return window.top === window.self ? this.fillFormInWidgetIframe(fromAgent) : (this.iframeFillPromise || (this.iframeFillPromise = (async () => {
      await this.waitForFillingData();
      return super.doFillForm(fromAgent);
    })().finally(() => {
      this.iframeFillPromise = null;
    })), this.iframeFillPromise);
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "gohire";
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCoverLetterStatus());
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return '//button[contains(normalize-space(.), "Submit") and not(@disabled)]';
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(this.getSubmitButtonSelector()) as HTMLButtonElement;
    submitButton?.click();
  }
  async fillFormInWidgetIframe(fromAgent) {
    await this.waitForFillingData();
    const widgetIframe = (await this.openAndWaitForWidgetIframe()) as HTMLIFrameElement;
    if (!widgetIframe?.contentWindow || !widgetIframe.src) return this.progressTracker.generateFinalProgress();
    await this.waitForIframeReady(widgetIframe);
    await this.syncIframeAutofillData(widgetIframe);
    const fillResult = await this.waitForIframeAutofillResult(widgetIframe, fromAgent);
    return fillResult || this.progressTracker.generateFinalProgress();
  }
  async waitForFillingData() {
    for (let attempt = 0; attempt < 50; attempt++) {
      if (this.resumeInfo) return;
      await delay(100);
    }
  }
  async openAndWaitForWidgetIframe() {
    const existingIframe = this.getWidgetIframe();
    if (existingIframe) return existingIframe;
    const applyButton = getFirstOrderedNodeSafe(APPLY_BUTTON_XPATH) as HTMLButtonElement;
    applyButton?.click();
    for (let attempt = 0; attempt < 60; attempt++) {
      const widgetIframe = this.getWidgetIframe() as HTMLIFrameElement;
      if (widgetIframe?.contentWindow && widgetIframe.src) return widgetIframe;
      await delay(250);
    }
    return null;
  }
  getWidgetIframe() {
    return document.querySelector(WIDGET_IFRAME_SELECTOR);
  }
  async waitForIframeReady(iframe) {
    await new Promise(resolve => {
      let isSettled = false;
      let pingTimer = null;
      const finish = () => {
        if (!isSettled) {
          isSettled = true;
          window.removeEventListener("message", handleMessage);
          if (pingTimer) clearInterval(pingTimer);
          resolve();
        }
      };
      const handleMessage = event => {
        if (event.source === iframe.contentWindow && event.data?.type === IFRAME_EVENTS.IFRAME_LOADED) finish();
      };
      window.addEventListener("message", handleMessage);
      const startTime = Date.now();
      pingTimer = setInterval(() => {
        iframe.contentWindow?.postMessage({
          type: IFRAME_EVENTS.REQUEST_IFRAME_LOADED,
          url: iframe.src
        }, "*");
        if (Date.now() - startTime > 10000) finish();
      }, 300);
    });
  }
  async syncIframeAutofillData(iframe) {
    for (let attempt = 0; attempt < 3; attempt++) {
      iframe.contentWindow?.postMessage({
        type: IFRAME_EVENTS.UPDATE_IFRAME_DATA,
        data: buildGoHireIframeAutofillData({
          resumeInfo: this.resumeInfo,
          disableUploadResume: this.disableUploadResume,
          coverLetter: this.coverLetter,
          token: this.token,
          currentJobId: resolveCurrentJobId()
        }),
        url: iframe.src
      }, "*");
      await delay(200);
    }
  }
  async waitForIframeAutofillResult(iframe, fromAgent) {
    return new Promise(resolve => {
      let isSettled = false;
      let executeTimer = null;
      let timeoutTimer = null;
      const finish = result => {
        if (!isSettled) {
          isSettled = true;
          window.removeEventListener("message", handleMessage);
          if (executeTimer) clearTimeout(executeTimer);
          if (timeoutTimer) clearTimeout(timeoutTimer);
          resolve(result);
        }
      };
      const requestExecute = () => {
        iframe.contentWindow?.postMessage({
          type: IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
          data: {
            timestamp: Date.now(),
            fromAgent
          },
          url: iframe.src
        }, "*");
      };
      const handleMessage = event => {
        if (event.source === iframe.contentWindow && event.data?.type === MESSAGE_EVENTS.autoFillResultFromIframe) finish(event.data.data);
      };
      window.addEventListener("message", handleMessage);
      executeTimer = setTimeout(requestExecute, 300);
      timeoutTimer = setTimeout(() => finish(null), 70000);
    });
  }
}
