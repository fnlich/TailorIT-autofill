// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { getEmploymentOperations } from "../../fill/methods/answer";
import { triggerEvents, postCoverLetterStatus } from "../../fill/methods/dom";
import { bindSubmitButton } from "../../fill/methods/track";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { useUrlStore } from "../../store/url";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { handleSubmitStarRating } from "../../utils/star-rating";
import { normalizePaycomAnswer } from "./answer";
import { fillPaycomMissingMiddleName } from "./middle-name";
import { partitionPaycomPrefilledRules, hasValidPaycomLockedValue } from "./prefilled-fields";
import { isPaycomAgreementCheckbox, fillInputTextField, fillAgreementCheckbox, fillCheckBoxesField, fillPaycomSelect, fillPaycomDateGroup, isPaycomPhoneCountryCodeButton, fillPaycomPhoneCountryCode, fillPaycomListbox, fillPaycomRadioGroup, fillPaycomGeographicCountry, waitForDOMStable, expandForm, fillStableAgreementCheckbox, readPaycomAgreementState, fillEducation, uploadResume, getPaycomCoverLetterStatus, uploadCoverLetter } from "./operations";
import { getRules, getFormSnapshot } from "./rules";
import { hasPaycomSignInDialog, fillPaycomSignInCredentials } from "./signin-credentials";
import { dismissPaycomResumeParserDialog, dismissPaycomStartApplicationDialog } from "./start-application-dialog";
import { capturePaycomSubmitBaseline, waitForPaycomSubmitOutcome } from "./submit-outcome";
import { buildPaycomSubmitExtraTrackingData, sendPaycomAutofillAnswerPairOnAttempt } from "./submit-tracking";
import { SITE_NAME } from "../../constants/sites/paycomonline-v3";
function isPaycomAgreementRule(rule) {
  return rule.type === FIELD_TYPE.CHECKBOX && rule.$checkboxs?.some(isPaycomAgreementCheckbox) === true;
}
export class PaycomOnline extends BaseFiller {
  declare currentAgreementRules: any;
  declare currentAutofillSnapshot: any;
  declare currentRunCountry: any;
  declare disableUploadResume: any;
  declare submitDelegationAbortController: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillInputTextField(rule.$input, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => rule.$checkboxs?.length === 1 && isPaycomAgreementCheckbox(rule.$checkboxs[0]) ? fillAgreementCheckbox(rule.$checkboxs[0]) : fillCheckBoxesField(rule, value),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, value) => fillPaycomSelect(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: (rule, value) => fillPaycomDateGroup(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => isPaycomPhoneCountryCodeButton(rule.$input) ? fillPaycomPhoneCountryCode(rule, value, this.answer?.country) : fillPaycomListbox(rule, value),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => fillPaycomRadioGroup(rule, value),
        options: {
          expectArray: false
        }
      }
    };
  }
  getSiteName() {
    return SITE_NAME;
  }
  async extractFormRules() {
    return await getRules();
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    const {
      pendingRules
    } = partitionPaycomPrefilledRules(rules);
    return pendingRules.length ? await super.requestFormAnswers(pendingRules, fromAgent, options) : {
      regular: {},
      education: [],
      workExperience: [],
      skills: []
    };
  }
  async fillRegularFields(rules) {
    const {
      pendingRules,
      prefilledRules
    } = partitionPaycomPrefilledRules(rules);
    for (const prefilledRule of (await super.fillRegularFields(pendingRules), prefilledRules)) if (hasValidPaycomLockedValue(prefilledRule)) this.progressTracker.updateFilledProgress(prefilledRule.label);else this.progressTracker.updateMissedProgress(prefilledRule.label);
  }
  formatAnswer(answer) {
    return normalizePaycomAnswer(answer);
  }
  getSubmitButtonSelector() {
    return ".//button[contains(., 'Submit Application') or contains(., 'Sign and Submit') or contains(., 'Submit') or contains(., 'Next')]";
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(this.getSubmitButtonSelector()) as HTMLButtonElement;
    submitButton?.click();
  }
  async doFillForm(fromAgent = false) {
    this.currentAgreementRules = [];
    this.currentAutofillSnapshot = null;
    await this.initializeFillForm();
    if (hasPaycomSignInDialog()) {
      this.answer = {
        regular: {},
        education: [],
        workExperience: [],
        skills: []
      };
      const signupEmail = resolveSignupRegistrationEmail(useAutofillInfoStore.getState().autofillInfo);
      const signupInfo = await getWorkdaySignupInformation().catch(() => null);
      const signInResult = await fillPaycomSignInCredentials({
        email: signupEmail,
        password: signupInfo?.password ?? ""
      });
      for (const credentialRole of (this.progressTracker.setFieldsRequiredStatus([{
        label: "Email Address",
        required: true
      }, {
        label: "Password",
        required: true
      }]), ["email", "password"])) {
        const progressLabel = credentialRole === "email" ? "Email Address" : "Password";
        if (signInResult.filledRoles.includes(credentialRole) || signInResult.skippedExistingRoles.includes(credentialRole)) this.progressTracker.updateFilledProgress(progressLabel);else this.progressTracker.updateMissedProgress(progressLabel);
      }
      return await this.finalizeFillForm();
    }
    const activateButton = button => triggerEvents(button, ["mousedown", "mouseup", "click"]);
    const resumeParserResult = await dismissPaycomResumeParserDialog(document, {
      timeoutMs: 0,
      activateButton
    });
    const startApplicationResult = await dismissPaycomStartApplicationDialog(document, {
      activateButton
    });
    const postStartResumeParserResult = startApplicationResult === "closed" ? await dismissPaycomResumeParserDialog(document, {
      activateButton
    }) : "not-found";
    if (resumeParserResult !== "not-found") console.info("[Paycom-v3][resume-parser-dialog] prefill result", {
      result: resumeParserResult,
      action: "attach-only"
    });
    if (startApplicationResult !== "not-found") {
      const logStartDialogResult = startApplicationResult === "closed" ? console.info : console.warn;
      logStartDialogResult("[Paycom-v3][start-application-dialog] prefill result", {
        result: startApplicationResult,
        action: "apply-manually"
      });
    }
    if (postStartResumeParserResult !== "not-found") {
      const logPostStartResult = postStartResumeParserResult === "closed" ? console.info : console.warn;
      logPostStartResult("[Paycom-v3][resume-parser-dialog] post-start result", {
        result: postStartResumeParserResult,
        action: "attach-only"
      });
    }
    this.currentRunCountry = "";
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.currentRunCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    if (await fillPaycomGeographicCountry(this.currentRunCountry)) await waitForDOMStable();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    this.taskQueue.add(() => expandForm(this.answer));
    await this.taskQueue.run();
    this.taskQueue.clear();
    rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    if (await fillPaycomGeographicCountry(this.currentRunCountry)) await waitForDOMStable();
    rules = await this.extractAndPrepareFormRules();
    this.currentAgreementRules = rules.filter(isPaycomAgreementRule);
    const middleNameResult = await fillPaycomMissingMiddleName(rules, this.answer?.regular);
    if (middleNameResult) rules = rules.filter(rule => rule !== middleNameResult.middleNameRule);
    this.progressTracker.setFieldsRequiredStatus(rules);
    await this.fillRegularFields(middleNameResult ? rules.filter(rule => rule !== middleNameResult.noMiddleNameRule) : rules);
    if (middleNameResult) this.progressTracker.updateFilledProgress(middleNameResult.noMiddleNameRule.label);
    await this.fillEducationAndEmployment(rules);
    await this.handleResumeUpload();
    await this.taskQueue.run();
    await this.handleCoverLetterUpload();
    await this.taskQueue.run();
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return await this.finalizeFillForm();
  }
  async finalizeFillForm() {
    if (this.currentAgreementRules.length && !hasPaycomSignInDialog()) {
      await this.fillCoverLetterFields();
      const isAgreementFilled = await fillStableAgreementCheckbox();
      const agreementState = readPaycomAgreementState();
      const isAgreementChecked = isAgreementFilled && agreementState?.canActivate === true && agreementState.checked;
      for (const agreementRule of this.currentAgreementRules) {
        if (isAgreementChecked) this.progressTracker.updateFilledProgress(agreementRule.label);else this.progressTracker.updateMissedProgress(agreementRule.label);
        if (this.currentAutofillSnapshot) if (agreementState?.checked) this.currentAutofillSnapshot[agreementRule.label] = [agreementRule.label];else delete this.currentAutofillSnapshot[agreementRule.label];
      }
      const authorizationSection = document.getElementById("authorization-section");
      const watchedAgreementRules = this.currentAgreementRules.map(rule => ({
        ...rule,
        ...(agreementState ? {
          $checkboxs: [agreementState.button, ...(agreementState.input ? [agreementState.input] : [])]
        } : {}),
        $input: authorizationSection ?? agreementState?.input ?? rule.$input
      }));
      this.watchManualFieldProgress(watchedAgreementRules, {
        hasCommittedCheckboxValue: rule => {
          if (!isPaycomAgreementRule(rule)) return;
          const currentAgreementState = readPaycomAgreementState();
          return currentAgreementState?.canActivate === true && currentAgreementState.checked;
        }
      });
    }
    return super.finalizeFillForm();
  }
  async fillEducationAndEmployment(rules) {
    this.taskQueue.add(async () => {
      await fillEducation(this.answer, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      this.progressTracker.updateFilledProgress("Education");
    });
    let employmentRules = [];
    const employmentGroupRule = rules.find(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    employmentRules = employmentGroupRule && employmentGroupRule.children ? employmentGroupRule.children : rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    setSectionResultFocusRules("employment", employmentRules);
    const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
    });
    for (const operation of employmentOperations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    console.info("[Paycom-v3] Education/Employment progress callbacks finished", {
      educationEntryCount: this.answer.education?.length ?? 0,
      employmentEntryCount: this.answer.workExperience?.length ?? 0,
      filledSectionLabels: this.progressTracker.fieldStatus.filledFields?.filter(label => label === "Education" || label === "Employment")
    });
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(() => uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress));
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getPaycomCoverLetterStatus());
  }
  async handleCoverLetterUpload() {
    const coverLetterStatus = getPaycomCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: false,
      type: "file"
    });
    const coverLetter = this.coverLetter;
    if (coverLetterStatus && coverLetter?.coverLetterId && coverLetter.coverLetterName) this.taskQueue.add(async () => {
      await uploadCoverLetter({
        coverLetterId: coverLetter.coverLetterId,
        coverLetterName: coverLetter.coverLetterName,
        markdown: coverLetter.markdown,
        useLegacyDownload: coverLetter.useLegacyDownload
      }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    const submitButton = document.querySelector('button[type="submit"]') || Array.from(document.querySelectorAll("button")).find(button => button.textContent?.toLowerCase().includes("submit"));
    if (submitButton) bindSubmitButton(submitButton.textContent || "Submit", this.progressTracker.fieldStatus, this.timeTrace);
  }
  async bindSubmitButtonTracking(rules) {
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNodeSafe(submitButtonSelector);
    if (!submitButton) console.warn("[Paycom-v3] Submit button not found when binding; event delegation will still be enabled to wait for later rendering." /*zh*/, submitButtonSelector);
    const autofillSnapshot = await this.getAutofillSnapshot(rules);
    const reportingFields = snapshotAutofillReportingFields([...rules, ...(this.progressTracker.fieldStatus?.fieldRequiredStatus ?? [])]);
    this.currentAutofillSnapshot = autofillSnapshot && typeof autofillSnapshot === "object" && !Array.isArray(autofillSnapshot) ? autofillSnapshot : null;
    const additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.submitDelegationAbortController?.abort();
    this.submitDelegationAbortController = new AbortController();
    const delegationSignal = this.submitDelegationAbortController.signal;
    let outcomeAbortController = null;
    const handleSubmitClick = async event => {
      const clickTarget = event.target;
      if (!clickTarget) return;
      const currentSubmitButton = getFirstOrderedNodeSafe(submitButtonSelector);
      if (!currentSubmitButton || currentSubmitButton !== clickTarget && !currentSubmitButton.contains(clickTarget)) return;
      const submitBaseline = capturePaycomSubmitBaseline();
      try {
        outcomeAbortController?.abort();
        outcomeAbortController = new AbortController();
        const outcomeSignal = outcomeAbortController.signal;
        const submitSnapshot = await this.getSubmitSnapshot();
        const additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
        const extraTrackingData = buildPaycomSubmitExtraTrackingData(this.answer, this.getAutofillAnswerPairExtraTrackingData?.() || {});
        sendPaycomAutofillAnswerPairOnAttempt({
          fields: reportingFields,
          formUrl: useUrlStore.getState().currentTabUrl,
          autofillSnapshot,
          submitSnapshot,
          additionalAutofillData,
          additionalSubmitData,
          extraData: extraTrackingData,
          source: this.getSiteName()
        });
        await waitForPaycomSubmitOutcome(submitBaseline, currentSubmitButton, outcomeSignal, {
          findSubmitButton: () => getFirstOrderedNodeSafe(submitButtonSelector)
        });
        handleSubmitStarRating(this.getSiteName(), autofillSnapshot, submitSnapshot, this.progressTracker.fieldStatus, this.getSubmitSuccessSelectors(), outcomeSignal);
      } catch (error) {
        console.error("[Paycom-v3] Submit tracking error:" /*zh*/, error);
      }
    };
    document.addEventListener("click", handleSubmitClick, {
      capture: true,
      signal: delegationSignal
    });
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.currentRunCountry = "";
    this.currentAgreementRules = [];
    this.currentAutofillSnapshot = null;
    this.submitDelegationAbortController = null;
  }
}
