import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { BaseFiller } from "../base-filler";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { MESSAGE_EVENTS, FIELD_TYPE } from "../../constants/core-enums";
import { waitForCondition } from "../../fill/methods/observer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { IFRAME_EVENTS } from "../../constants/enums";
import { fillInputTextField, fillPhoneCountryCode, fillSelectField, fillCheckboxField, fillRadioGroupFiled, removeResume, uploadResume, preFillForm, checkCoverLetter, getComeetCoverLetterRequiredField, uploadCoverLetter, sanitizeElementIds, restoreElementIds } from "./operations";
import { getComeetPhoneCountryCodeForRule } from "./phone-country-code";
import { extractRules, getFormSnapshot, isRunningInComeetIframe, getEduAndEmploymentSnapshot } from "./rules";
import { useUrlStore } from "../../store/url";
import { postStatus } from "../../fill/methods/track";
import { cleanObject } from "../../utils/string";
import { pick } from "lodash-es";
import { WAIT_TIMEOUT_MS } from "../../constants/sites/comeet";
export class Comeet extends BaseFiller {
  declare comeetSubmitTrackingAbortController: any;
  declare disableUploadResume: any;
  declare isFillingForm: any;
  sendCompleteMessageToParent() {
    try {
      const fieldStatus = this.progressTracker?.fieldStatus;
      window.top?.postMessage(cleanObject({
        type: MESSAGE_EVENTS.autoFillResultFromIframe,
        data: {
          missingFields: fieldStatus?.missingFields ?? [],
          filledFields: fieldStatus?.filledFields ?? [],
          fieldRequiredStatus: (fieldStatus?.fieldRequiredStatus ?? []).map(requiredStatus => pick(requiredStatus, ["label", "required"]))
        }
      }), {
        targetOrigin: "*"
      });
    } catch (error) {
      console.warn("[Comeet] sendCompleteMessageToParent failed", error);
    }
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const firstAnswer = answers?.[0];
        if (firstAnswer == null || !String(firstAnswer).trim()) return false;
        const phoneCountryCode = getComeetPhoneCountryCodeForRule(this.answer, rule);
        return fillInputTextField(rule.$input, String(firstAnswer ?? ""), phoneCountryCode, rule.label);
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => rule.label === "Phone Country Code" ? fillPhoneCountryCode(rule.$input, String(answers?.[0] ?? "")) : fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupFiled(rule, answers)
    };
  }
  async extractFormRules() {
    const rules = await extractRules();
    return rules;
  }
  getSiteName() {
    return "comeet";
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot(document);
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot(document);
  }
  submitApplication() {
    document.querySelector('button.applyButton[ng-click="apply()"]');
  }
  async doFillForm(fromAgent = false) {
    if (!isRunningInComeetIframe()) return await new Promise(resolve => {
      const startedAt = Date.now();
      const cleanup = () => {
        window.removeEventListener("message", handleMessage);
        clearTimeout(timeoutId);
      };
      const finish = (result?) => {
        cleanup();
        resolve(result ?? this.progressTracker?.generateFinalProgress?.() ?? {
          fieldRequiredStatus: [],
          filledFields: [],
          missingFields: []
        });
      };
      const handleMessage = event => {
        if (event?.data?.type === MESSAGE_EVENTS.autoFillResultFromIframe) {
          finish(event.data.data);
          return;
        }
        if (event?.data?.type === MESSAGE_EVENTS.autoFillCompleteFromIframe) {
          finish();
          return;
        }
      };
      window.addEventListener("message", handleMessage);
      const timeoutId = window.setTimeout(() => {
        console.warn("[Comeet] parent fillForm wait timeout", {
          waitedMs: Date.now() - startedAt
        });
        finish();
      }, WAIT_TIMEOUT_MS);
    });
    if (this.isFillingForm) return await this.finalizeFillForm();
    this.isFillingForm = true;
    window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.agentStartFillingFields
    }), {
      targetOrigin: "*"
    });
    try {
      await this.initializeFillForm();
      const rules = await this.extractAndPrepareFormRules();
      this.progressTracker.setFieldsRequiredStatus(rules);
      await this.handleResumeUpload();
      const answerError = await this.fetchFormAnswers(rules, fromAgent);
      if (typeof answerError === "string") {
        this.isFillingForm = false;
        this.sendCompleteMessageToParent();
        return answerError;
      }
      await this.fillRegularFields(rules);
      await this.fillCoverLetterFields();
      await this.executeSiteSpecificSteps(rules);
      return await this.finalizeFillForm();
    } catch (error) {
      this.isFillingForm = false;
      this.sendCompleteMessageToParent();
      throw error;
    }
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async checkCoverLetter() {
    if (!isRunningInComeetIframe()) {
      const isFrameReady = await waitForCondition(() => {
        const formWrapper = document.querySelector("#applyFormWrapper");
        const iframe = formWrapper?.querySelector('iframe[title="Job Application form"]');
        return !!formWrapper && !!iframe;
      }, {
        timeout: 10000,
        interval: 100,
        observeTarget: document.body
      });
      if (!isFrameReady) {
        postCoverLetterStatus("");
        return;
      }
      const applyFrame = document.querySelector<HTMLIFrameElement>('#applyFormWrapper iframe[title="Job Application form"]');
      if (!applyFrame?.contentWindow) {
        postCoverLetterStatus("");
        return;
      }
      await new Promise(resolve => {
        let isSettled = false;
        const cleanup = () => {
          isSettled = true;
          window.removeEventListener("message", handleMessage);
          applyFrame.removeEventListener("load", handleFrameLoad);
          clearInterval(pollIntervalId);
          clearTimeout(timeoutId);
        };
        const finish = (shouldClearStatus = false) => {
          if (!isSettled) {
            cleanup();
            if (shouldClearStatus) postCoverLetterStatus("");
            resolve();
          }
        };
        const requestCoverLetterCheck = () => {
          applyFrame.contentWindow?.postMessage({
            type: IFRAME_EVENTS.CHECK_IFRAME_COVER_LETTER,
            data: {
              timestamp: Date.now()
            },
            url: applyFrame.src
          }, "*");
        };
        const handleMessage = event => {
          if (event.source === applyFrame.contentWindow && event.data?.type === MESSAGE_EVENTS.agentCheckCoverLetter) finish();
        };
        const handleFrameLoad = () => {
          requestCoverLetterCheck();
        };
        window.addEventListener("message", handleMessage);
        applyFrame.addEventListener("load", handleFrameLoad);
        requestCoverLetterCheck();
        const pollIntervalId = window.setInterval(() => {
          requestCoverLetterCheck();
        }, 400);
        const timeoutId = window.setTimeout(() => {
          finish(true);
        }, 8000);
      });
      return;
    }
    checkCoverLetter();
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterField = getComeetCoverLetterRequiredField();
    if (coverLetterField) {
      this.progressTracker.updateFieldRequiredStatus(coverLetterField);
      const isCoverLetterRequired = coverLetterField.required === true;
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter?.markdown,
          useLegacyDownload: this.coverLetter?.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded && isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
      });else if (isCoverLetterRequired) this.progressTracker.updateMissedProgress("Cover Letter");
    }
    if (this.taskQueue.queue.length > 0) await this.taskQueue.run();
    this.comeetSubmitTrackingAbortController?.abort();
    this.comeetSubmitTrackingAbortController = new AbortController();
    const applyButton = document.querySelector('button.applyButton[ng-click="apply()"]');
    if (!applyButton) return;
    const autofillSnapshot = await this.getAutofillSnapshot(rules);
    const reportingFields = snapshotAutofillReportingFields([...rules, ...(this.progressTracker.fieldStatus?.fieldRequiredStatus ?? [])]);
    const additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    applyButton.addEventListener("click", async () => {
      const submitSnapshot = await this.getSubmitSnapshot();
      const additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
      const falconData = buildFalconAutofillAnswerPairData(this.answer);
      sendAutofillAnswerPairEvent({
        fields: reportingFields,
        formUrl: useUrlStore.getState().currentTabUrl,
        autofillSnapshot,
        submitSnapshot,
        additionalAutofillData,
        additionalSubmitData,
        ...(falconData ? {
          extraData: {
            falcon: falconData
          }
        } : {}),
        source: "comeet"
      });
    }, {
      signal: this.comeetSubmitTrackingAbortController.signal
    });
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    const snapshot = getEduAndEmploymentSnapshot();
    return snapshot || {};
  }
  getAdditionalSubmitSnapshotData() {
    const snapshot = getEduAndEmploymentSnapshot();
    return snapshot || {};
  }
  async finalizeFillForm() {
    await this.fillCoverLetterFields();
    try {
      const sanitizedIds = sanitizeElementIds();
      try {
        postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace);
        this.sendCompleteMessageToParent();
        const finalProgress = this.progressTracker.generateFinalProgress();
        this.isFillingForm = false;
        return finalProgress;
      } finally {
        restoreElementIds(sanitizedIds);
      }
    } catch (error) {
      this.isFillingForm = false;
      throw error;
    }
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.isFillingForm = false;
    this.comeetSubmitTrackingAbortController = null;
  }
}
