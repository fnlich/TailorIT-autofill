// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SuccessFactors", () => SuccessFactors);
var _messaging = require("@plasmohq/messaging"),
  _autofillSignupInformation = require("~api/autofill-signup-information"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _observer = require("~contents/methods/observer"),
  _rules = require("~contents/methods/rules"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _dom = require("~core/dom"),
  _http = require("~enums/http"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _dom2 = require("~contents/methods/dom"),
  _registrationCredentials = require("./registration-credentials"),
  _registrationPrivacy = require("./registration-privacy"),
  _applicantInput = require("./applicant-input"),
  _checkboxAnswer = require("./checkbox-answer"),
  _rules2 = require("./rules"),
  _signinCredentials = require("./signin-credentials"),
  _stateCandidates = require("./state-candidates"),
  _usStateCandidates = require("../us-state-candidates"),
  _countryLabels = require("./country-labels"),
  _educationFields = require("./education-fields"),
  _institutionRule = require("./institution-rule"),
  _recordLocation = require("./record-location"),
  _educationWidget = require("./education-widget"),
  _addressScope = require("./address-scope"),
  _regularAnswerBindings = require("./regular-answer-bindings"),
  _radioRetention = require("./radio-retention"),
  _wotcScreening = require("./wotc-screening"),
  _comboboxReadiness = require("./combobox-readiness"),
  _lateSelectDomains = require("./late-select-domains"),
  _controlOwner = require("./control-owner"),
  _ui5Fields = require("./ui5-fields"),
  _answerRequest = require("./answer-request"),
  _structuredSchema = require("./structured-schema"),
  _optionSession = require("./option-session"),
  _performance = require("./performance");
let SITE_NAME = "successfactors",
  SECTION_OWNER_SELECTOR = ".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions";
class SuccessFactors extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.cachedRules = null,
      this.cachedRulesPageSignature = null,
      this.preparedUSCountryInput = null,
      this.profileCountryInput = null,
      this.profileLocation = null,
      this.profileLocationLoaded = false,
      this.regularAnswerBindings = new Map,
      this.committedAddressCountries = new Set,
      this.previousRadioSelections = new WeakMap,
      this.verifiedRadioSelections = new WeakMap,
      this.answerRequest = null,
      this.answerRequestRecoveries = 0,
      this.registrationEmailForRecovery = null,
      this.preparedSource = null,
      this.lateSelectRecoveryAttempted = false,
      this.tracksRegistrationPrivacy = false,
      this.performance = new _performance.SuccessFactorsPerformance,
      this.optionSession = new _optionSession.SuccessFactorsOptionSession(this.performance),
      this.deferPreparation = false,
      this.pendingToken = null,
      this.pendingTokenHref = "",
      this.pendingProfile = null,
      this.pendingProfileHref = ""
  }
  async doFillForm(fromAgent = false) {
    this.cachedRules = null,
      this.cachedRulesPageSignature = null,
      this.performance = new _performance.SuccessFactorsPerformance,
      this.optionSession = new _optionSession.SuccessFactorsOptionSession(this.performance),
      this.pendingToken = null,
      this.pendingProfile = null,
      this.previousRadioSelections = this.verifiedRadioSelections,
      this.verifiedRadioSelections = new WeakMap;
    let succeeded = false;
    try {
      let result = await this.runSuccessFactorsFill(fromAgent);
      return succeeded = "string" != typeof result, result
    } finally {
      this.previousRadioSelections = new WeakMap,
        succeeded || (this.verifiedRadioSelections = new WeakMap),
        console.info(
          "[SuccessFactors][performance]",
          JSON.stringify({ ...this.performance.snapshot(), options: this.optionSession.counts })
        ),
        this.optionSession.dispose(),
        this.pendingToken = null,
        this.pendingProfile = null
    }
  }
  async runSuccessFactorsFill(fromAgent) {
    if (this.preparedUSCountryInput = null,
      this.profileCountryInput = null,
      this.profileLocation = null,
      this.profileLocationLoaded = false,
      this.regularAnswerBindings = new Map,
      this.committedAddressCountries.clear(),
      this.answerRequest = null,
      this.answerRequestRecoveries = 0,
      this.registrationEmailForRecovery = null,
      this.preparedSource = null,
      this.lateSelectRecoveryAttempted = false,
      (0, _signinCredentials.findSuccessFactorsSignInFields)()) {
      this.resetFalconResponseAccumulator(),
        this.answer = { education: [], workExperience: [], skills: [], regular: {} },
        this.cachedRules = null,
        this.cachedRulesPageSignature = null,
        this.timeTrace = { rulesParseStartTime: Date.now(), requestStartTime: 0, fillStartTime: 0 },
        this.progressTracker.clear(),
        this.taskQueue.clear();
      let[autofillInfo, password] = await Promise.all([
        (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
        (0,
          _registrationCredentials.loadSuccessFactorsRegistrationPassword)()
      ]);
      (0, _cancellation.checkpoint)();
      let signInResult = await (0, _signinCredentials.fillSuccessFactorsSignInCredentials)({
        email: (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(autofillInfo),
        password: password
      });
      for (let role of (this.progressTracker.setFieldsRequiredStatus([{ label: "Email", required: true }, { label: "Password", required: true }]),
        ["email", "password"])) {
        let progressLabel = "email" === role ? "Email" : "Password";
        signInResult.filledRoles.includes(role) || signInResult.skippedExistingRoles.includes(role)
          ? this.progressTracker.updateFilledProgress(progressLabel)
          : this.progressTracker.updateMissedProgress(progressLabel)
      }
      return super.finalizeFillForm()
    }
    this.deferPreparation = true;
    try {
      await this.performance.measure("initialize", () => this.initializeFillForm())
    } finally {
      this.deferPreparation = false
    }
    this.pendingTokenHref = "undefined" == typeof document ? "" : document.location?.href || "",
      this.pendingToken = this.token ? null : this.performance.measure("token", () => (0, _answer.getSiteToken)()).catch(() => null),
      this.pendingProfileHref = this.pendingTokenHref,
      this.pendingProfile = this.performance.measure(
          "profile",
          () => (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } })
        )
        .catch(() => null),
      await this.performance.measure("upload", () => this.handleResumeUpload()),
      await this.performance.measure("prepare", () => this.runPreFillForm());
    let registrationEmailResult = null;
    if ((0,
      _registrationCredentials.findSuccessFactorsRegistrationEmailFields)().section) {
      let profile = await this.readProfile(true);
      (0, _cancellation.checkpoint)(),
        this.registrationEmailForRecovery = (0, _autofillSignupInformation.resolveSignupRegistrationEmail)(profile),
        registrationEmailResult = await (0,
          _registrationCredentials.fillSuccessFactorsRegistrationEmails)({ email: this.registrationEmailForRecovery })
    }
    let passwordFields = (0,
      _registrationCredentials.findSuccessFactorsRegistrationPasswordFields)();
    if (passwordFields.section) {
      let password = await (0,
          _registrationCredentials.loadSuccessFactorsRegistrationPassword)(),
        passwordResult = await (0,
          _registrationCredentials.fillSuccessFactorsRegistrationPasswords)({ password: password });
      console.info(
        "[SuccessFactorsRegistrationCredentials]",
        JSON.stringify({
          foundSection: passwordResult.foundSection,
          foundRoleCount: passwordResult.foundRoles.length,
          filledRoleCount: passwordResult.filledRoles.length,
          skippedExistingRoleCount: passwordResult.skippedExistingRoles.length,
          rejectedRoleCount: passwordResult.rejectedRoles.length
        })
      )
    }
    let discoveredRules = await this.performance.measure("discover", () => (0, _rules2.extractRules)({ discoverOnly: true }));
    await this.performance.measure(
      "country",
      () => this.prepareUSAddressCountryBeforeAnswers(discoveredRules, false)
    );
    let rules = await this.performance.measure(
        "schema",
        async() => this.prepareUSAddressCountryBeforeAnswers(await this.extractAndPrepareFormRules())
      ),
      progressBindings = (0,
        _regularAnswerBindings.buildSuccessFactorsRegularAnswerBindings)(
        rules,
        { regular: {}, fillDataList: [] }
      );
    this.progressTracker.setFieldsRequiredStatus(rules.filter(rule => !(0, _checkboxAnswer.isSuccessFactorsRegistrationJobAlertsRule)(rule))
      .map(rule => {
        let progressLabel = (0, _regularAnswerBindings.getSuccessFactorsBoundProgressLabel)(rule, progressBindings) || rule.label;
        return progressLabel === rule.label ? rule : { ...rule, label: progressLabel }
      })),
      this.restoreResumeProgressAfterRulesRefresh(),
      this.updateRegistrationEmailProgress(registrationEmailResult),
      this.updateRegistrationPrivacyProgress();
    let answerResult = await this.performance.measure("answers", () => this.fetchFormAnswers(rules, fromAgent));
    if ("string" == typeof answerResult) return answerResult;
    for (;;) {
      let filledProfileCountry = await this.fillCountryFromProfile();
      await this.performance.measure(
        "structured",
        () => this.fillEducationAndEmployment(this.cachedRules ?? rules)
      ),
        (0, _cancellation.checkpoint)();
      let structuredRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if ("string" == typeof structuredRecovery) return structuredRecovery;
      if (structuredRecovery) continue;
      await this.performance.measure(
        "regular",
        () => this.fillRegularFields(this.cachedRules ?? rules, { skipProfileCountry: filledProfileCountry })
      );
      let regularRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if ("string" == typeof regularRecovery) return regularRecovery;
      if (regularRecovery) continue;
      await this.recoverLateSelectDomains(this.cachedRules ?? rules, fromAgent);
      let lateSelectRecovery = await this.recoverAnswersIfControlsChanged(fromAgent);
      if ("string" == typeof lateSelectRecovery) return lateSelectRecovery;
      if (!lateSelectRecovery) break
    }
    return await this.executeSiteSpecificSteps(rules),
      this.updateProfileVisibilityProgress(this.cachedRules ?? rules),
      await this.performance.measure("finalize", () => this.finalizeFillForm())
  }
  getFieldHandlers() {
    let fillTextField = (rule, values) => {
      if ((0, _applicantInput.isSuccessFactorsApplicantInput)(rule)) return false;
      let value = values?.[0];
      return null != value && "" !== value && (0, _operations.fillInputTextField)(rule.$input, String(value))
    };
    return {
      [_enums.FIELD_TYPE.TEXT]: fillTextField,
      [_enums.FIELD_TYPE.DATE]: fillTextField,
      [_enums.FIELD_TYPE.SELECT]: async(rule, values) => {
        let requestRule = this.regularAnswerBindings?.get(rule.$input)?.requestRule,
          addressCountry = (0, _addressScope.isSuccessFactorsAddressStateLabel)(rule.label || "")
            ? _addressScope.getSuccessFactorsAddressPairs(this.cachedRules || []).find(pair => pair.state?.$input === rule.$input)?.country
            : undefined,
          fillOptions = {
            ...requestRule?.type === _enums.FIELD_TYPE.SELECT ? { requestRule: requestRule } : {},
            ...addressCountry ? { addressCountry: addressCountry } : {}
          },
          filled = await (0, _operations.fillSelectField)(
            rule,
            values,
            Object.keys(fillOptions).length ? fillOptions : undefined
          );
        return true === filled
          && (0, _countryLabels.isSuccessFactorsAddressCountryLabel)(rule.label || "")
          && rule.$input
          && this.committedAddressCountries.add(rule.$input),
          filled
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
      [_enums.FIELD_TYPE.EDUCATION]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.EMPLOYMENT]: (rule, values) => (0, _operations.fillSelectField)(rule, values)
    }
  }
  async runPreFillForm() {
    this.deferPreparation || (await (0, _operations.preclickAddButtons)(),
      await (0, _delay.delay)(500))
  }
  readProfile(forceRefresh = false) {
    let currentHref = "undefined" == typeof document ? "" : document.location?.href || "";
    return this.pendingProfile && this.pendingProfileHref === currentHref
      ? this.pendingProfile
      : (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: forceRefresh } })
        .catch(() => null)
  }
  readFormRules(scanReason = "initial") {
    return this.performance.count(`scan-${scanReason}`),
      this.performance.measure(
        "extract",
        () => (0, _rules2.extractRules)({ optionSession: this.optionSession })
      )
  }
  async extractFormRules() {
    let pageSignature = this.getCurrentPageSignature();
    return this.cachedRulesPageSignature !== pageSignature
      && (this.cachedRules = null,
        this.cachedRulesPageSignature = pageSignature),
      this.cachedRules || (this.cachedRules = await this.readFormRules()),
      this.cachedRules = (0, _addressScope.applySuccessFactorsPairedStateCandidates)((0, _stateCandidates.applySuccessFactorsUSStateCandidates)(this.cachedRules)),
      this.cachedRules
  }
  async prepareUSAddressCountryBeforeAnswers(rules, shouldReextract = true) {
    let profileAddress = (0, _addressScope.getSuccessFactorsProfileAddress)(rules);
    if (!profileAddress?.state) return rules;
    let countryRule = profileAddress.country,
      countryInput = countryRule.$input,
      form = countryInput?.closest?.("form");
    if (!countryInput
      || !form
      || true !== countryInput.isConnected
      || countryInput.disabled
      || countryInput.matches?.(":disabled")
      || countryInput.getAttribute?.("aria-disabled") === "true"
      || countryInput.getAttribute?.("aria-readonly") === "true"
      || "SELECT" !== countryInput.tagName
        && ("INPUT" !== countryInput.tagName || countryInput.readOnly || "combobox" !== countryInput.getAttribute("role"))
      || countryInput.getClientRects && 0 === countryInput.getClientRects().length)
      return rules;
    let hasStateField = [profileAddress.state].some(stateRule => [(0, _enums.FIELD_TYPE).SELECT, (0, _enums.FIELD_TYPE).TEXT].includes(stateRule.type)
      && /^state(?:\s*\/\s*(?:province|territory|region|county))*$/i.test((stateRule.label ?? "").replace(/[*:]/g, "").trim())
      && stateRule.$input?.isConnected === true
      && stateRule.$input?.closest?.("form") === form
      && stateRule.$input?.ownerDocument === countryInput.ownerDocument);
    if (!hasStateField) return rules;
    if (!this.profileLocationLoaded) {
      let profile = await this.readProfile();
      (0, _cancellation.checkpoint)(),
        this.profileLocationLoaded = true,
        this.profileLocation = profile?.location || null
    }
    if (!(0, _usStateCandidates.isUSCountry)(this.profileLocation?.country)) return rules;
    let wasAlreadySelected = (0, _usStateCandidates.hasSelectedUSCountry)(countryRule),
      isCountrySelected = wasAlreadySelected
        || ("SELECT" === countryInput.tagName
          ? await (0, _operations.fillSelectField)(countryRule, ["United States"])
          : await (0, _operations.fillCountryCombobox)(countryInput, "United States")) === true;
    return ((0, _cancellation.checkpoint)(),
      isCountrySelected && (0, _usStateCandidates.hasSelectedUSCountry)(countryRule))
      ? (this.preparedUSCountryInput = countryInput,
        this.profileCountryInput = countryInput,
        wasAlreadySelected)
        ? rules
        : (this.cachedRules = null,
          shouldReextract ? this.extractAndPrepareFormRules() : rules)
      : rules
  }
  skipPreparedUSCountryRule(rule) {
    return !!(this.preparedUSCountryInput
        && rule.$input === this.preparedUSCountryInput
        && (0, _usStateCandidates.hasSelectedUSCountry)(rule))
      && (this.progressTracker.updateFilledProgress(this.regularProgressLabel(rule)),
        true)
  }
  sourceSelection(input) {
    let select = input;
    return "SELECT" === input.tagName ? select.selectedOptions?.[0]?.textContent?.trim() || "" : input.value?.trim() || ""
  }
  isPreparedSourceCurrent() {
    let preparedSource = this.preparedSource;
    return !preparedSource
      || true === preparedSource.input.isConnected
        && true === preparedSource.form.isConnected
        && true === preparedSource.owner.isConnected
        && preparedSource.input.ownerDocument === preparedSource.document
        && preparedSource.input.closest("form") === preparedSource.form
        && (preparedSource.input.closest(SECTION_OWNER_SELECTOR) || preparedSource.form) === preparedSource.owner
        && this.sourceSelection(preparedSource.input) === preparedSource.value
  }
  skipPreparedSourceRule(rule) {
    if (!this.preparedSource || rule.$input !== this.preparedSource.input) return false;
    if (!this.isPreparedSourceCurrent())
      throw Error("The source options have changed, please run Autofill again." /*zh*/);
    return this.progressTracker.updateFilledProgress(this.regularProgressLabel(rule)),
      true
  }
  async prepareSourceBeforeAnswers(rules) {
    (0, _cancellation.checkpoint)(), this.preparedSource = null;
    let normalizeLabel = label => label.replace(/[*\uff0a:?\uff1a\uff1f]/g, "").replace(/\s+/g, " ").trim().toLowerCase(),  // \uff0a = full-width *, \uff1a = full-width :, \uff1f = full-width ?
      sourceRules = rules.filter(rule => "how did you hear about this position" === normalizeLabel(rule.label || ""));
    if (1 !== sourceRules.length) return rules;
    let sourceRule = sourceRules[0];
    if (sourceRule.type !== _enums.FIELD_TYPE.SELECT || !Array.isArray(sourceRule.options)) return rules;
    let jobPostingOptions = sourceRule.options.filter(option => "string" == typeof option && "job posting" === option.trim().toLowerCase());
    if (1 !== jobPostingOptions.length) return rules;
    let sourceInput = sourceRule.$input,
      form = sourceInput?.closest("form"),
      owner = sourceInput?.closest(SECTION_OWNER_SELECTOR) || form;
    if (!sourceInput
      || !form
      || !owner
      || !sourceInput.isConnected
      || !form.isConnected
      || !owner.isConnected
      || !["INPUT", "SELECT"].includes(sourceInput.tagName)
      || "INPUT" === sourceInput.tagName && "combobox" !== sourceInput.getAttribute("role")
      || sourceInput.disabled
      || sourceInput.matches(":disabled")
      || "true" === sourceInput.getAttribute("aria-disabled")
      || sourceInput.getClientRects && 0 === sourceInput.getClientRects().length)
      return rules;
    let ownerDocument = sourceInput.ownerDocument,
      pageHref = ownerDocument.location.href,
      isSourceContextCurrent = () => true === sourceInput.isConnected
        && true === form.isConnected
        && true === owner.isConnected
        && sourceInput.ownerDocument === ownerDocument
        && ownerDocument.location.href === pageHref
        && sourceInput.closest("form") === form
        && (sourceInput.closest(SECTION_OWNER_SELECTOR) || form) === owner,
      currentSelection = this.sourceSelection(sourceInput),
      isUnselected = /^(?:no selection|select one|please select)?$/i.test(currentSelection);
    if (!isUnselected
      && (this.preparedSource = {
        input: sourceInput,
        value: currentSelection,
        form: form,
        owner: owner,
        document: ownerDocument
      },
        "job posting" !== currentSelection.toLowerCase()))
      return rules;
    let detailsRules = rules.filter(rule => "details" === normalizeLabel(rule.label || "")
      && rule.$input?.closest?.("form") === form
      && (rule.$input.closest(SECTION_OWNER_SELECTOR) || form) === owner);
    if (detailsRules.length > 1
      || !isUnselected && detailsRules.every(rule => rule.type === _enums.FIELD_TYPE.SELECT && !!rule.options?.length)) return rules;
    if (isUnselected) {
      let filled = await (0, _operations.fillSelectField)(sourceRule, [jobPostingOptions[0]]);
      if ((0, _cancellation.checkpoint)(),
        true !== filled || !isSourceContextCurrent() || "job posting" !== this.sourceSelection(sourceInput).toLowerCase())
        return "Could not confirm that the source option was selected, please retry Autofill." /*zh*/
    }
    if (this.preparedSource = {
      input: sourceInput,
      value: this.sourceSelection(sourceInput),
      form: form,
      owner: owner,
      document: ownerDocument
    },
      1 === detailsRules.length) {
      let detailsInput = detailsRules[0].$input,
        isDetailsReady = await (0, _observer.waitForCondition)(
          () => {
            let currentDetailsInput = detailsInput.isConnected ? detailsInput : detailsInput.id ? ownerDocument.getElementById(detailsInput.id) : null;
            return isSourceContextCurrent()
              && this.isPreparedSourceCurrent()
              && !!currentDetailsInput
              && true === currentDetailsInput.isConnected
              && currentDetailsInput.closest("form") === form
              && (currentDetailsInput.closest(SECTION_OWNER_SELECTOR) || form) === owner
              && !currentDetailsInput.disabled
              && "true" !== currentDetailsInput.getAttribute("aria-busy")
              && ("SELECT" === currentDetailsInput.tagName
                || "combobox" === currentDetailsInput.getAttribute("role")
                  && !!(currentDetailsInput.getAttribute("aria-owns") || currentDetailsInput.getAttribute("aria-controls")))
          },
          { timeout: 3e3, interval: 25, observeTarget: owner }
        );
      if ((0, _cancellation.checkpoint)(), !isDetailsReady)
        return "The Details dropdown is not ready yet, please retry Autofill later." /*zh*/
    }
    if (!isSourceContextCurrent() || !this.isPreparedSourceCurrent())
      return "The source options have changed, please run Autofill again." /*zh*/;
    this.cachedRules = null;
    let refreshedRules = await this.extractAndPrepareFormRules();
    if ((0, _cancellation.checkpoint)(),
      !isSourceContextCurrent() || !this.isPreparedSourceCurrent())
      return "The source options have changed, please run Autofill again." /*zh*/;
    let refreshedDetailsRules = refreshedRules.filter(rule => "details" === normalizeLabel(rule.label || "")
      && rule.$input?.closest?.("form") === form
      && (rule.$input.closest(SECTION_OWNER_SELECTOR) || form) === owner);
    if (detailsRules.length
      && (1 !== refreshedDetailsRules.length
        || refreshedDetailsRules[0].type !== _enums.FIELD_TYPE.SELECT
        || !refreshedDetailsRules[0].options?.length))
      return "The Details options have not finished loading yet, please retry Autofill later." /*zh*/;
    for (let rule of refreshedDetailsRules)
      this.progressTracker.updateFieldRequiredStatus(rule);
    return refreshedRules
  }
  getCurrentPageSignature() {
    let href = "undefined" == typeof window ? "" : window.location?.href || "",
      hasProfileLayout = !!document.querySelector(".profileUpperLayout"),
      hasQuestions = !!document.querySelector("#questions"),
      ui5Step = document.querySelector(_controlOwner.SUCCESSFACTORS_UI5_STEP),
      formRoot = document.querySelector("#apply-profileInformation-form, #questions, .profileUpperLayout, .profileLowerLayout, form, main"),
      formIdentity = [formRoot?.id, formRoot?.getAttribute("aria-label"), formRoot?.className].filter(Boolean).join("|");
    return [
      href,
      hasProfileLayout ? "profile" : "",
      hasQuestions ? "questions" : "",
      ui5Step ? `${ui5Step.getAttribute("data-step") || ""}|${ui5Step.getAttribute("title-text") || ""}` : "",
      formIdentity
    ].join("::")
  }
  preprocessRulesForAnswer(rules) {
    return (0, _rules2.prepareSuccessFactorsRulesForAnswer)(rules)
  }
  updateRegistrationPrivacyProgress(forceMissing = false) {
    let termsLabel = "Terms of Use",
      privacy = (0,
        _registrationPrivacy.readSuccessFactorsRequiredRegistrationPrivacy)();
    if (!privacy) {
      this.tracksRegistrationPrivacy && this.progressTracker.removeFieldStatus(termsLabel),
        this.tracksRegistrationPrivacy = false;
      return
    }
    this.tracksRegistrationPrivacy = true;
    let progressRule = { label: termsLabel, required: true, $input: privacy.opener };
    this.progressTracker.updateFieldRequiredStatus(progressRule),
      privacy.committed && !forceMissing
        ? this.progressTracker.updateFilledProgress(termsLabel)
        : this.progressTracker.updateMissedProgress(termsLabel)
  }
  restoreResumeProgressAfterRulesRefresh() {
    let hasResumeProgress = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")
      || this.progressTracker.fieldStatus.missingFields.includes("Resume/CV");
    hasResumeProgress
      && this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true, type: "file" })
  }
  updateRegistrationEmailProgress(registrationResult) {
    if (registrationResult?.foundSection)
      for (let role of registrationResult.foundRoles) {
        let progressLabel = "email" === role ? "Email Address:" : "Retype Email Address:";
        this.progressTracker.updateFieldRequiredStatus({ label: progressLabel, required: true }),
          registrationResult.filledRoles.includes(role)
            ? this.progressTracker.updateFilledProgress(progressLabel)
            : this.progressTracker.updateMissedProgress(progressLabel)
      }
  }
  async fetchFormAnswers(rules, fromAgent) {
    let initialRequest = (0, _answerRequest.captureSuccessFactorsAnswerRequest)(rules);
    try {
      if (this.token
        || (this.token = (this.pendingTokenHref === initialRequest.href ? await this.pendingToken : null) || await (0, _answer.getSiteToken)()),
        (0, _cancellation.checkpoint)(),
        !(0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(initialRequest))
        return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
      let currentRules = await this.refreshRulesIfInputsReplaced(rules);
      if ((0, _cancellation.checkpoint)(),
        !(0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(initialRequest))
        return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
      for (;;) {
        if (0 === currentRules.length) return this.failAnswerRequest("empty-layout");
        let schemaRules = await this.prepareStructuredSchemaBeforeAnswers(currentRules);
        if ("string" == typeof schemaRules) return schemaRules;
        if (currentRules = schemaRules,
          (0, _cancellation.checkpoint)(),
          !(0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(initialRequest))
          return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
        let sourceResult = await this.prepareSourceBeforeAnswers(currentRules);
        if ("string" == typeof sourceResult) return sourceResult;
        if (currentRules = await this.refreshEmptyCascadingOptionsBeforeAnswers(sourceResult),
          (0, _cancellation.checkpoint)(),
          !(0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(initialRequest))
          return this.beginAnswerRequestRecovery(initialRequest) || this.failAnswerRequest("page-changed");
        let answerRequest = (0, _answerRequest.captureSuccessFactorsAnswerRequest)((0, _rules.filterRulesByLabel)(this.preprocessRulesForAnswer(currentRules), []));
        if (!(0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)) {
          let recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          let refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if ("string" == typeof refreshedRules) return refreshedRules;
          currentRules = refreshedRules;
          continue
        }
        let falconRun = this.captureFalconResponseRun(),
          response = await this.performance.measure(
            "request",
            () => (0, _answer.getElementRules)(
              answerRequest.rules,
              SITE_NAME,
              this.token,
              fromAgent,
              this.resumeInfo?.id,
              this.resumeInfo?.tailorId
            )
          );
        if ((0, _cancellation.checkpoint)(),
          !(0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)) {
          let recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          let refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if ("string" == typeof refreshedRules) return refreshedRules;
          currentRules = refreshedRules;
          continue
        }
        if (!this.isPreparedSourceCurrent())
          return "The source options have changed, please run Autofill again." /*zh*/;
        if (this.recordFalconResponse(response, falconRun),
          this.answer = (0, _answer2.formatAnswer)(response),
          await this.applyAutofillLocationFallback(answerRequest.rules),
          (0, _cancellation.checkpoint)(),
          !(0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)) {
          let recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
          if (recoveryMessage) return recoveryMessage;
          let refreshedRules = await this.refreshAnswerRequestRules(initialRequest);
          if ("string" == typeof refreshedRules) return refreshedRules;
          currentRules = refreshedRules;
          continue
        }
        this.regularAnswerBindings = (0,
          _regularAnswerBindings.buildSuccessFactorsRegularAnswerBindings)(
          answerRequest.rules,
          this.answer
        ),
          this.applyProfileAddressBoundAnswers(answerRequest.rules),
          this.answerRequest = answerRequest,
          this.timeTrace.fillStartTime = Date.now();
        return
      }
    } catch (error) {
      if ((0, _cancellation.checkpoint)(),
        error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      throw error
    }
  }
  async refreshEmptyCascadingOptionsBeforeAnswers(rules) {
    let updatedRules = rules;
    for (let rule of rules) {
      let input = rule.$input;
      if (rule.type !== _enums.FIELD_TYPE.SELECT
        || rule.options?.length
        || !input
        || "INPUT" !== input.tagName
        || "text" !== input.type
        || "combobox" !== input.getAttribute("role")
        || !input.closest?.(".sfCascadingPicklist"))
        continue;
      let binding = this.captureQueuedInputBinding(rule, rules);
      if (!binding || !this.isAvailableReboundInput(input, binding)) continue;
      let options = await (0, _comboboxReadiness.readSuccessFactorsComboboxOptions)(input);
      if ((0, _cancellation.checkpoint)(),
        !options.length
          || !this.isAvailableReboundInput(input, binding)
          || "combobox" !== input.getAttribute("role")
          || !input.closest?.(".sfCascadingPicklist"))
        continue;
      let updatedRule = { ...rule, options: options };
      updatedRules = updatedRules.map(existingRule => existingRule === rule ? updatedRule : existingRule)
    }
    return updatedRules !== rules && (this.cachedRules = updatedRules),
      updatedRules
  }
  async prepareStructuredSchemaBeforeAnswers(rules) {
    if (!(0, _structuredSchema.hasSuccessFactorsMissingStructuredSchema)(rules)) return rules;
    let profile = await this.readProfile();
    (0, _cancellation.checkpoint)();
    let preparedRules = await (0, _structuredSchema.prepareSuccessFactorsStructuredSchema)(
      rules,
      profile,
      async() => (this.cachedRules = null, this.extractAndPrepareFormRules())
    );
    if ((0, _cancellation.checkpoint)(), !preparedRules) return this.failAnswerRequest("structured-not-ready");
    if (preparedRules !== rules) {
      this.cachedRules = preparedRules;
      let progressBindings = (0,
        _regularAnswerBindings.buildSuccessFactorsRegularAnswerBindings)(
        preparedRules,
        { regular: {}, fillDataList: [] }
      );
      for (let rule of preparedRules)
        (0, _checkboxAnswer.isSuccessFactorsRegistrationJobAlertsRule)(rule)
          || this.progressTracker.updateFieldRequiredStatus({
            ...rule,
            label: (0, _regularAnswerBindings.getSuccessFactorsBoundProgressLabel)(rule, progressBindings) || rule.label
          })
    }
    return preparedRules
  }
  beginAnswerRequestRecovery(answerRequest) {
    (0, _cancellation.checkpoint)();
    let isPageCurrent = (0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(answerRequest),
      wasResumeFilled = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV"),
      wasResumeMissed = this.progressTracker.fieldStatus.missingFields.includes("Resume/CV");
    return (this.answer = { education: [], workExperience: [], skills: [], regular: {} },
      this.regularAnswerBindings = new Map,
      this.answerRequest = null,
      this.profileCountryInput = null,
      this.preparedUSCountryInput = null,
      this.committedAddressCountries.clear(),
      this.resetFalconResponseAccumulator(),
      this.progressTracker.clear(),
      isPageCurrent
        && (wasResumeFilled || wasResumeMissed)
        && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true, type: "file" }),
          wasResumeFilled
            ? this.progressTracker.updateFilledProgress("Resume/CV")
            : this.progressTracker.updateMissedProgress("Resume/CV")),
      isPageCurrent)
      ? this.answerRequestRecoveries >= 1
        ? this.failAnswerRequest("rebuild-limit")
        : (this.answerRequestRecoveries++,
          console.info(
            "[SuccessFactors][answer-request] retry after control rebuild",
            { attempt: this.answerRequestRecoveries }
          ),
          null)
      : this.failAnswerRequest("page-changed")
  }
  failAnswerRequest(reason) {
    return console.warn("[SuccessFactors][answer-request] stopped", { reason: reason }),
      (0, _track.sendHttpStatusMessage)(_http.HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR),
      String(_http.HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR)
  }
  async refreshAnswerRequestRules(answerRequest) {
    (0, _cancellation.checkpoint)();
    let refreshedRules = this.prepareCoverLetterRules(await this.readFormRules("answer-recovery"));
    if ((0, _cancellation.checkpoint)(),
      !(0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(answerRequest))
      return this.beginAnswerRequestRecovery(answerRequest) || this.failAnswerRequest("page-changed");
    if (answerRequest.controls.length > 0
      && 0 === (0, _answerRequest.captureSuccessFactorsAnswerRequest)(refreshedRules).controls.length)
      return this.failAnswerRequest("empty-layout");
    this.cachedRules = refreshedRules;
    let progressBindings = (0,
      _regularAnswerBindings.buildSuccessFactorsRegularAnswerBindings)(
      this.cachedRules,
      { regular: {}, fillDataList: [] }
    );
    this.progressTracker.setFieldsRequiredStatus(this.cachedRules.filter(rule => !(0, _checkboxAnswer.isSuccessFactorsRegistrationJobAlertsRule)(rule))
      .map(rule => ({
        ...rule,
        label: (0, _regularAnswerBindings.getSuccessFactorsBoundProgressLabel)(rule, progressBindings) || rule.label
      }))),
      this.restoreResumeProgressAfterRulesRefresh();
    let registrationEmailResult = await (0,
      _registrationCredentials.fillSuccessFactorsRegistrationEmails)({ email: this.registrationEmailForRecovery || "" });
    return ((0, _cancellation.checkpoint)(),
      (0, _answerRequest.isSuccessFactorsAnswerRequestPageCurrent)(answerRequest))
      ? (this.updateRegistrationEmailProgress(registrationEmailResult),
        this.updateRegistrationPrivacyProgress(),
        this.cachedRules)
      : this.beginAnswerRequestRecovery(answerRequest) || this.failAnswerRequest("page-changed")
  }
  async recoverAnswersIfControlsChanged(fromAgent) {
    (0, _cancellation.checkpoint)();
    let answerRequest = this.answerRequest;
    if (!answerRequest) return false;
    let answerRules = this.preprocessRulesForAnswer(this.cachedRules || []);
    if ((0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)
      && !(0, _answerRequest.hasSuccessFactorsUnrequestedControls)(answerRequest, answerRules)
      && (!(0, _answerRequest.hasSuccessFactorsNewVisibleControls)(answerRequest, this.cachedRules || [])
        || (this.cachedRules = this.prepareCoverLetterRules(await this.readFormRules("new-visible-control")),
          (0, _cancellation.checkpoint)(),
          (0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)
            && !(0, _answerRequest.hasSuccessFactorsUnrequestedControls)(
              answerRequest,
              this.preprocessRulesForAnswer(this.cachedRules)
            ))))
      return false;
    let recoveryMessage = this.beginAnswerRequestRecovery(answerRequest);
    if (recoveryMessage) return recoveryMessage;
    let refreshedRules = await this.refreshAnswerRequestRules(answerRequest);
    if ("string" == typeof refreshedRules) return refreshedRules;
    let answerResult = await this.fetchFormAnswers(this.preprocessRulesForAnswer(refreshedRules), fromAgent);
    return "string" != typeof answerResult || answerResult
  }
  getEmploymentOperationConfig() {
    let textOperation = this.operationConfig[_enums.FIELD_TYPE.TEXT];
    return {
      ...this.operationConfig,
      [_enums.FIELD_TYPE.TEXT]: (rule, record, shouldTrackProgress) => (0, _answer2.shouldClearSuccessFactorsEndDate)(rule.label, record)
        ? (0, _operations.clearSuccessFactorsDateInput)(rule.$input)
        : textOperation?.(rule, record, shouldTrackProgress)
    }
  }
  withRecordLocationOperations(rules, operationConfig) {
    let recordLocationContext = (0, _recordLocation.createSuccessFactorsRecordLocationContext)(
        rules,
        this.answerRequest?.rules || []
      ),
      wrappedConfig = { ...operationConfig };
    for (let fieldType of [_enums.FIELD_TYPE.TEXT, _enums.FIELD_TYPE.SELECT]) {
      let baseOperation = operationConfig[fieldType];
      baseOperation
        && (wrappedConfig[fieldType] = async(rule, record, shouldTrackProgress) => {
          let recordValue;
          try {
            recordValue = (0, _answer.findValueInRecord)(rule.label, record)
          } catch {}
          let locationResult = await recordLocationContext.fill(rule, recordValue);
          return null === locationResult ? baseOperation(rule, record, shouldTrackProgress) : locationResult
        })
    }
    return wrappedConfig
  }
  async applyAutofillLocationFallback(rules) {
    let profile = await this.readProfile(),
      profileAddress = (0, _addressScope.getSuccessFactorsProfileAddress)(rules),
      filledLabels = (0, _answer2.applySuccessFactorsLocationFallback)(
        this.answer,
        profile?.location,
        rules.filter(rule => rule.type === _enums.FIELD_TYPE.TEXT || rule.type === _enums.FIELD_TYPE.SELECT)
          .map(rule => rule.label),
        {
          ...profileAddress?.country.label ? { country: profileAddress.country.label } : {},
          ...profileAddress?.state?.label ? { state: profileAddress.state.label } : {}
        }
      );
    this.profileLocationLoaded = true,
      this.profileLocation = profile?.location || null,
      filledLabels.length > 0 && console.info("[SuccessFactors][location-fallback]", { filled: filledLabels })
  }
  regularProgressLabel(rule) {
    return (0, _regularAnswerBindings.getSuccessFactorsBoundProgressLabel)(
      rule,
      this.regularAnswerBindings
    ) || rule.label
  }
  regularRecord(rule) {
    let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule);
    if (control && this.regularAnswerBindings.has(control)) {
      let boundRecord = (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(
        rule,
        this.regularAnswerBindings
      );
      if (boundRecord) return boundRecord;
      let binding = this.regularAnswerBindings.get(control);
      return binding.form || binding.progressLabel !== binding.requestRule.label ? { [rule.label]: null } : this.answer.regular
    }
    return this.regularAnswerBindings.size
      && [...this.regularAnswerBindings.values()].some(binding => binding.requestRule.label === rule.label)
      ? { [rule.label]: null }
      : this.answer.regular
  }
  rebindUniqueRegularAnswers(rules) {
    for (let[staleInput, binding]of [...this.regularAnswerBindings]) {
      if (false !== staleInput.isConnected
        || binding.progressLabel !== binding.requestRule.label
        || !binding.form
        || !binding.owner) continue;
      let matchingRules = rules.filter(rule => rule.label === binding.requestRule.label && rule.type === binding.requestRule.type);
      if (1 !== matchingRules.length) continue;
      let replacementInput = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(matchingRules[0]),
        reboundBinding = {
          input: staleInput,
          form: binding.form,
          owner: binding.owner,
          document: staleInput.ownerDocument,
          role: staleInput.getAttribute?.("role") || "",
          uniqueLabel: true,
          boundOccurrence: false
        };
      replacementInput
        && replacementInput !== staleInput
        && this.isAvailableReboundInput(replacementInput, reboundBinding)
        && (this.regularAnswerBindings.delete(staleInput),
          this.regularAnswerBindings.set(replacementInput, binding))
    }
  }
  applyProfileAddressBoundAnswers(rules) {
    let currentStateValue;
    let profileAddress = (0, _addressScope.getSuccessFactorsProfileAddress)(rules),
      profileCountry = this.profileLocation?.country?.trim();
    if (!profileAddress || !profileCountry) return;
    let countryRecord = (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(
      profileAddress.country,
      this.regularAnswerBindings
    );
    countryRecord && (countryRecord[profileAddress.country.label] = [profileCountry]);
    let profileState = this.profileLocation?.state?.trim();
    if (!profileAddress.state || !profileState) return;
    let stateRecord = (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(
      profileAddress.state,
      this.regularAnswerBindings
    );
    if (stateRecord) {
      try {
        currentStateValue = (0, _answer.findValueInRecord)(profileAddress.state.label, stateRecord)
      } catch {}
      (null == currentStateValue
          || "" === currentStateValue
          || Array.isArray(currentStateValue) && currentStateValue.every(entry => "" === String(entry ?? "").trim()))
        && (stateRecord[profileAddress.state.label] = [profileState])
    }
  }
  async fillRegularFields(rules, options = {}) {
    this.verifiedRadioSelections = new WeakMap,
      rules = await this.refreshRulesIfInputsReplaced(rules),
      this.rebindUniqueRegularAnswers(rules);
    let regularRules = rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION
        && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
        && !this.isProfileVisibilityRule(rule)
        && !(0, _wotcScreening.isSuccessFactorsWotcScreeningAttestation)(rule)
        && !(0, _applicantInput.isSuccessFactorsApplicantInput)(rule)
        && !(0, _checkboxAnswer.isSuccessFactorsRegistrationJobAlertsRule)(rule)
        && !this.skipPreparedSourceRule(rule)
        && !this.skipPreparedUSCountryRule(rule)
        && !(options.skipProfileCountry && rule.$input === this.profileCountryInput)),
      addressPairs = (0, _addressScope.getSuccessFactorsAddressPairs)(rules),
      queuedRuleStates = new Map(regularRules.map(rule => [
        rule,
        {
          binding: this.captureQueuedInputBinding(rule, regularRules),
          hasAnswer: this.hasQueuedAnswer(rule, this.regularRecord(rule)),
          canPromote: this.hasQueuedSelectTextAnswer(rule, this.regularRecord(rule)),
          record: this.regularRecord(rule),
          country: addressPairs.find(pair => pair.state?.$input === rule.$input)?.country
        }
      ])),
      queuedOperationConfig = {};
    for (let fieldType of Object.keys(this.operationConfig))
      queuedOperationConfig[fieldType] = async(rule, _record, shouldTrackProgress) => {
        let answerValue;
        let queuedState = queuedRuleStates.get(rule),
          record = queuedState?.record || this.regularRecord(rule),
          progressLabel = this.regularProgressLabel(rule),
          countryInput = queuedState?.country?.$input,
          input = rule.$input,
          resolvedRule = countryInput
            && this.committedAddressCountries.has(countryInput)
            && (0, _addressScope.isSuccessFactorsAddressStateLabel)(rule.label || "")
            && input?.tagName === "INPUT"
            && input.closest?.(".sfCascadingPicklist")
            ? await this.refreshQueuedAddressState(
              rule,
              queuedState?.binding ?? null,
              countryInput,
              queuedState?.hasAnswer === true && (rule.type === _enums.FIELD_TYPE.SELECT || queuedState?.canPromote === true)
            )
            : await this.resolveQueuedRegularRule(
              rule,
              queuedState?.binding ?? null,
              queuedState?.hasAnswer ?? false,
              queuedState?.canPromote === true && this.hasQueuedSelectTextAnswer(rule, record)
            );
        if (!resolvedRule) return this.progressTracker.updateMissedProgress(progressLabel),
          false;
        if ((0, _applicantInput.isSuccessFactorsApplicantInput)(resolvedRule)) {
          let hasApplicantInput = (0, _applicantInput.hasSuccessFactorsApplicantInput)(resolvedRule),
            updateProgress = hasApplicantInput ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
          return updateProgress(progressLabel), hasApplicantInput
        }
        this.rebindUniqueRegularAnswers(this.cachedRules || [resolvedRule]),
          record = this.regularRecord(resolvedRule);
        let operation = this.operationConfig[resolvedRule.type];
        if (!operation) return this.progressTracker.updateMissedProgress(progressLabel),
          false;
        let radioControl = resolvedRule.type === _enums.FIELD_TYPE.RADIOGROUP
            ? (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(resolvedRule)
            : null,
          radioBinding = radioControl && this.regularAnswerBindings.get(radioControl),
          hasBoundRecord = !!radioBinding
            && !!(0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(
              resolvedRule,
              this.regularAnswerBindings
            );
        if (radioControl
          && hasBoundRecord
          && (0, _radioRetention.isExplicitlyEmptySuccessFactorsRadioAnswer)(radioBinding.originalValue)) {
          (0, _cancellation.checkpoint)();
          let previousSelection = this.previousRadioSelections.get(radioControl),
            currentSelection = previousSelection
              && (0, _radioRetention.captureSuccessFactorsRadioSelection)(
                resolvedRule,
                radioBinding.requestRule
              );
          if (previousSelection
            && currentSelection
            && (0, _radioRetention.isSameSuccessFactorsRadioSelection)(previousSelection, currentSelection))
            return this.verifiedRadioSelections.set(radioControl, currentSelection),
              this.progressTracker.updateFilledProgress(progressLabel),
              true
        }
        if (progressLabel === rule.label) {
          let fillResult = await operation(resolvedRule, record, shouldTrackProgress);
          if (true === fillResult && radioControl && hasBoundRecord) {
            let radioSelection = (0, _radioRetention.captureSuccessFactorsRadioSelection)(
              resolvedRule,
              radioBinding.requestRule
            );
            radioSelection && this.verifiedRadioSelections.set(radioControl, radioSelection)
          }
          return fillResult
        }
        let fieldHandler = this.getFieldHandlers()[resolvedRule.type];
        if ("function" != typeof fieldHandler) return false;
        try {
          answerValue = (0, _answer.findValueInRecord)(rule.label, record)
        } catch {
          answerValue = null
        }
        let operationHandler = this.createOperationHandler(
          (_rule, value) => fieldHandler(resolvedRule, value),
          { expectArray: true }
        );
        return operationHandler({ ...resolvedRule, label: progressLabel }, { [progressLabel]: answerValue })
      };
    for (let operation of (0, _answer.getRegularOperations)(regularRules, this.answer.regular, queuedOperationConfig))
      this.taskQueue.add(async() => {
        try {
          await operation()
        } catch (error) {
          console.warn("Error filling field:", error)
        }
      });
    for (let rule of (await this.taskQueue.run(), this.cachedRules ?? rules)) {
      if ((0, _applicantInput.isSuccessFactorsApplicantInput)(rule)) {
        let updateProgress = (0, _applicantInput.hasSuccessFactorsApplicantInput)(rule)
          ? this.progressTracker.updateFilledProgress
          : this.progressTracker.updateMissedProgress;
        updateProgress(this.regularProgressLabel(rule));
        continue
      }
      (0, _wotcScreening.isSuccessFactorsWotcScreeningAttestation)(rule)
        && ((0, _wotcScreening.hasSuccessFactorsWotcScreeningSelection)(rule)
          ? this.progressTracker.updateFilledProgress(rule.label)
          : this.progressTracker.updateMissedProgress(rule.label))
    }
  }
  async recoverLateSelectDomains(rules, fromAgent) {
    if (this.lateSelectRecoveryAttempted) return;
    this.lateSelectRecoveryAttempted = true;
    let answerRequest = this.answerRequest;
    for (let attempt = 0; attempt < 3; attempt++) {
      rules = this.cachedRules ?? rules;
      let needsRecovery = rule => !(0, _wotcScreening.isSuccessFactorsWotcScreeningAttestation)(rule)
          && !(0, _applicantInput.isSuccessFactorsApplicantInput)(rule)
          && !this.progressTracker.fieldStatus.filledFields.includes(this.regularProgressLabel(rule)),
        lateDomains = await (0, _lateSelectDomains.collectSuccessFactorsLateSelectDomains)(rules, this.regularAnswerBindings, {
          needsRecovery: needsRecovery,
          isPageCurrent: () => !answerRequest || (0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(answerRequest)
        }),
        pendingDomains = lateDomains.filter(domain => needsRecovery(domain.rule));
      if (!pendingDomains.length) {
        for (let lateDomain of lateDomains) lateDomain.dispose();
        return
      }
      pendingDomains.sort((firstDomain, secondDomain) => Number(!!String(_regularAnswerBindings.getSuccessFactorsRegularControl(firstDomain.rule)?.value || "").trim()) - Number(!!String(_regularAnswerBindings.getSuccessFactorsRegularControl(secondDomain.rule)?.value || "").trim()));
      let hasRecovered = false;
      try {
        let domainRequest = (0, _answerRequest.captureSuccessFactorsAnswerRequest)(pendingDomains.map(domain => domain.rule));
        if (!(0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(domainRequest)
          || !pendingDomains.every(domain => domain.isCurrent())) return;
        let falconRun = this.captureFalconResponseRun(),
          response = await this.performance.measure(
            "request",
            () => (0, _answer.getElementRules)(
              domainRequest.rules,
              this.getSiteName(),
              this.token,
              fromAgent,
              this.resumeInfo?.id,
              this.resumeInfo?.tailorId
            )
          );
        if ((0, _cancellation.checkpoint)(),
          !(0, _answerRequest.isSuccessFactorsAnswerRequestCurrent)(domainRequest)
            || !pendingDomains.every(domain => domain.isCurrent()))
          return;
        this.recordFalconResponse(response, falconRun);
        let formattedAnswer = (0, _answer2.formatAnswer)(response),
          answerBindings = (0,
            _regularAnswerBindings.buildSuccessFactorsRegularAnswerBindings)(
            domainRequest.rules,
            formattedAnswer
          );
        for (let[index, pendingDomain]of pendingDomains.entries()) {
          let answerValue;
          let requestRule = domainRequest.rules[index],
            control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(requestRule),
            boundRecord = (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(requestRule, answerBindings);
          if (!control || !boundRecord || !pendingDomain.isCurrent()) continue;
          try {
            answerValue = (0, _answer.findValueInRecord)(requestRule.label, boundRecord)
          } catch {
            continue
          }
          let values = Array.isArray(answerValue) ? answerValue : [answerValue];
          if (1 !== values.length || null == values[0] || "" === String(values[0]).trim()) continue;
          let progressLabel = this.regularProgressLabel(requestRule),
            binding = answerBindings.get(control);
          if (!binding) continue;
          binding.progressLabel = progressLabel,
            this.regularAnswerBindings.set(control, binding),
            1 === rules.filter(rule => rule.label === requestRule.label).length
              && (this.answer.regular[requestRule.label] = answerValue),
            this.cachedRules = (this.cachedRules ?? rules).map(cachedRule => (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(cachedRule) === control
              && cachedRule.label === requestRule.label
              ? requestRule
              : cachedRule);
          let fillResult = await (0, _operations.fillSelectField)(
            requestRule,
            values,
            { requestRule: requestRule, commitGuard: pendingDomain.isContextCurrent }
          );
          (0, _cancellation.checkpoint)();
          let updateProgress = true === fillResult ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
          updateProgress(progressLabel),
            true === fillResult && (hasRecovered = true)
        }
      } catch {
        (0, _cancellation.checkpoint)(),
          console.warn("[SuccessFactors][late-options] Candidate recovery did not complete")
      } finally {
        for (let lateDomain of lateDomains) lateDomain.dispose()
      }
      if (!hasRecovered) return
    }
  }
  captureQueuedInputBinding(rule, rules) {
    let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule);
    if (!control || true !== control.isConnected || "function" != typeof control.closest) return null;
    let hasBoundRecord = null !== (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(
      rule,
      this.regularAnswerBindings
    );
    if (!hasBoundRecord && 1 !== rules.filter(candidate => candidate.type === rule.type && candidate.label === rule.label).length) return null;
    let form = (0, _controlOwner.getSuccessFactorsControlForm)(control),
      owner = (0, _controlOwner.getSuccessFactorsControlOwner)(control),
      ownerDocument = control.ownerDocument;
    return form
      && owner
      && ownerDocument
      && true === form.isConnected
      && true === owner.isConnected
      && form.ownerDocument === ownerDocument
      && owner.ownerDocument === ownerDocument
      ? {
        input: control,
        form: form,
        owner: owner,
        document: ownerDocument,
        role: control.getAttribute("role") || "",
        uniqueLabel: 1 === rules.filter(candidate => candidate.label === rule.label).length,
        boundOccurrence: hasBoundRecord
      }
      : null
  }
  hasQueuedAnswer(rule, record) {
    try {
      let value = (0, _answer.findValueInRecord)(rule.label, record),
        values = Array.isArray(value) ? value : [value];
      return values.length > 0
        && values.every(entry => ["string", "number", "boolean"].includes(typeof entry) && "" !== String(entry).trim())
    } catch {
      return false
    }
  }
  isAvailableReboundInput(input, binding) {
    if (true !== binding.form.isConnected
      || true !== binding.owner.isConnected
      || true !== input.isConnected
      || input.ownerDocument !== binding.document
      || (0, _controlOwner.getSuccessFactorsControlForm)(input) !== binding.form
      || (0, _controlOwner.getSuccessFactorsControlOwner)(input) !== binding.owner)
      return false;
    let inputElement = input;
    if (inputElement.disabled
      || inputElement.readOnly
      || ["file", "hidden", "password"].includes(inputElement.type)
      || input.matches(":disabled")
      || "true" === input.getAttribute("aria-disabled")
      || "true" === input.getAttribute("aria-readonly")
      || input.closest('[hidden], [aria-hidden="true"], [inert], [aria-disabled="true"], [aria-readonly="true"]')
      || 0 === input.getClientRects().length)
      return false;
    let computedStyle = binding.document.defaultView?.getComputedStyle(input);
    return !!computedStyle
      && "none" !== computedStyle.display
      && "hidden" !== computedStyle.visibility
      && "collapse" !== computedStyle.visibility
  }
  hasQueuedSelectTextAnswer(rule, record) {
    let answerValue;
    if (!record) return false;
    let binding = this.regularAnswerBindings.get(rule.$input),
      originalValue = binding?.originalValue,
      originalScalar = Array.isArray(originalValue) && 1 === originalValue.length ? originalValue[0] : originalValue;
    if ("boolean" == typeof originalScalar || "number" == typeof originalScalar) return false;
    if (Object.prototype.hasOwnProperty.call(record, rule.label)) answerValue = record[rule.label];
    else {
      if (!binding || Array.isArray(originalValue) && 1 !== originalValue.length) return false;
      try {
        answerValue = (0, _answer.findValueInRecord)(rule.label, record)
      } catch {
        return false
      }
    }
    if (Array.isArray(answerValue) && 1 !== answerValue.length) return false;
    let textValue = Array.isArray(answerValue) ? answerValue[0] : answerValue;
    return "string" == typeof textValue && "" !== textValue.trim() && !/^\d+$/.test(textValue.trim())
  }
  async resolveQueuedRegularRule(rule, binding, hasAnswer, canPromote) {
    let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule);
    if (!control) return rule;
    if (false !== control.isConnected)
      return rule.type === _enums.FIELD_TYPE.TEXT && control.getAttribute?.("role") === "combobox"
        ? this.resolveQueuedCascadingSelectRule(rule, binding, hasAnswer && canPromote)
        : rule;
    if (!binding || !hasAnswer || true !== binding.form.isConnected || true !== binding.owner.isConnected) return null;
    let findReboundRule = rules => {
        let matchingRules = rules.filter(candidate => candidate.type === rule.type && candidate.label === rule.label);
        if (1 !== matchingRules.length) return null;
        let candidateRule = matchingRules[0],
          candidateControl = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(candidateRule);
        return candidateControl && candidateControl !== binding.input && this.isAvailableReboundInput(candidateControl, binding)
          ? candidateRule
          : null
      },
      reboundRule = findReboundRule(this.cachedRules ?? []);
    if (reboundRule) return reboundRule;
    let refreshedRules = await this.readFormRules("regular-rebind");
    return (0, _cancellation.checkpoint)(),
      this.cachedRules = refreshedRules,
      findReboundRule(refreshedRules)
  }
  isSameQueuedCascadingInput(input, binding) {
    return input === binding.input
      && "INPUT" === input.tagName
      && "text" === input.type
      && "combobox" === input.getAttribute("role")
      && !!(input.getAttribute("aria-owns") || input.getAttribute("aria-controls"))
      && !!input.closest(".sfCascadingPicklist")
      && this.isAvailableReboundInput(input, binding)
  }
  async refreshQueuedAddressState(rule, binding, countryInput, hasPromotableAnswer) {
    if (!binding
      || !hasPromotableAnswer
      || !binding.uniqueLabel && !binding.boundOccurrence
      || true !== countryInput.isConnected
      || countryInput.ownerDocument !== binding.document
      || countryInput.closest("form") !== binding.form
      || (countryInput.closest(SECTION_OWNER_SELECTOR) || binding.form) !== binding.owner)
      return null;
    let countryValue = countryInput.value,
      countryTitle = countryInput.getAttribute("title"),
      isCountryUnchanged = () => true === countryInput.isConnected
        && countryInput.ownerDocument === binding.document
        && countryInput.closest("form") === binding.form
        && countryInput.value === countryValue
        && countryInput.getAttribute("title") === countryTitle
        && (countryInput.closest(SECTION_OWNER_SELECTOR) || binding.form) === binding.owner,
      isReady = await (0, _observer.waitForCondition)(
        () => isCountryUnchanged() && this.isSameQueuedCascadingInput(binding.input, binding),
        { timeout: 3e3, interval: 25, observeTarget: binding.owner }
      );
    if ((0, _cancellation.checkpoint)(),
      !isReady || !isCountryUnchanged()) return null;
    let options = await (0, _comboboxReadiness.readSuccessFactorsComboboxOptions)(binding.input);
    if ((0, _cancellation.checkpoint)(),
      !options.length || !isCountryUnchanged() || !this.isSameQueuedCascadingInput(binding.input, binding))
      return null;
    let selectRule = { ...rule, type: _enums.FIELD_TYPE.SELECT, options: options };
    return this.cachedRules = (0, _addressScope.applySuccessFactorsPairedStateCandidates)((this.cachedRules || []).map(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label ? selectRule : cachedRule)),
      this.cachedRules.find(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label) || null
  }
  async resolveQueuedCascadingSelectRule(rule, binding, canPromote) {
    if (!binding
      || !canPromote
      || !binding.uniqueLabel && !binding.boundOccurrence
      || !["", "textbox", "combobox"].includes(binding.role)
      || !this.isSameQueuedCascadingInput(binding.input, binding))
      return null;
    if ((0, _addressScope.isSuccessFactorsAddressStateLabel)(rule.label)) {
      let options = await (0, _comboboxReadiness.readSuccessFactorsComboboxOptions)(binding.input);
      if ((0, _cancellation.checkpoint)(),
        !options.length || !this.isSameQueuedCascadingInput(binding.input, binding)) return null;
      let selectRule = { ...rule, type: _enums.FIELD_TYPE.SELECT, options: options };
      return this.cachedRules = (0, _addressScope.applySuccessFactorsPairedStateCandidates)((this.cachedRules || []).map(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label ? selectRule : cachedRule)),
        this.cachedRules.find(cachedRule => cachedRule.$input === binding.input && cachedRule.label === rule.label) || null
    }
    let refreshedRules = await this.readFormRules("cascading-rebind");
    (0, _cancellation.checkpoint)(),
      this.cachedRules = refreshedRules;
    let matchingRules = refreshedRules.filter(candidate => candidate.label === rule.label && (binding.uniqueLabel || candidate.$input === binding.input));
    if (1 !== matchingRules.length) return null;
    let matchedRule = matchingRules[0];
    return matchedRule.type === _enums.FIELD_TYPE.SELECT
      && matchedRule.$input === binding.input
      && this.isSameQueuedCascadingInput(binding.input, binding)
      ? matchedRule
      : null
  }
  isProfileVisibilityRule(rule) {
    return "function" == typeof _rules2.isSuccessFactorsProfileVisibilityRule
      && (0, _rules2.isSuccessFactorsProfileVisibilityRule)(rule)
  }
  updateProfileVisibilityProgress(rules) {
    let visibilityRules = rules.filter(rule => this.isProfileVisibilityRule(rule)),
      seenLabels = new Set;
    for (let visibilityRule of visibilityRules) {
      if (seenLabels.has(visibilityRule.label)) continue;
      seenLabels.add(visibilityRule.label);
      let radioParents = new Set(visibilityRules.filter(candidate => candidate.label === visibilityRule.label)
          .map(candidate => candidate.$radioParent)),
        radioParent = visibilityRule.$radioParent,
        selectedValue = 1 === radioParents.size
          && radioParent?.isConnected === true
          && "function" == typeof _rules2.getSuccessFactorsRadioGroupValue
          ? (0, _rules2.getSuccessFactorsRadioGroupValue)(radioParent)
          : "";
      selectedValue
        ? this.progressTracker.updateFilledProgress(visibilityRule.label)
        : this.progressTracker.updateMissedProgress(visibilityRule.label)
    }
  }
  async refreshRulesIfInputsReplaced(rules) {
    let replacedCount = rules.filter(rule => {
      let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule);
      return !!control && false === control.isConnected
    }).length;
    return 0 === replacedCount
      ? rules
      : (console.warn(
        "[SuccessFactors][fillRegularFields] re-extracting rules",
        { replacedCount: replacedCount }
      ),
        this.cachedRules = this.prepareCoverLetterRules(await this.readFormRules("detached-input")),
        this.cachedRules)
  }
  async fillCountryFromProfile() {
    let profileCountry = this.profileLocationLoaded ? this.profileLocation?.country : this.answer?.country;
    if (null == profileCountry || "" === String(profileCountry).trim()) return false;
    let countryRule = _addressScope.getSuccessFactorsProfileAddress(this.cachedRules || [])?.country,
      countryInput = countryRule?.$input;
    if (!countryRule
      || !countryInput
      || true !== countryInput.isConnected
      || !(0, _controlOwner.getSuccessFactorsControlForm)(countryInput)
      || countryInput.disabled
      || countryInput.matches?.(":disabled")
      || countryInput.readOnly
      || countryInput.getAttribute?.("aria-disabled") === "true"
      || countryInput.getAttribute?.("aria-readonly") === "true"
      || countryInput.getClientRects && 0 === countryInput.getClientRects().length)
      return false;
    let currentCountry = "SELECT" === countryInput.tagName
        ? countryInput.selectedOptions?.[0]?.textContent || countryInput.selectedOptions?.[0]?.text || ""
        : countryInput.value,
      countryName = String(profileCountry).trim(),
      isAlreadySelected = !(0, _ui5Fields.isSuccessFactorsUI5SuggestionInput)(countryInput)
        && ((0, _usStateCandidates.isUSCountry)(countryName)
          ? (0, _usStateCandidates.hasSelectedUSCountry)(countryRule)
          : currentCountry?.trim().toLowerCase() === countryName.toLowerCase()),
      isCommitted = isAlreadySelected
        || ("SELECT" === countryInput.tagName || (0, _ui5Fields.isSuccessFactorsUI5SuggestionInput)(countryInput)
          ? await (0, _operations.fillSelectField)(countryRule, [countryName])
          : await (0, _operations.fillCountryCombobox)(countryInput, countryName)) === true,
      progressLabel = this.regularProgressLabel(countryRule);
    return (console.info(
      "[SuccessFactors][profile-country] progress",
      { committed: isCommitted, usesExtractedLabel: !!countryRule }
    ),
      isCommitted)
      ? (this.profileCountryInput = countryInput,
        isAlreadySelected || this.committedAddressCountries.add(countryInput),
        this.progressTracker.updateFilledProgress(progressLabel),
        true)
      : (this.progressTracker.updateMissedProgress(progressLabel),
        false)
  }
  async fillEducationAndEmployment(rules) {
    let currentRules = this.cachedRules ?? rules,
      hasStructuredRules = currentRules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    if (this.answer
      && (hasStructuredRules
        || (0, _operations.hasSuccessFactorsRepeatableSurface)("education")
        || (0, _operations.hasSuccessFactorsRepeatableSurface)("experience"))) {
      let structuredRefreshState = (0, _rules2.captureSuccessFactorsStructuredRefreshState)(
        currentRules,
        captureKind => this.performance.count(`capture-${captureKind}`)
      );
      await this.performance.measure("expand", () => (0, _operations.expandForm)(this.answer)),
        (0, _cancellation.checkpoint)(),
        this.cachedRules = await this.performance.measure(
            "refresh",
            () => (0, _rules2.refreshSuccessFactorsStructuredRules)(
              structuredRefreshState,
              { optionSession: this.optionSession }
            )
          )
          ?? await this.readFormRules("structured-refresh-fallback")
    }
    let refreshedRules = this.cachedRules || rules,
      educationRules = refreshedRules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      employmentRules = refreshedRules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT),
      employmentProgressLabel = this.getSectionProgressLabel(employmentRules, "Employment"),
      educationProgressLabel = this.getSectionProgressLabel(educationRules, "Education");
    if (this.answer && (educationRules.length > 0 || employmentRules.length > 0)) {
      (0, _dom.setSectionResultFocusRules)("employment", employmentRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(
        employmentRules,
        this.answer.workExperience,
        this.withRecordLocationOperations(employmentRules, this.getEmploymentOperationConfig()),
        undefined,
        {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => {
            if (employmentRules.length > 0) {
              let employmentResult = this.progressTracker.fieldStatus.sectionResults?.find(sectionResult => "employment" === sectionResult.type),
                isComplete = (0,
                  _structuredSchema.isSuccessFactorsStructuredSectionComplete)(
                  employmentResult,
                  this.answer.workExperience.length
                ),
                updateProgress = isComplete ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
              updateProgress(employmentProgressLabel)
            }
          },
          onSkipped: () => this.progressTracker.updateMissedProgress(employmentProgressLabel)
        }
      );
      (0, _dom.setSectionResultFocusRules)("education", educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(
          educationRules,
          this.answer.education,
          (0, _educationFields.createSuccessFactorsEducationConfig)(
            this.withRecordLocationOperations(educationRules, this.operationConfig),
            {
              refreshRule: _educationWidget.refreshSuccessFactorsEducationRule,
              verifyCommit: async rule => {
                let input = rule.$input;
                if (input?.getAttribute("role") !== "combobox") return true;
                let committedValue = input.value;
                return await (0, _delay.delay)(750),
                  (0, _educationWidget.hasSuccessFactorsCommittedChoice)(input, committedValue)
              },
              resolveInstitution: async(rule, record) => {
                let institutionInput = rule.$input,
                  candidateOptions = {
                    pagedCatalog: (0,
                      _educationWidget.isSuccessFactorsPagedInstitutionCatalogRule)(rule)
                  },
                  captureCandidates = query => (0,
                    _educationWidget.captureSuccessFactorsInstitutionCandidates)(
                    institutionInput,
                    query,
                    candidateOptions
                  ),
                  commitCandidate = (candidate, query) => (0, _educationWidget.commitSuccessFactorsInstitutionCandidate)(
                    institutionInput,
                    candidate,
                    query,
                    candidateOptions
                  );
                if (candidateOptions.pagedCatalog) {
                  let otherNameRule = (0,
                      _institutionRule.findSuccessFactorsInstitutionOtherNameRule)(educationRules, rule),
                    otherNameInput = otherNameRule?.$input,
                    isLiteralSchoolName = (0, _institutionRule.isSuccessFactorsLiteralSchoolNameRule)(rule);
                  if (isLiteralSchoolName && (!otherNameRule || !otherNameInput))
                    return (0,
                      _educationFields.resolveSuccessFactorsUnpairedSchoolCatalog)(record, {
                      captureCandidates: captureCandidates,
                      commitCandidate: commitCandidate,
                      requestStep: async searchStep => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: searchStep })
                    });
                  if (otherNameRule && otherNameInput) {
                    let ownerDocument = institutionInput.ownerDocument,
                      pageHref = ownerDocument.location.href,
                      isOtherNameContextCurrent = () => institutionInput.ownerDocument === ownerDocument
                        && ownerDocument.location.href === pageHref
                        && _institutionRule.findSuccessFactorsInstitutionOtherNameRule(educationRules, rule)?.$input === otherNameInput,
                      pagedResult = await (0,
                        _educationFields.resolveSuccessFactorsPagedInstitutionOriginal)(record, {
                        captureCandidates: captureCandidates,
                        commitCandidate: commitCandidate,
                        fillOtherName: async otherName => {
                          if (!isOtherNameContextCurrent()) return false;
                          let filled = await (0, _operations.fillInputTextField)(otherNameInput, otherName);
                          return !!(filled
                              && isOtherNameContextCurrent()
                              && (0, _educationWidget.hasSuccessFactorsCommittedChoice)(institutionInput, "Other"))
                            && (record[otherNameRule.label] = otherName, true)
                        }
                      });
                    if (pagedResult) return pagedResult;
                    if (isLiteralSchoolName) return { success: false, failureReason: "no-original-school-choice" }
                  }
                }
                let notListedInstitution = await (0,
                  _educationWidget.getSuccessFactorsExistingNotListedInstitution)(institutionInput);
                return notListedInstitution
                  ? { success: true, selected: notListedInstitution }
                  : (0, _educationFields.resolveSuccessFactorsInstitution)(record, {
                    preferExactOriginal: /^post\s+secondary\s+education$/i.test(rule.label.trim()),
                    requestStep: async searchStep => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: searchStep }),
                    captureCandidates: captureCandidates,
                    commitCandidate: commitCandidate
                  })
              }
            }
          ),
          undefined,
          {
            onSectionResultChanged: this.progressTracker.updateSectionResult,
            onCompleted: () => {
              if (educationRules.length > 0) {
                let educationResult = this.progressTracker.fieldStatus.sectionResults?.find(sectionResult => "education" === sectionResult.type),
                  isComplete = (0, _educationFields.isSuccessFactorsEducationComplete)(
                    educationResult,
                    this.answer.education.length
                  ),
                  updateProgress = isComplete ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
                updateProgress(educationProgressLabel)
              }
            },
            onSkipped: () => this.progressTracker.updateMissedProgress(educationProgressLabel)
          }
        ),
        operations = [...employmentOperations, ...educationOperations];
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  getSectionProgressLabel(rules, fallbackLabel) {
    return rules[0]?.type === _enums.FIELD_TYPE.EDUCATION
      ? "Education"
      : rules[0]?.type === _enums.FIELD_TYPE.EMPLOYMENT ? "Employment" : fallbackLabel
  }
  async handleResumeUpload() {
    if (this.resumeInfo && (0, _operations.hasSuccessFactorsResumeUploadSurface)()) {
      let experienceRows = (0, _operations.captureSuccessFactorsExperienceRows)();
      try {
        let uploadResult = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        "preserved" !== uploadResult && await (0, _operations.cleanupSuccessFactorsParsedExperienceRows)(experienceRows)
      } catch {
        this.progressTracker.updateMissedProgress("Resume/CV")
      }
    }
  }
  async checkCoverLetter() {
    (0, _dom2.postCoverLetterStatus)((0, _operations.getSuccessFactorsCoverLetterStatus)())
  }
  async executeSiteSpecificSteps(rules) {
    await (0, _operations.fillSkills)(this.answer);
    let coverLetterStatus = (0, _operations.getSuccessFactorsCoverLetterStatus)();
    if (coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
      this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
      let uploaded = await (0, _operations.uploadCoverLetter)(
        {
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        },
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      );
      uploaded || "required" !== coverLetterStatus || this.progressTracker.updateMissedProgress("Cover Letter")
    } else
      "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter");
    ["mousedown", "mouseup", "click"].forEach(eventType => {
      document.dispatchEvent(new MouseEvent(eventType, { bubbles: true }))
    }),
      await this.fillCoverLetterFields();
    let privacyResult = await (0,
      _registrationPrivacy.acceptSuccessFactorsRegistrationPrivacy)();
    this.updateRegistrationPrivacyProgress(privacyResult.dialogStillOpen),
      privacyResult.foundRegistrationForm
        && console.info("[SuccessFactorsRegistrationPrivacy]", JSON.stringify(privacyResult)),
      await super.executeSiteSpecificSteps(rules)
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = "BUTTON" === target.tagName ? target : target.closest("button");
    if (button) {
      let buttonText = button.textContent?.trim().toLowerCase() || "",
        isApplyButton = "Next" === button.getAttribute("title")
            && "Next" === button.getAttribute("name")
            && "button" === button.getAttribute("type")
          || "submit" === button.getAttribute("type") && "apply" === button.getAttribute("value")
          || buttonText.includes("apply");
      return isApplyButton ? button : null
    }
    let isSubmitRoleButton = "button" === target.getAttribute("role")
      && target.getAttribute("id")?.includes("submitBtn")
      && (target.textContent?.toLowerCase().includes("apply") ?? false);
    return isSubmitRoleButton ? target : null
  }
  getSiteName() {
    return "successfactors"
  }
  async getAutofillSnapshot(_rules) {
    return await (0, _rules2.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules2.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return (0, _rules2.getAdditionalFormSnapshotData)()
  }
  getAdditionalSubmitSnapshotData() {
    return (0, _rules2.getAdditionalFormSnapshotData)()
  }
  submitApplication() {
    let submitXPath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitXPath);
    submitButton && submitButton?.click()
  }
  finalizeFillForm() {
    return console.debug("[SuccessFactors][submit-tracking] finalization", { owner: "delegated" }),
      super.finalizeFillForm()
  }
}
