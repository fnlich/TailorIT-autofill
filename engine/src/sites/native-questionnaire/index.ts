import { waitForCondition } from "../../fill/methods/observer";
import { BaseFiller } from "../base-filler";
import { MESSAGE_EVENTS, FIELD_TYPE } from "../../constants/core-enums";
import { saveContinuation, clearContinuation, takeContinuation } from "./continuation";
import { fillField } from "./operations";
import { questionnaireProgressOptions } from "./progress";
import { isSidebarReady } from "./readiness";
import { hasValue } from "./rules";
import { watchFormTransition } from "./transition";
export class NativeQuestionnaire extends BaseFiller {
  /** 2026-12-10 (the audit's review, B-6): the questionnaire goes on by itself on its next page (its continuation,
   *  saved in the page's session storage, restored when the filler is made there): the only fillers the worker's wake
   *  makes on a new page (fill/crawler/factory.ts continuesOnNextPage). */
  static continuesOnNextPage = true;
  declare continuationActive: any;
  declare continuationFromAgent: any;
  identifySurvey?(...args: any[]): any;
  navigationButton?(...args: any[]): any;
  readRules?(...args: any[]): any;
  declare restoring: any;
  declare stopTransition: any;
  async prepareExplicitFields() {}
  afterFill() {}
  supportsInPageContinuation() {
    return false;
  }
  signature() {
    const rules = this.readRules();
    return rules.length ? JSON.stringify(rules.map(rule => [rule.$input?.id, rule.label])) : "";
  }
  armContinuation() {
    const survey = this.identifySurvey(location.href);
    const signature = this.signature();
    if (this.continuationActive && survey && signature) {
      console.info("[NativeQuestionnaireContinuation] armed");
      this.stopTransition?.();
      saveContinuation(sessionStorage, {
        survey,
        signature,
        at: Date.now(),
        fromAgent: this.continuationFromAgent,
        resumeId: this.resumeInfo?.id,
        tailorId: this.resumeInfo?.tailorId
      });
      if (this.supportsInPageContinuation()) this.stopTransition = watchFormTransition(document, signature, () => this.signature(), () => {
        this.restoreContinuation(true).catch(() => {
          this.restoring = false;
          clearContinuation(sessionStorage);
        });
      });
    }
  }
  constructor() {
    super();
    this.continuationActive = false;
    this.continuationFromAgent = false;
    this.restoring = false;
    const originalCancel = this.cancel;
    this.cancel = async () => {
      this.dropContinuation();
      await originalCancel();
    };
    document.addEventListener("click", event => {
      const navigationButton = this.navigationButton();
      if (navigationButton && (event.target === navigationButton || navigationButton.contains(event.target))) this.armContinuation();
    }, true);
    this.restoreContinuation().catch(() => {
      console.info("[NativeQuestionnaireContinuation] restore-error");
      this.restoring = false;
      clearContinuation(sessionStorage);
    });
  }
  /**
   * 2026-12-10 (the audit's review, B-1): the reference's cancel without its fill's stop, which the driver calls where
   * the worker did not take the questionnaire's own fill on as the person's run, or the person stopped the run that
   * armed it: the next page's continuation saved in the page's session storage goes, the in-page watch stops, and the
   * questionnaire's Next arms nothing more until the person's next run.
   */
  dropContinuation() {
    this.stopTransition?.();
    this.restoring = false;
    this.continuationActive = false;
    clearContinuation(sessionStorage);
  }
  async restoreContinuation(isInPage = false) {
    const isFormReady = await waitForCondition(() => !!this.signature(), {
      timeout: 120000,
      interval: 200
    });
    if (!isFormReady) {
      console.info("[NativeQuestionnaireContinuation] form-not-ready");
      return;
    }
    const navigationType = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)?.type || "navigate";
    const continuation = takeContinuation(sessionStorage, location.href, this.signature(), isInPage ? "navigate" : navigationType, Date.now(), url => this.identifySurvey(url));
    if (!continuation) {
      console.info("[NativeQuestionnaireContinuation] no-matching-intent");
      return;
    }
    this.restoring = true;
    const sidebarReady = await waitForCondition(() => isSidebarReady(), {
      timeout: 120000,
      interval: 200
    });
    if (!sidebarReady) {
      console.info("[NativeQuestionnaireContinuation] sidebar-not-ready");
      this.restoring = false;
      return;
    }
    if (this.restoring) {
      this.resumeInfo = {
        id: continuation.resumeId,
        tailorId: continuation.tailorId
      };
      window.top?.postMessage({
        type: MESSAGE_EVENTS.autoFillStartFromIframe
      }, "*");
      try {
        console.info("[NativeQuestionnaireContinuation] resume-autofill");
        await this.fillForm(continuation.fromAgent);
      } finally {
        this.restoring = false;
        window.top?.postMessage({
          type: MESSAGE_EVENTS.autoFillCompleteFromIframe
        }, "*");
      }
    }
  }
  getFieldHandlers() {
    return Object.fromEntries([FIELD_TYPE.TEXT, FIELD_TYPE.SELECT, FIELD_TYPE.RADIOGROUP, FIELD_TYPE.CHECKBOX].map(fieldType => [fieldType, {
      handler: (rule, answer) => fillField(rule, answer, () => this.armContinuation()),
      options: {
        expectArray: true
      }
    }]));
  }
  async extractFormRules() {
    return this.readRules();
  }
  canFillRegularAnswersIncrementally() {
    return false;
  }
  getElementRulesRequestUrl() {
    return location.origin + location.pathname;
  }
  async doFillForm(fromAgent = false) {
    this.stopTransition?.();
    this.restoring = false;
    clearContinuation(sessionStorage);
    this.continuationActive = true;
    this.continuationFromAgent = fromAgent;
    await this.initializeFillForm();
    await this.prepareExplicitFields();
    const rules = await this.extractFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const fillableRules = rules.filter(rule => !rule.manualOnly && !hasValue(rule));
    if (fillableRules.length) {
      const answersResult = await this.fetchFormAnswers(fillableRules, fromAgent);
      if (typeof answersResult === "string") return answersResult;
      await this.fillRegularFields(fillableRules);
    }
    for (const rule of (this.afterFill(), rules)) if (hasValue(rule)) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
    this.watchManualFieldProgress(rules, questionnaireProgressOptions(() => this.readRules(), this.progressTracker));
    return this.finalizeFillForm();
  }
  submitApplication() {
    this.navigationButton()?.click();
  }
}
