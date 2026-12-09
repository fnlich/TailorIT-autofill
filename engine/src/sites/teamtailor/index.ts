import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { BaseFiller } from "../base-filler";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, removeResume, uploadResume } from "./operations";
import { formatAnswer } from "./answer";
import { TEAMTAILOR_APPLICATION_FORM_SELECTOR, waitForApplicationFormReady, getCoverLetterStatus, getRequiredConsentRules, getFormSnapshot, extractRules } from "./rules";
import { getFirstOrderedNodeSafe, getFirstOrderedNode } from "../../core/xpath";
import { useUrlStore } from "../../store/url";
import { SUBMIT_XPATH } from "../../constants/sites/teamtailor";
export class TeamTailor extends BaseFiller {
  declare coverLetterStatusObserver: any;
  declare coverLetterStatusTimer: any;
  declare disableUploadResume: any;
  declare lastCoverLetterStatus: any;
  async checkCoverLetter() {
    this.bindCoverLetterStatusObserver();
    await this.syncCoverLetterStatus(true);
  }
  getApplicationFormFrame() {
    return document.querySelector(TEAMTAILOR_APPLICATION_FORM_SELECTOR);
  }
  async syncCoverLetterStatus(force = false) {
    await waitForApplicationFormReady();
    const coverLetterStatus = getCoverLetterStatus();
    if (force || coverLetterStatus !== this.lastCoverLetterStatus) {
      this.lastCoverLetterStatus = coverLetterStatus;
      postCoverLetterStatus(coverLetterStatus);
    }
  }
  scheduleCoverLetterStatusSync(force = false) {
    if (this.coverLetterStatusTimer) window.clearTimeout(this.coverLetterStatusTimer);
    this.coverLetterStatusTimer = window.setTimeout(() => {
      this.syncCoverLetterStatus(force);
    }, 150);
  }
  isRelevantCoverLetterMutation(mutations) {
    const formFrame = this.getApplicationFormFrame();
    return mutations.some(mutation => {
      const affectedNodes = [mutation.target, ...mutation.addedNodes, ...mutation.removedNodes];
      return affectedNodes.some(node => node instanceof Element && (!!(node.matches(TEAMTAILOR_APPLICATION_FORM_SELECTOR) || node.querySelector(TEAMTAILOR_APPLICATION_FORM_SELECTOR)) || !!formFrame && formFrame.contains(node)));
    });
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver) {
      this.scheduleCoverLetterStatusSync(true);
      return;
    }
    const observerRoot = document.body || document.documentElement;
    if (!observerRoot) {
      this.syncCoverLetterStatus(true);
      return;
    }
    this.coverLetterStatusObserver = new MutationObserver(mutations => {
      if (!this.isRelevantCoverLetterMutation(mutations)) return;
      const formFrame = this.getApplicationFormFrame();
      if (formFrame) formFrame.scrollIntoView({
        block: "center",
        inline: "nearest"
      });
      this.scheduleCoverLetterStatusSync();
    });
    this.coverLetterStatusObserver.observe(observerRoot, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["loading", "src", "class", "style", "hidden", "aria-hidden"]
    });
    this.scheduleCoverLetterStatusSync(true);
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answerValues) => {
        const textValue = answerValues?.[0];
        if (textValue != null && textValue !== "") return fillInputTextField(rule.$input, String(textValue ?? ""), resolvePhoneCountryCodeAnswer(this.answer));
      },
      [FIELD_TYPE.SELECT]: (rule, answerValues) => fillSelectField(rule, answerValues),
      [FIELD_TYPE.CHECKBOX]: (rule, answerValues) => fillCheckboxField(rule, answerValues),
      [FIELD_TYPE.RADIOGROUP]: (rule, answerValues) => fillRadioGroupFiled(rule, answerValues)
    };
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
  async executeSiteSpecificSteps(fields) {
    const consentRules = getRequiredConsentRules();
    for (const consentRule of consentRules) {
      this.progressTracker.updateFieldRequiredStatus(consentRule);
      if ((consentRule.$input as HTMLInputElement).checked) this.progressTracker.updateFilledProgress(consentRule.label);else this.progressTracker.updateMissedProgress(consentRule.label);
    }
    this.watchManualFieldProgress(consentRules);
    await this.fillCoverLetterFields();
    const autofillSnapshot = getFormSnapshot();
    const reportingFields = snapshotAutofillReportingFields([...fields, ...(this.progressTracker.fieldStatus?.fieldRequiredStatus ?? [])]);
    const submitButton = getFirstOrderedNodeSafe('.//input[@type="submit"]');
    if (submitButton) {
      function handleSubmitClick() {
        const submitSnapshot = getFormSnapshot();
        sendAutofillAnswerPairEvent({
          fields: reportingFields,
          formUrl: useUrlStore.getState().currentTabUrl,
          autofillSnapshot,
          submitSnapshot,
          source: "teamtailor"
        });
      }
      submitButton.addEventListener("click", handleSubmitClick);
    }
    await super.executeSiteSpecificSteps(fields);
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "teamtailor";
  }
  async getAutofillSnapshot(_fields) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_XPATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.coverLetterStatusObserver = null;
    this.coverLetterStatusTimer = null;
    this.lastCoverLetterStatus = "";
    this.formatAnswer = answer => formatAnswer(answer);
  }
}
