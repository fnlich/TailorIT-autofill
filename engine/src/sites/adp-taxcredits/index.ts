import { sendToBackground } from "../../platform/messaging";
import { BaseFiller } from "../base-filler";
import { readExplicitSsn } from "../jobcredits/ssn";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { watchNextPage } from "./continuation";
import { fillField } from "./operations";
import { watchProgress } from "./progress";
import { extractRules, hasValue, getNavigationButton } from "./rules";
import { fillExplicitSsn } from "./ssn";
export class AdpTaxCredits extends BaseFiller {
  declare stopContinuation: any;
  declare stopProgress: any;
  constructor() {
    super();
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 800;
    const baseCancel = this.cancel;
    this.cancel = async () => {
      this.dropContinuation();
      this.stopProgress?.();
      await baseCancel();
    };
    window.addEventListener("pagehide", () => {
      this.stopProgress?.();
      this.stopContinuation?.();
    }, {
      once: true
    });
  }
  /** 2026-12-10 (the audit's review, B-1): the screening's watch for its next page stops (the driver's call where the
   *  worker did not take the screening's own fill on as the person's run, or the person stopped the run that armed it),
   *  so its next Continue fills nothing by itself. */
  dropContinuation() {
    this.stopContinuation?.();
    this.stopContinuation = null;
  }
  getSiteName() {
    return "adpTaxCredits";
  }
  getElementRulesRequestUrl() {
    return location.origin + location.pathname;
  }
  canFillRegularAnswersIncrementally() {
    return false;
  }
  getFieldHandlers() {
    return Object.fromEntries([FIELD_TYPE.TEXT, FIELD_TYPE.DATE, FIELD_TYPE.RADIOGROUP].map(fieldType => [fieldType, {
      handler: fillField,
      options: {
        expectArray: true
      }
    }]));
  }
  async extractFormRules() {
    return extractRules();
  }
  async filterNewComboQuestionRules(rules) {
    return rules.filter(rule => !rule.manualOnly && !hasValue(rule));
  }
  async doFillForm(fromAgent = false) {
    this.stopContinuation?.();
    this.stopProgress?.();
    await this.initializeFillForm();
    const rules = extractRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (rules.some(rule => /^(SSN|ConfirmSSN)$/.test(rule.questionId) && !hasValue(rule))) {
      const autofillInfo = await sendToBackground({
        name: "getAutofillInfo",
        body: {
          forceRefresh: true
        }
      }).catch(() => null);
      await fillExplicitSsn(readExplicitSsn(autofillInfo), document, () => this.fillCancel.signal.aborted);
    }
    const pendingRules = rules.filter(rule => !rule.manualOnly && !hasValue(rule));
    if (pendingRules.length) {
      const answersResult = await this.fetchFormAnswers(pendingRules, fromAgent);
      if (typeof answersResult === "string") return answersResult;
      await this.fillRegularFields(pendingRules);
    }
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    if (typeof comboResult === "string") return comboResult;
    for (const rule of extractRules()) if (hasValue(rule)) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
    this.stopProgress = watchProgress(this.progressTracker);
    this.stopContinuation = watchNextPage(async () => {
      window.top?.postMessage({
        type: MESSAGE_EVENTS.autoFillStartFromIframe
      }, "*");
      try {
        await this.fillForm(fromAgent);
      } finally {
        window.top?.postMessage({
          type: MESSAGE_EVENTS.autoFillCompleteFromIframe
        }, "*");
      }
    });
    return this.finalizeFillForm();
  }
  submitApplication() {
    (getNavigationButton() as any)?.element.click();
  }
}
