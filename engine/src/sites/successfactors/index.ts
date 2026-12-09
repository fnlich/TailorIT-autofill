// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { sendToBackground } from "../../platform/messaging";
import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { getSiteToken, getElementRules, HTTPError, ResumeMissingCodeError, findValueInRecord, getRegularOperations, getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { waitForCondition } from "../../fill/methods/observer";
import { filterRulesByLabel } from "../../fill/methods/rules";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { HTTP_STATUS_CODES } from "../../utils/http-status";
import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { formatAnswer, shouldClearSuccessFactorsEndDate, applySuccessFactorsLocationFallback } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preclickAddButtons, fillCountryCombobox, clearSuccessFactorsDateInput, hasSuccessFactorsRepeatableSurface, expandForm, hasSuccessFactorsResumeUploadSurface, captureSuccessFactorsExperienceRows, uploadResume, cleanupSuccessFactorsParsedExperienceRows, getSuccessFactorsCoverLetterStatus, fillSkills, uploadCoverLetter } from "./operations";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { loadSuccessFactorsRegistrationPassword, findSuccessFactorsRegistrationEmailFields, fillSuccessFactorsRegistrationEmails, findSuccessFactorsRegistrationPasswordFields, fillSuccessFactorsRegistrationPasswords } from "./registration-credentials";
import { readSuccessFactorsRequiredRegistrationPrivacy, acceptSuccessFactorsRegistrationPrivacy } from "./registration-privacy";
import { isSuccessFactorsApplicantInput, hasSuccessFactorsApplicantInput } from "./applicant-input";
import { isSuccessFactorsRegistrationJobAlertsRule } from "./checkbox-answer";
import { extractRules, prepareSuccessFactorsRulesForAnswer, isSuccessFactorsProfileVisibilityRule, getSuccessFactorsRadioGroupValue, captureSuccessFactorsStructuredRefreshState, refreshSuccessFactorsStructuredRules, getFormSnapshot, getAdditionalFormSnapshotData } from "./rules";
import { findSuccessFactorsSignInFields, fillSuccessFactorsSignInCredentials } from "./signin-credentials";
import { applySuccessFactorsUSStateCandidates } from "./state-candidates";
import { isUSCountry, hasSelectedUSCountry } from "../us-state-candidates";
import { isSuccessFactorsAddressCountryLabel } from "./country-labels";
import { createSuccessFactorsEducationConfig, resolveSuccessFactorsUnpairedSchoolCatalog, resolveSuccessFactorsPagedInstitutionOriginal, resolveSuccessFactorsInstitution, isSuccessFactorsEducationComplete } from "./education-fields";
import { findSuccessFactorsInstitutionOtherNameRule, isSuccessFactorsLiteralSchoolNameRule } from "./institution-rule";
import { createSuccessFactorsRecordLocationContext } from "./record-location";
import { refreshSuccessFactorsEducationRule, hasSuccessFactorsCommittedChoice, isSuccessFactorsPagedInstitutionCatalogRule, captureSuccessFactorsInstitutionCandidates, commitSuccessFactorsInstitutionCandidate, getSuccessFactorsExistingNotListedInstitution } from "./education-widget";
import { isSuccessFactorsAddressStateLabel, getSuccessFactorsAddressPairs, applySuccessFactorsPairedStateCandidates, getSuccessFactorsProfileAddress } from "./address-scope";
import { buildSuccessFactorsRegularAnswerBindings, getSuccessFactorsBoundProgressLabel, getSuccessFactorsRegularControl, getSuccessFactorsBoundAnswerRecord } from "./regular-answer-bindings";
import { isExplicitlyEmptySuccessFactorsRadioAnswer, captureSuccessFactorsRadioSelection, isSameSuccessFactorsRadioSelection } from "./radio-retention";
import { isSuccessFactorsWotcScreeningAttestation, hasSuccessFactorsWotcScreeningSelection } from "./wotc-screening";
import { readSuccessFactorsComboboxOptions } from "./combobox-readiness";
import { collectSuccessFactorsLateSelectDomains } from "./late-select-domains";
import { SUCCESSFACTORS_UI5_STEP, getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { isSuccessFactorsUI5SuggestionInput } from "./ui5-fields";
import { captureSuccessFactorsAnswerRequest, isSuccessFactorsAnswerRequestPageCurrent, isSuccessFactorsAnswerRequestCurrent, hasSuccessFactorsUnrequestedControls, hasSuccessFactorsNewVisibleControls } from "./answer-request";
import { hasSuccessFactorsMissingStructuredSchema, prepareSuccessFactorsStructuredSchema, isSuccessFactorsStructuredSectionComplete } from "./structured-schema";
import { SuccessFactorsOptionSession } from "./option-session";
import { SuccessFactorsPerformance } from "./performance";
import { SUBMIT_BUTTON_X_PATH } from "../../constants/sites/shared";
import { SUCCESSFACTORS_FIELD_OWNERS, SITE_NAME, TERMS_LABEL } from "../../constants/sites/successfactors";
export class SuccessFactors extends BaseFiller {
  declare answerRequest: any;
  declare answerRequestRecoveries: any;
  declare cachedRules: any;
  declare cachedRulesPageSignature: any;
  declare committedAddressCountries: any;
  declare deferPreparation: any;
  declare lateSelectRecoveryAttempted: any;
  declare optionSession: any;
  declare pendingProfile: any;
  declare pendingProfileHref: any;
  declare pendingToken: any;
  declare pendingTokenHref: any;
  declare performance: any;
  declare preparedSource: any;
  declare preparedUSCountryInput: any;
  declare previousRadioSelections: any;
  declare profileCountryInput: any;
  declare profileLocation: any;
  declare profileLocationLoaded: any;
  declare registrationEmailForRecovery: any;
  declare regularAnswerBindings: any;
  declare tracksRegistrationPrivacy: any;
  declare verifiedRadioSelections: any;
  constructor() {
    super();
    this.cachedRules = null;
    this.cachedRulesPageSignature = null;
    this.preparedUSCountryInput = null;
    this.profileCountryInput = null;
    this.profileLocation = null;
    this.profileLocationLoaded = false;
    this.regularAnswerBindings = new Map();
    this.committedAddressCountries = new Set();
    this.previousRadioSelections = new WeakMap();
    this.verifiedRadioSelections = new WeakMap();
    this.answerRequest = null;
    this.answerRequestRecoveries = 0;
    this.registrationEmailForRecovery = null;
    this.preparedSource = null;
    this.lateSelectRecoveryAttempted = false;
    this.tracksRegistrationPrivacy = false;
    this.performance = new SuccessFactorsPerformance();
    this.optionSession = new SuccessFactorsOptionSession(this.performance);
    this.deferPreparation = false;
    this.pendingToken = null;
    this.pendingTokenHref = "";
    this.pendingProfile = null;
    this.pendingProfileHref = "";
  }
  async doFillForm(fromAgent = false) {
    this.cachedRules = null;
    this.cachedRulesPageSignature = null;
    this.performance = new SuccessFactorsPerformance();
    this.optionSession = new SuccessFactorsOptionSession(this.performance);
    this.pendingToken = null;
    this.pendingProfile = null;
    this.previousRadioSelections = this.verifiedRadioSelections;
    this.verifiedRadioSelections = new WeakMap();
    let succeeded = false;
    try {
      const result = await this.runSuccessFactorsFill(fromAgent);
      succeeded = typeof result !== "string";
      return result;
    } finally {
      this.previousRadioSelections = new WeakMap();
      if (!succeeded) this.verifiedRadioSelections = new WeakMap();
      console.info("[SuccessFactors][performance]", JSON.stringify({
        ...this.performance.snapshot(),
        options: this.optionSession.counts
      }));
      this.optionSession.dispose();
      this.pendingToken = null;
      this.pendingProfile = null;
    }
  }
  async runSuccessFactorsFill(fromAgent) {
    this.preparedUSCountryInput = null;
    this.profileCountryInput = null;
    this.profileLocation = null;
    this.profileLocationLoaded = false;
    this.regularAnswerBindings = new Map();
    this.committedAddressCountries.clear();
    this.answerRequest = null;
    this.answerRequestRecoveries = 0;
    this.registrationEmailForRecovery = null;
    this.preparedSource = null;
    this.lateSelectRecoveryAttempted = false;
    if (findSuccessFactorsSignInFields()) {
      this.resetFalconResponseAccumulator();
      this.answer = {
        education: [],
        workExperience: [],
        skills: [],
        regular: {}
      };
      this.cachedRules = null;
      this.cachedRulesPageSignature = null;
      this.timeTrace = {
        rulesParseStartTime: Date.now(),
        requestStartTime: 0,
        fillStartTime: 0
      };
      this.progressTracker.clear();
      this.taskQueue.clear();
      const [autofillInfo, password] = await Promise.all([sendToBackground({
        name: "getAutofillInfo",
        body: {
          forceRefresh: true
        }
      }).catch(() => null), loadSuccessFactorsRegistrationPassword()]);
      checkpoint();
      const signInResult = await fillSuccessFactorsSignInCredentials({
        email: resolveSignupRegistrationEmail(autofillInfo),
        password
      });
      for (const role of (this.progressTracker.setFieldsRequiredStatus([{
        label: "Email",
        required: true
      }, {
        label: "Password",
        required: true
      }]), ["email", "password"])) {
        const progressLabel = role === "email" ? "Email" : "Password";
        if (signInResult.filledRoles.includes(role) || signInResult.skippedExistingRoles.includes(role)) this.progressTracker.updateFilledProgress(progressLabel);else this.progressTracker.updateMissedProgress(progressLabel);
      }
      return super.finalizeFillForm();
    }
    this.deferPreparation = true;
    try {
      await this.performance.measure("initialize", () => this.initializeFillForm());
    } finally {
      this.deferPreparation = false;
    }
    this.pendingTokenHref = typeof document === "undefined" ? "" : document.location?.href || "";
    this.pendingToken = this.token ? null : this.performance.measure("token", () => getSiteToken()).catch(() => null);
    this.pendingProfileHref = this.pendingTokenHref;
    this.pendingProfile = this.performance.measure("profile", () => sendToBackground({
      name: "getAutofillInfo",
      body: {
        forceRefresh: true
      }
    })).catch(() => null);
    await this.performance.measure("upload", () => this.handleResumeUpload());
    await this.performance.measure("prepare", () => this.runPreFillForm());
    let registrationEmailResult = null;
    if (findSuccessFactorsRegistrationEmailFields().section) {
      const profile = await this.readProfile(true);
      checkpoint();
      this.registrationEmailForRecovery = resolveSignupRegistrationEmail(profile);
      registrationEmailResult = await fillSuccessFactorsRegistrationEmails({
        email: this.registrationEmailForRecovery
      });
    }
    const passwordFields = findSuccessFactorsRegistrationPasswordFields();
    if (passwordFields.section) {
      const password = await loadSuccessFactorsRegistrationPassword();
      const passwordResult = await fillSuccessFactorsRegistrationPasswords({
        password
      });
      console.info("[SuccessFactorsRegistrationCredentials]", JSON.stringify({
        foundSection: passwordResult.foundSection,
        foundRoleCount: passwordResult.foundRoles.length,
        filledRoleCount: passwordResult.filledRoles.length,
        skippedExistingRoleCount: passwordResult.skippedExistingRoles.length,
        rejectedRoleCount: passwordResult.rejectedRoles.length
      }));
    }
    const discoveredRules = await this.performance.measure("discover", () => extractRules({
      discoverOnly: true
    }));
    await this.performance.measure("country", () => this.prepareUSAddressCountryBeforeAnswers(discoveredRules, false));
    const rules = await this.performance.measure("schema", async () => this.prepareUSAddressCountryBeforeAnswers(await this.extractAndPrepareFormRules()));
    const progressBindings = buildSuccessFactorsRegularAnswerBindings(rules, {
      regular: {},
      fillDataList: []
    });
    this.progressTracker.setFieldsRequiredStatus(rules.filter(rule => !isSuccessFactorsRegistrationJobAlertsRule(rule)).map(rule => {
      const progressLabel = getSuccessFactorsBoundProgressLabel(rule, progressBindings) || rule.label;
      return progressLabel === rule.label ? rule : {
        ...rule,
        label: progressLabel
      };
    }));
    this.restoreResumeProgressAfterRulesRefresh();
    this.updateRegistrationEmailProgress(registrationEmailResult);
    this.updateRegistrationPrivacyProgress();
    const answerResult = await this.performance.measure("answers", () => this.fetchFormAnswers(rules, fromAgent));
    if (typeof answerResult === "string") return answerResult;
    for (;;) {
      const filledProfileCountry = await this.fillCountryFromProfile();
      await this.performance.measure("structured", () => this.fillEducationAndEmployment(this.cachedRules ?? rules));
      checkpoint();
      const structuredRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if (typeof structuredRecovery === "string") return structuredRecovery;
      if (structuredRecovery) continue;
      await this.performance.measure("regular", () => this.fillRegularFields(this.cachedRules ?? rules, {
        skipProfileCountry: filledProfileCountry
      }));
      const regularRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if (typeof regularRecovery === "string") return regularRecovery;
      if (regularRecovery) continue;
      await this.recoverLateSelectDomains(this.cachedRules ?? rules, fromAgent);
      const lateSelectRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if (typeof lateSelectRecovery === "string") return lateSelectRecovery;
      if (!lateSelectRecovery) break;
    }
    await this.executeSiteSpecificSteps(rules);
    this.updateProfileVisibilityProgress(this.cachedRules ?? rules);
    return await this.performance.measure("finalize", () => this.finalizeFillForm());
  }
  getFieldHandlers() {
    const fillTextField = (rule, values) => {
      if (isSuccessFactorsApplicantInput(rule)) return false;
      const value = values?.[0];
      return value != null && value !== "" && fillInputTextField(rule.$input, String(value));
    };
    return {
      [FIELD_TYPE.TEXT]: fillTextField,
      [FIELD_TYPE.DATE]: fillTextField,
      [FIELD_TYPE.SELECT]: async (rule, values) => {
        const requestRule = this.regularAnswerBindings?.get(rule.$input)?.requestRule;
        const addressCountry = isSuccessFactorsAddressStateLabel(rule.label || "") ? getSuccessFactorsAddressPairs(this.cachedRules || []).find(pair => pair.state?.$input === rule.$input)?.country : undefined;
        const fillOptions = {
          ...(requestRule?.type === FIELD_TYPE.SELECT ? {
            requestRule
          } : {}),
          ...(addressCountry ? {
            addressCountry
          } : {})
        };
        const filled = await fillSelectField(rule, values, Object.keys(fillOptions).length ? fillOptions : undefined);
        if (filled === true && isSuccessFactorsAddressCountryLabel(rule.label || "") && rule.$input) this.committedAddressCountries.add(rule.$input);
        return filled;
      },
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values),
      [FIELD_TYPE.EDUCATION]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.EMPLOYMENT]: (rule, values) => fillSelectField(rule, values)
    };
  }
  async runPreFillForm() {
    if (!this.deferPreparation) {
      await preclickAddButtons();
      await delay(500);
    }
  }
  readProfile(forceRefresh = false) {
    const currentHref = typeof document === "undefined" ? "" : document.location?.href || "";
    return this.pendingProfile && this.pendingProfileHref === currentHref ? this.pendingProfile : sendToBackground({
      name: "getAutofillInfo",
      body: {
        forceRefresh
      }
    }).catch(() => null);
  }
  readFormRules(scanReason = "initial") {
    this.performance.count(`scan-${scanReason}`);
    return this.performance.measure("extract", () => extractRules({
      optionSession: this.optionSession
    }));
  }
  async extractFormRules() {
    const pageSignature = this.getCurrentPageSignature();
    if (this.cachedRulesPageSignature !== pageSignature) {
      this.cachedRules = null;
      this.cachedRulesPageSignature = pageSignature;
    }
    if (!this.cachedRules) this.cachedRules = await this.readFormRules();
    this.cachedRules = applySuccessFactorsPairedStateCandidates(applySuccessFactorsUSStateCandidates(this.cachedRules));
    return this.cachedRules;
  }
  async prepareUSAddressCountryBeforeAnswers(rules, shouldReextract = true) {
    const profileAddress = getSuccessFactorsProfileAddress(rules);
    if (!profileAddress?.state) return rules;
    const countryRule = profileAddress.country;
    const countryInput = countryRule.$input;
    const form = countryInput?.closest?.("form");
    if (!countryInput || !form || countryInput.isConnected !== true || countryInput.disabled || countryInput.matches?.(":disabled") || countryInput.getAttribute?.("aria-disabled") === "true" || countryInput.getAttribute?.("aria-readonly") === "true" || countryInput.tagName !== "SELECT" && (countryInput.tagName !== "INPUT" || countryInput.readOnly || countryInput.getAttribute("role") !== "combobox") || countryInput.getClientRects && countryInput.getClientRects().length === 0) return rules;
    const hasStateField = [profileAddress.state].some(stateRule => [FIELD_TYPE.SELECT, FIELD_TYPE.TEXT].includes(stateRule.type) && /^state(?:\s*\/\s*(?:province|territory|region|county))*$/i.test((stateRule.label ?? "").replace(/[*:]/g, "").trim()) && stateRule.$input?.isConnected === true && stateRule.$input?.closest?.("form") === form && stateRule.$input?.ownerDocument === countryInput.ownerDocument);
    if (!hasStateField) return rules;
    if (!this.profileLocationLoaded) {
      const profile = await this.readProfile();
      checkpoint();
      this.profileLocationLoaded = true;
      this.profileLocation = profile?.location || null;
    }
    if (!isUSCountry(this.profileLocation?.country)) return rules;
    const wasAlreadySelected = hasSelectedUSCountry(countryRule);
    const isCountrySelected = wasAlreadySelected || (countryInput.tagName === "SELECT" ? await fillSelectField(countryRule, ["United States"]) : await fillCountryCombobox(countryInput, "United States")) === true;
    return (checkpoint(), isCountrySelected && hasSelectedUSCountry(countryRule)) ? (this.preparedUSCountryInput = countryInput, this.profileCountryInput = countryInput, wasAlreadySelected) ? rules : (this.cachedRules = null, shouldReextract ? this.extractAndPrepareFormRules() : rules) : rules;
  }
  skipPreparedUSCountryRule(rule) {
    return !!(this.preparedUSCountryInput && rule.$input === this.preparedUSCountryInput && hasSelectedUSCountry(rule)) && (this.progressTracker.updateFilledProgress(this.regularProgressLabel(rule)), true);
  }
  sourceSelection(input) {
    const select = input;
    return input.tagName === "SELECT" ? select.selectedOptions?.[0]?.textContent?.trim() || "" : input.value?.trim() || "";
  }
  isPreparedSourceCurrent() {
    const preparedSource = this.preparedSource;
    return !preparedSource || preparedSource.input.isConnected === true && preparedSource.form.isConnected === true && preparedSource.owner.isConnected === true && preparedSource.input.ownerDocument === preparedSource.document && preparedSource.input.closest("form") === preparedSource.form && (preparedSource.input.closest(SUCCESSFACTORS_FIELD_OWNERS) || preparedSource.form) === preparedSource.owner && this.sourceSelection(preparedSource.input) === preparedSource.value;
  }
  skipPreparedSourceRule(rule) {
    if (!this.preparedSource || rule.$input !== this.preparedSource.input) return false;
    if (!this.isPreparedSourceCurrent()) throw Error("The source options have changed, please run Autofill again." /*zh*/);
    this.progressTracker.updateFilledProgress(this.regularProgressLabel(rule));
    return true;
  }
  async prepareSourceBeforeAnswers(rules) {
    checkpoint();
    this.preparedSource = null;
    const normalizeLabel = label => label.replace(/[*\uff0a:?\uff1a\uff1f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
    const
    // \uff0a = full-width *, \uff1a = full-width :, \uff1f = full-width ?
    sourceRules = rules.filter(rule => normalizeLabel(rule.label || "") === "how did you hear about this position");
    if (sourceRules.length !== 1) return rules;
    const sourceRule = sourceRules[0];
    if (sourceRule.type !== FIELD_TYPE.SELECT || !Array.isArray(sourceRule.options)) return rules;
    const jobPostingOptions = sourceRule.options.filter(option => typeof option === "string" && option.trim().toLowerCase() === "job posting");
    if (jobPostingOptions.length !== 1) return rules;
    const sourceInput = sourceRule.$input;
    const form = sourceInput?.closest("form");
    const owner = sourceInput?.closest(SUCCESSFACTORS_FIELD_OWNERS) || form;
    if (!sourceInput || !form || !owner || !sourceInput.isConnected || !form.isConnected || !owner.isConnected || !["INPUT", "SELECT"].includes(sourceInput.tagName) || sourceInput.tagName === "INPUT" && sourceInput.getAttribute("role") !== "combobox" || sourceInput.disabled || sourceInput.matches(":disabled") || sourceInput.getAttribute("aria-disabled") === "true" || sourceInput.getClientRects && sourceInput.getClientRects().length === 0) return rules;
    const ownerDocument = sourceInput.ownerDocument;
    const pageHref = ownerDocument.location.href;
    const isSourceContextCurrent = () => sourceInput.isConnected === true && form.isConnected === true && owner.isConnected === true && sourceInput.ownerDocument === ownerDocument && ownerDocument.location.href === pageHref && sourceInput.closest("form") === form && (sourceInput.closest(SUCCESSFACTORS_FIELD_OWNERS) || form) === owner;
    const currentSelection = this.sourceSelection(sourceInput);
    const isUnselected = /^(?:no selection|select one|please select)?$/i.test(currentSelection);
    if (!isUnselected && (this.preparedSource = {
      input: sourceInput,
      value: currentSelection,
      form,
      owner,
      document: ownerDocument
    }, currentSelection.toLowerCase() !== "job posting")) return rules;
    const detailsRules = rules.filter(rule => normalizeLabel(rule.label || "") === "details" && rule.$input?.closest?.("form") === form && (rule.$input.closest(SUCCESSFACTORS_FIELD_OWNERS) || form) === owner);
    if (detailsRules.length > 1 || !isUnselected && detailsRules.every(rule => rule.type === FIELD_TYPE.SELECT && !!rule.options?.length)) return rules;
    if (isUnselected) {
      const filled = await fillSelectField(sourceRule, [jobPostingOptions[0]]);
      checkpoint();
      if (filled !== true || !isSourceContextCurrent() || this.sourceSelection(sourceInput).toLowerCase() !== "job posting") return "Could not confirm that the source option was selected, please retry Autofill.";
      /*zh*/
    }
    this.preparedSource = {
      input: sourceInput,
      value: this.sourceSelection(sourceInput),
      form,
      owner,
      document: ownerDocument
    };
    if (detailsRules.length === 1) {
      const detailsInput = detailsRules[0].$input;
      const isDetailsReady = await waitForCondition(() => {
        const currentDetailsInput = detailsInput.isConnected ? detailsInput : detailsInput.id ? ownerDocument.getElementById(detailsInput.id) : null;
        return isSourceContextCurrent() && this.isPreparedSourceCurrent() && !!currentDetailsInput && currentDetailsInput.isConnected === true && currentDetailsInput.closest("form") === form && (currentDetailsInput.closest(SUCCESSFACTORS_FIELD_OWNERS) || form) === owner && !currentDetailsInput.disabled && currentDetailsInput.getAttribute("aria-busy") !== "true" && (currentDetailsInput.tagName === "SELECT" || currentDetailsInput.getAttribute("role") === "combobox" && !!(currentDetailsInput.getAttribute("aria-owns") || currentDetailsInput.getAttribute("aria-controls")));
      }, {
        timeout: 3000,
        interval: 25,
        observeTarget: owner
      });
      checkpoint();
      if (!isDetailsReady) return "The Details dropdown is not ready yet, please retry Autofill later.";
      /*zh*/
    }
    if (!isSourceContextCurrent() || !this.isPreparedSourceCurrent()) return "The source options have changed, please run Autofill again." /*zh*/;
    this.cachedRules = null;
    const refreshedRules = await this.extractAndPrepareFormRules();
    checkpoint();
    if (!isSourceContextCurrent() || !this.isPreparedSourceCurrent()) return "The source options have changed, please run Autofill again." /*zh*/;
    const refreshedDetailsRules = refreshedRules.filter(rule => normalizeLabel(rule.label || "") === "details" && rule.$input?.closest?.("form") === form && (rule.$input.closest(SUCCESSFACTORS_FIELD_OWNERS) || form) === owner);
    if (detailsRules.length && (refreshedDetailsRules.length !== 1 || refreshedDetailsRules[0].type !== FIELD_TYPE.SELECT || !refreshedDetailsRules[0].options?.length)) return "The Details options have not finished loading yet, please retry Autofill later." /*zh*/;
    for (const rule of refreshedDetailsRules) this.progressTracker.updateFieldRequiredStatus(rule);
    return refreshedRules;
  }
  getCurrentPageSignature() {
    const href = typeof window === "undefined" ? "" : window.location?.href || "";
    const hasProfileLayout = !!document.querySelector(".profileUpperLayout");
    const hasQuestions = !!document.querySelector("#questions");
    const ui5Step = document.querySelector(SUCCESSFACTORS_UI5_STEP);
    const formRoot = document.querySelector("#apply-profileInformation-form, #questions, .profileUpperLayout, .profileLowerLayout, form, main");
    const formIdentity = [formRoot?.id, formRoot?.getAttribute("aria-label"), formRoot?.className].filter(Boolean).join("|");
    return [href, hasProfileLayout ? "profile" : "", hasQuestions ? "questions" : "", ui5Step ? `${ui5Step.getAttribute("data-step") || ""}|${ui5Step.getAttribute("title-text") || ""}` : "", formIdentity].join("::");
  }
  preprocessRulesForAnswer(rules) {
    return prepareSuccessFactorsRulesForAnswer(rules);
  }
  updateRegistrationPrivacyProgress(forceMissing = false) {
    const privacy = readSuccessFactorsRequiredRegistrationPrivacy();
    if (!privacy) {
      if (this.tracksRegistrationPrivacy) this.progressTracker.removeFieldStatus(TERMS_LABEL);
      this.tracksRegistrationPrivacy = false;
      return;
    }
    this.tracksRegistrationPrivacy = true;
    const progressRule = {
      label: TERMS_LABEL,
      required: true,
      $input: privacy.opener
    };
    this.progressTracker.updateFieldRequiredStatus(progressRule);
    if (privacy.committed && !forceMissing) this.progressTracker.updateFilledProgress(TERMS_LABEL);else this.progressTracker.updateMissedProgress(TERMS_LABEL);
  }
  restoreResumeProgressAfterRulesRefresh() {
    const hasResumeProgress = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV") || this.progressTracker.fieldStatus.missingFields.includes("Resume/CV");
    if (hasResumeProgress) this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true,
      type: "file"
    });
  }
  updateRegistrationEmailProgress(registrationResult) {
    if (registrationResult?.foundSection) for (const role of registrationResult.foundRoles) {
      const progressLabel = role === "email" ? "Email Address:" : "Retype Email Address:";
      this.progressTracker.updateFieldRequiredStatus({
        label: progressLabel,
        required: true
      });
      if (registrationResult.filledRoles.includes(role)) this.progressTracker.updateFilledProgress(progressLabel);else this.progressTracker.updateMissedProgress(progressLabel);
    }
  }
  async fetchFormAnswers(rules, fromAgent) {
    const initialRequest = captureSuccessFactorsAnswerRequest(rules);
    try {
      if (!this.token) this.token = (this.pendingTokenHref === initialRequest.href ? await this.pendingToken : null) || (await getSiteToken());
      checkpoint();
      if (!isSuccessFactorsAnswerRequestPageCurrent(initialRequest)) return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
      let currentRules = await this.refreshRulesIfInputsReplaced(rules);
      checkpoint();
      if (!isSuccessFactorsAnswerRequestPageCurrent(initialRequest)) return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
      for (;;) {
        if (currentRules.length === 0) return this.failAnswerRequest("empty-layout");
        const schemaRules = await this.prepareStructuredSchemaBeforeAnswers(currentRules);
        if (typeof schemaRules === "string") return schemaRules;
        currentRules = schemaRules;
        checkpoint();
        if (!isSuccessFactorsAnswerRequestPageCurrent(initialRequest)) return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
        const sourceResult = await this.prepareSourceBeforeAnswers(currentRules);
        if (typeof sourceResult === "string") return sourceResult;
        currentRules = await this.refreshEmptyCascadingOptionsBeforeAnswers(sourceResult);
        checkpoint();
        if (!isSuccessFactorsAnswerRequestPageCurrent(initialRequest)) return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
        const answerRequest = captureSuccessFactorsAnswerRequest(filterRulesByLabel(this.preprocessRulesForAnswer(currentRules), []));
        if (!isSuccessFactorsAnswerRequestCurrent(answerRequest)) {
          const recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          const refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if (typeof refreshedRules === "string") return refreshedRules;
          currentRules = refreshedRules;
          continue;
        }
        const falconRun = this.captureFalconResponseRun();
        const response = await this.performance.measure("request", () => getElementRules(answerRequest.rules, SITE_NAME, this.token, fromAgent, this.resumeInfo?.id, this.resumeInfo?.tailorId));
        checkpoint();
        if (!isSuccessFactorsAnswerRequestCurrent(answerRequest)) {
          const recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          const refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if (typeof refreshedRules === "string") return refreshedRules;
          currentRules = refreshedRules;
          continue;
        }
        if (!this.isPreparedSourceCurrent()) return "The source options have changed, please run Autofill again." /*zh*/;
        this.recordFalconResponse(response, falconRun);
        this.answer = formatAnswer(response);
        await this.applyAutofillLocationFallback(answerRequest.rules);
        checkpoint();
        if (!isSuccessFactorsAnswerRequestCurrent(answerRequest)) {
          const recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          const refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if (typeof refreshedRules === "string") return refreshedRules;
          currentRules = refreshedRules;
          continue;
        }
        this.regularAnswerBindings = buildSuccessFactorsRegularAnswerBindings(answerRequest.rules, this.answer);
        this.applyProfileAddressBoundAnswers(answerRequest.rules);
        this.answerRequest = answerRequest;
        this.timeTrace.fillStartTime = Date.now();
        return;
      }
    } catch (error) {
      checkpoint();
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      throw error;
    }
  }
  async refreshEmptyCascadingOptionsBeforeAnswers(rules) {
    let updatedRules = rules;
    for (const rule of rules) {
      const input = rule.$input;
      if (rule.type !== FIELD_TYPE.SELECT || rule.options?.length || !input || input.tagName !== "INPUT" || input.type !== "text" || input.getAttribute("role") !== "combobox" || !input.closest?.(".sfCascadingPicklist")) continue;
      const binding = this.captureQueuedInputBinding(rule, rules);
      if (!binding || !this.isAvailableReboundInput(input, binding)) continue;
      const options = await readSuccessFactorsComboboxOptions(input);
      checkpoint();
      if (!options.length || !this.isAvailableReboundInput(input, binding) || input.getAttribute("role") !== "combobox" || !input.closest?.(".sfCascadingPicklist")) continue;
      const updatedRule = {
        ...rule,
        options
      };
      updatedRules = updatedRules.map(existingRule => existingRule === rule ? updatedRule : existingRule);
    }
    if (updatedRules !== rules) this.cachedRules = updatedRules;
    return updatedRules;
  }
  async prepareStructuredSchemaBeforeAnswers(rules) {
    if (!hasSuccessFactorsMissingStructuredSchema(rules)) return rules;
    const profile = await this.readProfile();
    checkpoint();
    const preparedRules = await prepareSuccessFactorsStructuredSchema(rules, profile, async () => {
      this.cachedRules = null;
      return this.extractAndPrepareFormRules();
    });
    checkpoint();
    if (!preparedRules) return this.failAnswerRequest("structured-not-ready");
    if (preparedRules !== rules) {
      this.cachedRules = preparedRules;
      const progressBindings = buildSuccessFactorsRegularAnswerBindings(preparedRules, {
        regular: {},
        fillDataList: []
      });
      for (const rule of preparedRules) if (!isSuccessFactorsRegistrationJobAlertsRule(rule)) this.progressTracker.updateFieldRequiredStatus({
        ...rule,
        label: getSuccessFactorsBoundProgressLabel(rule, progressBindings) || rule.label
      });
    }
    return preparedRules;
  }
  beginAnswerRequestRecovery(answerRequest) {
    checkpoint();
    const isPageCurrent = isSuccessFactorsAnswerRequestPageCurrent(answerRequest);
    const wasResumeFilled = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV");
    const wasResumeMissed = this.progressTracker.fieldStatus.missingFields.includes("Resume/CV");
    return (this.answer = {
      education: [],
      workExperience: [],
      skills: [],
      regular: {}
    }, this.regularAnswerBindings = new Map(), this.answerRequest = null, this.profileCountryInput = null, this.preparedUSCountryInput = null, this.committedAddressCountries.clear(), this.resetFalconResponseAccumulator(), this.progressTracker.clear(), isPageCurrent && (wasResumeFilled || wasResumeMissed) && (this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true,
      type: "file"
    }), wasResumeFilled ? this.progressTracker.updateFilledProgress("Resume/CV") : this.progressTracker.updateMissedProgress("Resume/CV")), isPageCurrent) ? this.answerRequestRecoveries >= 1 ? this.failAnswerRequest("rebuild-limit") : (this.answerRequestRecoveries++, console.info("[SuccessFactors][answer-request] retry after control rebuild", {
      attempt: this.answerRequestRecoveries
    }), null) : this.failAnswerRequest("page-changed");
  }
  failAnswerRequest(reason) {
    console.warn("[SuccessFactors][answer-request] stopped", {
      reason
    });
    sendHttpStatusMessage(HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR);
    return String(HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR);
  }
  async refreshAnswerRequestRules(answerRequest) {
    checkpoint();
    const refreshedRules = this.prepareCoverLetterRules(await this.readFormRules("answer-recovery"));
    checkpoint();
    if (!isSuccessFactorsAnswerRequestPageCurrent(answerRequest)) return this.beginAnswerRequestRecovery(answerRequest) || this.failAnswerRequest("page-changed");
    if (answerRequest.controls.length > 0 && captureSuccessFactorsAnswerRequest(refreshedRules).controls.length === 0) return this.failAnswerRequest("empty-layout");
    this.cachedRules = refreshedRules;
    const progressBindings = buildSuccessFactorsRegularAnswerBindings(this.cachedRules, {
      regular: {},
      fillDataList: []
    });
    this.progressTracker.setFieldsRequiredStatus(this.cachedRules.filter(rule => !isSuccessFactorsRegistrationJobAlertsRule(rule)).map(rule => ({
      ...rule,
      label: getSuccessFactorsBoundProgressLabel(rule, progressBindings) || rule.label
    })));
    this.restoreResumeProgressAfterRulesRefresh();
    const registrationEmailResult = await fillSuccessFactorsRegistrationEmails({
      email: this.registrationEmailForRecovery || ""
    });
    return (checkpoint(), isSuccessFactorsAnswerRequestPageCurrent(answerRequest)) ? (this.updateRegistrationEmailProgress(registrationEmailResult), this.updateRegistrationPrivacyProgress(), this.cachedRules) : this.beginAnswerRequestRecovery(answerRequest) || this.failAnswerRequest("page-changed");
  }
  async recoverAnswersIfControlsChanged(fromAgent) {
    checkpoint();
    const answerRequest = this.answerRequest;
    if (!answerRequest) return false;
    const answerRules = this.preprocessRulesForAnswer(this.cachedRules || []);
    if (isSuccessFactorsAnswerRequestCurrent(answerRequest) && !hasSuccessFactorsUnrequestedControls(answerRequest, answerRules) && (!hasSuccessFactorsNewVisibleControls(answerRequest, this.cachedRules || []) || (this.cachedRules = this.prepareCoverLetterRules(await this.readFormRules("new-visible-control")), checkpoint(), isSuccessFactorsAnswerRequestCurrent(answerRequest) && !hasSuccessFactorsUnrequestedControls(answerRequest, this.preprocessRulesForAnswer(this.cachedRules))))) return false;
    const recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
    if (recoveryMessage) return recoveryMessage;
    const refreshedRules = await this.refreshAnswerRequestRules(answerRequest);
    if (typeof refreshedRules === "string") return refreshedRules;
    const answerResult = await this.fetchFormAnswers(this.preprocessRulesForAnswer(refreshedRules), fromAgent);
    return typeof answerResult !== "string" || answerResult;
  }
  getEmploymentOperationConfig() {
    const textOperation = this.operationConfig[FIELD_TYPE.TEXT];
    return {
      ...this.operationConfig,
      [FIELD_TYPE.TEXT]: (rule, record, shouldTrackProgress) => shouldClearSuccessFactorsEndDate(rule.label, record) ? clearSuccessFactorsDateInput(rule.$input) : textOperation?.(rule, record, shouldTrackProgress)
    };
  }
  withRecordLocationOperations(rules, operationConfig) {
    const recordLocationContext = createSuccessFactorsRecordLocationContext(rules, this.answerRequest?.rules || []);
    const wrappedConfig = {
      ...operationConfig
    };
    for (const fieldType of [FIELD_TYPE.TEXT, FIELD_TYPE.SELECT]) {
      const baseOperation = operationConfig[fieldType];
      if (baseOperation) wrappedConfig[fieldType] = async (rule, record, shouldTrackProgress) => {
        let recordValue;
        try {
          recordValue = findValueInRecord(rule.label, record);
        } catch {}
        const locationResult = await recordLocationContext.fill(rule, recordValue);
        return locationResult === null ? baseOperation(rule, record, shouldTrackProgress) : locationResult;
      };
    }
    return wrappedConfig;
  }
  async applyAutofillLocationFallback(rules) {
    const profile = await this.readProfile();
    const profileAddress = getSuccessFactorsProfileAddress(rules);
    const filledLabels = applySuccessFactorsLocationFallback(this.answer, profile?.location, rules.filter(rule => rule.type === FIELD_TYPE.TEXT || rule.type === FIELD_TYPE.SELECT).map(rule => rule.label), {
      ...(profileAddress?.country.label ? {
        country: profileAddress.country.label
      } : {}),
      ...(profileAddress?.state?.label ? {
        state: profileAddress.state.label
      } : {})
    });
    this.profileLocationLoaded = true;
    this.profileLocation = profile?.location || null;
    if (filledLabels.length > 0) console.info("[SuccessFactors][location-fallback]", {
      filled: filledLabels
    });
  }
  regularProgressLabel(rule) {
    return getSuccessFactorsBoundProgressLabel(rule, this.regularAnswerBindings) || rule.label;
  }
  regularRecord(rule) {
    const control = getSuccessFactorsRegularControl(rule);
    if (control && this.regularAnswerBindings.has(control)) {
      const boundRecord = getSuccessFactorsBoundAnswerRecord(rule, this.regularAnswerBindings);
      if (boundRecord) return boundRecord;
      const binding = this.regularAnswerBindings.get(control);
      return binding.form || binding.progressLabel !== binding.requestRule.label ? {
        [rule.label]: null
      } : this.answer.regular;
    }
    return this.regularAnswerBindings.size && [...this.regularAnswerBindings.values()].some(binding => binding.requestRule.label === rule.label) ? {
      [rule.label]: null
    } : this.answer.regular;
  }
  rebindUniqueRegularAnswers(rules) {
    for (const [staleInput, binding] of [...this.regularAnswerBindings]) {
      if (staleInput.isConnected !== false || binding.progressLabel !== binding.requestRule.label || !binding.form || !binding.owner) continue;
      const matchingRules = rules.filter(rule => rule.label === binding.requestRule.label && rule.type === binding.requestRule.type);
      if (matchingRules.length !== 1) continue;
      const replacementInput = getSuccessFactorsRegularControl(matchingRules[0]);
      const reboundBinding = {
        input: staleInput,
        form: binding.form,
        owner: binding.owner,
        document: staleInput.ownerDocument,
        role: staleInput.getAttribute?.("role") || "",
        uniqueLabel: true,
        boundOccurrence: false
      };
      if (replacementInput && replacementInput !== staleInput && this.isAvailableReboundInput(replacementInput, reboundBinding)) {
        this.regularAnswerBindings.delete(staleInput);
        this.regularAnswerBindings.set(replacementInput, binding);
      }
    }
  }
  applyProfileAddressBoundAnswers(rules) {
    let currentStateValue;
    const profileAddress = getSuccessFactorsProfileAddress(rules);
    const profileCountry = this.profileLocation?.country?.trim();
    if (!profileAddress || !profileCountry) return;
    const countryRecord = getSuccessFactorsBoundAnswerRecord(profileAddress.country, this.regularAnswerBindings);
    if (countryRecord) countryRecord[profileAddress.country.label] = [profileCountry];
    const profileState = this.profileLocation?.state?.trim();
    if (!profileAddress.state || !profileState) return;
    const stateRecord = getSuccessFactorsBoundAnswerRecord(profileAddress.state, this.regularAnswerBindings);
    if (stateRecord) {
      try {
        currentStateValue = findValueInRecord(profileAddress.state.label, stateRecord);
      } catch {}
      if (currentStateValue == null || currentStateValue === "" || Array.isArray(currentStateValue) && currentStateValue.every(entry => String(entry ?? "").trim() === "")) stateRecord[profileAddress.state.label] = [profileState];
    }
  }
  async fillRegularFields(rules, options: Record<string, any> = {}) {
    this.verifiedRadioSelections = new WeakMap();
    rules = await this.refreshRulesIfInputsReplaced(rules);
    this.rebindUniqueRegularAnswers(rules);
    const regularRules = rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && !this.isProfileVisibilityRule(rule) && !isSuccessFactorsWotcScreeningAttestation(rule) && !isSuccessFactorsApplicantInput(rule) && !isSuccessFactorsRegistrationJobAlertsRule(rule) && !this.skipPreparedSourceRule(rule) && !this.skipPreparedUSCountryRule(rule) && !(options.skipProfileCountry && rule.$input === this.profileCountryInput));
    const addressPairs = getSuccessFactorsAddressPairs(rules);
    const queuedRuleStates = new Map(regularRules.map(rule => [rule, {
      binding: this.captureQueuedInputBinding(rule, regularRules),
      hasAnswer: this.hasQueuedAnswer(rule, this.regularRecord(rule)),
      canPromote: this.hasQueuedSelectTextAnswer(rule, this.regularRecord(rule)),
      record: this.regularRecord(rule),
      country: addressPairs.find(pair => pair.state?.$input === rule.$input)?.country
    }]));
    const queuedOperationConfig = {};
    for (const fieldType of Object.keys(this.operationConfig)) queuedOperationConfig[fieldType] = async (rule, _record, shouldTrackProgress) => {
      let answerValue;
      const queuedState: any = queuedRuleStates.get(rule);
      let record = queuedState?.record || this.regularRecord(rule);
      const progressLabel = this.regularProgressLabel(rule);
      const countryInput = queuedState?.country?.$input;
      const input = rule.$input;
      const resolvedRule = countryInput && this.committedAddressCountries.has(countryInput) && isSuccessFactorsAddressStateLabel(rule.label || "") && input?.tagName === "INPUT" && input.closest?.(".sfCascadingPicklist") ? await this.refreshQueuedAddressState(rule, queuedState?.binding ?? null, countryInput, queuedState?.hasAnswer === true && (rule.type === FIELD_TYPE.SELECT || queuedState?.canPromote === true)) : await this.resolveQueuedRegularRule(rule, queuedState?.binding ?? null, queuedState?.hasAnswer ?? false, queuedState?.canPromote === true && this.hasQueuedSelectTextAnswer(rule, record));
      if (!resolvedRule) {
        this.progressTracker.updateMissedProgress(progressLabel);
        return false;
      }
      if (isSuccessFactorsApplicantInput(resolvedRule)) {
        const hasApplicantInput = hasSuccessFactorsApplicantInput(resolvedRule);
        const updateProgress = hasApplicantInput ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
        updateProgress(progressLabel);
        return hasApplicantInput;
      }
      this.rebindUniqueRegularAnswers(this.cachedRules || [resolvedRule]);
      record = this.regularRecord(resolvedRule);
      const operation = this.operationConfig[resolvedRule.type];
      if (!operation) {
        this.progressTracker.updateMissedProgress(progressLabel);
        return false;
      }
      const radioControl = resolvedRule.type === FIELD_TYPE.RADIOGROUP ? getSuccessFactorsRegularControl(resolvedRule) : null;
      const radioBinding = radioControl && this.regularAnswerBindings.get(radioControl);
      const hasBoundRecord = !!radioBinding && !!getSuccessFactorsBoundAnswerRecord(resolvedRule, this.regularAnswerBindings);
      if (radioControl && hasBoundRecord && isExplicitlyEmptySuccessFactorsRadioAnswer(radioBinding.originalValue)) {
        checkpoint();
        const previousSelection = this.previousRadioSelections.get(radioControl);
        const currentSelection = previousSelection && captureSuccessFactorsRadioSelection(resolvedRule, radioBinding.requestRule);
        if (previousSelection && currentSelection && isSameSuccessFactorsRadioSelection(previousSelection, currentSelection)) {
          this.verifiedRadioSelections.set(radioControl, currentSelection);
          this.progressTracker.updateFilledProgress(progressLabel);
          return true;
        }
      }
      if (progressLabel === rule.label) {
        const fillResult = await operation(resolvedRule, record, shouldTrackProgress);
        if (fillResult === true && radioControl && hasBoundRecord) {
          const radioSelection = captureSuccessFactorsRadioSelection(resolvedRule, radioBinding.requestRule);
          if (radioSelection) this.verifiedRadioSelections.set(radioControl, radioSelection);
        }
        return fillResult;
      }
      const fieldHandler = this.getFieldHandlers()[resolvedRule.type];
      if (typeof fieldHandler !== "function") return false;
      try {
        answerValue = findValueInRecord(rule.label, record);
      } catch {
        answerValue = null;
      }
      const operationHandler = this.createOperationHandler((_rule, value) => fieldHandler(resolvedRule, value), {
        expectArray: true
      });
      return operationHandler({
        ...resolvedRule,
        label: progressLabel
      }, {
        [progressLabel]: answerValue
      });
    };
    for (const operation of getRegularOperations(regularRules, this.answer.regular, queuedOperationConfig)) this.taskQueue.add(async () => {
      try {
        await operation();
      } catch (error) {
        console.warn("Error filling field:", error);
      }
    });
    for (const rule of (await this.taskQueue.run(), this.cachedRules ?? rules)) {
      if (isSuccessFactorsApplicantInput(rule)) {
        const updateProgress = hasSuccessFactorsApplicantInput(rule) ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
        updateProgress(this.regularProgressLabel(rule));
        continue;
      }
      if (isSuccessFactorsWotcScreeningAttestation(rule)) if (hasSuccessFactorsWotcScreeningSelection(rule)) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
    }
  }
  async recoverLateSelectDomains(rules, fromAgent) {
    if (this.lateSelectRecoveryAttempted) return;
    this.lateSelectRecoveryAttempted = true;
    const answerRequest = this.answerRequest;
    for (let attempt = 0; attempt < 3; attempt++) {
      rules = this.cachedRules ?? rules;
      const needsRecovery = rule => !isSuccessFactorsWotcScreeningAttestation(rule) && !isSuccessFactorsApplicantInput(rule) && !this.progressTracker.fieldStatus.filledFields.includes(this.regularProgressLabel(rule));
      const lateDomains = await collectSuccessFactorsLateSelectDomains(rules, this.regularAnswerBindings, {
        needsRecovery,
        isPageCurrent: () => !answerRequest || isSuccessFactorsAnswerRequestCurrent(answerRequest)
      });
      const pendingDomains = lateDomains.filter(domain => needsRecovery(domain.rule));
      if (!pendingDomains.length) {
        for (const lateDomain of lateDomains) lateDomain.dispose();
        return;
      }
      pendingDomains.sort((firstDomain, secondDomain) => Number(!!String(getSuccessFactorsRegularControl(firstDomain.rule)?.value || "").trim()) - Number(!!String(getSuccessFactorsRegularControl(secondDomain.rule)?.value || "").trim()));
      let hasRecovered = false;
      try {
        const domainRequest = captureSuccessFactorsAnswerRequest(pendingDomains.map(domain => domain.rule));
        if (!isSuccessFactorsAnswerRequestCurrent(domainRequest) || !pendingDomains.every(domain => domain.isCurrent())) return;
        const falconRun = this.captureFalconResponseRun();
        const response = await this.performance.measure("request", () => getElementRules(domainRequest.rules, this.getSiteName(), this.token, fromAgent, this.resumeInfo?.id, this.resumeInfo?.tailorId));
        checkpoint();
        if (!isSuccessFactorsAnswerRequestCurrent(domainRequest) || !pendingDomains.every(domain => domain.isCurrent())) return;
        this.recordFalconResponse(response, falconRun);
        const formattedAnswer = formatAnswer(response);
        const answerBindings = buildSuccessFactorsRegularAnswerBindings(domainRequest.rules, formattedAnswer);
        for (const [index, pendingDomain] of pendingDomains.entries()) {
          let answerValue;
          const requestRule = domainRequest.rules[index];
          const control = getSuccessFactorsRegularControl(requestRule);
          const boundRecord = getSuccessFactorsBoundAnswerRecord(requestRule, answerBindings);
          if (!control || !boundRecord || !pendingDomain.isCurrent()) continue;
          try {
            answerValue = findValueInRecord(requestRule.label, boundRecord);
          } catch {
            continue;
          }
          const values = Array.isArray(answerValue) ? answerValue : [answerValue];
          if (values.length !== 1 || values[0] == null || String(values[0]).trim() === "") continue;
          const progressLabel = this.regularProgressLabel(requestRule);
          const binding = answerBindings.get(control);
          if (!binding) continue;
          binding.progressLabel = progressLabel;
          this.regularAnswerBindings.set(control, binding);
          if (rules.filter(rule => rule.label === requestRule.label).length === 1) this.answer.regular[requestRule.label] = answerValue;
          this.cachedRules = (this.cachedRules ?? rules).map(cachedRule => getSuccessFactorsRegularControl(cachedRule) === control && cachedRule.label === requestRule.label ? requestRule : cachedRule);
          const fillResult = await fillSelectField(requestRule, values, {
            requestRule,
            commitGuard: pendingDomain.isContextCurrent
          });
          checkpoint();
          const updateProgress = fillResult === true ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
          updateProgress(progressLabel);
          if (fillResult === true) hasRecovered = true;
        }
      } catch {
        checkpoint();
        console.warn("[SuccessFactors][late-options] Candidate recovery did not complete");
      } finally {
        for (const lateDomain of lateDomains) lateDomain.dispose();
      }
      if (!hasRecovered) return;
    }
  }
  captureQueuedInputBinding(rule, rules) {
    const control = getSuccessFactorsRegularControl(rule);
    if (!control || control.isConnected !== true || typeof control.closest !== "function") return null;
    const hasBoundRecord = getSuccessFactorsBoundAnswerRecord(rule, this.regularAnswerBindings) !== null;
    if (!hasBoundRecord && rules.filter(candidate => candidate.type === rule.type && candidate.label === rule.label).length !== 1) return null;
    const form = getSuccessFactorsControlForm(control);
    const owner = getSuccessFactorsControlOwner(control);
    const ownerDocument = control.ownerDocument;
    return form && owner && ownerDocument && form.isConnected === true && owner.isConnected === true && form.ownerDocument === ownerDocument && owner.ownerDocument === ownerDocument ? {
      input: control,
      form,
      owner,
      document: ownerDocument,
      role: control.getAttribute("role") || "",
      uniqueLabel: rules.filter(candidate => candidate.label === rule.label).length === 1,
      boundOccurrence: hasBoundRecord
    } : null;
  }
  hasQueuedAnswer(rule, record) {
    try {
      const value = findValueInRecord(rule.label, record);
      const values = Array.isArray(value) ? value : [value];
      return values.length > 0 && values.every(entry => ["string", "number", "boolean"].includes(typeof entry) && String(entry).trim() !== "");
    } catch {
      return false;
    }
  }
  isAvailableReboundInput(input, binding) {
    if (binding.form.isConnected !== true || binding.owner.isConnected !== true || input.isConnected !== true || input.ownerDocument !== binding.document || getSuccessFactorsControlForm(input) !== binding.form || getSuccessFactorsControlOwner(input) !== binding.owner) return false;
    const inputElement = input;
    if (inputElement.disabled || inputElement.readOnly || ["file", "hidden", "password"].includes(inputElement.type) || input.matches(":disabled") || input.getAttribute("aria-disabled") === "true" || input.getAttribute("aria-readonly") === "true" || input.closest('[hidden], [aria-hidden="true"], [inert], [aria-disabled="true"], [aria-readonly="true"]') || input.getClientRects().length === 0) return false;
    const computedStyle = binding.document.defaultView?.getComputedStyle(input);
    return !!computedStyle && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse";
  }
  hasQueuedSelectTextAnswer(rule, record) {
    let answerValue;
    if (!record) return false;
    const binding = this.regularAnswerBindings.get(rule.$input);
    const originalValue = binding?.originalValue;
    const originalScalar = Array.isArray(originalValue) && originalValue.length === 1 ? originalValue[0] : originalValue;
    if (typeof originalScalar === "boolean" || typeof originalScalar === "number") return false;
    if (Object.prototype.hasOwnProperty.call(record, rule.label)) answerValue = record[rule.label];else {
      if (!binding || Array.isArray(originalValue) && originalValue.length !== 1) return false;
      try {
        answerValue = findValueInRecord(rule.label, record);
      } catch {
        return false;
      }
    }
    if (Array.isArray(answerValue) && answerValue.length !== 1) return false;
    const textValue = Array.isArray(answerValue) ? answerValue[0] : answerValue;
    return typeof textValue === "string" && textValue.trim() !== "" && !/^\d+$/.test(textValue.trim());
  }
  async resolveQueuedRegularRule(rule, binding, hasAnswer, canPromote) {
    const control = getSuccessFactorsRegularControl(rule);
    if (!control) return rule;
    if (control.isConnected !== false) return rule.type === FIELD_TYPE.TEXT && control.getAttribute?.("role") === "combobox" ? this.resolveQueuedCascadingSelectRule(rule, binding, hasAnswer && canPromote) : rule;
    if (!binding || !hasAnswer || binding.form.isConnected !== true || binding.owner.isConnected !== true) return null;
    const findReboundRule = rules => {
      const matchingRules = rules.filter(candidate => candidate.type === rule.type && candidate.label === rule.label);
      if (matchingRules.length !== 1) return null;
      const candidateRule = matchingRules[0];
      const candidateControl = getSuccessFactorsRegularControl(candidateRule);
      return candidateControl && candidateControl !== binding.input && this.isAvailableReboundInput(candidateControl, binding) ? candidateRule : null;
    };
    const reboundRule = findReboundRule(this.cachedRules ?? []);
    if (reboundRule) return reboundRule;
    const refreshedRules = await this.readFormRules("regular-rebind");
    checkpoint();
    this.cachedRules = refreshedRules;
    return findReboundRule(refreshedRules);
  }
  isSameQueuedCascadingInput(input, binding) {
    return input === binding.input && input.tagName === "INPUT" && input.type === "text" && input.getAttribute("role") === "combobox" && !!(input.getAttribute("aria-owns") || input.getAttribute("aria-controls")) && !!input.closest(".sfCascadingPicklist") && this.isAvailableReboundInput(input, binding);
  }
  async refreshQueuedAddressState(rule, binding, countryInput, hasPromotableAnswer) {
    if (!binding || !hasPromotableAnswer || !binding.uniqueLabel && !binding.boundOccurrence || countryInput.isConnected !== true || countryInput.ownerDocument !== binding.document || countryInput.closest("form") !== binding.form || (countryInput.closest(SUCCESSFACTORS_FIELD_OWNERS) || binding.form) !== binding.owner) return null;
    const countryValue = countryInput.value;
    const countryTitle = countryInput.getAttribute("title");
    const isCountryUnchanged = () => countryInput.isConnected === true && countryInput.ownerDocument === binding.document && countryInput.closest("form") === binding.form && countryInput.value === countryValue && countryInput.getAttribute("title") === countryTitle && (countryInput.closest(SUCCESSFACTORS_FIELD_OWNERS) || binding.form) === binding.owner;
    const isReady = await waitForCondition(() => isCountryUnchanged() && this.isSameQueuedCascadingInput(binding.input, binding), {
      timeout: 3000,
      interval: 25,
      observeTarget: binding.owner
    });
    checkpoint();
    if (!isReady || !isCountryUnchanged()) return null;
    const options = await readSuccessFactorsComboboxOptions(binding.input);
    checkpoint();
    if (!options.length || !isCountryUnchanged() || !this.isSameQueuedCascadingInput(binding.input, binding)) return null;
    const selectRule = {
      ...rule,
      type: FIELD_TYPE.SELECT,
      options
    };
    this.cachedRules = applySuccessFactorsPairedStateCandidates((this.cachedRules || []).map(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label ? selectRule : cachedRule));
    return this.cachedRules.find(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label) || null;
  }
  async resolveQueuedCascadingSelectRule(rule, binding, canPromote) {
    if (!binding || !canPromote || !binding.uniqueLabel && !binding.boundOccurrence || !["", "textbox", "combobox"].includes(binding.role) || !this.isSameQueuedCascadingInput(binding.input, binding)) return null;
    if (isSuccessFactorsAddressStateLabel(rule.label)) {
      const options = await readSuccessFactorsComboboxOptions(binding.input);
      checkpoint();
      if (!options.length || !this.isSameQueuedCascadingInput(binding.input, binding)) return null;
      const selectRule = {
        ...rule,
        type: FIELD_TYPE.SELECT,
        options
      };
      this.cachedRules = applySuccessFactorsPairedStateCandidates((this.cachedRules || []).map(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label ? selectRule : cachedRule));
      return this.cachedRules.find(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label) || null;
    }
    const refreshedRules = await this.readFormRules("cascading-rebind");
    checkpoint();
    this.cachedRules = refreshedRules;
    const matchingRules = refreshedRules.filter(candidate => candidate.label === rule.label && (binding.uniqueLabel || candidate.$input === binding.input));
    if (matchingRules.length !== 1) return null;
    const matchedRule = matchingRules[0];
    return matchedRule.type === FIELD_TYPE.SELECT && matchedRule.$input === binding.input && this.isSameQueuedCascadingInput(binding.input, binding) ? matchedRule : null;
  }
  isProfileVisibilityRule(rule) {
    return typeof isSuccessFactorsProfileVisibilityRule === "function" && isSuccessFactorsProfileVisibilityRule(rule);
  }
  updateProfileVisibilityProgress(rules) {
    const visibilityRules = rules.filter(rule => this.isProfileVisibilityRule(rule));
    const seenLabels = new Set();
    for (const visibilityRule of visibilityRules) {
      if (seenLabels.has(visibilityRule.label)) continue;
      seenLabels.add(visibilityRule.label);
      const radioParents = new Set(visibilityRules.filter(candidate => candidate.label === visibilityRule.label).map(candidate => candidate.$radioParent));
      const radioParent = visibilityRule.$radioParent;
      const selectedValue = radioParents.size === 1 && radioParent?.isConnected === true && typeof getSuccessFactorsRadioGroupValue === "function" ? getSuccessFactorsRadioGroupValue(radioParent) : "";
      if (selectedValue) this.progressTracker.updateFilledProgress(visibilityRule.label);else this.progressTracker.updateMissedProgress(visibilityRule.label);
    }
  }
  async refreshRulesIfInputsReplaced(rules) {
    const replacedCount = rules.filter(rule => {
      const control = getSuccessFactorsRegularControl(rule);
      return !!control && control.isConnected === false;
    }).length;
    return replacedCount === 0 ? rules : (console.warn("[SuccessFactors][fillRegularFields] re-extracting rules", {
      replacedCount
    }), this.cachedRules = this.prepareCoverLetterRules(await this.readFormRules("detached-input")), this.cachedRules);
  }
  async fillCountryFromProfile() {
    const profileCountry = this.profileLocationLoaded ? this.profileLocation?.country : this.answer?.country;
    if (profileCountry == null || String(profileCountry).trim() === "") return false;
    const countryRule = getSuccessFactorsProfileAddress(this.cachedRules || [])?.country;
    const countryInput = countryRule?.$input;
    if (!countryRule || !countryInput || countryInput.isConnected !== true || !getSuccessFactorsControlForm(countryInput) || countryInput.disabled || countryInput.matches?.(":disabled") || countryInput.readOnly || countryInput.getAttribute?.("aria-disabled") === "true" || countryInput.getAttribute?.("aria-readonly") === "true" || countryInput.getClientRects && countryInput.getClientRects().length === 0) return false;
    const currentCountry = countryInput.tagName === "SELECT" ? countryInput.selectedOptions?.[0]?.textContent || countryInput.selectedOptions?.[0]?.text || "" : countryInput.value;
    const countryName = String(profileCountry).trim();
    const isAlreadySelected = !isSuccessFactorsUI5SuggestionInput(countryInput) && (isUSCountry(countryName) ? hasSelectedUSCountry(countryRule) : currentCountry?.trim().toLowerCase() === countryName.toLowerCase());
    const isCommitted = isAlreadySelected || (countryInput.tagName === "SELECT" || isSuccessFactorsUI5SuggestionInput(countryInput) ? await fillSelectField(countryRule, [countryName]) : await fillCountryCombobox(countryInput, countryName)) === true;
    const progressLabel = this.regularProgressLabel(countryRule);
    return (console.info("[SuccessFactors][profile-country] progress", {
      committed: isCommitted,
      usesExtractedLabel: !!countryRule
    }), isCommitted) ? (this.profileCountryInput = countryInput, isAlreadySelected || this.committedAddressCountries.add(countryInput), this.progressTracker.updateFilledProgress(progressLabel), true) : (this.progressTracker.updateMissedProgress(progressLabel), false);
  }
  async fillEducationAndEmployment(rules) {
    const currentRules = this.cachedRules ?? rules;
    const hasStructuredRules = currentRules.some(rule => rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT);
    if (this.answer && (hasStructuredRules || hasSuccessFactorsRepeatableSurface("education") || hasSuccessFactorsRepeatableSurface("experience"))) {
      const structuredRefreshState = captureSuccessFactorsStructuredRefreshState(currentRules, captureKind => this.performance.count(`capture-${captureKind}`));
      await this.performance.measure("expand", () => expandForm(this.answer));
      checkpoint();
      this.cachedRules = (await this.performance.measure("refresh", () => refreshSuccessFactorsStructuredRules(structuredRefreshState, {
        optionSession: this.optionSession
      }))) ?? (await this.readFormRules("structured-refresh-fallback"));
    }
    const refreshedRules = this.cachedRules || rules;
    const educationRules = refreshedRules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
    const employmentRules = refreshedRules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    const employmentProgressLabel = this.getSectionProgressLabel(employmentRules, "Employment");
    const educationProgressLabel = this.getSectionProgressLabel(educationRules, "Education");
    if (this.answer && (educationRules.length > 0 || employmentRules.length > 0)) {
      setSectionResultFocusRules("employment", employmentRules);
      const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.withRecordLocationOperations(employmentRules, this.getEmploymentOperationConfig()), undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => {
          if (employmentRules.length > 0) {
            const employmentResult = this.progressTracker.fieldStatus.sectionResults?.find(sectionResult => sectionResult.type === "employment");
            const isComplete = isSuccessFactorsStructuredSectionComplete(employmentResult, this.answer.workExperience.length);
            const updateProgress = isComplete ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
            updateProgress(employmentProgressLabel);
          }
        },
        onSkipped: () => this.progressTracker.updateMissedProgress(employmentProgressLabel)
      });
      setSectionResultFocusRules("education", educationRules);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, createSuccessFactorsEducationConfig(this.withRecordLocationOperations(educationRules, this.operationConfig), {
        refreshRule: refreshSuccessFactorsEducationRule,
        verifyCommit: async rule => {
          const input = rule.$input;
          if (input?.getAttribute("role") !== "combobox") return true;
          const committedValue = input.value;
          await delay(750);
          return hasSuccessFactorsCommittedChoice(input, committedValue);
        },
        resolveInstitution: async (rule, record) => {
          const institutionInput = rule.$input;
          const candidateOptions = {
            pagedCatalog: isSuccessFactorsPagedInstitutionCatalogRule(rule)
          };
          const captureCandidates = query => captureSuccessFactorsInstitutionCandidates(institutionInput, query, candidateOptions);
          const commitCandidate = (candidate, query) => commitSuccessFactorsInstitutionCandidate(institutionInput, candidate, query, candidateOptions);
          if (candidateOptions.pagedCatalog) {
            const otherNameRule = findSuccessFactorsInstitutionOtherNameRule(educationRules, rule);
            const otherNameInput = otherNameRule?.$input;
            const isLiteralSchoolName = isSuccessFactorsLiteralSchoolNameRule(rule);
            if (isLiteralSchoolName && (!otherNameRule || !otherNameInput)) return resolveSuccessFactorsUnpairedSchoolCatalog(record, {
              captureCandidates,
              commitCandidate,
              requestStep: async searchStep => await sendToBackground({
                name: "resolveAutofillClientSearchStep",
                body: searchStep
              })
            });
            if (otherNameRule && otherNameInput) {
              const ownerDocument = institutionInput.ownerDocument;
              const pageHref = ownerDocument.location.href;
              const isOtherNameContextCurrent = () => institutionInput.ownerDocument === ownerDocument && ownerDocument.location.href === pageHref && findSuccessFactorsInstitutionOtherNameRule(educationRules, rule)?.$input === otherNameInput;
              const pagedResult = await resolveSuccessFactorsPagedInstitutionOriginal(record, {
                captureCandidates,
                commitCandidate,
                fillOtherName: async otherName => {
                  if (!isOtherNameContextCurrent()) return false;
                  const filled = await fillInputTextField(otherNameInput, otherName);
                  return !!(filled && isOtherNameContextCurrent() && hasSuccessFactorsCommittedChoice(institutionInput, "Other")) && (record[otherNameRule.label] = otherName, true);
                }
              });
              if (pagedResult) return pagedResult;
              if (isLiteralSchoolName) return {
                success: false,
                failureReason: "no-original-school-choice"
              };
            }
          }
          const notListedInstitution = await getSuccessFactorsExistingNotListedInstitution(institutionInput);
          return notListedInstitution ? {
            success: true,
            selected: notListedInstitution
          } : resolveSuccessFactorsInstitution(record, {
            preferExactOriginal: /^post\s+secondary\s+education$/i.test(rule.label.trim()),
            requestStep: async searchStep => await sendToBackground({
              name: "resolveAutofillClientSearchStep",
              body: searchStep
            }),
            captureCandidates,
            commitCandidate
          });
        }
      }), undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => {
          if (educationRules.length > 0) {
            const educationResult = this.progressTracker.fieldStatus.sectionResults?.find(sectionResult => sectionResult.type === "education");
            const isComplete = isSuccessFactorsEducationComplete(educationResult, this.answer.education.length);
            const updateProgress = isComplete ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
            updateProgress(educationProgressLabel);
          }
        },
        onSkipped: () => this.progressTracker.updateMissedProgress(educationProgressLabel)
      });
      const operations = [...employmentOperations, ...educationOperations];
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  getSectionProgressLabel(rules, fallbackLabel) {
    return rules[0]?.type === FIELD_TYPE.EDUCATION ? "Education" : rules[0]?.type === FIELD_TYPE.EMPLOYMENT ? "Employment" : fallbackLabel;
  }
  async handleResumeUpload() {
    if (this.resumeInfo && hasSuccessFactorsResumeUploadSurface()) {
      const experienceRows = captureSuccessFactorsExperienceRows();
      try {
        const uploadResult = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (uploadResult !== "preserved") await cleanupSuccessFactorsParsedExperienceRows(experienceRows);
      } catch {
        this.progressTracker.updateMissedProgress("Resume/CV");
      }
    }
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getSuccessFactorsCoverLetterStatus());
  }
  async executeSiteSpecificSteps(rules) {
    await fillSkills(this.answer);
    const coverLetterStatus = getSuccessFactorsCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: coverLetterStatus === "required",
      type: "file"
    });
    if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
      const uploaded = await uploadCoverLetter({
        coverLetterId: this.coverLetter.coverLetterId,
        coverLetterName: this.coverLetter.coverLetterName,
        markdown: this.coverLetter.markdown,
        useLegacyDownload: this.coverLetter.useLegacyDownload
      }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!(uploaded || coverLetterStatus !== "required")) this.progressTracker.updateMissedProgress("Cover Letter");
    } else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
    ["mousedown", "mouseup", "click"].forEach(eventType => {
      document.dispatchEvent(new MouseEvent(eventType, {
        bubbles: true
      }));
    });
    await this.fillCoverLetterFields();
    const privacyResult: Record<string, any> = await acceptSuccessFactorsRegistrationPrivacy();
    this.updateRegistrationPrivacyProgress(privacyResult.dialogStillOpen);
    if (privacyResult.foundRegistrationForm) console.info("[SuccessFactorsRegistrationPrivacy]", JSON.stringify(privacyResult));
    await super.executeSiteSpecificSteps(rules);
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.tagName === "BUTTON" ? target : target.closest("button");
    if (button) {
      const buttonText = button.textContent?.trim().toLowerCase() || "";
      const isApplyButton = button.getAttribute("title") === "Next" && button.getAttribute("name") === "Next" && button.getAttribute("type") === "button" || button.getAttribute("type") === "submit" && button.getAttribute("value") === "apply" || buttonText.includes("apply");
      return isApplyButton ? button : null;
    }
    const isSubmitRoleButton = target.getAttribute("role") === "button" && target.getAttribute("id")?.includes("submitBtn") && (target.textContent?.toLowerCase().includes("apply") ?? false);
    return isSubmitRoleButton ? target : null;
  }
  getSiteName() {
    return "successfactors";
  }
  async getAutofillSnapshot(_rules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return getAdditionalFormSnapshotData();
  }
  getAdditionalSubmitSnapshotData() {
    return getAdditionalFormSnapshotData();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_X_PATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  finalizeFillForm() {
    console.debug("[SuccessFactors][submit-tracking] finalization", {
      owner: "delegated"
    });
    return super.finalizeFillForm();
  }
}
