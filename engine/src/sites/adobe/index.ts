import { sendToBackground } from "../../platform/messaging";
import { ProgressTracker, TaskQueue } from "../../fill/shared/filler";
import { createCancellation, checkpoint } from "../../fill/methods/cancellation";
import { createOperationHandlerFactory, getElementRules, HTTPError, ResumeMissingCodeError, getEducationOperations, getRegularOperations } from "../../fill/methods/answer";
import { filterRulesByLabel } from "../../fill/methods/rules";
import { prepareCoverLetterFillTask, withoutCoverLetterRules, fillPreparedCoverLetterTask } from "../../fill/methods/cover-letter";
import { beginSiteRulesSession } from "../../fill/shared/site-rules-session";
import { KILLSWITCH_BLOCKED } from "../../core/site-rules/resolve";
import { trackEvent } from "../../utils/trace";
import { sendHttpStatusMessage, postStatus } from "../../fill/methods/track";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { removeEndStrings } from "../../core/utils";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { cleanObject } from "../../utils/string";
import { FalconResponseAccumulator } from "../falcon-response-accumulator";
import { formatAnswer } from "./answer";
import { fillInputTextField, fillDateField, fillSelectField, fillCheckboxField, fillRadioGroupField, fillAgreementCheckbox, uploadResume } from "./operations";
import { extractRules, getEduRules, getCurrencyPageField } from "./rules";
import { injectAdobeApplyPageLayoutFix } from "./style";
import { buildAdobeAutofillTrackingBaseline, waitForSettledAdobeTrackingSnapshot, bindAdobeSnapshotTracking } from "./tracking-snapshot";
import { SITE_NAME } from "../../constants/sites/adobe";
export class Adobe {
  declare answer: any;
  declare cancel: any;
  declare coverLetter: any;
  declare createOperationHandler: any;
  declare currentJobId: any;
  declare disableUploadResume: any;
  declare falconResponseAccumulator: any;
  declare fillCancel: any;
  declare lastAutofillTrackingBaseline: any;
  declare operationConfig: any;
  declare progressTracker: any;
  declare resumeInfo: any;
  declare skip: any;
  declare submitSnapshotAbortController: any;
  declare taskQueue: any;
  declare timeTrace: any;
  declare token: any;
  constructor() {
    this.timeTrace = {
      rulesParseStartTime: 0,
      requestStartTime: 0,
      fillStartTime: 0
    };
    this.lastAutofillTrackingBaseline = {
      formSnapshot: {},
      additionalFormSnapshotData: {}
    };
    this.submitSnapshotAbortController = null;
    this.falconResponseAccumulator = new FalconResponseAccumulator();
    injectAdobeApplyPageLayoutFix();
    this.progressTracker = new ProgressTracker();
    this.taskQueue = new TaskQueue();
    this.fillCancel = createCancellation(() => this.taskQueue.clear(), this.progressTracker.setCurrentField);
    this.cancel = this.fillCancel.cancel;
    this.skip = this.fillCancel.skip;
    this.createOperationHandler = createOperationHandlerFactory(this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
    this.operationConfig = {
      [FIELD_TYPE.TEXT]: this.createOperationHandler((rule, value) => fillInputTextField(rule.$input, value)),
      [FIELD_TYPE.DATE]: this.createOperationHandler((rule, value) => fillDateField(rule.$input, value)),
      [FIELD_TYPE.SELECT]: this.createOperationHandler((rule, values) => fillSelectField(rule, values), {
        expectArray: true
      }),
      [FIELD_TYPE.CHECKBOX]: this.createOperationHandler((rule, values) => fillCheckboxField(rule, values), {
        expectArray: true
      }),
      [FIELD_TYPE.RADIOGROUP]: this.createOperationHandler((rule, values) => fillRadioGroupField(rule, values), {
        expectArray: true
      })
    };
  }
  getSiteName() {
    return SITE_NAME;
  }
  async fillForm(forceRefresh = false) {
    return this.fillCancel.wrap(async () => {
      const session = await beginSiteRulesSession(this.getSiteName());
      return (checkpoint(), session.killswitchMode === "off") ? (trackEvent("autofill_killswitch_block", {
        site: this.getSiteName(),
        mode: "off",
        rule_version: session.trackingParams.rule_version
      }), KILLSWITCH_BLOCKED) : this.doFillForm(forceRefresh);
    });
  }
  async doFillForm(forceRefresh) {
    this.resetFalconResponseAccumulator();
    this.timeTrace.rulesParseStartTime = Date.now();
    this.progressTracker.clear();
    this.taskQueue.clear();
    const {
      rules,
      task: coverLetterTask
    } = prepareCoverLetterFillTask({
      rules: extractRules(),
      coverLetter: this.coverLetter,
      jobId: this.currentJobId,
      resumeId: this.resumeInfo?.id,
      tailorId: this.resumeInfo?.tailorId
    });
    this.progressTracker.setFieldsRequiredStatus(rules);
    try {
      if (!this.token) {
        let pageUrl = removeEndStrings(window.location.href);
        try {
          const parsedUrl = new URL(pageUrl);
          if (parsedUrl.hostname.includes("adobe.com")) {
            parsedUrl.searchParams.delete("stepname");
            parsedUrl.searchParams.delete("step");
            pageUrl = parsedUrl.toString();
          }
        } catch (error) {
          console.error("Error parsing URL:", error);
        }
        this.token = await sendToBackground({
          name: "getSiteToken",
          body: {
            url: pageUrl
          }
        });
      }
      this.timeTrace.requestStartTime = Date.now();
      const falconRunEpoch = this.captureFalconResponseRun();
      const elementRulesResponse = await getElementRules(filterRulesByLabel(rules, ["Country", "Country / Territory", "Today’s Date"]), "adobe", this.token, forceRefresh, this.resumeInfo.id, this.resumeInfo.tailorId);
      this.recordFalconResponse(elementRulesResponse, falconRunEpoch);
      this.answer = formatAnswer(elementRulesResponse);
      this.timeTrace.fillStartTime = Date.now();
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
    }
    checkpoint();
    this.bindAdobeSnapshotTrackingButtons();
    const eduRules = getEduRules();
    setSectionResultFocusRules("education", eduRules);
    const educationOperations = getEducationOperations(eduRules, this.answer.education || [], this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => {
        if (eduRules.length > 0) this.progressTracker.updateFilledProgress("Education");
      },
      onSkipped: () => this.progressTracker.updateMissedProgress("Education")
    });
    const currentPageField = getCurrencyPageField();
    const isMyInformationPage = !currentPageField || currentPageField.includes("My Information");
    const regularRules = rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT);
    let orderedRules = regularRules;
    if (isMyInformationPage) {
      const radioRules = regularRules.filter(rule => rule.type === FIELD_TYPE.RADIOGROUP);
      const selectRules = regularRules.filter(rule => rule.type === FIELD_TYPE.SELECT);
      const otherRules = regularRules.filter(rule => rule.type !== FIELD_TYPE.RADIOGROUP && rule.type !== FIELD_TYPE.SELECT);
      orderedRules = [...radioRules, ...selectRules, ...otherRules];
    }
    const operations = [...getRegularOperations(withoutCoverLetterRules(orderedRules), this.answer.regular, this.operationConfig), ...educationOperations];
    for (let i = 0; i < operations.length; i++) {
      const operation = operations[i];
      this.taskQueue.add(async () => {
        await operation();
        if (i < operations.length - 1) await delay(200 + 200 * Math.random());
      });
    }
    await this.taskQueue.run();
    this.progressTracker.updateFilledProgress("Country");
    this.progressTracker.updateFilledProgress("Country Phone Code");
    this.progressTracker.updateFilledProgress("Employment");
    this.progressTracker.updateFilledProgress("Today’s Date");
    await delay(300);
    this.taskQueue.add(fillAgreementCheckbox);
    await this.taskQueue.run();
    if (!this.disableUploadResume && isMyInformationPage) this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });else this.progressTracker.updateMissedProgress("Resume/CV");
    await this.taskQueue.run();
    checkpoint();
    await fillPreparedCoverLetterTask({
      task: coverLetterTask,
      coverLetter: this.coverLetter,
      answer: this.answer,
      operationConfig: this.operationConfig,
      updateMissedProgress: this.progressTracker.updateMissedProgress
    });
    await this.scrollToLastFilledSection(orderedRules);
    this.lastAutofillTrackingBaseline = buildAdobeAutofillTrackingBaseline(await waitForSettledAdobeTrackingSnapshot(), this.getFalconResponseAnswerForTracking());
    const {
      formSnapshot,
      additionalFormSnapshotData
    } = this.lastAutofillTrackingBaseline;
    postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
    const finalProgress = this.progressTracker.generateFinalProgress();
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: cleanObject({
        ...finalProgress,
        formSnapshot: {
          ...formSnapshot,
          ...additionalFormSnapshotData
        }
      })
    }), {
      targetOrigin: "*"
    });
    return finalProgress;
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe('//button[contains(@type, "submit")] | //button[contains(@class, "submit")]', document.body) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  cancelAutoFill() {
    this.submitSnapshotAbortController?.abort();
    this.submitSnapshotAbortController = null;
    this.taskQueue.clear();
  }
  bindAdobeSnapshotTrackingButtons() {
    this.submitSnapshotAbortController?.abort();
    this.submitSnapshotAbortController = bindAdobeSnapshotTracking({
      getAnswer: () => this.getFalconResponseAnswerForTracking(),
      getAutofillSnapshot: () => this.lastAutofillTrackingBaseline,
      setAutofillSnapshot: snapshot => {
        this.lastAutofillTrackingBaseline = snapshot;
      },
      fieldStatus: this.progressTracker.fieldStatus,
      timeTrace: this.timeTrace
    });
  }
  resetFalconResponseAccumulator() {
    this.falconResponseAccumulator.reset();
  }
  captureFalconResponseRun() {
    return this.falconResponseAccumulator.captureEpoch();
  }
  recordFalconResponse(response, epoch) {
    this.falconResponseAccumulator.record(response, epoch);
  }
  getFalconResponseAnswerForTracking() {
    return this.falconResponseAccumulator.current();
  }
  async scrollToLastFilledSection(rules) {
    let lastFilledRule = null;
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i];
      if (rule.$input || rule.$label) {
        const input = rule.$input;
        if (input) {
          const hasValue = input.value || input.checked;
          if (hasValue) {
            lastFilledRule = rule;
            break;
          }
        }
        if (rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP) {
          const checkboxes = rule.$checkboxs || [];
          if (checkboxes.some(checkbox => checkbox.checked)) {
            lastFilledRule = rule;
            break;
          }
        }
      }
    }
    if (lastFilledRule) {
      const targetElement = lastFilledRule.$input || lastFilledRule.$label;
      if (targetElement) {
        const sectionContainer = targetElement.closest('div.form-group, fieldset, div[class*="field-"]');
        if (sectionContainer) {
          await delay(200);
          sectionContainer.scrollIntoView({
            behavior: "smooth",
            block: "center"
          });
        } else {
          await delay(200);
          targetElement.scrollIntoView({
            behavior: "smooth",
            block: "center"
          });
        }
      }
    }
  }
}
