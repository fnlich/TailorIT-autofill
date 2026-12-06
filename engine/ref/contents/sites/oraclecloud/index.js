var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "OracleCloud", () => OracleCloud);
var _messaging = require("@plasmohq/messaging"),
  _oraclecloudProfileSnapshot = require("~core/oraclecloud-profile-snapshot"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _quickText = require("./quick-text"),
  _quickCheckbox = require("./quick-checkbox"),
  _quickRecordValues = require("./quick-record-values"),
  _emailContinuation = require("./email-continuation"),
  _observer = require("~contents/methods/observer"),
  _track = require("~contents/methods/track"),
  _http = require("~enums/http"),
  _baseFiller = require("~contents/sites/base-filler"),
  _addressOperation = require("~contents/sites/oraclecloud/address-operation"),
  _educationRawValues = require("~contents/sites/oraclecloud/education-raw-values"),
  _educationDependentFields = require("./education-dependent-fields"),
  _educationResume = require("./education-resume"),
  _phoneValidationRecovery = require("./phone-validation-recovery"),
  _recordSaveGuard = require("./record-save-guard"),
  _ethnicityOptOut = require("./ethnicity-opt-out"),
  _autofillInfo = require("~store/autofillInfo"),
  _employmentResume = require("./employment-resume"),
  _textInput = require("~contents/sites/oraclecloud/text-input"),
  _addressRecovery = require("./address-recovery"),
  _recordIndependentFields = require("./record-independent-fields"),
  _applicationState = require("./application-state"),
  _fieldProgress = require("./field-progress"),
  _usAddressGeography = require("./us-address-geography"),
  _fillReporting = require("./fill-reporting"),
  _sourceSelect = require("./source-select"),
  _emptyInlineTimeline = require("./empty-inline-timeline"),
  _confirmedDiscipline = require("./confirmed-discipline"),
  _formReadiness = require("~contents/sites/oraclecloud/form-readiness"),
  _answer2 = require("~contents/sites/oraclecloud/answer"),
  _operations = require("~contents/sites/oraclecloud/operations"),
  _rules = require("~contents/sites/oraclecloud/rules"),
  _quickResumeImport = require("~contents/sites/oraclecloud/quick-resume-import"),
  _pageReady = require("~contents/sites/oraclecloud/page-ready"),
  _expiredResume = require("~contents/sites/oraclecloud/expired-resume"),
  _url = require("~contents/sites/oraclecloud/url"),
  _sectionResults = require("~contents/sites/oraclecloud/section-results"),
  _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel");
function isOracleComboboxDebugEnabled() {
  if ("undefined" == typeof window) return false;
  try {
    let debugFlagKey = "tailorit_oraclecloud_combobox_debug";
    return "1" === new URLSearchParams(window.location?.search ?? "").get(debugFlagKey)
      || window.localStorage?.getItem(debugFlagKey) === "1"
  } catch {
    return false
  }
}
function logOracleFlow(eventName, details = {}) {
  let isAlwaysLogged = eventName.startsWith("profile-item:")
      || eventName.startsWith("education-major-text:")
      || "education:record-route" === eventName
      || "education:skipped-no-section" === eventName
      || "education:pre-save-state" === eventName
      || "education:dependent-fields" === eventName
      || "record:stopped" === eventName
      || "education:save-result" === eventName
      || "education:failed-row-close-result" === eventName
      || "employment:skipped-no-section" === eventName
      || "employment:record-route" === eventName
      || "employment:rules-not-ready" === eventName
      || "employment:failed-row-close-result" === eventName
      || "employment:save-result" === eventName,
    isDebugEnabled = isOracleComboboxDebugEnabled();
  if (isDebugEnabled || isAlwaysLogged)
    try {
      let logMethod = isDebugEnabled ? console.warn : console.info;
      logMethod(`[OracleCloud][Flow] ${eventName} ${JSON.stringify({ t: Date.now(), ...details })}`)
    } catch {}
}
function describeError(error) {
  if (!error || "object" != typeof error) return { errorType: typeof error };
  let errorRecord = error;
  return {
    errorType: "string" == typeof errorRecord.name && errorRecord.name ? errorRecord.name : error.constructor?.name ?? "object",
    code: "string" == typeof errorRecord.code ? errorRecord.code : undefined,
    status: "number" == typeof errorRecord.status
      ? errorRecord.status
      : "number" == typeof errorRecord.statusCode ? errorRecord.statusCode : undefined,
    hasMessage: "string" == typeof errorRecord.message && errorRecord.message.length > 0
  }
}
function describeResolveResult(resolveResult) {
  let selectedValues = resolveResult?.result?.action === "SELECT_OPTIONS" ? resolveResult.result.selected_values : [];
  return {
    action: resolveResult?.result?.action ?? null,
    selectedValueCount: selectedValues.length,
    selectedValueLengths: selectedValues.map(selectedValue => String(selectedValue ?? "").trim().length)
  }
}
let SUBMIT_BUTTON_AUTOMATION_IDS = new Set(["pageFooterNextButton", "bottom-navigation-next-button"]);
function getButtonText(button) {
  return (button.textContent?.trim()
      || button.getAttribute("value")?.trim()
      || button.getAttribute("aria-label")?.trim()
      || "").replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isApplyFlowPaginationButton(button) {
  return button.classList?.contains("apply-flow-pagination__button")
    || String(button.className || "").includes("apply-flow-pagination__button")
}
function isMajorRule(rule) {
  let inputName = rule.$input?.getAttribute?.("name"),
    normalizedName = String(inputName || rule.label || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return "major" === normalizedName
}
function isSubmitNavigationButton(button) {
  let automationId = button.getAttribute("data-automation-id");
  if (automationId && SUBMIT_BUTTON_AUTOMATION_IDS.has(automationId)) return true;
  if (!isApplyFlowPaginationButton(button)) return false;
  let buttonText = getButtonText(button).toLowerCase();
  return "next" === buttonText
    || "continue" === buttonText
    || "submit" === buttonText
    || "apply" === buttonText
    || buttonText.includes("next")
    || buttonText.includes("continue")
    || buttonText.includes("submit")
}
class OracleCloud extends _baseFiller.BaseFiller {
  mergeSectionResult(sectionKey, sectionResult, mergeOptions) {
    let mergedResult = (0, _sectionResults.mergeOracleSectionResult)(
      this.sectionResults[sectionKey],
      sectionResult,
      mergeOptions
    );
    this.sectionResults[sectionKey] = mergedResult,
      this.progressTracker.updateSectionResult(mergedResult)
  }
  markSectionResultRowMissed(sectionKey, rowIndex) {
    let currentResult = this.sectionResults[sectionKey];
    if (!currentResult) return;
    let updatedResult = (0, _sectionResults.markOracleSectionResultRowMissed)(currentResult, rowIndex);
    this.sectionResults[sectionKey] = updatedResult,
      this.progressTracker.updateSectionResult(updatedResult)
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, answer, record) => {
          let isMajor = isMajorRule(rule),
            rawMajor = isMajor ? (0, _educationRawValues.getOracleEducationRawValues)(record ?? {}).rawMajor : undefined,
            fillValue = rawMajor || (0, _phoneValidationRecovery.getOracleCorrectedPhoneValue)(rule.$input, answer),
            valueSource = rawMajor ? "raw-major" : "answer";
          isMajor
            && logOracleFlow("education-major-text:source", {
              answerLength: String(answer ?? "").trim().length,
              rawMajorLength: rawMajor?.length || 0,
              source: valueSource
            });
          let filled = await (0, _textInput.fillOracleTextInput)(
            rule.$input,
            fillValue,
            "tel" === rule.$input.type ? _dom.fillInputTextField : _quickText.fillOracleQuickTextField
          );
          return isMajor
            && logOracleFlow("education-major-text:done", {
              source: valueSource,
              filled: false !== filled,
              readbackLength: String(rule.$input?.value ?? "").trim().length
            }),
            filled
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: async(rule, answer, record) => {
          let answerValue = Array.isArray(answer) ? answer[0] : answer,
            isAddressLine1 = (0, _addressOperation.isOracleAddressLine1Rule)(rule),
            isPlainInputAddressLine1 = (0, _addressOperation.isOracleAddressLine1PlainInputRule)(rule);
          if (isAddressLine1
            && logOracleFlow("address:fill-start", {
              route: isPlainInputAddressLine1 ? "plain-input" : "combobox",
              rule: (0, _addressOperation.describeOracleAddressLine1Rule)(rule),
              hasAnswer: !!answerValue,
              answerLength: String(answerValue ?? "").trim().length
            }),
            isPlainInputAddressLine1) {
            let plainFilled = await (0, _quickText.fillOracleQuickTextField)(rule.$input, answerValue);
            return isAddressLine1
              && logOracleFlow("address:fill-done", {
                route: "plain-input",
                filled: plainFilled,
                readbackLength: this.getRuleCurrentInputValue(rule).length
              }),
              plainFilled
          }
          if ((0, _answer2.hasOracleCityStateConflict)(rule, answerValue, record)
            || !(0, _answer2.canFillOracleSelectRule)(rule, answerValue))
            return isAddressLine1 && logOracleFlow("address:fill-skip", { reason: "invalid-select-answer", route: "combobox" }),
              false;
          let inputElement = this.getRuleInputElement(rule);
          if (!inputElement && (isAddressLine1 || (0, _answer2.isOracleAddressDependentRule)(rule))) return false;
          let selectFilled = await (0, _operations.fillSelectField)(
            inputElement ?? rule.$input,
            answerValue,
            rule.label,
            (0, _educationRawValues.getOracleEducationRawValues)(record ?? {}),
            (0, _addressRecovery.getOracleIndependentAddressLocation)(record),
            (0, _usAddressGeography.getOracleRegularAddressLocation)(record)
          );
          return isAddressLine1
            && logOracleFlow("address:fill-done", {
              route: "combobox",
              filled: selectFilled,
              readbackLength: this.getRuleCurrentInputValue(rule).length
            }),
            selectFilled
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.LISTBOX]: {
        handler: (rule, answer) => (0, _operations.fillListboxField)(rule.$input, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _fieldProgress.hasCommittedOracleCheckboxGroup)(rule)
          || (0, _quickCheckbox.fillOracleQuickCheckboxField)(rule, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, answer) => (0, _operations.fillRadioGroupField)(rule.$input, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, answer) => (0, _operations.fillDateField)(rule, answer),
        options: { expectArray: false }
      }
    }
  }
  getEmploymentOperationConfig(recordIndex) {
    let employmentConfig = {};
    for (let[fieldType, fieldHandler]of Object.entries(this.operationConfig))
      fieldHandler
        && (employmentConfig[fieldType] = async(rule, answer, record) => {
          logOracleFlow(
            "employment:field-start",
            { recordIndex: recordIndex, label: rule.label, type: rule.type }
          );
          try {
            let filled = await fieldHandler(rule, answer, record);
            return logOracleFlow("employment:field-result", {
              recordIndex: recordIndex,
              label: rule.label,
              type: rule.type,
              filled: false !== filled
            }),
              filled
          } catch (error) {
            throw logOracleFlow("employment:field-error", {
              recordIndex: recordIndex,
              label: rule.label,
              type: rule.type,
              ...describeError(error)
            }),
              error
          }
        });
    return employmentConfig
  }
  async extractFormRules() {
    return (0, _rules.getRules)()
  }
  getSiteName() {
    return "oraclecloud"
  }
  getSubmitButtonSelector() {
    return '//button[@data-automation-id="pageFooterNextButton" or @data-automation-id="bottom-navigation-next-button"]'
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  getSubmitTrackingScopeKey() {
    try {
      let currentUrl = new URL(window.location.href);
      return`${currentUrl.origin}${currentUrl.pathname.replace(/\/+$/, "")}`
    } catch {
      return null
    }
  }
  resolveDelegatedSubmitButton(eventTarget) {
    let button = eventTarget.closest("button");
    return !button || button.disabled || "true" === button.getAttribute("aria-disabled")
      ? null
      : isSubmitNavigationButton(button) ? button : null
  }
  async getAutofillSnapshot(rules = []) {
    return this.submitTrackingRules = rules,
      this.submitTrackingRulesScope = this.getSubmitTrackingScopeKey(),
      {
        ...(0, _rules.getFormSnapshot)(rules),
        ...(0, _oraclecloudProfileSnapshot.requestOracleProfileSnapshot)(window)
          || {
            education: [...this.savedEducationSnapshots || []],
            employment: [...this.savedExperienceSnapshots || []]
          }
      }
  }
  async getSubmitSnapshot() {
    this.submitSnapshotUrl = window.location.href,
      this.submitSnapshotScope = this.getSubmitTrackingScopeKey();
    let isSameScope = this.submitTrackingRulesScope === this.submitSnapshotScope,
      profileSnapshot = (0, _oraclecloudProfileSnapshot.requestOracleProfileSnapshot)(window);
    return this.submitProfileSnapshotAvailable = null !== profileSnapshot,
      {
        ...isSameScope ? (0, _rules.getFormSnapshot)(this.submitTrackingRules) : (0, _rules.getCurrentOracleFormSnapshot)(),
        ...profileSnapshot || { education: [], employment: [] }
      }
  }
  canTrackSubmitWithoutAutofill(autofillUrl, submitUrl) {
    let sectionPathPattern = /\/section\/\d+(?:\/block\/\d+)?$/;
    return sectionPathPattern.test(autofillUrl)
      && sectionPathPattern.test(submitUrl)
      && autofillUrl.replace(sectionPathPattern, "") === submitUrl.replace(sectionPathPattern, "")
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: this.submitSnapshotUrl,
      extraData: {
        ...trackingData.extraData,
        ...this.submitProfileSnapshotAvailable
          ? {}
          : {
            submitTracking: {
              ...trackingData.extraData?.submitTracking,
              profileSnapshot: "unavailable"
            }
          },
        ...this.submitTrackingRulesScope !== this.submitSnapshotScope ? { falcon: null } : {}
      }
    }
  }
  submitApplication() {}
  postCoverLetterStatusIfChanged(status, force = false) {
    (force || this.lastCoverLetterStatus !== status)
      && (this.lastCoverLetterStatus = status,
        (0, _dom.postCoverLetterStatus)(status))
  }
  syncCoverLetterStatusFromDom(force = false) {
    let hasCoverLetterSlot = (0, _operations.hasOracleCoverLetterSlot)();
    return this.postCoverLetterStatusIfChanged(hasCoverLetterSlot ? "required" : "", force),
      hasCoverLetterSlot
  }
  isCoverLetterSlotMutation(mutations) {
    let isCoverLetterElement = element => element.matches("cover-letter-upload-button")
      || !!element.closest("cover-letter-upload-button")
      || !!element.querySelector("cover-letter-upload-button");
    return mutations.some(mutation => !!(mutation.target instanceof Element && isCoverLetterElement(mutation.target))
      || [...mutation.addedNodes, ...mutation.removedNodes].some(node => node instanceof Element && isCoverLetterElement(node)))
  }
  watchCoverLetterSlot() {
    if (this.coverLetterSlotObserver) return;
    let observeRoot = document.body || document.documentElement;
    observeRoot
      && (this.coverLetterSlotObserver = new MutationObserver(mutations => {
        this.isCoverLetterSlotMutation(mutations) && this.syncCoverLetterStatusFromDom()
      }),
        this.coverLetterSlotObserver.observe(observeRoot, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["class", "style", "hidden", "aria-hidden"]
        }))
  }
  async checkCoverLetter() {
    this.syncCoverLetterStatusFromDom(true),
      this.watchCoverLetterSlot()
  }
  isOracleEmailGatePage() {
    return (0, _url.isOracleEmailGatePath)(window.location.pathname)
  }
  isOraclePinPage() {
    let confirmHeading = Array.from(document.querySelectorAll("h1, h2, h3"))
        .find(heading => heading.textContent?.trim().toLowerCase() === "confirm your identity"),
      verifyButton = Array.from(document.querySelectorAll("button"))
        .find(buttonElement => buttonElement.textContent?.trim().toLowerCase() === "verify"),
      sendNewCodeLink = Array.from(document.querySelectorAll("a, button, div, span"))
        .find(linkElement => linkElement.textContent?.trim().toLowerCase() === "send new code"),
      pinInputs = Array.from(document.querySelectorAll("input"))
        .filter(candidateInput => {
          let input = candidateInput,
            maxLength = Number(input.maxLength || 0);
          return "text" === input.type && 1 === maxLength && !input.disabled
        });
    return !!confirmHeading && !!verifyButton && !!sendNewCodeLink && pinInputs.length >= 4
  }
  isOracleVerificationStep() {
    return this.isOraclePinPage()
  }
  isOracleApplyFlowPage() {
    return (0, _url.isOracleApplyPath)(window.location.pathname)
  }
  async ensureToken() {
    if (this.token) return;
    let tokenUrl = (0, _url.normalizeOracleApplyTokenUrl)(window.location.href);
    this.token = await (0, _messaging.sendToBackground)({ name: "getSiteToken", body: { url: tokenUrl } })
  }
  hasCountryDependentAddressFields() {
    return !!document.querySelector('input[name="addressLine1"], input[name="city"], input[name="region2"], input[name="postalCode"], input[name="region1"]')
  }
  isCountryDependentAddressRule(rule) {
    return (0, _addressOperation.isOracleAddressLine1Rule)(rule)
      || (0, _answer2.isOracleAddressDependentRule)(rule)
      || /^(?:addressLine[1-4]|longPostalCode)$/i.test(rule.$input?.getAttribute?.("name") || "")
  }
  async waitForOracleAddressFields() {
    let isReady = await (0, _observer.waitForCondition)(
      () => this.hasCountryDependentAddressFields(),
      { timeout: 8e3, interval: 200, observeTarget: document.body }
    );
    isReady && await (0, _baseFiller.waitForComboQuestionsToSettle)(300, 300, 2e3),
      logOracleFlow("country:address-fields-ready", { ready: isReady })
  }
  async prefillCountryBeforeRules() {
    this.latestAutofillInfo = null,
      this.currentRunCountry = null,
      this.currentRunCountryCommitted = false;
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo().catch(() => null);
    this.latestAutofillInfo = autofillInfo,
      this.currentRunCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country);
    let shouldRefreshDependentAddress = !(0, _recordSaveGuard.hasOracleSavedTimelineRecords)();
    logOracleFlow("country:prefill:prepared", {
      hasFreshCountry: true,
      freshCountryLength: this.currentRunCountry.length,
      countryInputPresent: !!document.querySelector('input[name="country"], input[id="country-12"]'),
      refreshDependentAddress: shouldRefreshDependentAddress
    });
    let addressSection = document.querySelector('address-form-v2, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2, input[name="country"]');
    addressSection
      && addressSection.checkVisibility?.() !== false
      && await (0, _observer.waitForCondition)(
        () => {
          let countryInput = document.querySelector('input[name="country"]');
          return !!countryInput
            && countryInput.checkVisibility?.() !== false
            && !countryInput.disabled
            && !countryInput.matches?.(":disabled")
            && !countryInput.closest?.('[aria-disabled="true"]')
        },
        { timeout: 8e3, interval: 200, observeTarget: document.body }
      ),
      this.currentRunCountryCommitted = await (0, _operations.fillCountry)(
        this.currentRunCountry,
        undefined,
        { refreshDependentAddress: shouldRefreshDependentAddress }
      ),
      logOracleFlow("country:prefill:result", {
        committed: this.currentRunCountryCommitted,
        dependentAddressFieldsPresent: this.hasCountryDependentAddressFields()
      }),
      this.currentRunCountryCommitted && await this.waitForOracleAddressFields()
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    let recruitmentPostingUrl;
    logOracleFlow("answer:prepare", {
      ruleCount: rules.length,
      fromAgent: fromAgent,
      updateTimeTrace: false !== options.updateTimeTrace
    }),
      await this.ensureToken(),
      logOracleFlow("answer:token-ready", { hasToken: !!this.token }),
      false !== options.updateTimeTrace && (this.timeTrace.requestStartTime = Date.now()),
      logOracleFlow("answer:request-send", { ruleCount: rules.length });
    let falconRun = this.captureFalconResponseRun(),
      response = await (0, _answer.getElementRules)(
        rules,
        "oraclecloud",
        this.token,
        fromAgent,
        this.resumeInfo.id,
        this.resumeInfo.tailorId
      );
    if (this.recordFalconResponse(response, falconRun),
      (0, _cancellation.checkpoint)(),
      (0, _answer2.needsOracleRecruitmentSourceFallback)(response, rules)) {
      let pageUrl = window.location.href,
        jobId = new URL(pageUrl).searchParams.get("ti_id");
      if (jobId && /^[a-f\d]{24}$/i.test(jobId)) {
        let timeoutId;
        try {
          let jobDetail = await Promise.race([
            (0, _messaging.sendToBackground)({ name: "getJobDetail", body: { jobId: jobId } }),
            new Promise(resolve => {
              timeoutId = setTimeout(() => resolve(null), 3e3)
            })
          ]);
          (0, _cancellation.checkpoint)(),
            window.location.href === pageUrl
              && (recruitmentPostingUrl = (0, _answer2.resolveOracleRecruitmentPostingUrl)(pageUrl, jobDetail))
        } catch (error) {
          if (error instanceof _cancellation.CancelledError) throw error
        } finally {
          clearTimeout(timeoutId)
        }
      }
    }
    let formattedAnswers = (0, _answer2.formatAnswer)(response, rules, recruitmentPostingUrl),
      locationFallbackFields = (0, _answer2.applyOracleAutofillLocationFallbacks)(
        formattedAnswers,
        this.latestAutofillInfo
      );
    return logOracleFlow("answer:request-settled", {
      regularCount: Object.keys(formattedAnswers.regular ?? {}).length,
      educationCount: formattedAnswers.education?.length ?? 0,
      workExperienceCount: formattedAnswers.workExperience?.length ?? 0,
      profileLocationFallbackFields: locationFallbackFields
    }),
      (0, _cancellation.checkpoint)(),
      false !== options.updateTimeTrace && (this.timeTrace.fillStartTime = Date.now()),
      formattedAnswers
  }
  getCurrentPageUrl() {
    return window.location.href
  }
  async resolveAutofillOperation(operation, onLateResolution) {
    let timeoutId;
    let startTime = Date.now();
    logOracleFlow("resolve:send", {
      fieldType: operation.field_type,
      hasOriginalAnswer: !!operation.original_answer,
      originalAnswerLength: operation.original_answer.length,
      endpoint: operation.search_request_schema.url
    });
    let timedOut = false,
      timeoutPromise = new Promise(resolve => {
        timeoutId = setTimeout(() => {
          timedOut = true, resolve(null)
        }, this.addressResolveTimeoutMs)
      }),
      requestPromise = Promise
        .resolve()
        .then(() => (0, _messaging.sendToBackground)({
          name: "resolveAutofillOperation",
          body: { operation: operation, source: "oraclecloud" }
        }))
        .catch(requestError => (logOracleFlow("resolve:error", { ms: Date.now() - startTime, message: String(requestError) }),
          null));
    try {
      let result = await Promise.race([requestPromise, timeoutPromise]);
      return logOracleFlow("resolve:settled", {
        ms: Date.now() - startTime,
        timedOut: timedOut,
        hasResult: !!result,
        ...describeResolveResult(result)
      }),
        timedOut && onLateResolution?.(requestPromise),
        result ?? null
    } catch (error) {
      return logOracleFlow("resolve:error", { ms: Date.now() - startTime, message: String(error) }),
        null
    } finally {
      undefined !== timeoutId && clearTimeout(timeoutId)
    }
  }
  async resolveAddressLine1Record(rules, record, dependentRules, addressRule) {
    let searchRule = rules.find(_addressOperation.isOracleAddressLine1SearchRule);
    if (!searchRule)
      return logOracleFlow("address:resolve-skip", {
        reason: "no-searchable-address-rule",
        addressRules: rules.filter(_addressOperation.isOracleAddressLine1Rule)
          .map(_addressOperation.describeOracleAddressLine1Rule)
      }),
        record;
    logOracleFlow(
      "address:resolve-candidate",
      { rule: (0, _addressOperation.describeOracleAddressLine1Rule)(searchRule) }
    );
    let resolveRun = this.activeOracleAddressResolveRun;
    return await (0, _addressOperation.resolveOracleAddressLine1Record)({
      currentUrl: this.getCurrentPageUrl(),
      rule: searchRule,
      record: record,
      resolveOperation: operation => this.resolveAutofillOperation(operation, lateResolution => {
        resolveRun
          && this.applyLateAddressLine1Resolution({
            resolveRun: resolveRun,
            rule: addressRule,
            dependentRules: dependentRules,
            record: record,
            fallbackSearchValue: operation.original_answer,
            lateResolution: lateResolution
          })
      })
    })
  }
  async fillIndependentOracleStreet(rule, record, shouldFill) {
    let fillHandler = this.createOperationHandler(async() => {
      let resolvedStreet = "",
        searchTerm = "",
        { country: _country, ...recordWithoutCountry } = record;
      return await (0, _addressOperation.resolveOracleAddressLine1Record)({
        currentUrl: this.getCurrentPageUrl(),
        rule: rule,
        record: { country: this.currentRunCountry, ...recordWithoutCountry },
        includeSearchTermInDiagnostics: false,
        resolveOperation: async operation => {
          searchTerm = operation.original_answer;
          let resolveResult = await this.resolveAutofillOperation(operation);
          return resolveResult?.result?.action === "SELECT_OPTIONS"
            && 1 === resolveResult.result.selected_values.length
            && (resolvedStreet = (0, _addressOperation.getOracleResolvedAddressLine1Value)(resolveResult)),
            resolveResult
        }
      }),
        (0, _cancellation.checkpoint)(),
        !!resolvedStreet
          && shouldFill()
          && await (0, _operations.fillOracleProtectedStreet)(
            rule.$input,
            resolvedStreet,
            shouldFill,
            searchTerm
          )
    });
    return await fillHandler(rule, {
      [rule.label]: (0, _addressOperation.getOracleAddressLine1Value)(rule, record)
    })
  }
  beginOracleAddressResolveRun() {
    let resolveNormalFillDone = () => {},
      resolveRun = {
        id: ++this.oracleAddressResolveRunId,
        signal: this.fillCancel.signal ?? null,
        pageUrl: this.getCurrentPageUrl(),
        normalFillDone: new Promise(resolve => {
          resolveNormalFillDone = resolve
        }),
        pendingLateApplies: [],
        allowLateApply: false,
        finished: false,
        finishNormalFill: allowLateApply => {
          resolveRun.finished
            || (resolveRun.finished = true,
              resolveRun.allowLateApply = allowLateApply,
              resolveNormalFillDone())
        }
      };
    return this.activeOracleAddressResolveRun = resolveRun, resolveRun
  }
  applyLateAddressLine1Resolution({
    resolveRun: resolveRun,
    rule: rule,
    dependentRules: dependentRules = [],
    record: record,
    fallbackSearchValue: fallbackSearchValue,
    lateResolution: lateResolution
  }) {
    let originalValue = String(record[rule.label] ?? "").trim(),
      safeLateResolution = lateResolution.catch(error => (logOracleFlow(
        "resolve:late-error",
        { errorType: error instanceof Error ? error.name : typeof error }
      ),
        null)),
      lateApplyTask = resolveRun.normalFillDone.then(async() => {
          let timeoutId, resolution;
          if (!resolveRun.allowLateApply) return;
          try {
            resolution = await Promise.race([
              safeLateResolution,
              new Promise(resolve => {
                timeoutId = setTimeout(() => resolve(null), this.addressResolveTimeoutMs)
              })
            ])
          } finally {
            undefined !== timeoutId && clearTimeout(timeoutId)
          }
          let resolvedValue = (0, _addressOperation.getOracleResolvedAddressLine1Value)(resolution);
          if (logOracleFlow("resolve:late-settled", {
            action: resolution?.result?.action ?? null,
            resolvedValueLength: resolvedValue.length
          }),
            !resolvedValue)
            return;
          await resolveRun.normalFillDone;
          let isCurrentRun = resolveRun.id === this.oracleAddressResolveRunId,
            isSamePage = this.getCurrentPageUrl() === resolveRun.pageUrl;
          if (!resolveRun.allowLateApply || !isCurrentRun || resolveRun.signal?.aborted || !isSamePage) {
            logOracleFlow("resolve:late-discard", {
              reason: resolveRun.allowLateApply
                ? isCurrentRun ? resolveRun.signal?.aborted ? "cancelled" : "page-changed" : "stale-run"
                : "normal-fill-not-complete"
            });
            return
          }
          let currentValue = this.getRuleInputElement(rule)?.value?.trim() ?? "",
            normalizeValue = text => text.replace(/\s+/g, " ").trim().toLowerCase(),
            normalizedCurrentValue = normalizeValue(currentValue),
            expectedValues = new Set([normalizeValue(originalValue), normalizeValue(fallbackSearchValue)]);
          if (currentValue && !expectedValues.has(normalizedCurrentValue)) {
            logOracleFlow("resolve:late-discard", {
              reason: "address-value-changed",
              currentValueLength: currentValue.length,
              originalValueLength: originalValue.length,
              fallbackSearchValueLength: fallbackSearchValue.length
            });
            return
          }
          let inputElement = this.getRuleInputElement(rule);
          if (!inputElement) {
            logOracleFlow("resolve:late-discard", { reason: "address-input-missing" });
            return
          }
          let selectRule = { ...rule, $input: inputElement, type: _enums.FIELD_TYPE.SELECT },
            lateRecord = { ...record, [rule.label]: resolvedValue };
          if (!(0, _addressOperation.isOracleAddressLine1SearchRule)(selectRule)) return;
          let filled = await this.operationConfig[selectRule.type]?.(selectRule, lateRecord);
          true === filled
            && await this.getCommittedOracleAddressValue(rule)
            && await this.resolveOracleAddressDependentRules(dependentRules, this.operationConfig, rule, record),
            logOracleFlow("resolve:late-apply", { resolvedValueLength: resolvedValue.length }),
            await (0, _fillReporting.reportOracleFillingProgress)(
              this.stopOracleFieldProgress,
              this.progressTracker.fieldStatus,
              this.timeTrace,
              "late-address-completed"
            )
        })
        .catch(error => {
          logOracleFlow(
            "resolve:late-error",
            { errorType: error instanceof Error ? error.name : typeof error }
          )
        });
    resolveRun.pendingLateApplies.push(lateApplyTask)
  }
  getRuleInputElement(rule) {
    let input = rule.$input;
    if (!input) return null;
    let owner = this.oracleAddressOwners.get(rule);
    if (owner) return (0, _addressOperation.getOwnedOracleAddressInput)(rule, owner);
    if (false === input.isConnected && "undefined" != typeof document && "function" == typeof input.getAttribute) {
      let inputName = input.getAttribute("name"),
        replacementInput = inputName
          ? document.querySelector(`input[name="${inputName}"], textarea[name="${inputName}"], select[name="${inputName}"]`)
          : null;
      return !replacementInput
        || input.tagName
          && ((0, _addressOperation.isOracleAddressLine1Rule)(rule) || (0, _answer2.isOracleAddressDependentRule)(rule))
        ? null
        : replacementInput
    }
    return input
  }
  captureOracleAddressOwners(rules) {
    for (let rule of rules) {
      if (!(0, _addressOperation.isOracleAddressLine1Rule)(rule) && !(0, _answer2.isOracleAddressDependentRule)(rule)) continue;
      let owner = (0, _addressOperation.getOracleAddressOwner)(rule);
      owner && !this.oracleAddressOwners.has(rule) && this.oracleAddressOwners.set(rule, owner)
    }
  }
  getRuleCurrentInputValue(rule) {
    let readValidInputValue = input => {
      let isInvalid = input?.isConnected === false
        || input?.validity?.valid === false
        || input?.getAttribute?.("aria-expanded") === "true"
        || input?.classList?.contains("cx-select-input--invalid")
        || input?.getAttribute?.("aria-invalid") === "true"
        || input?.closest?.(".input-row")?.classList?.contains("input-row--invalid");
      if (isInvalid) return "";
      let value = input && "value" in input ? input.value : "";
      return "string" == typeof value ? value.trim() : ""
    };
    return readValidInputValue(this.getRuleInputElement(rule))
  }
  async getCommittedOracleAddressValue(rule) {
    let input = this.getRuleInputElement(rule),
      currentValue = this.getRuleCurrentInputValue(rule);
    if (!currentValue || !input || !(0, _fieldProgress.isStaticSelectControl)(input)) return currentValue;
    let isCommitted = await (0, _fieldProgress.readOracleSelectCommit)(input);
    return true === isCommitted && this.getRuleInputElement(rule) === input && this.getRuleCurrentInputValue(rule) === currentValue
      ? currentValue
      : ""
  }
  async clearSkippedOracleAddressDependentRules(rules) {
    let skippedRules = rules.filter(_answer2.shouldSkipOracleAddressDependentFill);
    if (0 !== skippedRules.length)
      for (let rule of (logOracleFlow("deps:skip-clear", { labels: skippedRules.map(skippedRule => skippedRule.label) }),
        skippedRules)) {
        let input = this.getRuleInputElement(rule),
          currentValue = input && "value" in input && "string" == typeof input.value ? input.value.trim() : "";
        currentValue
          && (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement
            ? await (0, _dom.fillInputTextField)(input, "")
            : input instanceof HTMLSelectElement
              && (input.value = "",
                input.dispatchEvent(new Event("input", { bubbles: true })),
                input.dispatchEvent(new Event("change", { bubbles: true })))),
          this.progressTracker.updateMissedProgress(rule.label)
      }
  }
  async waitForOracleAddressDependentAutofill(rules) {
    0 !== rules.length
      && await (0, _observer.waitForCondition)(
        () => rules.every(rule => !!this.getRuleCurrentInputValue(rule)),
        { timeout: 1500, interval: 150, observeTarget: document.body }
      )
  }
  async getUnfilledOracleAddressDependentRules(rules) {
    let committedValues = await Promise.all(rules.map(rule => this.getCommittedOracleAddressValue(rule)));
    return rules.filter((_rule, index) => !committedValues[index])
  }
  hasOracleRegularAnswer(rule) {
    try {
      return (0, _answer.findValueInRecord)(rule.label, this.answer.regular),
        true
    } catch {
      return false
    }
  }
  async fillOracleAddressDependentRules(rules, shouldTrackProgress = true, operationConfig = this.operationConfig, isIndependentFill = false, addressRecordsByOwner, committedRules) {
    if (0 !== rules.length) {
      for (let rule of rules)
        this.taskQueue.add(async() => {
          let addressOwner = this.oracleAddressOwners.get(rule),
            answerRecord = addressOwner && addressRecordsByOwner?.get(addressOwner) || this.answer.regular;
          if (committedRules && await this.oracleAddressAnswerIsCommitted(rule, answerRecord)) return;
          (0, _cancellation.checkpoint)();
          let input = isIndependentFill ? null : this.getRuleInputElement(rule);
          if (!isIndependentFill
            && (!input
              || addressOwner
                && (input.disabled || input.hasAttribute?.("readonly") || input.closest?.('[aria-disabled="true"], [inert]')))) {
            this.progressTracker.updateMissedProgress(rule.label);
            return
          }
          let liveRule = input ? { ...rule, $input: input } : rule,
            [operation] = (0, _answer.getRegularOperations)(
              [liveRule],
              answerRecord,
              operationConfig,
              shouldTrackProgress
            );
          await operation?.(),
            committedRules && await this.getCommittedOracleAddressValue(rule) && committedRules.add(rule)
        });
      await this.taskQueue.run()
    }
  }
  async oracleAddressAnswerIsCommitted(rule, answerRecord) {
    let committedValue = await this.getCommittedOracleAddressValue(rule);
    if (!committedValue) return false;
    try {
      let expectedValue = (0, _answer.findValueInRecord)(rule.label, answerRecord),
        input = this.getRuleInputElement(rule),
        inputName = input?.getAttribute("name");
      return input?.getAttribute("role") === "combobox"
        ? 0 === (0, _answer2.findOracleSelectOptionIndex)(expectedValue, [committedValue], inputName)
        : String(Array.isArray(expectedValue) ? expectedValue[0] : expectedValue).trim() === committedValue
    } catch {
      return false
    }
  }
  async fillOraclePlainUsAddress(addressOwner, geographyRules, answerRecord, addressFacts) {
    let rulesByName = new Map(geographyRules.map(rule => [rule.$input.getAttribute("name"), rule])),
      stateRule = rulesByName.get("region2"),
      postalRule = rulesByName.get("postalCode"),
      pageUrl = addressOwner.ownerDocument.URL,
      isOwnerActive = () => addressOwner.isConnected && addressOwner.ownerDocument.URL === pageUrl,
      addressRecord = (0, _usAddressGeography.withOracleRegularAddressLocation)(
        answerRecord,
        { ...addressFacts, requireCompositePostal: true }
      ),
      addressRecordsByOwner = new Map([[addressOwner, addressRecord]]),
      fillGeographyRule = async targetRule => {
        (0, _cancellation.checkpoint)(),
          isOwnerActive()
            && (await this.fillOracleAddressDependentRules(
              [targetRule],
              true,
              this.operationConfig,
              false,
              addressRecordsByOwner
            ),
              await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs))
      },
      isGeographyRuleCommitted = async geographyRule => {
        if (!isOwnerActive()) return false;
        let inputName = geographyRule.$input.getAttribute("name") || "";
        return (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
          inputName,
          await this.getCommittedOracleAddressValue(geographyRule),
          addressFacts
        )
      },
      isStateConfirmed = async() => {
        let stateInput = this.getRuleInputElement(stateRule);
        if (!isOwnerActive() || !stateInput || "INPUT" !== stateInput.tagName) return false;
        let stateSearchContext = (0, _usAddressGeography.getOracleUsStateSearchContext)(stateInput, addressFacts.state);
        return !!stateSearchContext?.matchesCurrentValue()
          && await (0, _fieldProgress.readOracleSelectCommit)(stateSearchContext.country) === true
          && await isGeographyRuleCommitted(stateRule)
          && stateSearchContext.current()
          && stateSearchContext.matchesCurrentValue()
          && isOwnerActive()
      };
    this.oraclePlainAddressFacts.set(addressOwner, addressFacts);
    let stateWriteState = this.oraclePlainAddressStateWrites.get(addressOwner)
      ?? {
        initialValue: this.getRuleInputElement(stateRule)?.value.trim() ?? "",
        attempts: 0
      };
    this.oraclePlainAddressStateWrites.set(addressOwner, stateWriteState);
    let stateConfirmed = await isStateConfirmed();
    for (; !stateConfirmed && isOwnerActive();) {
      let stateInput = this.getRuleInputElement(stateRule),
        stateValue = stateInput?.value.trim();
      if (!stateInput
        || stateWriteState.attempts >= 2
        || stateValue
          && stateValue !== stateWriteState.initialValue
          && !(0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
            "region2",
            stateValue,
            addressFacts
          ))
        break;
      let stateSearchContext = (0, _usAddressGeography.getOracleUsStateSearchContext)(stateInput, addressFacts.state);
      if (!stateSearchContext
        || await (0, _fieldProgress.readOracleSelectCommit)(stateSearchContext.country) !== true
        || !stateSearchContext.current()
        || !isOwnerActive()
        || this.getRuleInputElement(stateRule) !== stateInput
        || stateInput.value.trim() !== stateValue)
        break;
      stateWriteState.attempts++,
        await fillGeographyRule(stateRule),
        stateConfirmed = await isStateConfirmed()
    }
    if (stateConfirmed) {
      if (!await isGeographyRuleCommitted(postalRule) && await isStateConfirmed() && await fillGeographyRule(postalRule),
        await isGeographyRuleCommitted(postalRule))
        for (let fieldName of ["city", "region1"]) {
          let fieldRule = rulesByName.get(fieldName);
          if (!await isStateConfirmed()) break;
          await isGeographyRuleCommitted(fieldRule) || await fillGeographyRule(fieldRule)
        }
    } else logOracleFlow("address:state-unconfirmed", { attempts: stateWriteState.attempts });
    let finalStateConfirmed = await isStateConfirmed(),
      committedResults = await Promise.all(geographyRules.map(async rule => finalStateConfirmed && await isGeographyRuleCommitted(rule)));
    for (let[index, rule]of ((0, _cancellation.checkpoint)(), geographyRules.entries()))
      committedResults[index] && isOwnerActive()
        ? this.progressTracker.updateFilledProgress(rule.label)
        : this.progressTracker.updateMissedProgress(rule.label)
  }
  async reconcileOracleDependentProgress(rules) {
    let committedValues = await Promise.all(rules.map(rule => this.getCommittedOracleAddressValue(rule)));
    for (let[index, rule]of ((0, _cancellation.checkpoint)(), rules.entries())) {
      let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule.label),
        isCommitted = !!committedValues[index],
        isMarkedFilled = this.progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === normalizedLabel),
        isMarkedMissing = this.progressTracker.fieldStatus.missingFields.some(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) === normalizedLabel);
      isCommitted && !isMarkedFilled
        ? this.progressTracker.updateFilledProgress(rule.label)
        : isCommitted || isMarkedMissing || this.progressTracker.updateMissedProgress(rule.label)
    }
  }
  async reconcileOracleSearchableUsAddress(addressLine1Rule, dependentRules, answerRecord, operationConfig) {
    let addressOwner = this.oracleAddressOwners.get(addressLine1Rule);
    if (logOracleFlow("search-address:scope", {
      hasOwner: !!addressOwner,
      ownerConnected: !!addressOwner?.isConnected,
      nativeOwner: addressOwner?.matches("address-form-v2") === true
    }),
      !addressOwner?.matches("address-form-v2"))
      return;
    let countryInput = addressOwner.querySelector('input[name="country"]'),
      country = this.currentRunCountry || this.latestAutofillInfo?.location?.country || countryInput?.value;
    if (logOracleFlow("search-address:country", {
      hasRunCountry: !!this.currentRunCountry,
      hasProfileCountry: !!this.latestAutofillInfo?.location?.country,
      hasCountryInput: !!countryInput,
      nativeUs: "United States" === (0, _answer2.resolveOracleCountryValue)(countryInput?.value),
      sourceUs: "United States" === (0, _answer2.resolveOracleCountryValue)(country)
    }),
      "United States" !== (0, _answer2.resolveOracleCountryValue)(country))
      return;
    let geographyRules = dependentRules.filter(rule => this.oracleAddressOwners.get(rule) === addressOwner
        && ["region2", "postalCode", "city", "region1"].includes(rule.$input.getAttribute("name") ?? "")),
      geographyRulesByName = new Map,
      geographyAnswers = {};
    for (let geographyRule of geographyRules) {
      let inputName = geographyRule.$input.getAttribute("name");
      geographyRulesByName.set(inputName, geographyRule);
      try {
        geographyAnswers[inputName] = (0, _answer.findValueInRecord)(geographyRule.label, answerRecord)
      } catch {}
    }
    let profileSources = [this.latestAutofillInfo?.location, this.answer?.profile_data, this.answer?.profileData],
      addressFacts = (0, _usAddressGeography.inspectOracleUsAddressFacts)(
        country,
        geographyAnswers,
        profileSources,
        true
      );
    if (isOracleComboboxDebugEnabled()) {
      let perSourceFacts = profileSources.map(profileSource => (0, _usAddressGeography.inspectOracleUsAddressFacts)(country, {}, [profileSource], true)),
        combinedProfileFacts = (0, _usAddressGeography.inspectOracleUsAddressFacts)(country, {}, profileSources, true);
      logOracleFlow("search-address:facts", {
        fields: Object.fromEntries(["country", "state", "county", "city", "postCode"].map(factKey => [
          factKey,
          {
            profileSources: perSourceFacts.map(sourceFacts => !!sourceFacts[factKey]),
            profileAgrees: !!combinedProfileFacts[factKey],
            resolved: !!addressFacts[factKey]
          }
        ]))
      })
    }
    this.oracleSearchAddressFacts.set(addressOwner, addressFacts);
    let ownerDocument = addressOwner.ownerDocument,
      pageUrl = ownerDocument.URL,
      streetValue = this.getRuleCurrentInputValue(addressLine1Rule),
      isManuallyEdited = false,
      handleUserInteraction = event => {
        event.isTrusted
          && (addressOwner.contains(event.target) || addressOwner.contains(ownerDocument.activeElement))
          && (isManuallyEdited = true)
      },
      getWriteGuardState = () => ({
        manuallyEdited: isManuallyEdited,
        ownerConnected: addressOwner.isConnected,
        currentPage: ownerDocument.URL === pageUrl,
        cancelled: this.fillCancel.signal?.aborted === true,
        streetUnchanged: !!streetValue && this.getRuleCurrentInputValue(addressLine1Rule) === streetValue
      }),
      canWrite = () => {
        let guardState = getWriteGuardState();
        return !guardState.manuallyEdited
          && guardState.ownerConnected
          && guardState.currentPage
          && !guardState.cancelled
          && guardState.streetUnchanged
      };
    for (let eventType of ["pointerdown", "keydown", "input", "change"])
      ownerDocument.addEventListener(eventType, handleUserInteraction, true);
    try {
      await this.waitForOracleAddressDependentAutofill(geographyRules),
        await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs);
      let getNativeGeographyInput = rule => {
          let input = this.getRuleInputElement(rule);
          return input && (0, _usAddressGeography.isOracleNativeGeographyInput)(input, addressOwner) ? input : null
        },
        isGeographyRuleCommitted = async rule => {
          let nativeInput = getNativeGeographyInput(rule),
            currentValue = this.getRuleCurrentInputValue(rule);
          return !!nativeInput
            && (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
              nativeInput.name,
              currentValue,
              addressFacts
            )
            && await (0, _fieldProgress.readOracleSelectCommit)(nativeInput) === true
            && getNativeGeographyInput(rule) === nativeInput
            && this.getRuleCurrentInputValue(rule) === currentValue
        },
        stateRule = geographyRulesByName.get("region2"),
        countyRule = geographyRulesByName.get("region1"),
        postalRule = geographyRulesByName.get("postalCode"),
        isStateReady = async() => {
          if (!stateRule || !canWrite()) return logOracleFlow(
            "search-address:state-preflight",
            { hasStateRule: !!stateRule, ...getWriteGuardState() }
          ),
            false;
          let stateInput = getNativeGeographyInput(stateRule),
            stateSearchContext = stateInput && (0, _usAddressGeography.getOracleUsStateSearchContext)(stateInput, addressFacts.state),
            stateMatches = stateSearchContext?.matchesCurrentValue() === true,
            countryCommitted = stateMatches && await (0, _fieldProgress.readOracleSelectCommit)(stateSearchContext.country) === true,
            stateCommitted = countryCommitted && await isGeographyRuleCommitted(stateRule),
            isReady = !!stateCommitted
              && !!stateSearchContext
              && stateSearchContext.current()
              && stateSearchContext.matchesCurrentValue()
              && canWrite();
          return logOracleFlow("search-address:state-preflight", {
            nativeState: !!stateInput,
            context: !!stateSearchContext,
            stateMatches: stateMatches,
            countryCommitted: countryCommitted,
            stateCommitted: stateCommitted,
            ready: isReady,
            ...getWriteGuardState()
          }),
            isReady
        },
        writeGeographyRule = async(targetRule, value, writeGuard = canWrite) => {
          (0, _cancellation.checkpoint)();
          let nativeInput = getNativeGeographyInput(targetRule),
            shouldWrite = !!nativeInput && writeGuard();
          if (logOracleFlow("search-address:write", {
            county: targetRule === countyRule,
            postal: targetRule === postalRule,
            hasNativeInput: !!nativeInput,
            invoked: shouldWrite,
            ...getWriteGuardState()
          }),
            !shouldWrite)
            return;
          let addressRecord = (0, _usAddressGeography.withOracleRegularAddressLocation)({ ...answerRecord, [targetRule.label]: value }, {
            ...addressFacts,
            requireExactCounty: true,
            requireCompositePostal: true,
            canWrite: writeGuard
          });
          await this.fillOracleAddressDependentRules(
            [targetRule],
            true,
            operationConfig,
            false,
            new Map([[addressOwner, addressRecord]])
          ),
            await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs)
        };
      if (logOracleFlow("search-address:controls", {
        ruleCount: geographyRules.length,
        uniqueNames: geographyRulesByName.size,
        nativeState: !!stateRule && !!getNativeGeographyInput(stateRule),
        nativeCounty: !!countyRule && !!getNativeGeographyInput(countyRule),
        nativePostal: !!postalRule && !!getNativeGeographyInput(postalRule),
        nativeCity: geographyRules.some(rule => "city" === rule.$input.getAttribute("name") && !!getNativeGeographyInput(rule)),
        alreadyAttempted: this.oracleSearchAddressCorrections.has(addressOwner),
        ...getWriteGuardState()
      }),
        addressFacts.country
          && addressFacts.state
          && addressFacts.city
          && addressFacts.county
          && addressFacts.postCode
          && 4 === geographyRulesByName.size
          && 4 === geographyRules.length
          && geographyRules.every(getNativeGeographyInput)
          && countyRule
          && postalRule
          && !this.oracleSearchAddressCorrections.has(addressOwner)) {
        let cityRule = geographyRulesByName.get("city"),
          [countyMatches, postalMatches, cityMatches] = await Promise.all([countyRule, postalRule, cityRule].map(isGeographyRuleCommitted));
        if (logOracleFlow("search-address:initial-proof", {
          countyMatches: countyMatches,
          postalMatches: postalMatches,
          cityMatches: cityMatches
        }),
          (!countyMatches || !postalMatches || !cityMatches) && await isStateReady()) {
          this.oracleSearchAddressCorrections.add(addressOwner),
            countyMatches || await writeGeographyRule(countyRule, addressFacts.county);
          let canWritePostal = () => canWrite()
              && !!getNativeGeographyInput(countyRule)
              && (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
                "region1",
                this.getRuleCurrentInputValue(countyRule),
                addressFacts
              ),
            countyCommitted = await isGeographyRuleCommitted(countyRule);
          logOracleFlow(
            "search-address:county-proof",
            { countyCommitted: countyCommitted, ...getWriteGuardState() }
          ),
            countyCommitted
              && await isStateReady()
              && await writeGeographyRule(postalRule, addressFacts.postCode, canWritePostal)
        }
      }
      let finalResults = await Promise.all(geographyRules.map(isGeographyRuleCommitted));
      for (let[index, rule]of (logOracleFlow("search-address:final-proof", {
        state: true === finalResults[geographyRules.indexOf(stateRule)],
        city: true === finalResults[geographyRules.indexOf(geographyRulesByName.get("city"))],
        county: true === finalResults[geographyRules.indexOf(countyRule)],
        postal: true === finalResults[geographyRules.indexOf(postalRule)]
      }),
        (0, _cancellation.checkpoint)(),
        geographyRules.entries()))
        finalResults[index] && addressOwner.isConnected && ownerDocument.URL === pageUrl
          ? this.progressTracker.updateFilledProgress(rule.label)
          : this.progressTracker.updateMissedProgress(rule.label);
      return geographyRules
    } finally {
      for (let eventType of ["pointerdown", "keydown", "input", "change"])
        ownerDocument.removeEventListener(eventType, handleUserInteraction, true)
    }
  }
  async resolveOracleAddressDependentRules(dependentRules, operationConfig = this.operationConfig, addressLine1Rule, answerRecord = this.answer.regular) {
    if (0 === dependentRules.length) return;
    let reconciledRules = addressLine1Rule
      && await this.reconcileOracleSearchableUsAddress(
        addressLine1Rule,
        dependentRules,
        answerRecord,
        operationConfig
      );
    reconciledRules && (dependentRules = dependentRules.filter(rule => !reconciledRules.includes(rule)));
    let fillableRules = dependentRules.filter(rule => !(0, _answer2.shouldSkipOracleAddressDependentFill)(rule)),
      describeValues = () => dependentRules.map(rule => ({
        label: rule.label,
        valueLength: this.getRuleCurrentInputValue(rule).length
      }));
    logOracleFlow("deps:start", { values: describeValues() }),
      await this.waitForOracleAddressDependentAutofill(fillableRules),
      logOracleFlow("deps:wait-done", { values: describeValues() }),
      await this.clearSkippedOracleAddressDependentRules(dependentRules);
    let postalRules = fillableRules.filter(_answer2.isOraclePostalCodeDependentRule),
      unfilledPostalRules = await this.getUnfilledOracleAddressDependentRules(postalRules),
      filledLabels = new Set;
    if (unfilledPostalRules.length > 0) {
      for (let rule of (logOracleFlow(
        "deps:postal-first",
        { labels: unfilledPostalRules.map(postalRule => postalRule.label) }
      ),
        await this.fillOracleAddressDependentRules(unfilledPostalRules, true, operationConfig),
        unfilledPostalRules))
        filledLabels.add(rule.label);
      await this.waitForOracleAddressDependentAutofill(fillableRules),
        logOracleFlow("deps:postal-wait-done", { values: describeValues() })
    }
    let unfilledCityRules = (await this.getUnfilledOracleAddressDependentRules(fillableRules)).filter(_answer2.isOracleCityDependentRule);
    if (unfilledCityRules.length > 0) {
      for (let rule of (logOracleFlow("deps:city-second", { labels: unfilledCityRules.map(cityRule => cityRule.label) }),
        await this.fillOracleAddressDependentRules(unfilledCityRules, true, operationConfig),
        unfilledCityRules))
        filledLabels.add(rule.label);
      await this.waitForOracleAddressDependentAutofill(fillableRules),
        logOracleFlow("deps:city-wait-done", { values: describeValues() })
    }
    let remainingRules = (await this.getUnfilledOracleAddressDependentRules(fillableRules)).filter(rule => !filledLabels.has(rule.label));
    logOracleFlow("deps:unfilled", { labels: remainingRules.map(rule => rule.label) }),
      remainingRules.length > 0 && await this.fillOracleAddressDependentRules(remainingRules, true, operationConfig),
      await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs);
    let postalRetryRules = (await this.getUnfilledOracleAddressDependentRules(postalRules)).filter(rule => this.hasOracleRegularAnswer(rule));
    postalRetryRules.length > 0
      && (logOracleFlow("deps:postal-final", { labels: postalRetryRules.map(rule => rule.label) }),
        await this.fillOracleAddressDependentRules(postalRetryRules, false, operationConfig),
        logOracleFlow("deps:postal-final-done", { values: describeValues() })),
      await this.reconcileOracleDependentProgress(fillableRules),
      logOracleFlow("deps:done", {
        fallback: remainingRules.length > 0,
        postalRefilled: postalRetryRules.length > 0
      })
  }
  getOracleSkillValues() {
    let answer = this.answer,
      isSkillValue = value => "string" == typeof value || Array.isArray(value),
      regularAnswers = answer?.regular ?? {},
      regularSkills = regularAnswers.Skills ?? regularAnswers.Skill ?? regularAnswers.skills ?? regularAnswers.skill;
    if (isSkillValue(regularSkills)) return regularSkills;
    let profileData = answer?.profileData ?? answer?.profile_data ?? {},
      profileSkills = profileData.Skills ?? profileData.Skill ?? profileData.skills ?? profileData.skill;
    return isSkillValue(profileSkills) ? profileSkills : answer?.skills ?? []
  }
  getOracleLanguageValues() {
    let answer = this.answer,
      regularAnswers = answer?.regular ?? {},
      regularLanguages = regularAnswers.Languages ?? regularAnswers.Language ?? regularAnswers.languages ?? regularAnswers.language;
    if (null != regularLanguages) return regularLanguages;
    let profileData = answer?.profileData ?? answer?.profile_data ?? {},
      profileLanguages = profileData.Languages ?? profileData.Language ?? profileData.languages ?? profileData.language;
    if (null != profileLanguages) return profileLanguages;
    let skillList = Array.isArray(profileData.skillList) ? profileData.skillList : [],
      languageSkills = skillList.flatMap(skillGroup => {
        let category = "string" == typeof skillGroup?.category ? skillGroup.category.toLowerCase() : "";
        return category.includes("language") && Array.isArray(skillGroup?.skills) ? skillGroup.skills : []
      });
    if (languageSkills.length > 0) return languageSkills;
    let profileSkills = profileData.skills;
    return profileSkills && "object" == typeof profileSkills && !Array.isArray(profileSkills)
      ? profileSkills.Language ?? profileSkills.Languages ?? profileSkills.language ?? profileSkills.languages ?? []
      : []
  }
  async getRulesAndAnswer(fromAgent) {
    if (logOracleFlow("rules:start", { fromAgent: fromAgent }),
      (0, _url.isOracleQuickApplySectionPath)(window.location.pathname)) {
      let readyState = await (0, _pageReady.waitForOracleQuickApplyReady)();
      if ("changed" === readyState) throw new _cancellation.CancelledError;
      if ("timeout" === readyState)
        return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS
    }
    await (0, _emptyInlineTimeline.recoverOracleEmptyInlineTimeline)(),
      await (0, _confirmedDiscipline.repairOracleConfirmedDisciplines)(),
      await this.prefillCountryBeforeRules(),
      logOracleFlow("rules:country-prefill-done", {
        hasCountry: !!this.currentRunCountry,
        committed: this.currentRunCountryCommitted
      });
    let rules = this.prepareCoverLetterRules(await (0, _rules.getRules)(this.currentRunRuleReadContext));
    await (0, _emptyInlineTimeline.recoverOracleEmptyInlineTimeline)(),
      (0, _fieldProgress.captureOracleTextProgressScopes)(rules),
      this.captureOracleAddressOwners(rules);
    let isEmailGate = this.isOracleEmailGatePage(),
      isVerificationStep = this.isOracleVerificationStep(),
      hasApplySurface = !!document.querySelector("apply-flow-block, quick-apply-flow-block");
    if (logOracleFlow("rules:extracted", {
      ruleCount: rules.length,
      isEmailGate: isEmailGate,
      isVerificationStep: isVerificationStep,
      hasApplySurface: hasApplySurface,
      addressRules: rules.filter(_addressOperation.isOracleAddressLine1Rule)
        .map(_addressOperation.describeOracleAddressLine1Rule)
    }),
      0 === rules.length)
      return (0, _url.isOracleQuickApplySectionPath)(window.location.pathname)
        && (0, _pageReady.isOracleQuickApplyPassivePage)()
        ? (this.answer = { education: [], workExperience: [], skills: [], regular: {} },
          rules)
        : (logOracleFlow("rules:empty-local-failure", {
          ruleCount: rules.length,
          isEmailGate: isEmailGate,
          isVerificationStep: isVerificationStep,
          hasApplySurface: hasApplySurface
        }),
          (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS);
    let updateRequiredStatus = () => {
      let resumeAttachment = (0, _operations.getOracleResumeAttachmentProgress)();
      if (this.progressTracker.setFieldsRequiredStatus(resumeAttachment ? [...rules, resumeAttachment.field] : rules),
        resumeAttachment) {
        let updateProgress = resumeAttachment.filled ? this.progressTracker.updateFilledProgress : this.progressTracker.updateMissedProgress;
        updateProgress(resumeAttachment.field.label)
      }
    };
    updateRequiredStatus();
    let wasCountryCommitted = this.currentRunCountryCommitted,
      countryFilled = await this.fillCountryRulesAndUpdateProgress(rules.filter(_answer2.isOracleProfileCountryRule));
    countryFilled
      && !wasCountryCommitted
      && (await this.waitForOracleAddressFields(),
        rules = this.prepareCoverLetterRules(await (0, _rules.getRules)(this.currentRunRuleReadContext)),
        (0, _fieldProgress.captureOracleTextProgressScopes)(rules),
        this.captureOracleAddressOwners(rules),
        updateRequiredStatus()),
      logOracleFlow("rules:country-fill-done");
    let answerRules = (0, _answer2.excludeOracleProfileCountryRules)(rules);
    return 0 === answerRules.length
      ? (logOracleFlow("rules:local-only-country", {
        ruleCount: rules.length,
        countryRuleCount: rules.length,
        countryCommitted: this.currentRunCountryCommitted
      }),
        this.answer = { education: [], workExperience: [], skills: [], regular: {} })
      : (this.answer = await this.requestFormAnswers(answerRules, fromAgent),
        logOracleFlow(
          "rules:answer-ready",
          { regularCount: Object.keys(this.answer.regular ?? {}).length }
        )),
      rules
  }
  async fillCountryRulesAndUpdateProgress(countryRules) {
    if (0 === countryRules.length) return false;
    let results = [];
    for (let countryRule of countryRules)
      results.push(await (0, _operations.fillCountry)(this.currentRunCountry, countryRule.$input));
    let firstLabel = countryRules[0].label;
    return this.currentRunCountryCommitted = results.every(Boolean),
      this.currentRunCountryCommitted
        ? this.progressTracker.updateFilledProgress(firstLabel)
        : this.progressTracker.updateMissedProgress(firstLabel),
      this.currentRunCountryCommitted
  }
  async prepareOracleLinkRules(rules, allRules = rules) {
    let linkRules = rules.filter(_answer2.isOracleLinkRule);
    if (0 === linkRules.length) return rules;
    let linkAnswers = (0, _answer2.applyOracleProfileLinkAnswers)(this.answer, this.latestAutofillInfo);
    if (0 === linkAnswers.length
      || (await (0, _operations.ensureOracleLinkRows)(linkAnswers.length),
        linkAnswers.length <= linkRules.length)) return rules;
    let freshRules = await (0, _rules.getRules)(this.currentRunRuleReadContext),
      linkRuleKeys = new Set(linkRules.map(_baseFiller.getComboQuestionRuleKey)),
      knownRuleKeys = new Set(allRules.map(_baseFiller.getComboQuestionRuleKey)),
      nextLinkRules = freshRules.filter(rule => (0, _answer2.isOracleLinkRule)(rule)
        && (linkRuleKeys.has((0, _baseFiller.getComboQuestionRuleKey)(rule))
          || !knownRuleKeys.has((0, _baseFiller.getComboQuestionRuleKey)(rule)))),
      linkLabels = new Set(linkRules.map(rule => rule.label));
    for (let linkRule of nextLinkRules)
      linkLabels.has(linkRule.label) || this.progressTracker.updateFieldRequiredStatus(linkRule);
    return [...rules.filter(rule => !(0, _answer2.isOracleLinkRule)(rule)), ...nextLinkRules]
  }
  async fillRegularRules(rules, allRules = rules, operationConfig = this.operationConfig, isIndependentFill = false) {
    isIndependentFill
      && rules.some(_answer2.isOracleLinkRule)
      && (0, _answer2.applyOracleProfileLinkAnswers)(this.answer, this.latestAutofillInfo);
    let preparedRules = isIndependentFill ? rules : await this.prepareOracleLinkRules(rules, allRules),
      regularRules = (0, _answer2.excludeOracleProfileCountryRules)((0, _answer2.orderOracleRegularRules)(preparedRules))
        .filter(rule => !(0, _rules.isOracleSkillsRule)(rule) && !(0, _rules.isOracleLanguagesRule)(rule)),
      isAddressRule = rule => (0, _addressOperation.isOracleAddressLine1Rule)(rule) || (0, _answer2.isOracleAddressDependentRule)(rule),
      addressRules = isIndependentFill ? [] : regularRules.filter(isAddressRule);
    isIndependentFill || this.captureOracleAddressOwners([...addressRules, ...allRules.filter(isAddressRule)]);
    let resolveLiveRule = rule => {
        let input = this.getRuleInputElement(rule);
        if (!input || input.disabled || input.hasAttribute?.("readonly") || input.closest?.('[aria-disabled="true"], [inert]'))
          return null;
        let liveRule = { ...rule, $input: input };
        return (0, _addressOperation.isOracleAddressLine1SearchRule)(liveRule)
          ? liveRule.type = _enums.FIELD_TYPE.SELECT
          : (0, _addressOperation.isOracleAddressLine1PlainInputRule)(liveRule) && (liveRule.type = _enums.FIELD_TYPE.TEXT),
          liveRule
      },
      addressLine1Rules = addressRules.filter(_addressOperation.isOracleAddressLine1Rule),
      dependentRules = addressRules.filter(_answer2.isOracleAddressDependentRule),
      searchLine1Rules = addressLine1Rules.filter(line1Rule => {
        let liveRule = resolveLiveRule(line1Rule);
        return liveRule && (0, _addressOperation.isOracleAddressLine1SearchRule)(liveRule)
      }),
      searchLine1Rule = 1 === searchLine1Rules.length ? searchLine1Rules[0] : undefined,
      searchAddressOwner = searchLine1Rule && this.oracleAddressOwners.get(searchLine1Rule),
      searchDependentRules = searchLine1Rule
        ? dependentRules.filter(dependentRule => searchAddressOwner
          ? this.oracleAddressOwners.get(dependentRule) === searchAddressOwner
          : !searchLine1Rule.$input?.tagName && !dependentRule.$input?.tagName)
        : [],
      fillableSearchDependents = searchDependentRules.filter(dependentRule => !(0, _answer2.shouldSkipOracleAddressDependentFill)(dependentRule)),
      isSearchAddressPrefilled = !!searchLine1Rule
        && fillableSearchDependents.length > 0
        && 0 === (await this.getUnfilledOracleAddressDependentRules([searchLine1Rule, ...fillableSearchDependents])).length,
      liveSearchLine1Rule = searchLine1Rule && !isSearchAddressPrefilled ? resolveLiveRule(searchLine1Rule) : null,
      regularAnswers = this.answer.regular,
      line1RecordPromise = liveSearchLine1Rule
        ? this.resolveAddressLine1Record(
          [liveSearchLine1Rule],
          regularAnswers,
          searchDependentRules,
          searchLine1Rule
        )
        : Promise.resolve(regularAnswers),
      immediateRules = isIndependentFill ? regularRules : regularRules.filter(rule => !isAddressRule(rule));
    for (let operation of (logOracleFlow("regular:immediate", { labels: immediateRules.map(rule => rule.label) }),
      (0, _answer.getRegularOperations)(immediateRules, this.answer.regular, operationConfig)))
      this.taskQueue.add(operation);
    await this.taskQueue.run(),
      logOracleFlow("regular:immediate-done");
    let phoneRetryRules = immediateRules.filter(rule => {
      let answerValue;
      let input = isIndependentFill ? rule.$input : this.getRuleInputElement(rule) ?? rule.$input;
      if (rule.type !== _enums.FIELD_TYPE.TEXT || input?.type !== "tel") return false;
      try {
        answerValue = (0, _answer.findValueInRecord)(rule.label, this.answer.regular)
      } catch {
        return false
      }
      let expectedDigits = String(Array.isArray(answerValue) ? answerValue[0] : answerValue).replace(/\D/g, "");
      return expectedDigits.length > 0
        && (String(input.value ?? "").replace(/\D/g, "") !== expectedDigits
          || "true" === input.getAttribute("aria-invalid")
          || input.checkValidity?.() === false)
    });
    if (phoneRetryRules.length > 0
      && await this.fillOracleAddressDependentRules(
        [
          ...phoneRetryRules,
          ...immediateRules.filter(rule => (0, _answer2.isOraclePhoneCountryCodeField)(rule.label))
        ],
        true,
        operationConfig,
        isIndependentFill
      ),
      isIndependentFill)
      return preparedRules;
    let line1Record = await line1RecordPromise;
    (0, _cancellation.checkpoint)();
    let line1Committed = false;
    for (let line1Rule of addressLine1Rules) {
      if (line1Rule === searchLine1Rule && isSearchAddressPrefilled) {
        this.progressTracker.updateFilledProgress(line1Rule.label);
        continue
      }
      let liveRule = resolveLiveRule(line1Rule);
      if (!liveRule) {
        this.progressTracker.updateMissedProgress(line1Rule.label);
        continue
      }
      let baseOperation = operationConfig[liveRule.type],
        isSearchLine1 = line1Rule === searchLine1Rule && (0, _addressOperation.isOracleAddressLine1SearchRule)(liveRule),
        [operation] = (0, _answer.getRegularOperations)([liveRule], isSearchLine1 ? line1Record : regularAnswers, {
          [liveRule.type]: async(operationRule, answerRecord, shouldTrackProgress) => {
            let didFill = await baseOperation?.(operationRule, answerRecord, shouldTrackProgress);
            isSearchLine1 && true === didFill && await this.getCommittedOracleAddressValue(line1Rule) && (line1Committed = true)
          }
        });
      operation && this.taskQueue.add(operation),
        await this.taskQueue.run()
    }
    if (line1Committed) await this.resolveOracleAddressDependentRules(
      searchDependentRules,
      operationConfig,
      searchLine1Rule,
      regularAnswers
    );
    else if (isSearchAddressPrefilled) {
      let searchAddressFacts = searchAddressOwner && this.oracleSearchAddressFacts.get(searchAddressOwner);
      await this.reconcileOracleDependentProgress(fillableSearchDependents.filter(rule => !searchAddressFacts || !["region2", "postalCode", "city", "region1"].includes(rule.$input.getAttribute("name") ?? "")))
    }
    let handledDependentRules = line1Committed || isSearchAddressPrefilled ? searchDependentRules : [],
      remainingDependentRules = dependentRules.filter(dependentRule => {
        let addressOwner = this.oracleAddressOwners.get(dependentRule),
          inputName = dependentRule.$input.getAttribute?.("name") ?? "";
        return !(0, _answer2.shouldSkipOracleAddressDependentFill)(dependentRule)
          && !handledDependentRules.includes(dependentRule)
          && !(addressOwner
            && this.oracleSearchAddressFacts.has(addressOwner)
            && ["region2", "postalCode", "city", "region1"].includes(inputName))
      }),
      ownedDependentRules = remainingDependentRules.filter(rule => this.oracleAddressOwners.has(rule)),
      unownedDependentRules = remainingDependentRules.filter(rule => !this.oracleAddressOwners.has(rule)),
      addressRecordsByOwner = new Map,
      committedDependentRules = new Set,
      plainAddressRules = new Set;
    if (operationConfig === this.operationConfig
      && this.currentRunCountryCommitted
      && "United States" === (0, _answer2.resolveOracleCountryValue)(this.currentRunCountry)) {
      let geographyAnswersByOwner = new Map;
      for (let rule of [...allRules, ...ownedDependentRules]) {
        let addressOwner = this.oracleAddressOwners.get(rule),
          inputName = rule.$input?.getAttribute?.("name");
        if (!addressOwner || !inputName || !["city", "region1", "region2", "postalCode"].includes(inputName)) continue;
        let geographyAnswers = geographyAnswersByOwner.get(addressOwner) ?? {};
        try {
          geographyAnswers[inputName] = (0, _answer.findValueInRecord)(rule.label, regularAnswers)
        } catch {}
        geographyAnswersByOwner.set(addressOwner, geographyAnswers)
      }
      for (let[addressOwner, geographyAnswers]of geographyAnswersByOwner) {
        let addressFacts = (0, _usAddressGeography.buildOracleUsAddressFacts)(
          this.currentRunCountry,
          geographyAnswers,
          this.latestAutofillInfo?.location,
          this.answer.profile_data,
          this.answer.profileData
        );
        addressRecordsByOwner.set(
          addressOwner,
          (0, _usAddressGeography.withOracleRegularAddressLocation)(
            regularAnswers,
            addressFacts ?? null
          )
        );
        let ownerDependentRules = ownedDependentRules.filter(rule => this.oracleAddressOwners.get(rule) === addressOwner);
        if (!addressFacts?.postCode
          || !ownerDependentRules.length
          || ![...addressLine1Rules, ...allRules].some(rule => {
            if (this.oracleAddressOwners.get(rule) !== addressOwner || !(0, _addressOperation.isOracleAddressLine1Rule)(rule)) return false;
            let input = this.getRuleInputElement(rule);
            return !!input && (0, _addressOperation.isOracleAddressLine1PlainInputRule)({ ...rule, $input: input })
          }))
          continue;
        let geographyRulesByName = new Map;
        for (let rule of [...ownerDependentRules, ...allRules]) {
          if (this.oracleAddressOwners.get(rule) !== addressOwner || rule.type !== _enums.FIELD_TYPE.SELECT) continue;
          let input = this.getRuleInputElement(rule),
            inputName = input?.getAttribute("name") ?? "";
          !(!input || geographyRulesByName.has(inputName))
            && ["region2", "postalCode", "city", "region1"].includes(inputName)
            && (0, _usAddressGeography.isOracleNativeGeographyInput)(input, addressOwner)
            && geographyRulesByName.set(inputName, rule)
        }
        if (4 === geographyRulesByName.size) {
          for (let dependentRule of ownerDependentRules)
            geographyRulesByName.has(dependentRule.$input.getAttribute("name") ?? "") && plainAddressRules.add(dependentRule);
          await this.fillOraclePlainUsAddress(
            addressOwner,
            Array.from(geographyRulesByName.values()),
            regularAnswers,
            addressFacts
          )
        }
      }
    }
    if (await this.fillOracleAddressDependentRules(
      ownedDependentRules.filter(rule => !plainAddressRules.has(rule)),
      true,
      operationConfig,
      false,
      addressRecordsByOwner,
      operationConfig === this.operationConfig ? committedDependentRules : undefined
    ),
      await this.fillOracleAddressDependentRules(unownedDependentRules, true, operationConfig),
      addressLine1Rules.length || remainingDependentRules.length) {
      await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs);
      let committedRetryRules = (await this.getUnfilledOracleAddressDependentRules([...committedDependentRules])).filter(rule => this.hasOracleRegularAnswer(rule));
      committedRetryRules.length
        && (await this.fillOracleAddressDependentRules(
          committedRetryRules,
          true,
          operationConfig,
          false,
          addressRecordsByOwner
        ),
          await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs)),
        await this.reconcileOracleDependentProgress([...addressLine1Rules, ...remainingDependentRules.filter(rule => !plainAddressRules.has(rule))])
    }
    return logOracleFlow("regular:done"), preparedRules
  }
  shouldRetryOracleLinkRule(rule, previousRule) {
    let answerValue;
    if (!previousRule || rule.type !== _enums.FIELD_TYPE.TEXT || !(0, _answer2.isOracleLinkRule)(rule)) return false;
    let input = rule.$input;
    if (!input || false === input.isConnected) return false;
    try {
      answerValue = (0, _answer.findValueInRecord)(rule.label, this.answer.regular)
    } catch {
      return false
    }
    let expectedValue = String(Array.isArray(answerValue) ? answerValue[0] ?? "" : answerValue ?? "").trim();
    return !!expectedValue
      && (input !== previousRule.$input
        || String(input.value ?? "").trim() !== expectedValue
        || "true" === input.getAttribute("aria-invalid")
        || input.validity?.valid === false
        || input.checkValidity?.() === false)
  }
  async runComboQuestionAutofillIfNeeded(rules, fromAgent) {
    if (!this.hasComboQuestions) return rules;
    let currentRules = [...rules], countryAttempted = false;
    for (let round = 1; round <= this.comboQuestionMaxRounds; round++) {
      await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs);
      let latestRules = await (0, _rules.getRules)(this.currentRunRuleReadContext),
        newComboRules = this.prepareCoverLetterRules((0, _baseFiller.getNewComboQuestionRules)(currentRules, latestRules)),
        previousRulesByKey = new Map(currentRules.map(rule => [(0, _baseFiller.getComboQuestionRuleKey)(rule), rule])),
        changedOptionRules = latestRules.filter(latestRule => {
          let previousRule = previousRulesByKey.get((0, _baseFiller.getComboQuestionRuleKey)(latestRule));
          if (!previousRule || (0, _answer2.isOracleProfileCountryRule)(latestRule) || !latestRule.options?.length) return false;
          let toOptionSet = options => new Set(options.map(option => String(option).trim().replace(/\s+/g, " "))),
            previousOptions = toOptionSet(previousRule.options || []),
            currentOptions = toOptionSet(latestRule.options);
          return previousOptions.size !== currentOptions.size || [...currentOptions].some(option => !previousOptions.has(option))
        }),
        changedRulesByKey = new Map(changedOptionRules.map(rule => [(0, _baseFiller.getComboQuestionRuleKey)(rule), rule]));
      for (let rule of (currentRules = currentRules.map(rule => changedRulesByKey.get((0, _baseFiller.getComboQuestionRuleKey)(rule)) || rule),
        changedOptionRules))
        this.progressTracker.updateFieldRequiredStatus(rule);
      let filledLabels = new Set(this.progressTracker.fieldStatus.filledFields.map(_fieldLabel.normalizeFieldLabel)),
        linkRetryRules = latestRules.filter(rule => this.shouldRetryOracleLinkRule(
          rule,
          previousRulesByKey.get((0, _baseFiller.getComboQuestionRuleKey)(rule))
        )),
        pendingRules = [
          ...newComboRules,
          ...changedOptionRules.filter(rule => !filledLabels.has((0, _fieldLabel.normalizeFieldLabel)(rule.label))),
          ...linkRetryRules
        ],
        newCountryRules = newComboRules.filter(_answer2.isOracleProfileCountryRule),
        countryRules = newCountryRules.length > 0
          ? newCountryRules
          : this.currentRunCountryCommitted || countryAttempted ? [] : latestRules.filter(_answer2.isOracleProfileCountryRule);
      if (0 === pendingRules.length && 0 === countryRules.length) return currentRules;
      for (let rule of (countryRules.length > 0 && (countryAttempted = true), countryRules))
        this.progressTracker.updateFieldRequiredStatus(rule);
      let countryCommitted = await this.fillCountryRulesAndUpdateProgress(countryRules);
      countryCommitted && (currentRules = currentRules.filter(rule => !this.isCountryDependentAddressRule(rule))),
        currentRules.push(...newCountryRules);
      let rulesToFill = (0, _answer2.excludeOracleProfileCountryRules)(pendingRules)
        .filter(rule => !countryCommitted || !this.isCountryDependentAddressRule(rule));
      for (let rule of rulesToFill) this.progressTracker.updateFieldRequiredStatus(rule);
      if (rulesToFill.length > 0) {
        let comboAnswer = await this.requestFormAnswers(rulesToFill, fromAgent, { updateTimeTrace: false });
        this.answer = (0, _baseFiller.mergeComboQuestionAnswer)(this.answer, comboAnswer, rulesToFill)
      }
      let updatedRules = await this.fillRegularRules(rulesToFill, currentRules),
        updatedRuleKeys = new Set(updatedRules.map(_baseFiller.getComboQuestionRuleKey));
      currentRules = [
        ...currentRules.filter(rule => !updatedRuleKeys.has((0, _baseFiller.getComboQuestionRuleKey)(rule))),
        ...updatedRules
      ],
        countryCommitted && await this.waitForOracleAddressFields()
    }
    return logOracleFlow("combo:round-limit", { maxRounds: this.comboQuestionMaxRounds }),
      currentRules
  }
  finishOracleAlreadyApplied() {
    return this.taskQueue.clear(),
      this.progressTracker.clear(),
      (0, _cancellation.updateCurrentField)(null),
      this.progressTracker.generateFinalProgress()
  }
  async handleOracleEmailGate(fromAgent) {
    this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear();
    try {
      if ((0, _applicationState.isOracleAlreadyAppliedPage)()) return this.finishOracleAlreadyApplied();
      if (this.isOraclePinPage()) return this.progressTracker.generateFinalProgress();
      if (!await (0, _operations.waitForOracleEmailGateReady)()
        || !(0, _pageReady.isOracleQuickApplyStartPath)(window.location.pathname)
          && !await (0, _formReadiness.waitForOracleEmailFormReady)()) {
        if ((0, _applicationState.isOracleAlreadyAppliedPage)()) return this.finishOracleAlreadyApplied();
        return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS
      }
      let rules = await this.getRulesAndAnswer(fromAgent);
      if ("string" == typeof rules) return rules;
      let operations = [
        ...(0, _answer.getRegularOperations)(
          (0, _answer2.orderOracleRegularRules)((0, _answer2.excludeOracleProfileCountryRules)(rules))
            .filter(rule => !(0, _answer2.shouldSkipOracleAddressDependentFill)(rule)
              && !(0, _rules.isOracleSkillsRule)(rule)
              && !(0, _rules.isOracleLanguagesRule)(rule)),
          this.answer.regular,
          this.operationConfig
        )
      ];
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      let proceeded = await (0, _operations.proceedOracleEmailGateStep)(this.answer.regular);
      if (!proceeded) return this.progressTracker.generateFinalProgress();
      let reachedNextStep = await (0, _observer.waitForCondition)(
        () => this.isOracleApplyFlowPage()
            && !this.isOracleEmailGatePage()
            && !!document.querySelector("apply-flow-block, quick-apply-flow-block")
          || this.isOracleVerificationStep()
          || (0, _applicationState.isOracleAlreadyAppliedPage)(),
        { timeout: 2e4, interval: 200, observeTarget: document.body }
      );
      if ((0, _applicationState.isOracleAlreadyAppliedPage)()) return this.finishOracleAlreadyApplied();
      if (!reachedNextStep)
        return console.warn("[oraclecloud] email-gate: no apply form or verification step detected after next"),
          this.progressTracker.generateFinalProgress();
      if (this.isOracleVerificationStep()
        || (0, _emailContinuation.requestOracleEmailContinuation)(document, window.location.href))
        return this.progressTracker.generateFinalProgress();
      return this.fillForm(fromAgent)
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      return console.error("Unknown error occurred:", error),
        this.progressTracker.generateFinalProgress()
    }
  }
  async doFillForm(fromAgent = false) {
    this.oraclePlainAddressFacts = new WeakMap,
      this.oracleSearchAddressFacts = new WeakMap,
      this.oracleSearchAddressCorrections = new WeakSet,
      this.oraclePlainAddressStateWrites = new WeakMap,
      this.stopOracleFieldProgress?.(),
      this.stopOracleFieldProgress = undefined;
    let phoneRecoveryResult = await (0, _phoneValidationRecovery.recoverOraclePhoneValidation)(condition => (0, _observer.waitForCondition)(
      condition,
      { timeout: 5e3, interval: 100, observeTarget: document.body }
    ));
    if ("blocked" === phoneRecoveryResult)
      return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
        _http.CUSTOM_ERROR_CODES.NO_ELEMENTS;
    let ruleReadContext = (0, _rules.createOracleRuleReadContext)();
    this.currentRunRuleReadContext = ruleReadContext;
    try {
      return await this.doFillFormWithRuleReadContext(fromAgent)
    } finally {
      this.currentRunRuleReadContext === ruleReadContext && (this.currentRunRuleReadContext = undefined)
    }
  }
  async doFillFormWithRuleReadContext(fromAgent) {
    let addressResolveRun = this.beginOracleAddressResolveRun();
    if ((0, _applicationState.isOracleAlreadyAppliedPage)())
      return addressResolveRun.finishNormalFill(false),
        this.finishOracleAlreadyApplied();
    this.resetFalconResponseAccumulator(),
      logOracleFlow("fill:entry", {
        fromAgent: fromAgent,
        isApplyFlow: this.isOracleApplyFlowPage(),
        isEmailGate: this.isOracleEmailGatePage(),
        isPinPage: this.isOraclePinPage()
      });
    let enteredApplyFlow = await (0, _operations.proceedOracleJobDetailToApply)();
    if ((0, _expiredResume.resumeOracleExpiredApplication)())
      return logOracleFlow("session:resume-native-dispatched", {}),
        addressResolveRun.finishNormalFill(false),
        this.progressTracker.generateFinalProgress();
    if ((0, _applicationState.isOracleAlreadyAppliedPage)())
      return addressResolveRun.finishNormalFill(false),
        this.finishOracleAlreadyApplied();
    if ((0, _pageReady.isOracleQuickApplyStartPath)(window.location.pathname)) {
      let quickApplyState = await (0, _pageReady.waitForOracleQuickApplyReady)();
      if ("ready" !== quickApplyState)
        return (addressResolveRun.finishNormalFill(false),
          "changed" === quickApplyState)
          ? this.progressTracker.generateFinalProgress()
          : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
            _http.CUSTOM_ERROR_CODES.NO_ELEMENTS);
      let manualEntryButton = (0, _pageReady.getOracleQuickManualEntry)();
      if (manualEntryButton) {
        let previousUrl = window.location.href;
        manualEntryButton.click();
        let navigated = await (0, _observer.waitForCondition)(
          () => window.location.href !== previousUrl
            && (!!document.querySelector("apply-flow-block, quick-apply-flow-block")
              || this.isOracleEmailGatePage()
              || this.isOracleVerificationStep()),
          { timeout: 2e4, interval: 200, observeTarget: document.body }
        );
        return (addressResolveRun.finishNormalFill(false), navigated)
          ? (0, _emailContinuation.requestOracleEmailContinuation)(document, window.location.href)
            ? this.progressTracker.generateFinalProgress()
            : this.fillForm(fromAgent)
          : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
            _http.CUSTOM_ERROR_CODES.NO_ELEMENTS)
      }
    }
    if (logOracleFlow("fill:apply-flow-check", {
      enteredApplyFlow: enteredApplyFlow,
      isEmailGate: this.isOracleEmailGatePage()
    }),
      enteredApplyFlow && this.isOracleEmailGatePage() || this.isOracleEmailGatePage())
      return addressResolveRun.finishNormalFill(false),
        this.handleOracleEmailGate(fromAgent);
    if (this.isOraclePinPage())
      return addressResolveRun.finishNormalFill(false),
        this.progressTracker.generateFinalProgress();
    if ((0, _quickResumeImport.hasOracleQuickResumeImportSlot)()) {
      addressResolveRun.finishNormalFill(false),
        this.progressTracker.clear(),
        this.taskQueue.clear(),
        this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: false }),
        (0, _cancellation.updateCurrentField)("Resume/CV");
      try {
        let uploaded = !this.disableUploadResume
          && await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          );
        uploaded || this.progressTracker.updateMissedProgress("Resume/CV")
      } catch (error) {
        if (this.progressTracker.updateMissedProgress("Resume/CV"),
          error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
          return (0, _track.sendHttpStatusMessage)(error.message),
            error.message;
        throw error
      } finally {
        (0, _cancellation.updateCurrentField)(null)
      }
      return this.progressTracker.generateFinalProgress()
    }
    if ((0, _url.isOracleQuickApplySectionPath)(window.location.pathname))
      return this.fillOracleQuickApplySection(fromAgent, addressResolveRun);
    if (!await (0, _formReadiness.waitForOracleApplyFormReady)())
      return (addressResolveRun.finishNormalFill(false),
        (0, _applicationState.isOracleAlreadyAppliedPage)())
        ? this.finishOracleAlreadyApplied()
        : ((0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
          _http.CUSTOM_ERROR_CODES.NO_ELEMENTS);
    let employmentDraft = (0, _employmentResume.getOracleEmploymentDraft)(),
      preservedProgress = (0, _recordSaveGuard.getPreservedOracleRecordProgress)();
    if (preservedProgress && !employmentDraft) return addressResolveRun.finishNormalFill(false), preservedProgress;
    this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.savedEducationSnapshots = [],
      this.savedExperienceSnapshots = [],
      this.sectionResults = {},
      this.taskQueue.clear();
    let resumeAttachmentProgress = (0, _operations.getOracleResumeAttachmentProgress)();
    resumeAttachmentProgress
      && (this.progressTracker.updateFieldRequiredStatus(resumeAttachmentProgress.field),
        resumeAttachmentProgress.filled
          ? this.progressTracker.updateFilledProgress(resumeAttachmentProgress.field.label)
          : this.progressTracker.updateMissedProgress(resumeAttachmentProgress.field.label));
    try {
      let rules = await this.getRulesAndAnswer(fromAgent);
      if ("string" == typeof rules) return rules;
      this.stopOracleFieldProgress = (0, _fieldProgress.bindOracleCommittedFieldProgress)(
        rules,
        this.progressTracker,
        this.matchesOracleAddressProgress
      );
      let stopRecordFill = async(recordType, recordIndex, sectionRule, reason, missingFields = []) => {
        this.markSectionResultRowMissed(recordType, recordIndex),
          this.progressTracker.updateMissedProgress("education" === recordType ? "Education" : "Employment"),
          this.taskQueue.clear(),
          (0, _cancellation.updateCurrentField)(null);
        let isSavedRecordUnverified = "saved-records-unverified" === reason || "school-repair-identity-unverified" === reason;
        if (isSavedRecordUnverified && !employmentDraft) {
          let committedCountryAnswers = this.currentRunCountryCommitted
              && (0, _autofillCountry.hasExplicitAutofillCountry)(this.latestAutofillInfo?.location?.country)
              ? this.answer.regular
              : undefined,
            independentRules = (0, _recordIndependentFields.getOracleIndependentRegularRules)(
                rules,
                committedCountryAnswers
              )
              .filter(rule => !rule.$input?.closest("address-form-v2"));
          if (independentRules.length)
            try {
              await this.fillRegularRules(
                independentRules,
                rules,
                (0,
                  _recordIndependentFields.createOracleIndependentRegularOperationConfig)(
                  independentRules,
                  this.operationConfig,
                  rules,
                  committedCountryAnswers,
                  (rule, record, shouldFill) => this.fillIndependentOracleStreet(rule, record, shouldFill)
                ),
                true
              )
            } catch (error) {
              if (this.taskQueue.clear(),
                error instanceof _cancellation.CancelledError) throw addressResolveRun.finishNormalFill(false), error;
              logOracleFlow(
                "regular:protected-history-fill-failed",
                { errorType: error instanceof Error ? error.name : typeof error }
              )
            }
          let regularAnswers = { ...this.answer.regular },
            addressRecoveryContext = {
              countryCommitted: this.currentRunCountryCommitted,
              country: this.currentRunCountry,
              autofillInfo: this.latestAutofillInfo,
              readAnswer: label => (0, _answer.findValueInRecord)(label, regularAnswers)
            },
            addressRules = (0, _addressRecovery.getOracleIndependentAddressRules)(rules, addressRecoveryContext);
          if (addressRules.length)
            try {
              await this.fillRegularRules(
                addressRules,
                rules,
                (0,
                  _addressRecovery.createOracleIndependentAddressOperationConfig)(
                  addressRules,
                  addressRecoveryContext,
                  this.operationConfig
                )
              )
            } catch (error) {
              if (error instanceof _cancellation.CancelledError) throw addressResolveRun.finishNormalFill(false), error;
              logOracleFlow(
                "address:recovery-failed",
                { errorType: error instanceof Error ? error.name : typeof error }
              )
            }
        }
        addressResolveRun.finishNormalFill(false),
          logOracleFlow("record:stopped", {
            type: recordType,
            recordIndex: recordIndex,
            reason: reason,
            fields: missingFields
          });
        let progressReport = await (0, _fillReporting.reportOracleFillingProgress)(
            this.stopOracleFieldProgress,
            this.progressTracker.fieldStatus,
            this.timeTrace,
            reason
          ),
          finalProgress = this.progressTracker.generateFinalProgress();
        return "cancelled" !== progressReport.verificationStatus
          && (0, _recordSaveGuard.preserveOracleRecordEditor)(sectionRule, finalProgress),
          finalProgress
      };
      if (employmentDraft
        && !(0, _employmentResume.matchesOracleEmploymentDraft)(
          employmentDraft,
          this.answer.workExperience
        ))
        return stopRecordFill("employment", 0, undefined, "active-record-unverified");
      let recruitmentSourceDetailRules = rules.filter(rule => {
        if (!(0, _answer2.isOracleRecruitmentSourceDetail)(rule)) return false;
        let answerValue = this.answer.regular?.[rule.label];
        return "string" == typeof answerValue
          ? !!answerValue.trim()
          : Array.isArray(answerValue) && answerValue.some(item => "string" == typeof item && !!item.trim())
      });
      if (1 === recruitmentSourceDetailRules.length) {
        await this.fillRegularRules(recruitmentSourceDetailRules, rules);
        let sourceDetailRule = recruitmentSourceDetailRules[0],
          sourceDetailAnswer = this.answer.regular[sourceDetailRule.label],
          settled = await (0, _sourceSelect.settleOracleRecruitmentSourceDetail)(
            sourceDetailRule,
            Array.isArray(sourceDetailAnswer) ? sourceDetailAnswer[0] : sourceDetailAnswer
          );
        settled
          ? this.progressTracker.updateFilledProgress(sourceDetailRule.label)
          : this.progressTracker.updateMissedProgress(sourceDetailRule.label)
      }
      let savedEducationByIndex = new Map,
        emptyEducationDraftClasses = null;
      if ((0, _recordSaveGuard.hasOracleSavedTimelineRecords)("education")) {
        let savedEducation;
        try {
          savedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" })
        } catch {}
        if (savedEducation?.rows?.some(row => row.institutionOnlyCardId && (!row.fields.Major || !row.fields["Education Institution"]))) {
          let educationRecords = this.answer.education.map((record, index) => ({
              ...record,
              ...(0, _educationRawValues.getOracleEducationRawValues)(
                record,
                this.latestAutofillInfo?.education?.[index]
              )
            })),
            institutionMatch = (0, _educationResume.matchOraclePartialInstitution)(educationRecords, savedEducation);
          if (!institutionMatch) return stopRecordFill("education", 0, undefined, "institution-repair-identity-unverified");
          let matchingCards = Array.from(document.querySelectorAll(`article.apply-flow-profile-item-tile[id="${institutionMatch.cardId}"]`))
            .filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (1 !== matchingCards.length || !await (0, _operations.openOracleTimelineEducationCard)(matchingCards[0]))
            return stopRecordFill(
              "education",
              institutionMatch.index,
              undefined,
              "institution-repair-edit-unavailable"
            );
          let educationRule = await (0, _rules.getOracleExistingEducationRules)();
          if (!educationRule) return stopRecordFill(
            "education",
            institutionMatch.index,
            educationRule,
            "institution-repair-rules-unavailable"
          );
          let snapshotBefore = (0, _rules.getSectionRowSnapshot)(educationRule),
            savedFields = savedEducation.rows.find(row => row.institutionOnlyCardId === institutionMatch.cardId).fields,
            changedLabels = new Set;
          for (let[label, value]of [["Education Institution", institutionMatch.school], ["Major", institutionMatch.major]]) {
            if (savedFields[label]) continue;
            let fieldRules = educationRule.children?.filter(child => child.label === label);
            if (fieldRules?.length !== 1 || snapshotBefore[label]?.trim())
              return stopRecordFill(
                "education",
                institutionMatch.index,
                educationRule,
                "institution-repair-field-unverified"
              );
            let fieldRule = fieldRules[0],
              selected = fieldRule.type === _enums.FIELD_TYPE.LISTBOX
                ? await (0, _operations.fillListboxField)(fieldRule.$input, [value])
                : fieldRule.type === _enums.FIELD_TYPE.SELECT
                  && await (0, _operations.fillSelectField)(
                    fieldRule.$input,
                    value,
                    label,
                    { rawSchool: institutionMatch.school, rawMajor: institutionMatch.major }
                  );
            if (!selected) return stopRecordFill(
              "education",
              institutionMatch.index,
              educationRule,
              "institution-repair-selection-unconfirmed"
            );
            changedLabels.add(label);
            let snapshotAfter = (0, _rules.getSectionRowSnapshot)(educationRule);
            if (Object.keys(snapshotBefore)
              .some(key => !changedLabels.has(key) && snapshotBefore[key] !== snapshotAfter[key]))
              return stopRecordFill(
                "education",
                institutionMatch.index,
                educationRule,
                "institution-repair-other-fields-changed"
              )
          }
          if (!await (0, _operations.saveEducation)())
            return stopRecordFill(
              "education",
              institutionMatch.index,
              educationRule,
              "institution-repair-save-unconfirmed"
            );
          if (savedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" }),
            !savedEducation?.ready
              || savedEducation.rows.length !== educationRecords.length
              || !(0, _educationResume.planOracleEducationResume)(educationRecords, savedEducation).ready)
            return stopRecordFill(
              "education",
              institutionMatch.index,
              educationRule,
              "institution-repair-readback-unconfirmed"
            )
        }
        if (savedEducation?.repairMajor) {
          let educationRecords = this.answer.education.map((record, index) => ({
              ...record,
              ...(0, _educationRawValues.getOracleEducationRawValues)(
                record,
                this.latestAutofillInfo?.education?.[index]
              )
            })),
            majorMatch = (0, _educationResume.matchOracleMissingMajor)(educationRecords, savedEducation);
          if (!majorMatch) return stopRecordFill("education", 0, undefined, "major-repair-identity-unverified");
          let matchingCards = Array.from(document.querySelectorAll(`article.apply-flow-profile-item-tile[id="${majorMatch.cardId}"]`))
            .filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (1 !== matchingCards.length || !await (0, _operations.openOracleTimelineEducationCard)(matchingCards[0]))
            return stopRecordFill("education", majorMatch.index, undefined, "major-repair-edit-unavailable");
          let educationRule = await (0, _rules.getOracleExistingEducationRules)(),
            majorRules = educationRule?.children?.filter(child => "Major" === child.label);
          if (!educationRule || majorRules?.length !== 1) return stopRecordFill(
            "education",
            majorMatch.index,
            educationRule,
            "major-repair-rules-unavailable"
          );
          let snapshotBefore = (0, _rules.getSectionRowSnapshot)(educationRule);
          if (!await (0, _operations.fillSelectField)(majorRules[0].$input, majorMatch.major, "Major", {
            ...(0, _educationRawValues.getOracleEducationRawValues)(
              educationRecords[majorMatch.index],
              this.latestAutofillInfo?.education?.[majorMatch.index]
            ),
            rawMajor: majorMatch.major
          }))
            return stopRecordFill(
              "education",
              majorMatch.index,
              educationRule,
              "major-repair-selection-unconfirmed"
            );
          let snapshotAfter = (0, _rules.getSectionRowSnapshot)(educationRule);
          if (Object.keys(snapshotBefore).some(key => "Major" !== key && snapshotBefore[key] !== snapshotAfter[key]))
            return stopRecordFill(
              "education",
              majorMatch.index,
              educationRule,
              "major-repair-other-fields-changed"
            );
          if (!await (0, _operations.saveEducation)())
            return stopRecordFill("education", majorMatch.index, educationRule, "major-repair-save-unconfirmed");
          if (savedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" }),
            !savedEducation?.ready || savedEducation.repairMajor)
            return stopRecordFill(
              "education",
              majorMatch.index,
              educationRule,
              "major-repair-readback-unconfirmed"
            )
        }
        for (let attempt = 0; savedEducation?.rows?.some(row => row.missingSchoolCardClass || row.missingSchoolFlatCardId); attempt++) {
          let educationRecords = this.answer.education.map((record, index) => ({
              ...record,
              ...(0, _educationRawValues.getOracleEducationRawValues)(
                record,
                this.latestAutofillInfo?.education?.[index]
              )
            })),
            schoolMatch = (0, _educationResume.matchOracleMissingSchool)(educationRecords, savedEducation);
          if (!schoolMatch || attempt >= educationRecords.length) return stopRecordFill("education", 0, undefined, "school-repair-identity-unverified");
          let matchingCards = Array.from(document.querySelectorAll(schoolMatch.cardId
              ? `article.apply-flow-profile-item-tile[id="${schoolMatch.cardId}"]`
              : `.${schoolMatch.cardClass}`))
            .filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (1 !== matchingCards.length || !await (0, _operations.openOracleTimelineEducationCard)(matchingCards[0]))
            return stopRecordFill("education", schoolMatch.index, undefined, "school-repair-edit-unavailable");
          let educationRule = await (0, _rules.getOracleExistingEducationRules)(),
            schoolRules = educationRule?.children?.filter(child => "School" === child.label);
          if (!educationRule || schoolRules?.length !== 1) return stopRecordFill(
            "education",
            schoolMatch.index,
            educationRule,
            "school-repair-rules-unavailable"
          );
          let snapshotBefore = (0, _rules.getSectionRowSnapshot)(educationRule);
          if (!await (0, _operations.fillSelectField)(
            schoolRules[0].$input,
            schoolMatch.school,
            "School",
            { rawSchool: schoolMatch.school }
          ))
            return stopRecordFill(
              "education",
              schoolMatch.index,
              educationRule,
              "school-repair-selection-unconfirmed"
            );
          let snapshotAfter = (0, _rules.getSectionRowSnapshot)(educationRule);
          if (Object.keys(snapshotBefore).some(key => "School" !== key && snapshotBefore[key] !== snapshotAfter[key]))
            return stopRecordFill(
              "education",
              schoolMatch.index,
              educationRule,
              "school-repair-other-fields-changed"
            );
          if (!await (0, _operations.saveEducation)())
            return stopRecordFill(
              "education",
              schoolMatch.index,
              educationRule,
              "school-repair-save-unconfirmed"
            );
          let previousSavedEducation = savedEducation;
          if (savedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" }),
            !savedEducation?.ready
              || savedEducation.rows.length !== previousSavedEducation.rows.length
              || savedEducation.rows.some(row => schoolMatch.cardId
                ? row.missingSchoolFlatCardId === schoolMatch.cardId
                : row.missingSchoolCardClass === schoolMatch.cardClass))
            return stopRecordFill(
              "education",
              schoolMatch.index,
              educationRule,
              "school-repair-readback-unconfirmed"
            )
        }
        emptyEducationDraftClasses = (0, _educationResume.getOracleEmptyEducationDraftClasses)(savedEducation);
        let degreeRepairIndex = (0, _educationResume.matchOracleDegreeRepair)(this.answer.education, savedEducation);
        if (emptyEducationDraftClasses) ;
        else if (degreeRepairIndex >= 0) {
          let matchingCards = Array.from(document.querySelectorAll(`.${savedEducation.repairDegree.cardClass}`))
            .filter(card => card.isConnected && card.checkVisibility?.() !== false);
          if (1 !== matchingCards.length) return stopRecordFill("education", degreeRepairIndex, undefined, "repair-owner-unverified");
          if (!await (0, _operations.openOracleTimelineEducationCard)(matchingCards[0]))
            return stopRecordFill("education", degreeRepairIndex, undefined, "repair-edit-unavailable");
          let educationRule = await (0, _rules.getOracleExistingEducationRules)();
          if (!educationRule) return stopRecordFill("education", degreeRepairIndex, undefined, "repair-rules-not-ready");
          let degreeRules = educationRule?.children?.filter(child => "Degree" === child.label && child.type === _enums.FIELD_TYPE.LISTBOX);
          if (degreeRules?.length !== 1) return stopRecordFill("education", degreeRepairIndex, educationRule, "degree-rule-ambiguous");
          if (!await (0, _operations.fillListboxField)(
            degreeRules[0].$input,
            this.answer.education[degreeRepairIndex].Degree
          ))
            return stopRecordFill("education", degreeRepairIndex, educationRule, "degree-repair-unconfirmed");
          let repairedSnapshot = (0, _rules.getSectionRowSnapshot)(educationRule);
          if (!await (0, _operations.saveEducation)()) return stopRecordFill("education", degreeRepairIndex, educationRule, "repair-save-unconfirmed");
          savedEducationByIndex.set(degreeRepairIndex, repairedSnapshot)
        } else {
          let resumeRecords = this.answer.education.map((record, index) => (0, _educationRawValues.prepareOracleEducationResumeRecord)(
              record,
              this.latestAutofillInfo?.education?.[index]
            )),
            resumePlan = (0, _educationResume.planOracleEducationResume)(resumeRecords, savedEducation);
          if (!resumePlan.ready) return stopRecordFill("education", 0, undefined, "saved-records-unverified");
          for (let match of resumePlan.matched) savedEducationByIndex.set(match.index, match.fields)
        }
      }
      let savedEmploymentByIndex = new Map;
      if (!employmentDraft && (0, _recordSaveGuard.hasOracleSavedTimelineRecords)("employment")) {
        let savedEmployment;
        try {
          savedEmployment = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEmployment" })
        } catch {}
        let startDateRepair = (0, _employmentResume.planOracleMissingEmploymentStart)(
          this.answer.workExperience,
          savedEmployment
        );
        if (startDateRepair) {
          let editButton = (0, _employmentResume.getOracleSoleEmploymentEditButton)();
          if (!editButton) return stopRecordFill("employment", 0, undefined, "start-date-repair-owner-unverified");
          if (editButton.click(),
            await (0, _observer.waitForCondition)(
              () => !!(0, _employmentResume.getOracleEmploymentDraft)(),
              { timeout: 3e3, interval: 100, observeTarget: document.body }
            ),
            !(0, _employmentResume.getOracleEmploymentDraft)())
            return stopRecordFill("employment", 0, undefined, "start-date-repair-editor-unavailable");
          let workRule = await (0, _rules.addAndGetWorkRules)(),
            startDateRules = workRule?.children?.filter(child => "Start Date" === child.label);
          if (!workRule || startDateRules?.length !== 1) return stopRecordFill("employment", 0, workRule, "start-date-repair-rule-unverified");
          let snapshotBefore = (0, _rules.getSectionRowSnapshot)(workRule),
            dateInputs = Array.from(startDateRules[0].$input.querySelectorAll("input"));
          if (!dateInputs.length
            || dateInputs.some(input => input.value.trim())
            || !await (0, _operations.fillDateField)(startDateRules[0], startDateRepair.startDate))
            return stopRecordFill("employment", 0, workRule, "start-date-repair-fill-failed");
          let snapshotAfter = (0, _rules.getSectionRowSnapshot)(workRule);
          if (Object.keys(snapshotBefore).some(key => "Start Date" !== key && snapshotBefore[key] !== snapshotAfter[key]))
            return stopRecordFill("employment", 0, workRule, "start-date-repair-other-field-changed");
          if (!await (0, _operations.saveExperience)())
            return stopRecordFill("employment", 0, workRule, "start-date-repair-save-failed");
          savedEmployment = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEmployment" })
        }
        let resumePlan = (0, _employmentResume.planOracleEmploymentResume)(
          this.answer.workExperience,
          savedEmployment
        );
        if (!resumePlan.ready) return stopRecordFill("employment", 0, undefined, "saved-records-unverified");
        for (let match of resumePlan.matched) savedEmploymentByIndex.set(match.index, match.fields)
      }
      if ((0, _recordSaveGuard.hasOracleSavedTimelineRecords)())
        for (let sectionRule of rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT)) {
          let sectionType = sectionRule.type === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment";
          if ("education" === sectionType && savedEducationByIndex.size
            || "employment" === sectionType
              && savedEmploymentByIndex.size === this.answer.workExperience.length
              && savedEmploymentByIndex.size > 0)
            continue;
          let records = "education" === sectionType ? this.answer.education : this.answer.workExperience;
          if (!records.length && (0, _recordSaveGuard.hasOracleSavedTimelineRecords)(sectionType))
            return stopRecordFill(sectionType, 0, undefined, "replacement-records-unavailable");
          for (let[recordIndex, record]of records.entries()) {
            if ("employment" === sectionType && savedEmploymentByIndex.has(recordIndex)) continue;
            let preparedRecord = "education" === sectionType
                ? (0, _educationRawValues.prepareOracleEducationRecord)(
                  record,
                  (0, _educationRawValues.getOracleEducationRawValues)(
                    record,
                    this.latestAutofillInfo?.education?.[recordIndex]
                  ),
                  sectionRule
                )
                : record,
              answerBlockers = (0, _recordSaveGuard.getOracleRecordAnswerBlockers)(
                sectionRule,
                preparedRecord,
                _answer.findValueInRecord
              );
            if (answerBlockers.length)
              return this.mergeSectionResult(
                sectionType,
                {
                  type: sectionType,
                  label: "education" === sectionType ? "Education" : "Employment",
                  rows: [
                    {
                      index: 0,
                      status: "missed",
                      fields: answerBlockers.map(label => ({ label: label, required: true, status: "missed" }))
                    }
                  ]
                },
                recordIndex
              ),
                stopRecordFill(
                  sectionType,
                  recordIndex,
                  undefined,
                  "required-answers-before-cleanup",
                  answerBlockers
                )
          }
        }
      logOracleFlow("fill:cleanup-start");
      let sectionsOnForm = {
        education: rules.some(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
        experience: rules.some(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
      };
      if (emptyEducationDraftClasses) {
        let currentSavedEducation;
        try {
          currentSavedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" })
        } catch {}
        let currentDraftClasses = (0, _educationResume.getOracleEmptyEducationDraftClasses)(currentSavedEducation);
        if (!sectionsOnForm.education
          || !currentDraftClasses
          || currentDraftClasses.join("|") !== emptyEducationDraftClasses.join("|"))
          return stopRecordFill("education", 0, undefined, "empty-drafts-changed-before-cleanup")
      }
      let cleanupResult = await (0, _operations.cleanEduAndExp)({
        ...sectionsOnForm,
        ...emptyEducationDraftClasses ? { emptyEducationDraftClasses: emptyEducationDraftClasses } : {},
        experience: sectionsOnForm.experience
          && !employmentDraft
          && !savedEmploymentByIndex.size
          && !(savedEducationByIndex.size && !(0, _recordSaveGuard.hasOracleSavedTimelineRecords)("employment")),
        education: sectionsOnForm.education && 0 === savedEducationByIndex.size
      });
      logOracleFlow("fill:cleanup-done", {
        education: cleanupResult?.education !== false,
        experience: cleanupResult?.experience !== false
      });
      let hasCoverLetterSlot = (0, _operations.hasOracleCoverLetterSlot)(),
        submitButtonText = (0, _rules.getSubmitButtonText)();
      (0, _track.bindSubmitButton)(
        submitButtonText,
        this.progressTracker.fieldStatus,
        this.timeTrace
      ),
        rules = await this.fillRegularRules(rules),
        rules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent),
        this.stopOracleFieldProgress?.(),
        this.stopOracleFieldProgress = (0, _fieldProgress.bindOracleCommittedFieldProgress)(
          rules,
          this.progressTracker,
          this.matchesOracleAddressProgress
        );
      let hasEducationSection = (0, _rules.hasOracleEducationSection)(),
        educationCleanupFailed = hasEducationSection && cleanupResult?.education === false,
        educationRuleMissing = hasEducationSection && this.answer.education.length > 0 && !sectionsOnForm.education,
        educationRecords = hasEducationSection && sectionsOnForm.education && !educationCleanupFailed ? this.answer.education : [];
      !hasEducationSection && this.answer.education.length > 0 && logOracleFlow("education:skipped-no-section");
      let educationSkipped = false,
        educationMissed = educationCleanupFailed || educationRuleMissing;
      for (let educationIndex = 0; educationIndex < educationRecords.length; educationIndex++) {
        let existingSnapshot = savedEducationByIndex.get(educationIndex);
        if (existingSnapshot) {
          this.savedEducationSnapshots.push(existingSnapshot),
            this.mergeSectionResult(
              "education",
              {
                type: "education",
                label: "Education",
                rows: [
                  {
                    index: 0,
                    title: existingSnapshot.School,
                    subtitle: existingSnapshot.Degree,
                    status: "filled",
                    fields: Object.keys(existingSnapshot)
                      .map(label => ({
                        label: label,
                        value: existingSnapshot[label],
                        required: !!rules.find(rule => rule.type === _enums.FIELD_TYPE.EDUCATION)?.children?.find(child => child.label === label)?.required,
                        status: "filled"
                      }))
                  }
                ]
              },
              educationIndex
            );
          continue
        }
        let educationRecord = educationRecords[educationIndex],
          educationRule = await (0, _rules.addAndGetEduRules)();
        if (!educationRule)
          return logOracleFlow("education:rules-not-ready", { recordIndex: educationIndex }),
            stopRecordFill("education", educationIndex, undefined, "rules-not-ready");
        let rawValues = (0, _educationRawValues.getOracleEducationRawValues)(
            educationRecord,
            this.latestAutofillInfo?.education?.[educationIndex]
          ),
          preparedRecord = (0, _educationRawValues.prepareOracleEducationRecord)(
            educationRecord,
            rawValues,
            educationRule
          ),
          fieldRules = educationRule.children || [];
        logOracleFlow("education:record-route", {
          recordIndex: educationIndex,
          recordKeys: Object.keys(educationRecord),
          rawSchoolLength: rawValues.rawSchool?.length || 0,
          rawMajorLength: rawValues.rawMajor?.length || 0,
          degreeAnswer: {
            type: Array.isArray(educationRecord.Degree) ? "array" : typeof educationRecord.Degree,
            lengths: (Array.isArray(educationRecord.Degree) ? educationRecord.Degree : [educationRecord.Degree]).map(degree => "string" == typeof degree ? degree.trim().length : 0),
            rawDegreeLength: rawValues.rawDegree?.length || 0
          },
          fields: fieldRules.map(field => ({
            label: field.label,
            fieldName: field.$input?.getAttribute?.("name") || "",
            type: field.type,
            isMajorText: isMajorRule(field)
          }))
        });
        let operations = (0, _answer.getEducationOperations)(
          [educationRule],
          [preparedRecord],
          this.operationConfig,
          undefined,
          {
            onSkipped: () => {
              educationSkipped = true
            },
            onSectionResultChanged: sectionResult => this.mergeSectionResult("education", sectionResult, educationIndex)
          },
          { keepCurrentFieldOnExit: true }
        );
        for (let operation of operations) this.taskQueue.add(operation);
        if (await this.taskQueue.run(), educationSkipped) return stopRecordFill("education", educationIndex, educationRule, "skipped");
        let countryRule = fieldRules.find(field => field.$input?.getAttribute?.("name") === "countryCode"),
          countryInput = countryRule?.$input;
        if (countryInput?.value?.trim()
          && "true" !== countryInput.getAttribute("aria-invalid")
          && "true" !== countryInput.getAttribute("aria-expanded")) {
          let dependentResult = await (0,
            _educationDependentFields.fillOracleEducationDependentFields)(educationRule, preparedRecord, {
            settle: () => (0, _baseFiller.waitForComboQuestionsToSettle)(400, 150, 2e3),
            readNewFields: _rules.getOracleEducationDependentFields,
            resolve: async newFields => {
              let cityInput = fieldRules.find(field => field.$input?.getAttribute?.("name") === "city")?.$input,
                schoolContext = `School: ${rawValues.rawSchool || ""}; school country: ${countryInput.value}; school city: ${cityInput?.value || ""}.`,
                describedFields = newFields.map(field => ({
                  ...field,
                  description: `${field.label} for the school in this education record, not the applicant's home address. ${schoolContext}`
                })),
                dependentAnswer = await this.requestFormAnswers(
                  [
                    {
                      ...educationRule,
                      children: describedFields,
                      options: describedFields.map(field => ({
                        type: field.type,
                        label: field.label,
                        required: field.required,
                        description: field.description,
                        options: field.options
                      }))
                    }
                  ],
                  fromAgent,
                  { updateTimeTrace: false }
                );
              return (0,
                _educationDependentFields.selectOracleEducationDependentAnswer)(
                dependentAnswer.education || [],
                educationIndex,
                rawValues.rawSchool
              )
            },
            fill: async(dependentRule, dependentRecord, targetFields) => {
              let targetInputs = new Set(targetFields.map(field => field.$input)),
                currentRow = this.sectionResults.education?.rows.find(row => row.index === educationIndex),
                scopedOperationConfig = Object.fromEntries(Object.entries(this.operationConfig)
                  .map(([operationType, operationHandler]) => [
                    operationType,
                    (rule, answer, record) => targetInputs.has(rule.$input)
                      ? operationHandler(rule, answer, record)
                      : Promise.resolve(currentRow?.fields.find(field => field.label === rule.label)?.status === "filled")
                  ])),
                allTargetsFilled = false;
              for (let operation of (0, _answer.getEducationOperations)(
                [dependentRule],
                [dependentRecord],
                scopedOperationConfig,
                undefined,
                {
                  onSkipped: () => {
                    educationSkipped = true
                  },
                  onSectionResultChanged: sectionResult => {
                    this.mergeSectionResult("education", sectionResult, educationIndex),
                      allTargetsFilled = targetFields.every(targetField => sectionResult.rows[0]?.fields.some(resultField => resultField.label === targetField.label && "filled" === resultField.status))
                  }
                },
                { keepCurrentFieldOnExit: true }
              ))
                this.taskQueue.add(operation);
              return await this.taskQueue.run(),
                allTargetsFilled && !educationSkipped
            }
          });
          if (educationRule = dependentResult.rule,
            preparedRecord = dependentResult.record,
            fieldRules = educationRule.children || [],
            logOracleFlow("education:dependent-fields", {
              recordIndex: educationIndex,
              ready: dependentResult.ready,
              reason: dependentResult.reason,
              fields: fieldRules.map(field => field.label)
            }),
            educationSkipped)
            return stopRecordFill("education", educationIndex, educationRule, "skipped");
          if (!dependentResult.ready) return stopRecordFill(
            "education",
            educationIndex,
            educationRule,
            dependentResult.reason || "dependent-fields"
          )
        }
        let saveBlockers = (0, _recordSaveGuard.getOracleRecordSaveBlockers)(
          educationRule,
          this.sectionResults.education?.rows.find(row => row.index === educationIndex)
        );
        if (saveBlockers.length) return stopRecordFill("education", educationIndex, educationRule, "required-fields", saveBlockers);
        logOracleFlow("education:pre-save-state", {
          recordIndex: educationIndex,
          fields: fieldRules.map(field => ({
            label: field.label,
            valueLength: field.$input?.value?.length || 0,
            ariaInvalid: field.$input?.getAttribute?.("aria-invalid") || null,
            connected: field.$input?.isConnected !== false
          }))
        });
        let rowSnapshot = (0, _rules.getSectionRowSnapshot)(educationRule),
          saved = await (0, _operations.saveEducation)();
        if (logOracleFlow("education:save-result", { recordIndex: educationIndex, saved: saved }),
          !saved)
          return stopRecordFill("education", educationIndex, educationRule, "save-unconfirmed");
        this.savedEducationSnapshots.push(rowSnapshot)
      }
      educationRecords.length > 0 && (0, _cancellation.updateCurrentField)(null),
        educationSkipped || educationMissed
          ? this.progressTracker.updateMissedProgress("Education")
          : educationRecords.length > 0 && this.progressTracker.updateFilledProgress("Education");
      let hasExperienceSection = (0, _rules.hasOracleExperienceSection)(),
        experienceCleanupFailed = hasExperienceSection && cleanupResult?.experience === false,
        experienceRuleMissing = hasExperienceSection && this.answer.workExperience.length > 0 && !sectionsOnForm.experience,
        experienceRecords = hasExperienceSection && sectionsOnForm.experience && !experienceCleanupFailed ? this.answer.workExperience : [];
      !hasExperienceSection && this.answer.workExperience.length > 0 && logOracleFlow("employment:skipped-no-section");
      let experienceSkipped = false,
        experienceMissed = experienceCleanupFailed || experienceRuleMissing;
      for (let experienceIndex = 0; experienceIndex < experienceRecords.length; experienceIndex++) {
        let existingSnapshot = savedEmploymentByIndex.get(experienceIndex);
        if (existingSnapshot) {
          this.savedExperienceSnapshots.push(existingSnapshot),
            this.mergeSectionResult(
              "employment",
              {
                type: "employment",
                label: "Employment",
                rows: [
                  {
                    index: 0,
                    title: existingSnapshot["Employer Name"],
                    subtitle: existingSnapshot["Job Title"],
                    status: "filled",
                    fields: Object.keys(existingSnapshot)
                      .map(label => ({
                        label: label,
                        value: existingSnapshot[label],
                        required: !!rules.find(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT)?.children?.find(child => child.label === label)?.required,
                        status: "filled"
                      }))
                  }
                ]
              },
              experienceIndex
            );
          continue
        }
        let experienceRecord = experienceRecords[experienceIndex],
          workRule = await (0, _rules.addAndGetWorkRules)();
        if (!workRule)
          return logOracleFlow("employment:rules-not-ready", { recordIndex: experienceIndex }),
            stopRecordFill("employment", experienceIndex, undefined, "rules-not-ready");
        let fieldRules = workRule.children || [];
        logOracleFlow("employment:record-route", {
          recordIndex: experienceIndex,
          recordKeys: Object.keys(experienceRecord),
          fields: fieldRules.map(field => ({
            label: field.label,
            fieldName: field.$input?.getAttribute?.("name") || "",
            type: field.type,
            isDate: field.type === _enums.FIELD_TYPE.DATE
          }))
        });
        let operations = (0, _answer.getEmploymentOperations)(
          [workRule],
          [experienceRecord],
          this.getEmploymentOperationConfig(experienceIndex),
          undefined,
          {
            onSkipped: () => {
              experienceSkipped = true
            },
            onSectionResultChanged: sectionResult => this.mergeSectionResult("employment", sectionResult, experienceIndex)
          },
          { keepCurrentFieldOnExit: true }
        );
        for (let operation of operations) this.taskQueue.add(operation);
        if (await this.taskQueue.run(), experienceSkipped) return stopRecordFill("employment", experienceIndex, workRule, "skipped");
        let saveBlockers = (0, _recordSaveGuard.getOracleRecordSaveBlockers)(
          workRule,
          this.sectionResults.employment?.rows.find(row => row.index === experienceIndex)
        );
        if (saveBlockers.length) return stopRecordFill("employment", experienceIndex, workRule, "required-fields", saveBlockers);
        let rowSnapshot = (0, _rules.getSectionRowSnapshot)(workRule),
          saved = await (0, _operations.saveExperience)();
        if (logOracleFlow("employment:save-result", { recordIndex: experienceIndex, saved: saved }),
          !saved)
          return stopRecordFill("employment", experienceIndex, workRule, "save-unconfirmed");
        this.savedExperienceSnapshots.push(rowSnapshot)
      }
      experienceRecords.length > 0 && (0, _cancellation.updateCurrentField)(null),
        experienceSkipped || experienceMissed
          ? this.progressTracker.updateMissedProgress("Employment")
          : experienceRecords.length > 0 && this.progressTracker.updateFilledProgress("Employment");
      let skillsRule = rules.find(_rules.isOracleSkillsRule);
      logOracleFlow("profile-item:skills-plan", {
        ruleCount: rules.length,
        hasSkillsRule: !!skillsRule,
        skillsLabels: rules.filter(rule => /^skills?$/i.test(rule.label))
          .map(rule => ({ type: rule.type, flagged: (0, _rules.isOracleSkillsRule)(rule) }))
      }),
        skillsRule && (0, _rules.isOracleAdditionalSkillsOnlyRule)(skillsRule)
          ? (this.progressTracker.updateMissedProgress(skillsRule.label),
            logOracleFlow("profile-item:skills-manual-supplement"))
          : skillsRule
            && (this.taskQueue.add(async() => {
              (0, _cancellation.updateCurrentField)(skillsRule.label);
              try {
                let filled = await (0, _operations.fillSkills)(this.getOracleSkillValues());
                filled
                  ? this.progressTracker.updateFilledProgress(skillsRule.label)
                  : this.progressTracker.updateMissedProgress(skillsRule.label)
              } finally {
                (0, _cancellation.updateCurrentField)(null)
              }
            }),
              await this.taskQueue.run());
      let languagesRule = rules.find(_rules.isOracleLanguagesRule);
      for (let missedLabel of (languagesRule
        && (this.taskQueue.add(async() => {
          (0, _cancellation.updateCurrentField)(languagesRule.label);
          try {
            let filled = await (0, _operations.fillLanguages)(this.getOracleLanguageValues());
            filled
              ? this.progressTracker.updateFilledProgress(languagesRule.label)
              : this.progressTracker.updateMissedProgress(languagesRule.label)
          } finally {
            (0, _cancellation.updateCurrentField)(null)
          }
        }),
          await this.taskQueue.run()),
        this.disableUploadResume
          ? resumeAttachmentProgress?.filled || this.progressTracker.updateMissedProgress("Resume/CV")
          : this.taskQueue.add(async() => {
            let uploaded = await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            uploaded || this.progressTracker.updateMissedProgress("Resume/CV")
          }),
        hasCoverLetterSlot
          && this.coverLetter?.coverLetterId
          && this.taskQueue.add(async() => {
            let uploaded = await (0, _operations.uploadCoverLetter)(
              this.coverLetter,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            uploaded || this.progressTracker.updateMissedProgress("Cover Letter")
          }),
        await this.taskQueue.run(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await (0, _ethnicityOptOut.clearOracleOptedOutVisualRace)()))
        this.progressTracker.updateMissedProgress(missedLabel);
      let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo().catch(() => null),
        raceAnswer = autofillInfo?.employmentInfo?.race;
      for (let label of (await (0, _ethnicityOptOut.clearOracleDeclinedRaceCheckboxes)(raceAnswer)))
        this.progressTracker.updateMissedProgress(label);
      for (let label of (await (0, _ethnicityOptOut.selectOracleExplicitRaceOptOut)(raceAnswer)))
        this.progressTracker.updateFilledProgress(label);
      return await (0, _fillReporting.reportOracleFillingProgress)(
        this.stopOracleFieldProgress,
        this.progressTracker.fieldStatus,
        this.timeTrace
      ),
        addressResolveRun.finishNormalFill(true),
        await Promise.all(addressResolveRun.pendingLateApplies),
        this.progressTracker.generateFinalProgress()
    } catch (error) {
      if (addressResolveRun.finishNormalFill(false),
        logOracleFlow("fill:error", describeError(error)),
        error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      return console.error("Unknown error occurred:", error),
        this.progressTracker.generateFinalProgress()
    }
  }
  async fillOracleQuickApplySection(fromAgent, resolveRun) {
    this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear(),
      this.savedEducationSnapshots = [],
      this.savedExperienceSnapshots = [],
      this.sectionResults = {};
    try {
      let rules = await this.getRulesAndAnswer(fromAgent);
      if ("string" == typeof rules) return rules;
      for (let recordType of (rules = await this.fillRegularRules(rules),
        rules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent),
        [_enums.FIELD_TYPE.EDUCATION, _enums.FIELD_TYPE.EMPLOYMENT])) {
        let recordRules = rules.filter(rule => rule.type === recordType && rule.$quickRecordRoot),
          profileRecords = recordType === _enums.FIELD_TYPE.EDUCATION ? this.answer.education : this.answer.workExperience,
          sectionKey = recordType === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment";
        for (let ruleIndex = 0; ruleIndex < recordRules.length; ruleIndex++) {
          let recordRule = recordRules[ruleIndex],
            applyFlowBlock = recordRule.$quickRecordRoot?.querySelector?.(":scope > .apply-flow-block"),
            sectionNumber = Number(window.location.pathname.match(/\/section\/(\d+)/)?.[1]),
            blockNumber = Number(applyFlowBlock?.getAttribute("data-block-number-index")),
            recordIndexResult = await (0, _messaging.sendToBackground)({
              name: "getOracleQuickRecordIndex",
              body: {
                sectionNumber: sectionNumber,
                blockNumber: blockNumber,
                type: sectionKey,
                expectedUrl: window.location.href
              }
            });
          if (!recordIndexResult
            || !Number.isInteger(recordIndexResult.index)
            || recordIndexResult.index < 0
            || !Number.isInteger(recordIndexResult.count)
            || recordIndexResult.index >= recordIndexResult.count) {
            this.progressTracker.updateMissedProgress(recordRule.label);
            continue
          }
          let recordIndex = recordIndexResult.index,
            profileRecord = profileRecords[recordIndex];
          if (!profileRecord) {
            this.progressTracker.updateMissedProgress(recordRule.label);
            continue
          }
          let recordValues = recordType === _enums.FIELD_TYPE.EDUCATION
              ? {
                ...profileRecord,
                ...(0, _educationRawValues.getOracleEducationRawValues)(
                  profileRecord,
                  this.latestAutofillInfo?.education?.[recordIndex]
                )
              }
              : (0, _quickRecordValues.getOracleQuickRecordValues)(recordRule, profileRecord),
            isSkipped = false,
            recordCallbacks = {
              onSkipped: () => {
                isSkipped = true,
                  this.progressTracker.updateMissedProgress(recordRule.label)
              },
              onSectionResultChanged: sectionResult => {
                this.mergeSectionResult(sectionKey, sectionResult, ruleIndex);
                let sectionRows = this.sectionResults[sectionKey]?.rows || [];
                sectionRows.length === recordRules.length && sectionRows.every(row => "filled" === row.status)
                  ? this.progressTracker.updateFilledProgress(recordRule.label)
                  : this.progressTracker.updateMissedProgress(recordRule.label)
              }
            },
            recordOperations = recordType === _enums.FIELD_TYPE.EDUCATION
              ? (0, _answer.getEducationOperations)(
                [recordRule],
                [recordValues],
                this.operationConfig,
                undefined,
                recordCallbacks
              )
              : (0, _answer.getEmploymentOperations)(
                [recordRule],
                [recordValues],
                this.getEmploymentOperationConfig(recordIndex),
                undefined,
                recordCallbacks
              );
          for (let operation of recordOperations) this.taskQueue.add(operation);
          if (await this.taskQueue.run(), isSkipped) break
        }
      }
      return this.stopOracleFieldProgress = (0, _fieldProgress.bindOracleCommittedFieldProgress)(
        rules,
        this.progressTracker,
        this.matchesOracleAddressProgress
      ),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await (0, _fillReporting.reportOracleFillingProgress)(
          this.stopOracleFieldProgress,
          this.progressTracker.fieldStatus,
          this.timeTrace
        ),
        resolveRun.finishNormalFill(true),
        await Promise.all(resolveRun.pendingLateApplies),
        this.progressTracker.generateFinalProgress()
    } catch (error) {
      if (logOracleFlow("quick:fill-error", {
        ...describeError(error),
        httpStatus: error instanceof _answer.HTTPError && /^\d+$/.test(error.message) ? Number(error.message) : undefined
      }),
        resolveRun.finishNormalFill(false),
        error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      throw error
    } finally {
      resolveRun.finishNormalFill(false),
        (0, _cancellation.updateCurrentField)(null)
    }
  }
  constructor(...args) {
    super(...args),
      this.coverLetterSlotObserver = null,
      this.lastCoverLetterStatus = null,
      this.latestAutofillInfo = null,
      this.currentRunCountry = null,
      this.currentRunCountryCommitted = false,
      this.oracleAddressOwners = new WeakMap,
      this.oraclePlainAddressFacts = new WeakMap,
      this.oracleSearchAddressFacts = new WeakMap,
      this.oracleSearchAddressCorrections = new WeakSet,
      this.oraclePlainAddressStateWrites = new WeakMap,
      this.submitTrackingRules = [],
      this.submitTrackingRulesScope = null,
      this.submitSnapshotUrl = "",
      this.submitSnapshotScope = null,
      this.submitProfileSnapshotAvailable = false,
      this.savedEducationSnapshots = [],
      this.savedExperienceSnapshots = [],
      this.sectionResults = {},
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 4,
      this.addressResolveTimeoutMs = 2e4,
      this.oracleAddressResolveRunId = 0,
      this.activeOracleAddressResolveRun = null,
      this.matchesOracleAddressProgress = input => {
        let addressForm = input.closest("address-form-v2");
        if (!addressForm || !["region2", "postalCode", "city", "region1"].includes(input.name)) return true;
        let searchAddressFacts = this.oracleSearchAddressFacts.get(addressForm);
        if (searchAddressFacts) return (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
          input.name,
          input.value,
          searchAddressFacts
        );
        let plainAddressFacts = this.oraclePlainAddressFacts.get(addressForm);
        if (!plainAddressFacts) return true;
        let region2Inputs = addressForm.querySelectorAll('input[name="region2"]');
        return 1 === region2Inputs.length
          && "false" === region2Inputs[0].getAttribute("aria-expanded")
          && "true" !== region2Inputs[0].getAttribute("aria-invalid")
          && region2Inputs[0].checkValidity()
          && (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
            "region2",
            region2Inputs[0].value,
            plainAddressFacts
          )
          && (0, _usAddressGeography.matchesOracleUsAddressGeographyValue)(
            input.name,
            input.value,
            plainAddressFacts
          )
      }
  }
}
