// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ZohoRecruit", () => ZohoRecruit);
var _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/zohorecruit/answer"),
  _locationOperation = require("~contents/sites/zohorecruit/location-operation"),
  _operations = require("~contents/sites/zohorecruit/operations"),
  _progress = require("~contents/sites/zohorecruit/progress"),
  _rules = require("~contents/sites/zohorecruit/rules"),
  _enums = require("~core/enums"),
  _sectionResults = require("~contents/methods/section-results"),
  _sectionResults2 = require("./section-results"),
  _trace = require("~utils/trace");
function hasZohoFormRows() {
  return document.querySelectorAll(".crc-form-row").length > 0
}
function isTruthyFlag(value) {
  if (true === value) return true;
  if (false === value || null == value) return false;
  if ("number" == typeof value) return 1 === value;
  let normalized = String(value).trim().toLowerCase();
  return ["true", "yes", "y", "1", "current", "present"].includes(normalized)
}
function isPresentEndDate(endDate) {
  let normalized = String(endDate ?? "").trim().toLowerCase();
  return ["present", "current", "ongoing"].includes(normalized)
}
function isCurrentEducation(education) {
  return "isCurrent" in education
    ? isTruthyFlag(education.isCurrent)
    : isPresentEndDate(education["End date"] || education.To || education.End)
}
function isCurrentExperience(experience) {
  return "isCurrent" in experience
    ? isTruthyFlag(experience.isCurrent)
    : isPresentEndDate(experience["End date"] || experience.To || experience.End)
}
function setCheckboxChecked(input, checked) {
  input instanceof HTMLInputElement && input.checked !== checked && input.click()
}
async function clickInterestedButton() {
  let buttons = Array.from(document.querySelectorAll("button.lyte-button, button[type='button']")),
    interestedButton = buttons.find(button => {
      let buttonText = button.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
      return "i'm interested" === buttonText || "i am interested" === buttonText
    });
  return !!interestedButton
    && (interestedButton.scrollIntoView({ block: "center", inline: "center" }),
      interestedButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      interestedButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      interestedButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      true)
}
async function extractRulesWithInterestClick() {
  let rules = await (0, _rules.getRules)();
  if (rules.length > 0 || hasZohoFormRows()) return rules;
  let clicked = await clickInterestedButton();
  if (!clicked) return rules;
  for (let attempt = 0; attempt < 10
    && (await new Promise(resolve => setTimeout(resolve, 500)),
      !((rules = await (0, _rules.getRules)()).length > 0 || hasZohoFormRows())); attempt++)
    ;
  return rules
}
function getSemanticType(rule) {
  return String(rule?.__zohoSemanticType || "")
}
function isAddressRule(rule) {
  return getSemanticType(rule).startsWith("address.")
}
function getClusterRoot(rule) {
  return rule?.__zohoClusterRoot || rule?.$fieldRow || rule?.$input || null
}
function buildZohoOperations(rules, regularAnswers, operationConfig, progressTracker, resolveCity) {
  let operations = [],
    handledRules = new Set,
    addressClusters = new Map;
  for (let groupedRule of rules) {
    if (!isAddressRule(groupedRule)) continue;
    let clusterRoot = getClusterRoot(groupedRule),
      clusterRules = addressClusters.get(clusterRoot) || [];
    clusterRules.push(groupedRule),
      addressClusters.set(clusterRoot, clusterRules)
  }
  let queueRuleOperation = rule => {
    operations.push(async() => {
      await operationConfig[rule.type]?.(rule, regularAnswers)
    })
  };
  for (let currentRule of rules)
    if (!handledRules.has(currentRule)) {
      if (isAddressRule(currentRule)) {
        let rootKey = getClusterRoot(currentRule),
          addressCluster = addressClusters.get(rootKey) || [];
        if (addressCluster.length > 0) {
          addressCluster.forEach(member => handledRules.add(member)),
            operations.push(createAddressClusterOperation(
              rules,
              addressCluster,
              regularAnswers,
              operationConfig,
              progressTracker,
              resolveCity
            ));
          continue
        }
      }
      queueRuleOperation(currentRule)
    }
  return operations
}
function getPhoneCountryCode(answer) {
  let regular = answer?.regular || {},
    countryCodeKeys = ["Phone Country Code", "Country Phone Code"];
  for (let key of countryCodeKeys) {
    let value = regular[key];
    if (null != value && String(value).trim()) return String(value).trim()
  }
  for (let[fieldName, fieldValue]of Object.entries(regular)) {
    let lowerName = fieldName.toLowerCase(),
      trimmedValue = String(fieldValue ?? "").trim();
    if (trimmedValue && lowerName.includes("phone") && lowerName.includes("country") && lowerName.includes("code")) return trimmedValue
  }
  return answer?.country || ""
}
function createAddressClusterOperation(allRules, clusterRules, regularAnswers, operationConfig, progressTracker, resolveCity) {
  return async() => {
    let findBySemanticType = semanticType => clusterRules.find(clusterRule => getSemanticType(clusterRule) === semanticType),
      clusterStartIndex = allRules.findIndex(rule => clusterRules.includes(rule)),
      phoneRule = allRules
        .slice(0, -1 === clusterStartIndex ? allRules.length : clusterStartIndex)
        .reverse()
        .find(precedingRule => "contact.mobile" === getSemanticType(precedingRule));
    phoneRule && await (0, _operations.waitForZohoPhoneFieldSettled)(phoneRule);
    let countryRule = findBySemanticType("address.country"),
      zipRule = findBySemanticType("address.zip"),
      stateRule = findBySemanticType("address.state"),
      cityRule = findBySemanticType("address.city"),
      countryValue = findFirstAnswerValue(["Country", "Pays"], regularAnswers),
      postalCodeValue = findFirstAnswerValue(
        ["Zip/Postal Code", "Zip Code", "Postal Code", "ZIP", "Code postal"],
        regularAnswers
      ),
      stateValue = findFirstAnswerValue(
        ["State/Province", "State", "Province", "État/Province", "Etat/Province", "État", "Etat"],
        regularAnswers
      ),
      cityValue = findFirstAnswerValue(["City", "Ville"], regularAnswers),
      addressCommitted = false,
      isCityAutocomplete = (0, _locationOperation.isZohoRecruitCityAutocompleteRule)(cityRule);
    addressCommitted
      || !isCityAutocomplete
      || (addressCommitted = await resolveCity(cityRule, cityValue, postalCodeValue),
        await syncProgressForDuration(clusterRules, progressTracker),
        console.info("[ZohoRecruit][Address] city-resolve-settled", {
          cityResolveCommitted: addressCommitted,
          hasPostalCode: !!postalCodeValue,
          postalCodeEmpty: !getRuleInputValue(zipRule)
        }),
        addressCommitted || progressTracker.updateMissedProgress(cityRule.label)),
      !addressCommitted
        && zipRule
        && postalCodeValue
        && (addressCommitted = await (0, _operations.selectZohoAutocompleteOption)(
          zipRule,
          postalCodeValue,
          [cityValue, stateValue, countryValue]
        ),
          await syncProgressForDuration(clusterRules, progressTracker),
          addressCommitted || (addressCommitted = hasCommittedAddressValues(clusterRules))),
      addressCommitted
        || !cityRule
        || !cityValue
        || isCityAutocomplete
        || (addressCommitted = await (0, _operations.selectZohoAutocompleteOption)(
          cityRule,
          cityValue,
          [stateValue, countryValue, postalCodeValue]
        ),
          await syncProgressForDuration(clusterRules, progressTracker),
          addressCommitted || (addressCommitted = hasCommittedAddressValues(clusterRules))),
      addressCommitted && await syncProgressForDuration(clusterRules, progressTracker, 1200),
      addressCommitted
        || (await fillRuleIfEmpty(countryRule, regularAnswers, operationConfig),
          await fillRuleIfEmpty(zipRule, regularAnswers, operationConfig),
          await fillRuleIfEmpty(stateRule, regularAnswers, operationConfig),
          isCityAutocomplete || await fillRuleIfEmpty(cityRule, regularAnswers, operationConfig)),
      await fillRuleIfEmpty(findBySemanticType("address.street"), regularAnswers, operationConfig),
      await syncProgressForDuration(clusterRules, progressTracker);
    let latestZipRule = await refreshDetachedRule(zipRule, "address.zip");
    latestZipRule
      && (0, _locationOperation.shouldRestoreZohoPostalCode)({
        postalCode: postalCodeValue,
        currentPostalCode: getRuleInputValue(latestZipRule)
      })
      && (console.info("[ZohoRecruit][Postal] restore-after-address-settle", {
        cityResolveCommitted: addressCommitted && isCityAutocomplete,
        postalRuleRequeried: latestZipRule !== zipRule
      }),
        await fillRuleIfEmpty(latestZipRule, regularAnswers, operationConfig),
        await syncProgressForDuration(clusterRules, progressTracker))
  }
}
function findFirstAnswerValue(keys, answers) {
  for (let key of keys)
    try {
      return String((0, _answer.findValueInRecord)(key, answers) || "").trim()
    } catch {
      continue
    }
  return ""
}
function getRuleInputValue(rule) {
  let input = rule?.$input;
  return String(input?.value ?? "").trim()
}
async function refreshDetachedRule(rule, semanticType) {
  if (!rule || rule?.$input?.isConnected !== false) return rule;
  let rules = await (0, _rules.getRules)();
  return rules.find(candidate => getSemanticType(candidate) === semanticType
      && (candidate.label === rule.label || candidate.name && candidate.name === rule.name))
    || rule
}
function hasCommittedAddressValues(rules) {
  let zipRule = rules.find(zipCandidate => "address.zip" === getSemanticType(zipCandidate)),
    cityRule = rules.find(cityCandidate => "address.city" === getSemanticType(cityCandidate)),
    stateRule = rules.find(stateCandidate => "address.state" === getSemanticType(stateCandidate)),
    countryRule = rules.find(countryCandidate => "address.country" === getSemanticType(countryCandidate)),
    zipValue = getRuleInputValue(zipRule),
    cityValue = getRuleInputValue(cityRule),
    stateValue = getRuleInputValue(stateRule),
    countryValue = getRuleInputValue(countryRule);
  return !!(zipValue && (cityValue || stateValue || countryValue)) || !!(cityValue && (stateValue || countryValue))
}
async function syncProgressForDuration(rules, progressTracker, durationMs = 300) {
  let startTime = Date.now();
  for (; Date.now() - startTime < durationMs;)
    syncFilledProgress(rules, progressTracker),
      await new Promise(resolve => setTimeout(resolve, 100));
  syncFilledProgress(rules, progressTracker)
}
function syncFilledProgress(rules, progressTracker) {
  for (let rule of rules) {
    let value = getRuleInputValue(rule);
    if (!value) continue;
    let input = rule?.$input;
    if (input?.validity && !(0, _operations.isZohoNativeTextValueValid)(input)) {
      progressTracker.updateMissedProgress(rule.label);
      continue
    }
    progressTracker.fieldStatus.filledFields.includes(rule.label)
      || progressTracker.updateFilledProgress(rule.label)
  }
}
async function fillRuleIfEmpty(rule, answers, operationConfig) {
  rule && (getRuleInputValue(rule) || await operationConfig[rule.type]?.(rule, answers))
}
class ZohoRecruit extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, value) => {
          let label = rule.label.toLowerCase();
          if (!(label.includes("phone") || label.includes("téléphone") || label.includes("mobile")))
            return await (0, _operations.fillAutocompleteField)(rule, value);
          await (0, _operations.fillPhoneField)(
            rule,
            value,
            getPhoneCountryCode(this.answer),
            this.answer?.country
          )
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillZohoDateField)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => (0, _dom.fillCheckBoxesField)(rule, [value]),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillZohoDropdownDirectly)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, value) => (0, _operations.fillMultiCheckbox)(rule, value),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "zohorecruit"
  }
  async runPreFillForm() {
    await extractRulesWithInterestClick(),
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run(),
      await (0, _operations.clearAllPopups)()
  }
  async extractFormRules() {
    return extractRulesWithInterestClick()
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer, answer.country)
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.snapshotRules = rules,
      this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    (0, _cancellation.checkpoint)();
    let operations = buildZohoOperations(
      rules,
      this.answer.regular,
      this.operationConfig,
      this.progressTracker,
      (cityRule, cityValue, postalCode) => this.resolveZohoCity(cityRule, cityValue, postalCode)
    );
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      this.disableUploadResume
        ? this.progressTracker.updateMissedProgress("Resume/CV")
        : this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
      this.coverLetter?.coverLetterId
        && this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        });
    let skillRule = rules.find(rule => "SKILL_SET" === rule.type || rule.$input?.classList.contains("skillset-input")),
      skillLabel = skillRule?.label;
    if (skillRule && skillLabel) {
      let skillValues = (0, _answer2.getZohoSkillValues)(this.answer, skillLabel);
      if (skillValues.length > 0) {
        this.progressTracker.updateFieldRequiredStatus({ label: skillLabel, required: skillRule.required }),
          (0, _cancellation.updateCurrentField)(skillLabel);
        try {
          await (0, _cancellation.withSkip)(async() => {
            let isSkillFilled = await (0, _operations.fillZohoSkillSetField)(skillRule, skillValues);
            isSkillFilled
              ? this.progressTracker.updateFilledProgress(skillLabel)
              : this.progressTracker.updateMissedProgress(skillLabel)
          })
        } catch (skillError) {
          if (skillError instanceof _cancellation.CancelledError) throw skillError;
          skillError instanceof _cancellation.SkippedError || console.error("[ZohoRecruit] skills fill error:", skillError),
            this.progressTracker.updateMissedProgress(skillLabel)
        }
      } else this.progressTracker.updateMissedProgress(skillLabel)
    }
    for (let eduRowIndex = 1; eduRowIndex < this.answer.education.length; eduRowIndex++)
      await (0, _operations.addEducationRow)(eduRowIndex);
    let eduRules = await (0, _rules.getEduRules)(),
      educationReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education",
        this.progressTracker
      );
    for (let eduIndex = 0; eduIndex < this.answer.education.length; eduIndex++) {
      let education = this.answer.education[eduIndex],
        eduRule = eduRules[eduIndex];
      if (eduRule && eduRule.children) {
        let eduFields = eduRule.children,
          eduRecordResult = (0, _sectionResults2.createZohoRecordResult)(
            "education",
            eduIndex,
            eduRule,
            education,
            educationReporter
          ),
          eduTextRules = eduFields.filter(eduField => eduField.type === _enums.FIELD_TYPE.TEXT),
          eduTextOperations = (0, _answer.getRegularOperations)(
            eduTextRules,
            education,
            eduRecordResult.operationConfig(this.operationConfig)
          );
        for (let eduOperation of eduTextOperations) await eduOperation();
        let currentlyPursuingRule = eduFields.find(eduCheckboxField => eduCheckboxField.label.toLowerCase().includes("currently pursuing"));
        if (currentlyPursuingRule && currentlyPursuingRule.$input) {
          let isCurrentlyPursuing = isCurrentEducation(education);
          await eduRecordResult.run(currentlyPursuingRule, isCurrentlyPursuing, () => {
            let pursuingInput = currentlyPursuingRule.$input;
            return setCheckboxChecked(pursuingInput, isCurrentlyPursuing),
              pursuingInput instanceof HTMLInputElement && pursuingInput.checked === isCurrentlyPursuing
          })
        }
        let eduSelectRules = eduFields.filter(eduSelectField => eduSelectField.type === _enums.FIELD_TYPE.SELECT);
        for (let eduSelectRule of eduSelectRules) {
          let eduSelectValue = education[eduSelectRule.name] || education[eduSelectRule.label];
          if (!eduSelectValue) {
            let eduSelectLabel = eduSelectRule.label.toLowerCase();
            if (eduSelectLabel.includes("start") || eduSelectLabel.includes("from")) {
              let eduStartDate = education["Start date"] || education.From;
              if (eduStartDate && eduStartDate.includes("/")) {
                let[eduStartMonth, eduStartYear] = eduStartDate.split("/");
                eduSelectValue = eduSelectLabel.includes("month") ? eduStartMonth : eduStartYear
              }
            } else if (eduSelectLabel.includes("end") || eduSelectLabel.includes("to")) {
              let eduEndDate = education["End date"] || education.To;
              if (eduEndDate && eduEndDate.includes("/")) {
                let[eduEndMonth, eduEndYear] = eduEndDate.split("/");
                eduSelectValue = eduSelectLabel.includes("month") ? eduEndMonth : eduEndYear
              }
            }
          }
          if (eduSelectValue)
            try {
              await eduRecordResult.run(
                eduSelectRule,
                eduSelectValue,
                () => (0, _operations.fillZohoDropdownDirectly)(eduSelectRule, eduSelectValue)
              )
            } catch (eduSelectError) {
              console.error(
                `[Zoho-Manual] filling ${eduSelectRule.label} failed` /*zh*/,
                eduSelectError
              )
            }
        }
      }
    }
    (0, _progress.shouldMarkZohoSectionFilled)(this.answer.education, eduRules)
      && this.progressTracker.updateFilledProgress("Education");
    for (let expRowIndex = 1; expRowIndex < this.answer.workExperience.length; expRowIndex++)
      await (0, _operations.addExperienceRow)(expRowIndex);
    let expRules = await (0, _rules.getExpRules)(),
      employmentReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "employment",
        this.progressTracker
      );
    for (let expIndex = 0; expIndex < this.answer.workExperience.length; expIndex++) {
      let experience = this.answer.workExperience[expIndex],
        expRule = expRules[expIndex];
      if (expRule && expRule.children) {
        let expFields = expRule.children,
          expRecordResult = (0, _sectionResults2.createZohoRecordResult)(
            "employment",
            expIndex,
            expRule,
            experience,
            employmentReporter
          ),
          expTextRules = expFields.filter(expField => expField.type === _enums.FIELD_TYPE.TEXT),
          expTextOperations = (0, _answer.getRegularOperations)(
            expTextRules,
            experience,
            expRecordResult.operationConfig(this.operationConfig)
          );
        for (let expOperation of expTextOperations) await expOperation();
        let expSelectRules = expFields.filter(expSelectField => expSelectField.type === _enums.FIELD_TYPE.SELECT);
        for (let expSelectRule of expSelectRules) {
          let expSelectValue = experience[expSelectRule.name] || experience[expSelectRule.label];
          if (!expSelectValue) {
            let expSelectLabel = expSelectRule.label.toLowerCase();
            if (expSelectLabel.includes("start") || expSelectLabel.includes("from")) {
              let expStartDate = experience["Start date"] || experience.From;
              if (expStartDate && expStartDate.includes("/")) {
                let[expStartMonth, expStartYear] = expStartDate.split("/");
                expSelectValue = expSelectLabel.includes("month") ? expStartMonth : expStartYear
              }
            } else if (expSelectLabel.includes("end") || expSelectLabel.includes("to")) {
              let expEndDate = experience["End date"] || experience.To;
              if (expEndDate) {
                if (expEndDate.toLowerCase().includes("present")) expSelectLabel.includes("month"), expSelectValue = "";
                else if (expEndDate.includes("/")) {
                  let[expEndMonth, expEndYear] = expEndDate.split("/");
                  expSelectValue = expSelectLabel.includes("month") ? expEndMonth : expEndYear
                }
              }
            }
          }
          if (expSelectValue)
            try {
              await expRecordResult.run(
                expSelectRule,
                expSelectValue,
                () => (0, _operations.fillZohoDropdownDirectly)(expSelectRule, expSelectValue)
              ),
                await new Promise(resolve => setTimeout(resolve, 300))
            } catch (expSelectError) {
              console.error(
                `[Zoho-Manual] work experience ${expSelectRule.label} fill failed` /*zh*/,
                expSelectError
              )
            }
        }
        let currentlyWorkRule = expFields.find(expCheckboxField => expCheckboxField.label.toLowerCase().includes("currently work")
          || expCheckboxField.name.toLowerCase().includes("is_current"));
        if (currentlyWorkRule && currentlyWorkRule.$input) {
          let isCurrentlyWorking = isCurrentExperience(experience);
          await expRecordResult.run(currentlyWorkRule, isCurrentlyWorking, () => {
            let currentlyWorkInput = currentlyWorkRule.$input;
            return setCheckboxChecked(currentlyWorkInput, isCurrentlyWorking),
              currentlyWorkInput instanceof HTMLInputElement && currentlyWorkInput.checked === isCurrentlyWorking
          })
        }
      }
    }
    (0, _progress.shouldMarkZohoSectionFilled)(this.answer.workExperience, expRules)
      && this.progressTracker.updateFilledProgress("Employment"),
      this.taskQueue.add(async() => {
        let inputs = document.querySelectorAll("input");
        inputs.forEach(input => input.dispatchEvent(new Event("blur"))),
          await (0, _operations.fillAgreementCheckbox)(
            rules,
            this.answer.regular,
            this.progressTracker.updateFilledProgress
          )
      }),
      await this.taskQueue.run();
    let fillResult = await this.finalizeFillForm();
    return await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules),
      fillResult
  }
  async resolveZohoCity(cityRule, city, postalCode) {
    let input = cityRule?.$input;
    if (!input || !(0, _locationOperation.isZohoRecruitCityAutocompleteRule)(cityRule)) return false;
    let originalAnswer = (0, _locationOperation.getZohoRecruitCityOriginalAnswer)(this.answer, city, postalCode),
      startTime = Date.now();
    if (console.info("[ZohoRecruit][City] resolve-start", {
      answerSource: originalAnswer.source,
      hasOriginalAnswer: !!originalAnswer.value
    }),
      !originalAnswer.value)
      return await (0, _operations.clearZohoAutocompleteForInput)(input),
        false;
    try {
      let operation = (0, _locationOperation.buildZohoRecruitCityOperation)({ pageUrl: window.location.href, originalAnswer: originalAnswer.value }),
        response = await (0, _messaging.sendToBackground)({
          name: "resolveAutofillOperation",
          body: { operation: operation, source: "zohorecruit" }
        }),
        resolvedCity = (0, _locationOperation.getZohoRecruitResolvedCityValue)(response);
      if (console.info("[ZohoRecruit][City] resolve-result", {
        action: response?.result?.action ?? "missing",
        selectedCount: response?.result?.selected_values?.length ?? 0,
        elapsedMs: Date.now() - startTime
      }),
        !resolvedCity)
        return await (0, _operations.clearZohoAutocompleteForInput)(input),
          false;
      let committed = await (0, _operations.selectZohoAutocompleteOption)(cityRule, resolvedCity, [], { exactOnly: true });
      return console.info(
        "[ZohoRecruit][City] commit-result",
        { committed: committed, elapsedMs: Date.now() - startTime }
      ),
        committed
    } catch (error) {
      return console.warn("[ZohoRecruit][City] resolve-failed", {
        reason: error instanceof Error ? error.message : "unknown-error",
        elapsedMs: Date.now() - startTime
      }),
        await (0, _operations.clearZohoAutocompleteForInput)(input),
        false
    }
  }
  async getAutofillSnapshot(rules) {
    return this.snapshotRules = rules,
      this.fixedAutofillSnapshot = await (0, _rules.getFormSnapshot)(rules),
      this.fixedAdditionalAutofillData = await (0, _rules.getAdditionalFormSnapshotData)(rules),
      (0, _trace.trackEvent)("zohorecruit_form_autofill_answer", {
        formUrl: window.location.href,
        answer: { ...this.fixedAutofillSnapshot, ...this.fixedAdditionalAutofillData }
      }),
      this.fixedAutofillSnapshot
  }
  async getSubmitSnapshot() {
    let snapshot = await (0, _rules.getFormSnapshot)(this.snapshotRules);
    return this.latestAdditionalSubmitData = await (0, _rules.getAdditionalFormSnapshotData)(this.snapshotRules),
      snapshot
  }
  getAdditionalAutofillSnapshotData() {
    return this.fixedAdditionalAutofillData
  }
  getAdditionalSubmitSnapshotData() {
    return this.latestAdditionalSubmitData
  }
  normalizeAutofillAnswerPairTrackingData(trackingData) {
    return {
      ...trackingData,
      formUrl: window.location.href,
      autofillSnapshot: this.fixedAutofillSnapshot,
      additionalAutofillData: this.fixedAdditionalAutofillData
    }
  }
  getSubmitButtonSelector() {
    return './/*[@id="cw-submit-btn"]//button[@type="submit"]'
  }
  checkCoverLetter() {
    (0, _operations.checkCoverLetter)()
  }
  submitApplication() {
    (0, _operations.submitApplication)()
  }
  constructor(...args) {
    super(...args),
      this.snapshotRules = [],
      this.fixedAutofillSnapshot = {},
      this.fixedAdditionalAutofillData = {},
      this.latestAdditionalSubmitData = {}
  }
}
