var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasAvatureStateField", () => hasAvatureStateField),
  parcelHelpers.export(exports, "waitForAvatureStateOptions", () => waitForAvatureStateOptions),
  parcelHelpers.export(
    exports,
    "syncSelectElementToExistingOption",
    () => syncSelectElementToExistingOption
  ),
  parcelHelpers.export(
    exports,
    "getAvatureSelect2ResultMatchScore",
    () => getAvatureSelect2ResultMatchScore
  ),
  parcelHelpers.export(
    exports,
    "getAvatureCoverLetterUploadDom",
    () => getAvatureCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "getAvatureResumeUploadDom", () => getAvatureResumeUploadDom),
  parcelHelpers.export(exports, "hasAvatureCoverLetterSlot", () => hasAvatureCoverLetterSlot),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillEducationFields", () => fillEducationFields),
  parcelHelpers.export(exports, "fillEmploymentFields", () => fillEmploymentFields),
  parcelHelpers.export(exports, "fillAgreementField", () => fillAgreementField),
  parcelHelpers.export(exports, "buildChildrenByLabel", () => buildChildrenByLabel),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillSelect2Field", () => fillSelect2Field),
  parcelHelpers.export(
    exports,
    "fillAvatureGeographicCountryField",
    () => fillAvatureGeographicCountryField
  ),
  parcelHelpers.export(exports, "closeAvatureSelect2Search", () => closeAvatureSelect2Search),
  parcelHelpers.export(
    exports,
    "captureAvatureInstitutionCandidates",
    () => captureAvatureInstitutionCandidates
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedAvatureInstitutionField",
    () => fillResolvedAvatureInstitutionField
  ),
  parcelHelpers.export(
    exports,
    "clearAvatureInstitutionField",
    () => clearAvatureInstitutionField
  ),
  parcelHelpers.export(exports, "fillEndDateIfNeeded", () => fillEndDateIfNeeded);
var _choiceMatch = require("~contents/methods/choice-match"),
  _sectionResults = require("~contents/methods/section-results"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _rule = require("./rule"),
  _date = require("./date"),
  _answer2 = require("./answer"),
  _datasetEntries = require("./dataset-entries");
function normalizeLabel(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").replace(/\*/g, "").toLowerCase()
}
let STATE_FIELD_LABELS = new Set([
    "state", "province", "state/province", "state / province", "home state/province",
    "home state / province"
  ]),
  STATE_PLACEHOLDER_OPTION_TEXTS = new Set(["", "select an option", "select a state/province", "not required"]);
function isStateSelectRule(rule) {
  return rule.type === _enums.FIELD_TYPE.SELECT && STATE_FIELD_LABELS.has(normalizeLabel(rule.label))
}
function isSelectElement(node) {
  return !!node && "object" == typeof node && "select" === String(node.tagName ?? "").toLowerCase()
}
function hasSelectableStateOption(select) {
  return !select.disabled
    && Array.from(select.options || [])
      .some(option => {
        let optionValue = String(option.value ?? "").trim(),
          optionText = normalizeLabel(option.text || option.textContent || "");
        return !option.disabled && !!optionValue && !STATE_PLACEHOLDER_OPTION_TEXTS.has(optionText)
      })
}
function isFreshNotRequiredStateSelect(select, previousOptionNodes) {
  let optionList = Array.from(select.options || []);
  if (!select.disabled || 1 !== optionList.length) return false;
  let[onlyOption] = optionList;
  return !previousOptionNodes.includes(onlyOption)
    && "" === String(onlyOption.value ?? "").trim()
    && "not required" === normalizeLabel(onlyOption.text || onlyOption.textContent || "")
}
function isNotRequiredStateSelect(select) {
  let optionList = Array.from(select.options || []);
  if (!select.disabled || 1 !== optionList.length) return false;
  let[onlyOption] = optionList;
  return "" === String(onlyOption.value ?? "").trim()
    && "not required" === normalizeLabel(onlyOption.text || onlyOption.textContent || "")
}
function getStateSelects() {
  return "undefined" == typeof document || "function" != typeof document.querySelectorAll
    ? []
    : Array.from(document.querySelectorAll("select"))
      .filter(select => {
        let fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, .fieldSpec, fieldset"),
          labelText = fieldContainer && _rule.getNormalSectionInfo(fieldContainer)?.labelText || "";
        return STATE_FIELD_LABELS.has(normalizeLabel(labelText))
      })
}
function hasAvatureStateField() {
  return getStateSelects().length > 0
}
function getOptionsSignature(select) {
  return Array
    .from(select.options || [])
    .map(option => normalizeLabel(option.text || option.textContent || ""))
    .join("|")
}
async function waitForAvatureStateOptions(rules, waitOptions = {}) {
  let stateRules = rules.filter(isStateSelectRule),
    initialSelects = stateRules.map(stateRule => stateRule.$input).filter(isSelectElement),
    initialSnapshots = new Map(initialSelects.map(initialSelect => {
      let matchingRule = stateRules.find(candidateRule => candidateRule.$input === initialSelect);
      return [
        initialSelect,
        {
          disabled: initialSelect.disabled,
          optionNodes: Array.from(initialSelect.options || []),
          ruleSignature: (matchingRule?.options || []).map(ruleOption => normalizeLabel(String(ruleOption ?? ""))).join("|")
        }
      ]
    })),
    getCurrentStateSelects = waitOptions.getStateSelects ?? getStateSelects,
    notRequiredOptionsBySelect = new Map,
    observeTarget = initialSelects[0]?.parentElement || initialSelects[0] || ("undefined" != typeof document ? document.body : undefined);
  try {
    return await (0, _observer.waitForCondition)(
      () => {
        let currentStateSelects = getCurrentStateSelects(),
          selectsToCheck = Array.from(new Set([
              ...initialSelects.filter(connectedSelect => false !== connectedSelect.isConnected),
              ...currentStateSelects
            ]))
            .filter(isSelectElement);
        return 0 !== selectsToCheck.length
          && selectsToCheck.every(stateSelect => {
            let snapshot = initialSnapshots.get(stateSelect);
            if (!snapshot) {
              if (hasSelectableStateOption(stateSelect)) return true;
              if (!isNotRequiredStateSelect(stateSelect)) return false;
              let seenOptionNodes = notRequiredOptionsBySelect.get(stateSelect);
              return seenOptionNodes
                ? isFreshNotRequiredStateSelect(stateSelect, seenOptionNodes)
                : (notRequiredOptionsBySelect.set(stateSelect, Array.from(stateSelect.options || [])),
                  false)
            }
            let currentOptionNodes = Array.from(stateSelect.options || []),
              hasOptionNodesChanged = currentOptionNodes.length !== snapshot.optionNodes.length
                || currentOptionNodes.some((optionNode, index) => optionNode !== snapshot.optionNodes[index]),
              hasSignatureChanged = getOptionsSignature(stateSelect) !== snapshot.ruleSignature,
              hasChanged = hasOptionNodesChanged || hasSignatureChanged || stateSelect.disabled !== snapshot.disabled;
            return hasChanged
              && (hasSelectableStateOption(stateSelect) || isFreshNotRequiredStateSelect(stateSelect, snapshot.optionNodes))
          })
      },
      {
        timeout: waitOptions.timeout ?? 2e3,
        interval: waitOptions.interval ?? 50,
        ...observeTarget ? { observeTarget: observeTarget } : {}
      }
    )
  } catch (error) {
    return console.warn("[Avature] failed while waiting for State options:", error),
      false
  }
}
function normalizeChoiceText(value) {
  return String(value ?? "")
    .trim()
    .replace(/[\u2019\u2018]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase()
}
function findExistingOption(select, value, matchOptions = {}) {
  let optionList = Array.from(select.options),
    trimmedValue = value.trim(),
    normalizedValue = normalizeChoiceText(trimmedValue),
    matchedOption = optionList.find(exactOption => {
        let optionText = exactOption.text.trim(),
          optionValue = exactOption.value.trim();
        return optionText === trimmedValue || optionValue === trimmedValue
      })
      ?? null;
  return matchedOption
    || (matchedOption = optionList.find(normalizedOption => {
        let normalizedText = normalizeChoiceText(normalizedOption.text),
          normalizedOptionValue = normalizeChoiceText(normalizedOption.value);
        return normalizedText === normalizedValue || normalizedOptionValue === normalizedValue
      })
      ?? null),
    matchedOption
      || false === matchOptions.allowContains
      || (matchedOption = optionList.find(choiceOption => {
          let choiceText = normalizeChoiceText(choiceOption.text),
            choiceValue = normalizeChoiceText(choiceOption.value);
          return (!!choiceText || !!choiceValue)
            && ((0, _choiceMatch.isExactChoiceMatch)(choiceText, normalizedValue)
              || !!choiceText && (0, _choiceMatch.isExactChoiceMatch)(normalizedValue, choiceText)
              || (0, _choiceMatch.isExactChoiceMatch)(choiceValue, normalizedValue)
              || !!choiceValue && (0, _choiceMatch.isExactChoiceMatch)(normalizedValue, choiceValue))
        })
        ?? null),
    matchedOption
}
function updateSelect2Display(select, displayText) {
  if ("undefined" == typeof document) return;
  let selectId = select.id || select.name;
  if (!selectId) return;
  let fieldContainer = select.closest(".fieldSpec, .datasetField__row, fieldset"),
    renderedSelection = fieldContainer?.querySelector(".select2-selection__rendered")
      || (Array.from(document.querySelectorAll(".select2-selection__rendered"))
          .find(renderedNode => renderedNode.id === `select2-${selectId}-container`)
        ?? null);
  renderedSelection
    && (renderedSelection.textContent = displayText,
      renderedSelection.setAttribute("title", displayText));
  let labelValueElement = document.getElementById(`${selectId}-labelValue`);
  labelValueElement && (labelValueElement.textContent = displayText)
}
function syncSelectElementToExistingOption(select, value, syncOptions = {}) {
  let isSelectEnabled = () => select.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled()) return false;
  let matchedOption = findExistingOption(select, value, { allowContains: syncOptions.allowContains });
  if (!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) return false;
  let isCommitted = () => isSelectEnabled() && matchedOption.selected && select.value === matchedOption.value && select.checkValidity(),
    optionList = Array.from(select.options);
  optionList.forEach(option => {
    option.selected = option === matchedOption
  }),
    select.value = matchedOption.value,
    select.selectedIndex = optionList.indexOf(matchedOption),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true })),
    syncOptions.updateSelect2Display && updateSelect2Display(select, matchedOption.text.trim());
  let ownerWindow = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined);
  if (!ownerWindow) return isCommitted();
  let jQuery = ownerWindow.jQuery || ownerWindow.$;
  if ("function" == typeof jQuery) try {
    jQuery(select).trigger("change")
  } catch {}
  return isCommitted()
}
function isUnselectableSelect2Result(resultOption) {
  let resultText = resultOption.textContent?.trim().toLowerCase() || "";
  return resultOption.classList.contains("select2-results__option--disabled")
    || "true" === resultOption.getAttribute("aria-disabled")
    || !resultText
    || resultText.includes("no results")
    || resultText.includes("searching")
    || resultText.includes("loading")
}
function isLoadingSelect2Result(resultOption) {
  let resultText = resultOption.textContent?.trim().toLowerCase() || "";
  return resultOption.classList.contains("loading-results")
    || resultText.includes("searching")
    || resultText.includes("loading")
}
function collectControlledIds(ids, element) {
  if (element)
    for (let attributeName of ["aria-controls", "aria-owns"]) {
      let attributeValue = element.getAttribute(attributeName) || "";
      attributeValue
        .split(/\s+/)
        .map(rawId => rawId.trim())
        .filter(Boolean)
        .forEach(controlledId => {
          ids.includes(controlledId) || ids.push(controlledId)
        })
    }
}
function isSelect2ResultsList(element) {
  return !!element && (element.classList?.contains("select2-results__options") || "listbox" === element.getAttribute("role"))
}
function resolveSelect2ResultsList(element) {
  return element ? isSelect2ResultsList(element) ? element : element.querySelector(".select2-results__options") : null
}
function findSelect2ResultsList(select, selection, searchInput) {
  let resultsIds = [];
  collectControlledIds(resultsIds, searchInput),
    collectControlledIds(resultsIds, selection);
  let selectId = select.id || select.name;
  for (let resultsId of (selectId && resultsIds.push(`select2-${selectId}-results`),
    resultsIds)) {
    let resultsList = resolveSelect2ResultsList(document.getElementById(resultsId));
    if (resultsList) return resultsList
  }
  for (let selector of [
    ".select2-dropdown .select2-results__options", '.select2-results__options[aria-expanded="true"]',
    '.select2-results__options[aria-hidden="false"]',
    ".select2-container--open .select2-results__options"
  ]) {
    let fallbackList = document.querySelector(selector);
    if (fallbackList) return fallbackList
  }
  return null
}
function findSelect2SearchInput(select, select2Container) {
  let selectId = select.id || select.name;
  if (selectId) {
    let searchField = document.getElementById(`${selectId}-search__field`);
    if (searchField) return searchField
  }
  return select2Container.querySelector(".select2-search__field")
    || document.querySelector(".select2-container--open .select2-search__field")
    || document.querySelector(".select2-dropdown .select2-search__field")
}
function getAvatureSelect2ResultMatchScore(optionText, targetValue) {
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, targetValue) ? 100 : 0
}
function findBestSelect2Result(resultOptions, targetValue) {
  let bestMatch = null;
  for (let resultOption of resultOptions) {
    if (isUnselectableSelect2Result(resultOption)) continue;
    let score = getAvatureSelect2ResultMatchScore(resultOption.textContent?.trim() || "", targetValue);
    score <= 0 || bestMatch && !(score > bestMatch.score) || (bestMatch = { option: resultOption, score: score })
  }
  return bestMatch?.option ?? null
}
function findSelect2ResultByText(resultOptions, text) {
  let normalizedText = normalizeChoiceText(text);
  return normalizedText
    ? resultOptions.find(resultOption => !isUnselectableSelect2Result(resultOption)
        && normalizeChoiceText(resultOption.textContent?.trim() || "") === normalizedText)
      ?? null
    : null
}
function isEmployerLabel(label) {
  let normalizedLabel = normalizeLabel(label).trim();
  return "employer" === normalizedLabel
    || "company" === normalizedLabel
    || "company name" === normalizedLabel
    || normalizedLabel.includes("employer")
}
function findDatasetEntryRow(element) {
  let ancestor = element?.parentElement ?? null;
  for (; ancestor;) {
    let ancestorId = ancestor.id || "",
      ancestorClassName = String(ancestor.className || "");
    if (ancestorId.includes("multipleDatasetEntry_") || ancestorClassName.split(/\s+/).includes("datasetField__row"))
      return ancestor;
    ancestor = ancestor.parentElement
  }
  return null
}
function getDatasetFieldLabelText(fieldContainer) {
  let labelElement = fieldContainer.querySelector("label, legend, .datasetlabelText, .labelText");
  return normalizeLabel(labelElement?.textContent || "").trim()
}
function getTextInput(fieldContainer) {
  return fieldContainer.querySelector('input:not([type="hidden"]), textarea')
}
function findOtherEmployerInput(select) {
  let entryRow = findDatasetEntryRow(select);
  if (!entryRow) return null;
  let fieldContainers = Array.from(entryRow.querySelectorAll(".datasetFieldContainer, .datasetfieldSpec, .fieldSpec")),
    currentContainer = select.closest(".datasetFieldContainer, .datasetfieldSpec, .fieldSpec"),
    currentIndex = currentContainer ? fieldContainers.indexOf(currentContainer) : -1,
    followingContainers = currentIndex >= 0 ? fieldContainers.slice(currentIndex + 1) : fieldContainers;
  for (let fieldContainer of followingContainers) {
    let labelText = getDatasetFieldLabelText(fieldContainer);
    if ("other" !== labelText && !labelText.includes("other employer")) continue;
    let textInput = getTextInput(fieldContainer);
    if (textInput) return textInput
  }
  return null
}
async function fillOtherEmployerInput(select, employerName) {
  let timeout = 2500, startTime = Date.now();
  for (; Date.now() - startTime < timeout;) {
    let otherInput = findOtherEmployerInput(select);
    if (otherInput) return await fillInputTextField(otherInput, employerName), true;
    await (0, _delay.delay)(50)
  }
  return false
}
async function clickSelect2Result(resultOption) {
  resultOption.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    await (0, _delay.delay)(100),
    resultOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    resultOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    resultOption.click(),
    await (0, _delay.delay)(200)
}
async function searchAndSelectExactResult(select, selection, searchInput, searchText, timeout) {
  searchInput.focus(),
    await (0, _delay.delay)(100),
    searchInput.value = searchText,
    searchInput.dispatchEvent(new Event("input", { bubbles: true })),
    searchInput.dispatchEvent(new KeyboardEvent(
      "keyup",
      { bubbles: true, cancelable: true, key: searchText.slice(-1) || "Enter" }
    ));
  let startTime = Date.now(), settledPollCount = 0;
  for (; Date.now() - startTime < timeout;) {
    let resultsList = findSelect2ResultsList(select, selection, searchInput),
      resultOptions = resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : [],
      exactOption = findSelect2ResultByText(resultOptions, searchText);
    if (exactOption) return await clickSelect2Result(exactOption), true;
    let isLoading = resultOptions.some(isLoadingSelect2Result),
      hasSettledResults = resultOptions.length > 0 && !isLoading;
    if (hasSettledResults) {
      if ((settledPollCount += 1) >= 4) break
    } else settledPollCount = 0;
    await (0, _delay.delay)(100)
  }
  return false
}
function getFieldSpecLabel(fieldSpec) {
  return fieldSpec.querySelector("label")
}
function getFieldSpecLabelText(fieldSpec) {
  return normalizeLabel(getFieldSpecLabel(fieldSpec)?.textContent || "")
}
function isCoverLetterFileField(fieldSpec) {
  let labelText = getFieldSpecLabelText(fieldSpec),
    className = fieldSpec.className || "";
  return labelText.includes("cover letter") && !labelText.includes("resume") && /\bFile(Schema)?Field\b/.test(className)
}
function isResumeFileField(fieldSpec) {
  let labelText = getFieldSpecLabelText(fieldSpec),
    className = fieldSpec.className || "",
    fileInput = fieldSpec.querySelector('input[type="file"]'),
    inputId = fileInput?.id || "",
    inputName = fileInput?.name || "";
  return "methodButton--fileFieldSpec" === fieldSpec.id
    || "resumeFile" === inputId
    || "resumeFile" === inputName
    || (labelText.includes("resume") || labelText.includes("cv"))
      && !labelText.includes("cover letter")
      && /\bFile(Schema)?Field\b/.test(className)
}
function findUploadDom(isTargetField) {
  let fieldSpecs = Array.from(document.querySelectorAll(".fieldSpec"));
  for (let fieldSpec of fieldSpecs) {
    if (!isTargetField(fieldSpec)) continue;
    let fileInput = fieldSpec.querySelector('input[type="file"]');
    if (fileInput)
      return {
        container: fieldSpec,
        label: getFieldSpecLabel(fieldSpec),
        input: fileInput,
        uploadedValue: fieldSpec.querySelector("span.screenReaderVisibility, .screenReaderVisibility")
      }
  }
  return { container: null, label: null, input: null, uploadedValue: null }
}
function getAvatureCoverLetterUploadDom() {
  return findUploadDom(isCoverLetterFileField)
}
function getAvatureResumeUploadDom() {
  return findUploadDom(isResumeFileField)
}
function hasAvatureCoverLetterSlot() {
  let{ container: container, input: input } = getAvatureCoverLetterUploadDom();
  return !!container && !!input
}
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#39;"
    )
}
function toEditorHtml(value) {
  let text = String(value ?? "").trim();
  return text ? /<\/?[a-z][\s\S]*>/i.test(text) ? text : `<p>${escapeHtml(text).replace(/\n/g, "<br />")}</p>` : ""
}
async function fillTinymceEditor(textarea, value) {
  let editorId = textarea.id;
  if (!editorId) return false;
  let html = toEditorHtml(value);
  if (!html) return false;
  let win = window;
  if (win?.tinymce?.get) {
    let editorStartTime = Date.now(), editor = null;
    for (; Date.now() - editorStartTime < 2500 && !editor;)
      (editor = win.tinymce.get(editorId)) || await (0, _delay.delay)(100);
    if (editor)
      return textarea.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        editor.focus?.(),
        editor.setContent(html),
        editor.save?.(),
        editor.fire?.("input"),
        editor.fire?.("change"),
        textarea.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
        textarea.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        true
  }
  let iframeId = `${editorId}_ifr`,
    iframeStartTime = Date.now(),
    iframe = null;
  for (; Date.now() - iframeStartTime < 2500 && !iframe;)
    (iframe = document.getElementById(iframeId)) || await (0, _delay.delay)(100);
  let iframeDocument = iframe?.contentDocument,
    iframeBody = iframeDocument?.body;
  return !!iframeBody
    && (textarea.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      iframeBody.innerHTML = html,
      iframeBody.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      iframeBody.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      textarea.value = value,
      textarea.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      textarea.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      true)
}
function isEditableInput(input) {
  return input.isConnected
    && !input.matches(":disabled")
    && !input.readOnly
    && !input.closest('[aria-disabled="true"], [aria-readonly="true"]')
}
function isInputFilledWith(input, expectedValue) {
  return isEditableInput(input)
    && input.value === expectedValue
    && input.checkValidity()
    && "true" !== input.getAttribute("aria-invalid")
}
async function fillInputTextField(input, value) {
  if (!input || !value || "" === value.trim() || !isEditableInput(input)) return false;
  let validationClone = input.cloneNode(false);
  if (validationClone.value = value,
    validationClone.value !== value
      || !validationClone.checkValidity()
      || validationClone.maxLength >= 0 && value.length > validationClone.maxLength
      || (input.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        input.focus(),
        !isEditableInput(input)))
    return false;
  if (input instanceof HTMLTextAreaElement) {
    let isEditorFilled = await fillTinymceEditor(input, value);
    if (isEditorFilled) return await (0, _delay.delay)(100), isInputFilledWith(input, value)
  }
  return await (0, _input.fillDefaultInputField)(input, value),
    await (0, _delay.delay)(100),
    isInputFilledWith(input, value)
}
function isCountryOrStateLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return !(normalizedLabel.includes("code") || normalizedLabel.includes("phone") || normalizedLabel.includes("dial"))
    && (normalizedLabel.includes("country") || normalizedLabel.includes("state"))
}
async function fillSelectField(rule, answers) {
  if (!answers || 0 === answers.length) return;
  let answer = answers[0];
  if ("" === String(answer ?? "").trim()) return;
  let label = rule.label, select = rule.$input;
  if (!select) return;
  let isCountrySelect = select.classList?.contains("countryFieldSelect") ?? false;
  if (!isCountrySelect && isCountryOrStateLabel(label)) {
    let hasExistingSelection = !!select && "" !== select.value && select.selectedIndex > 0;
    if (hasExistingSelection) return
  }
  if (select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    isSelect2Select(select))
    return fillSelect2Field(rule, String(answer));
  let isSynced = syncSelectElementToExistingOption(select, answer, { allowContains: !isCountrySelect });
  if (!isSynced) return false;
  let selectedOption = Array.from(select.options).find(option => option.selected);
  return await (0, _delay.delay)(100),
    !!selectedOption
      && select.isConnected
      && !select.disabled
      && !select.matches(":disabled")
      && !selectedOption.disabled
      && !selectedOption.parentElement?.matches("optgroup:disabled")
      && selectedOption.selected
      && select.value === selectedOption.value
      && select.checkValidity()
}
function normalizeMultiSelectValues(values) {
  let valueList = Array.isArray(values) ? values : [values],
    seenValues = new Set,
    uniqueValues = [];
  for (let rawValue of valueList) {
    let trimmedValue = String(rawValue ?? "").trim();
    if (!trimmedValue) continue;
    let normalizedValue = normalizeChoiceText(trimmedValue);
    seenValues.has(normalizedValue) || (seenValues.add(normalizedValue),
      uniqueValues.push(trimmedValue))
  }
  return uniqueValues.slice(0, 3)
}
function isMultiSelectCommitted(select, expectedValues) {
  if (false === select.isConnected
    || select.disabled
    || select.matches?.(":disabled")
    || "function" == typeof select.checkValidity && !select.checkValidity())
    return false;
  let selectedOptions = Array.from(select.options).filter(option => option.selected);
  return expectedValues.every(expectedValue => selectedOptions.some(selectedOption => normalizeChoiceText(selectedOption.text || "") === normalizeChoiceText(expectedValue)
      || normalizeChoiceText(selectedOption.value || "") === normalizeChoiceText(expectedValue)))
    && selectedOptions.every(chosenOption => !chosenOption.disabled
      && !(chosenOption.parentElement?.tagName === "OPTGROUP" && chosenOption.parentElement.disabled)
      && expectedValues.some(allowedValue => normalizeChoiceText(chosenOption.text || "") === normalizeChoiceText(allowedValue)
        || normalizeChoiceText(chosenOption.value || "") === normalizeChoiceText(allowedValue)))
}
function syncMultiSelectOptions(select, values) {
  if (false === select.isConnected || select.disabled || select.matches?.(":disabled")) return false;
  let optionList = Array.from(select.options),
    enabledOptions = optionList.filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled)),
    matchedOptions = values.map(value => (0, _choiceMatch.findExactChoice)(
      enabledOptions,
      value,
      textOption => textOption.text,
      valueOption => valueOption.value
    ));
  if (matchedOptions.some(matchedOption => !matchedOption)) return false;
  let matchedOptionSet = new Set(matchedOptions);
  for (let selectOption of optionList)
    selectOption.selected = matchedOptionSet.has(selectOption);
  select.dispatchEvent(new Event("change", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true }));
  let ownerWindow = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined),
    jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if ("function" == typeof jQuery) try {
    jQuery(select).trigger("change")
  } catch {}
  return isMultiSelectCommitted(select, values)
}
async function fillMultiSelectField(rule, answers) {
  let values = normalizeMultiSelectValues(answers);
  if (0 === values.length) return;
  let select = rule.$input;
  if (!select) return false;
  if (select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    !isSelect2Select(select))
    return !!syncMultiSelectOptions(select, values) && (await (0, _delay.delay)(100),
      isMultiSelectCommitted(select, values));
  for (let value of values) {
    let isFilled = await fillSelect2Field(rule, value, { skipExistingOptionSync: true });
    if (true !== isFilled) return false
  }
  return true
}
function isSelect2Select(select) {
  if (select.classList?.contains("select2-hidden-accessible") || select.hasAttribute?.("data-select2-id"))
    return true;
  let fieldContainer = select.closest?.(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset") ?? null;
  if (fieldContainer?.querySelector(".select2-container")) return true;
  let selectId = select.id || select.name;
  return !!selectId && !!document.body.querySelector(`.select2-selection.select2Container${CSS.escape(selectId)}`)
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !answers?.length) return false;
  let getCheckboxLabelText = checkbox => {
      let wrappingLabel = checkbox.closest("label");
      if (wrappingLabel) {
        let labelClone = wrappingLabel.cloneNode(true);
        return labelClone.querySelector('input[type="checkbox"]')?.remove(),
          labelClone.textContent?.trim() || ""
      }
      let nextSibling = checkbox.nextElementSibling;
      return nextSibling?.tagName === "SPAN" && nextSibling.textContent?.trim() || ""
    },
    targetCheckboxes = answers.map(answer => (0, _answer2.isAvatureDefaultTermsConsentRule)(rule) && answer === rule.label
      ? checkboxes[0]
      : (0, _choiceMatch.findExactChoice)(checkboxes, answer, getCheckboxLabelText));
  if (targetCheckboxes.some(targetCheckbox => !targetCheckbox)) return false;
  let targetCheckboxSet = new Set(targetCheckboxes),
    isCheckboxEnabled = enabledCandidate => enabledCandidate.isConnected && !enabledCandidate.disabled && !enabledCandidate.matches(":disabled");
  if (checkboxes.some(blockedCandidate => !blockedCandidate.isConnected
    || (targetCheckboxSet.has(blockedCandidate) || blockedCandidate.checked !== targetCheckboxSet.has(blockedCandidate))
      && !isCheckboxEnabled(blockedCandidate))) return false;
  for (let currentCheckbox of (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    checkboxes)) {
    if (!currentCheckbox.isConnected
      || (targetCheckboxSet.has(currentCheckbox) || currentCheckbox.checked !== targetCheckboxSet.has(currentCheckbox))
        && !isCheckboxEnabled(currentCheckbox)) return false;
    currentCheckbox.checked !== targetCheckboxSet.has(currentCheckbox) && currentCheckbox.click()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(verifiedCheckbox => verifiedCheckbox.isConnected
      && verifiedCheckbox.checked === targetCheckboxSet.has(verifiedCheckbox)
      && (!targetCheckboxSet.has(verifiedCheckbox) || isCheckboxEnabled(verifiedCheckbox)))
}
async function fillRadioGroupField(rule, answers) {
  let answer = answers?.[0];
  if (!answer) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchedRadios = [];
  for (let radio of radios) {
    if (!radio.isConnected || radio.matches(":disabled")) continue;
    let optionName = "";
    if (radio.getAttribute("data-option-name")) optionName = radio.getAttribute("data-option-name")?.trim() || "";
    else if (radio.id) {
      let labelForRadio = radioParent.querySelector(`label[for="${CSS.escape(radio.id)}"]`);
      labelForRadio && (optionName = labelForRadio.textContent?.trim() || "")
    }
    if (!optionName) {
      let siblingLabel = radio.parentElement?.querySelector("label");
      siblingLabel && (optionName = siblingLabel.textContent?.trim() || "")
    }
    optionName.toLowerCase().trim() === answer.toLowerCase().trim() && matchedRadios.push(radio)
  }
  if (1 !== matchedRadios.length) return false;
  let targetRadio = matchedRadios[0], targetLabel = null;
  return targetRadio.id && (targetLabel = radioParent.querySelector(`label[for="${CSS.escape(targetRadio.id)}"]`)),
    targetLabel || (targetLabel = targetRadio.parentElement?.querySelector("label") || null),
    !targetRadio.checked
      && (targetRadio.checked = true,
        targetRadio.dispatchEvent(new Event("change", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("click", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetLabel && targetLabel.click()),
    await (0, _delay.delay)(100),
    targetRadio.isConnected
      && !targetRadio.matches(":disabled")
      && targetRadio.checked
      && targetRadio.validity?.valid !== false
}
async function fillDateField(input, value) {
  if (!input || "string" != typeof value || "" === value.trim()) return false;
  let isInputEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!isInputEditable()) return false;
  let normalizedValue = (0, _date.normalizeAvatureDateFillValue)(input, value.trim());
  return !!normalizedValue
    && (value = normalizedValue,
      input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(100),
      isInputEditable() && input.value === normalizedValue && input.validity?.valid !== false)
}
function createRecordResultTracker(sectionReporter, recordIndex, sectionRules, record) {
  let latestSectionResult;
  let recordCallbacks = sectionReporter.forRecord(recordIndex, sectionRules);
  return {
    callbacks: {
      onSectionResultChanged(sectionResult) {
        latestSectionResult = sectionResult,
          recordCallbacks.onSectionResultChanged?.(sectionResult)
      }
    },
    refreshEndDate(endDateResult) {
      let firstRow = latestSectionResult?.rows[0];
      if (!endDateResult || !latestSectionResult || !firstRow) return;
      let endDateField = firstRow.fields.find(field => ["end", "end date"].includes(normalizeLabel(field.label))),
        endDateLabel = endDateField?.label ?? "End Date",
        sectionRule = sectionRules[0],
        endDateRule = sectionRule.children.find(childRule => ["end", "end date"].includes(normalizeLabel(childRule.label)));
      endDateRule
        ? endDateRule.$input = endDateResult.input
        : sectionRule.children.push({
          type: _enums.FIELD_TYPE.DATE,
          label: endDateLabel,
          $input: endDateResult.input,
          required: false
        }),
        sectionReporter.forRecord(recordIndex, sectionRules);
      let resultReporter = (0, _answer.createSectionResultReporter)(latestSectionResult.type, recordCallbacks);
      resultReporter.setLabel(latestSectionResult.label);
      let row = resultReporter.ensureRow(0, record);
      for (let rowField of firstRow.fields)
        resultReporter.updateField(row, rowField.label, rowField.value, rowField.status);
      resultReporter.updateField(
        row,
        endDateLabel,
        endDateResult.value,
        endDateField?.status === "skipped" ? "skipped" : endDateResult.filled ? "filled" : "missed"
      ),
        resultReporter.emit()
    }
  }
}
async function fillEducationFields(rules, educations, operationConfig, taskQueue, updateFilledProgress, resolveEducationField, updateSectionResult) {
  let sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
    "education",
    { updateSectionResult: updateSectionResult },
    "Education"
  );
  function findEducationRule(ruleList) {
    return ruleList.find(rule => rule.type === _enums.FIELD_TYPE.EDUCATION) ?? null
  }
  function getEducationWrapper(sectionRule) {
    let children = sectionRule.children || [],
      anchorElement = children[0]?.$input || children[0]?.$label || sectionRule?.$label,
      datasetRow = anchorElement?.closest("fieldset.datasetField__row");
    return anchorElement?.closest(".multipleDatasetWrapper")
      || anchorElement?.closest(".multipleDataset")
      || datasetRow?.parentElement
      || datasetRow
      || (0, _xpath.getFirstOrderedNodeSafe)(
        './/div[contains(@class, "multipleDatasetWrapper")]',
        document.body
      )
  }
  let entryXPath = './/div[contains(@id, "multipleDatasetEntry_") and not(contains(@id, "_sample")) and not(contains(@class, "TableSampleRow"))] | .//fieldset[contains(@class, "datasetField__row") and not(contains(@class, "datasetField__row--sample"))]';
  async function ensureEducationEntry(wrapper, entryIndex) {
    let entryNodes = (0, _xpath.getOrderedNodesSafe)(entryXPath, wrapper);
    return entryIndex < entryNodes.length
      ? entryNodes[entryIndex]
      : (await (0, _rule.addEduExp)(wrapper),
        await (0, _delay.delay)(300),
        (entryNodes = (0, _xpath.getOrderedNodesSafe)(entryXPath, wrapper))[entryIndex] ?? null)
  }
  function dedupeChildRules(children) {
    let seenKeys = new Set, uniqueChildren = [];
    for (let child of children) {
      let normalizedLabel = normalizeLabel(child.label || "");
      if (!normalizedLabel) {
        uniqueChildren.push(child);
        continue
      }
      let dedupeKey = `${child.type}:${normalizedLabel}`;
      seenKeys.has(dedupeKey) || (seenKeys.add(dedupeKey), uniqueChildren.push(child))
    }
    return uniqueChildren
  }
  function wrapSelectHandlers(handlers, recordIndex, resolveField) {
    let lastFilledValueByInput = new WeakMap,
      getRecordValue = (valueRule, valueRecord) => (0, _answer.findValueInRecord)(valueRule.label, valueRecord),
      fillSelectLikeField = async(fieldRule, fieldRecord, fieldType) => {
        let rawValue;
        let resolveResult = await resolveField?.(fieldRule, fieldRecord, recordIndex);
        if ("handled" === resolveResult) return true;
        try {
          rawValue = getRecordValue(fieldRule, fieldRecord)
        } catch {
          return
        }
        let answerText = Array.isArray(rawValue) ? rawValue[0] : String(rawValue);
        if (!answerText) return;
        let input = fieldRule.$input;
        if (input?.scrollIntoView({ behavior: "smooth", block: "center" }),
          await (0, _delay.delay)(200),
          input && lastFilledValueByInput.get(input) === answerText)
          return;
        if (input && lastFilledValueByInput.set(input, answerText),
          input instanceof HTMLSelectElement && isSelect2Select(input)) return fillSelect2Field(fieldRule, answerText);
        let handler = handlers[fieldType];
        if (handler) return handler(fieldRule, fieldRecord);
        if (fieldType === _enums.FIELD_TYPE.LISTBOX && handlers[_enums.FIELD_TYPE.SELECT]) {
          let listboxAsSelectRule = fieldRule;
          return handlers[_enums.FIELD_TYPE.SELECT]?.(listboxAsSelectRule, fieldRecord)
        }
      },
      fillMultiSelectLikeField = async(multiRule, multiRecord) => {
        let multiResolveResult = await resolveField?.(multiRule, multiRecord, recordIndex);
        return "handled" === multiResolveResult || handlers[_enums.FIELD_TYPE.MULTI_SELECT]?.(multiRule, multiRecord)
      };
    return {
      ...handlers,
      [_enums.FIELD_TYPE.SELECT]: (selectRule, selectRecord) => fillSelectLikeField(selectRule, selectRecord, _enums.FIELD_TYPE.SELECT),
      [_enums.FIELD_TYPE.LISTBOX]: (listboxRule, listboxRecord) => fillSelectLikeField(listboxRule, listboxRecord, _enums.FIELD_TYPE.LISTBOX),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (multiSelectRule, multiSelectRecord) => fillMultiSelectLikeField(multiSelectRule, multiSelectRecord)
    }
  }
  async function fillEducationEntry(entry, children, education, index, handlers, queue, resolveField) {
    let sectionRules = [{
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: children
      }],
      resultTracker = createRecordResultTracker(sectionReporter, index, sectionRules, education),
      operations = (0, _answer.getEducationOperations)(
        sectionRules,
        [education],
        wrapSelectHandlers(handlers, index, resolveField),
        undefined,
        resultTracker.callbacks
      );
    operations.forEach(operation => queue.add(operation)),
      await queue.run(),
      await (0, _delay.delay)(300);
    let endDateResult = await fillEndDateIfNeeded(entry, education);
    resultTracker.refreshEndDate(endDateResult),
      await (0, _delay.delay)(300)
  }
  let educationRule = findEducationRule(rules);
  if (!educationRule) return console.warn("No education rule found"), false;
  let datasetWrapper = getEducationWrapper(educationRule);
  if (!datasetWrapper) return console.warn("No multipleDatasetWrapper found for education"),
    false;
  let hasFilledAny = false;
  for (let i = 0; i < educations.length; i++) {
    let entryElement = await ensureEducationEntry(datasetWrapper, i);
    if (!entryElement) continue;
    let childRules = dedupeChildRules(buildChildrenByLabel(entryElement, educationRule.children || []));
    0 !== childRules.length
      && (await fillEducationEntry(
        entryElement,
        childRules,
        educations[i],
        i,
        operationConfig,
        taskQueue,
        resolveEducationField
      ),
        hasFilledAny = true)
  }
  return hasFilledAny && updateFilledProgress("Education"), hasFilledAny
}
async function fillEmploymentFields(rules, employments, operationConfig, taskQueue, updateFilledProgress, updateSectionResult) {
  if (!Array.isArray(employments) || 0 === employments.length) return false;
  let sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
    "employment",
    { updateSectionResult: updateSectionResult },
    "Employment"
  );
  function findEmploymentRule(ruleList) {
    return ruleList.find(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT) ?? null
  }
  function getEmploymentWrapper(sectionRule) {
    let children = sectionRule.children || [],
      anchorElement = children[0]?.$input || children[0]?.$label || sectionRule?.$label,
      datasetRow = anchorElement?.closest("fieldset.datasetField__row");
    return anchorElement?.closest(".datasetcontent, .multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField")
      || datasetRow?.parentElement
      || datasetRow
  }
  async function ensureEmploymentEntry(wrapper, entryIndex) {
    let entryNodes = (0, _datasetEntries.getAvatureDatasetEntries)(wrapper);
    if (entryIndex < entryNodes.length) return entryNodes[entryIndex];
    let addScope = (0, _datasetEntries.getAvatureDatasetAddScope)(wrapper);
    return addScope
      ? (await (0, _rule.addEduExp)(addScope),
        await (0, _delay.delay)(500),
        (entryNodes = (0, _datasetEntries.getAvatureDatasetEntries)(wrapper))[entryIndex] ?? null)
      : null
  }
  function dedupeChildRules(children) {
    let seenKeys = new Set, uniqueChildren = [];
    for (let child of children) {
      let normalizedLabel = normalizeLabel(child.label || "");
      if (!normalizedLabel) {
        uniqueChildren.push(child);
        continue
      }
      let dedupeKey = `${child.type}:${normalizedLabel}`;
      seenKeys.has(dedupeKey) || (seenKeys.add(dedupeKey), uniqueChildren.push(child))
    }
    return uniqueChildren
  }
  function wrapSelectHandlers(handlers) {
    let lastFilledValueByInput = new WeakMap,
      getRecordValue = (valueRule, valueRecord) => (0, _answer.findValueInRecord)(valueRule.label, valueRecord),
      fillSelectLikeField = async(fieldRule, fieldRecord, fieldType) => {
        let rawValue;
        try {
          rawValue = getRecordValue(fieldRule, fieldRecord)
        } catch {
          return
        }
        let answerText = Array.isArray(rawValue) ? rawValue[0] : String(rawValue);
        if (!answerText) return;
        let input = fieldRule.$input;
        if (input?.scrollIntoView({ behavior: "smooth", block: "center" }),
          await (0, _delay.delay)(200),
          input && lastFilledValueByInput.get(input) === answerText)
          return;
        if (input && lastFilledValueByInput.set(input, answerText),
          input instanceof HTMLSelectElement && isSelect2Select(input)) return fillSelect2Field(fieldRule, answerText);
        let handler = handlers[fieldType];
        if (handler) return handler(fieldRule, fieldRecord);
        if (fieldType === _enums.FIELD_TYPE.LISTBOX && handlers[_enums.FIELD_TYPE.SELECT]) {
          let listboxAsSelectRule = fieldRule;
          return handlers[_enums.FIELD_TYPE.SELECT]?.(listboxAsSelectRule, fieldRecord)
        }
      };
    return {
      ...handlers,
      [_enums.FIELD_TYPE.SELECT]: (selectRule, selectRecord) => fillSelectLikeField(selectRule, selectRecord, _enums.FIELD_TYPE.SELECT),
      [_enums.FIELD_TYPE.LISTBOX]: (listboxRule, listboxRecord) => fillSelectLikeField(listboxRule, listboxRecord, _enums.FIELD_TYPE.LISTBOX)
    }
  }
  async function fillEmploymentEntry(entry, children, employment, index, handlers, queue) {
    let sectionRules = [{
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "Employment",
        required: true,
        children: children
      }],
      resultTracker = createRecordResultTracker(sectionReporter, index, sectionRules, employment),
      operations = (0, _answer.getEmploymentOperations)(
        sectionRules,
        [employment],
        wrapSelectHandlers(handlers),
        undefined,
        resultTracker.callbacks
      );
    operations.forEach(operation => queue.add(operation)),
      await queue.run(),
      await (0, _delay.delay)(300);
    let endDateResult = await fillEndDateIfNeeded(entry, employment);
    resultTracker.refreshEndDate(endDateResult),
      await (0, _delay.delay)(300)
  }
  let employmentRule = findEmploymentRule(rules);
  if (!employmentRule) return console.warn("No education rule found"), false;
  let hasAnswerValue = value => "string" == typeof value
    ? value.trim().length > 0
    : "number" == typeof value
      ? Number.isFinite(value)
      : Array.isArray(value)
        && value.some(item => "string" == typeof item ? item.trim().length > 0 : "number" == typeof item && Number.isFinite(item));
  if (!employments.every(employmentRecord => employmentRecord
    && "object" == typeof employmentRecord
    && !Array.isArray(employmentRecord)
    && (employmentRule.children || []).some(childRule => {
      try {
        return hasAnswerValue((0, _answer.findValueInRecord)(childRule.label, employmentRecord))
      } catch {
        return false
      }
    })))
    return false;
  let datasetWrapper = getEmploymentWrapper(employmentRule);
  if (!datasetWrapper) return console.warn("No multipleDatasetWrapper found for employment"),
    false;
  if (!await (0, _datasetEntries.trimAvatureDatasetEntries)(datasetWrapper, employments.length))
    return console.warn("[Avature][Employment] native row removal did not reconcile the dataset"),
      false;
  let hasFilledAny = false;
  for (let i = 0; i < employments.length; i++) {
    let entryElement = await ensureEmploymentEntry(datasetWrapper, i);
    if (!entryElement) continue;
    let childRules = dedupeChildRules(buildChildrenByLabel(entryElement, employmentRule.children || []));
    0 !== childRules.length
      && (await fillEmploymentEntry(entryElement, childRules, employments[i], i, operationConfig, taskQueue),
        hasFilledAny = true)
  }
  return hasFilledAny && updateFilledProgress("Employment"),
    hasFilledAny
}
function shouldAcceptAgreement(rule, record) {
  if (!rule || !record) return false;
  try {
    let rawValue = (0, _answer.findValueInRecord)(rule.label, record),
      valueList = Array.isArray(rawValue) ? rawValue : [rawValue];
    return valueList.some(item => isAffirmativeValue(item, rule.label))
  } catch {
    return false
  }
}
function isAffirmativeValue(value, label) {
  if (true === value) return true;
  if (false === value) return false;
  let normalizedValue = normalizeLabel(String(value ?? ""));
  return !!normalizedValue && (["true", "yes", "y", "1"].includes(normalizedValue) || normalizedValue === normalizeLabel(label))
}
function findCheckboxRule(checkbox, rules) {
  return rules.find(rule => {
    let checkboxes = rule.$checkboxs || [];
    return rule.type === _enums.FIELD_TYPE.CHECKBOX && (rule.$input === checkbox || checkboxes.includes(checkbox))
  })
}
async function fillAgreementField(rules = [], record = {}) {
  let agreementCheckboxes = (0, _xpath.getOrderedNodesSafe)(
    './/div[contains(@class, "AcceptCheckboxFieldContainer")]//input[@type="checkbox"]',
    document.body
  );
  for (let checkbox of agreementCheckboxes)
    if (checkbox && "checkbox" === checkbox.type) {
      let checkboxRule = findCheckboxRule(checkbox, rules);
      if (!shouldAcceptAgreement(checkboxRule, record)) continue;
      if (checkboxRule && (0, _answer2.isAvatureDefaultTermsConsentRule)(checkboxRule)) {
        await fillCheckboxField(checkboxRule, [checkboxRule.label]);
        continue
      }
      checkbox.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        checkbox.checked = true,
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100)
    }
}
function buildChildrenByLabel(row, children) {
  let rowInfos = (0, _rule.collectDatasetRowInfo)(row),
    rowInfoByLabel = new Map(rowInfos.map(info => [normalizeLabel(info.labelText), info])),
    childRules = [];
  for (let child of children) {
    let normalizedLabel = normalizeLabel(child.label || "");
    if (!normalizedLabel) continue;
    let rowInfo = rowInfoByLabel.get(normalizedLabel);
    if (!rowInfo) continue;
    let rule = (0, _rule.getRule)(rowInfo.row, rowInfo.labelElement, child.label, rowInfo.required);
    rule && childRules.push(rule)
  }
  return childRules
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileMethodButton = document.querySelector("#methodButton--file"),
    fileFieldSet = document.querySelector("#methodButton--fileFieldSetContainer");
  if (fileMethodButton && (!fileFieldSet || "none" === fileFieldSet.style.display))
    console.info(
      "[Avature][ResumeUpload] activate-method",
      { selector: "#methodButton--file", fieldset: fileFieldSet?.id || null }
    ),
      fileFieldSet && (fileFieldSet.style.display = "block"),
      await (0, _delay.delay)(100),
      await (0, _delay.delay)(200);
  else {
    let resumeFileField = (0, _xpath.getFirstOrderedNodeSafe)('.//div[@id="resumeFileField"]', document.body);
    resumeFileField
      && (resumeFileField.style.display = "block",
        await (0, _delay.delay)(100),
        await (0, _delay.delay)(200))
  }
  let resumeUploadDom = getAvatureResumeUploadDom(),
    fileInputs = Array.from(document.querySelectorAll('input[type="file"]')),
    fileInput = resumeUploadDom.input || (1 === fileInputs.length ? fileInputs[0] : null);
  if (!fileInput)
    return console.warn("[Avature][ResumeUpload] input-not-found", { fileInputCount: fileInputs.length }),
      false;
  {
    console.info("[Avature][ResumeUpload] input-selected", {
      id: fileInput.id || null,
      name: fileInput.name || null,
      source: resumeUploadDom.input ? "resume-field" : "single-file-fallback"
    }),
      await (0, _dom.uploadFiles)(
        fileInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Resume/CV"
      ),
      await (0, _observer.waitForCondition)(
        () => !!findResumeUploadButton(),
        { timeout: 3e3, observeTarget: document.body }
      );
    let uploadButton = findResumeUploadButton();
    return uploadButton
      && (uploadButton.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        uploadButton.click(),
        await (0, _delay.delay)(200)),
      !!fileInput.files?.length
  }
}
function findResumeUploadButton() {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[@id="uploadFileResume" and not(@disabled)] | .//div[@id="uploadFileResumeContainer"]//button[contains(@class, "button--primary") and not(@disabled)]',
    document.body
  )
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let{ container: container, input: input } = getAvatureCoverLetterUploadDom();
  if (!container || !input) return false;
  await (0, _dom.uploadFiles)(
    input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Cover Letter"
  );
  let isUploaded = await (0, _observer.waitForCondition)(
    () => {
      let uploadedValue = getAvatureCoverLetterUploadDom().uploadedValue,
        uploadedText = uploadedValue?.textContent?.trim() || "";
      return !!uploadedText
    },
    { timeout: 5e3, interval: 100, observeTarget: container }
  );
  return isUploaded
}
async function fillSelect2Field(rule, value, fillOptions = {}) {
  if (!value || "" === value.trim()) return false;
  let timeout = 5e3, searchText = value, select = rule.$input;
  if (!select || false === select.isConnected || select.disabled || select.matches?.(":disabled")) return false;
  let selectId = select.id || select.name;
  if (!selectId) return false;
  if (!fillOptions.skipExistingOptionSync) {
    let isSynced = syncSelectElementToExistingOption(
      select,
      value,
      { allowContains: false, updateSelect2Display: true }
    );
    if (isSynced) return await (0, _delay.delay)(100), true
  }
  select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(200);
  let select2Container = null,
    selectionByClass = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//span[contains(@class, "select2-selection") and contains(@class, "select2Container${selectId}")]`,
      document.body
    );
  if (selectionByClass && (select2Container = selectionByClass.closest(".select2-container")),
    !select2Container) {
    let fieldContainer = select.closest(".fieldSpecContainer, .datasetFieldContainer, .datasetfieldSpec, fieldset");
    fieldContainer
      && (select2Container = (0, _xpath.getFirstOrderedNodeSafe)(
        './/span[contains(@class, "select2-container")]',
        fieldContainer
      ))
  }
  if (!select2Container) return false;
  let selection = select2Container.querySelector(".select2-selection");
  if (!selection) return false;
  selection.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    selection.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    selection.click(),
    await (0, _delay.delay)(300);
  let openStartTime = Date.now(), searchInput = null;
  for (; Date.now() - openStartTime < timeout && !(searchInput = findSelect2SearchInput(select, select2Container));)
    await (0, _delay.delay)(50);
  if (!searchInput) return false;
  searchInput.focus(),
    await (0, _delay.delay)(100),
    searchInput.value = searchText,
    searchInput.dispatchEvent(new Event("input", { bubbles: true })),
    searchInput.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    await (0, _delay.delay)(500);
  let searchStartTime = Date.now(),
    matchedOption = null,
    resultsList = null,
    latestResultOptions = [];
  for (; Date.now() - searchStartTime < timeout;) {
    resultsList = findSelect2ResultsList(select, selection, searchInput);
    let resultOptions = resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : [];
    latestResultOptions = resultOptions;
    let bestOption = findBestSelect2Result(resultOptions, searchText);
    if (bestOption) {
      matchedOption = bestOption;
      break
    }
    if ((matchedOption = resultsList?.querySelector(".select2-results__option--highlighted")
          || document.querySelector(".select2-container--open .select2-results__option--highlighted"))
        && !isUnselectableSelect2Result(matchedOption)
        && getAvatureSelect2ResultMatchScore(matchedOption.textContent?.trim() || "", searchText) > 0
      || resultOptions.length > 0 && !resultOptions.some(isLoadingSelect2Result) && Date.now() - searchStartTime >= 250)
      break;
    await (0, _delay.delay)(50)
  }
  if (!matchedOption
    || isUnselectableSelect2Result(matchedOption)
    || 0 >= getAvatureSelect2ResultMatchScore(matchedOption.textContent?.trim() || "", searchText)) {
    let otherOption = findSelect2ResultByText(latestResultOptions, "Other");
    if (otherOption && isEmployerLabel(rule.label)) return await clickSelect2Result(otherOption),
      fillOtherEmployerInput(select, searchText);
    if (isEmployerLabel(rule.label)) {
      let isOtherSelected = await searchAndSelectExactResult(select, selection, searchInput, "Other", timeout);
      if (isOtherSelected) return fillOtherEmployerInput(select, searchText)
    }
    let escapeEvent = new KeyboardEvent("keydown", { bubbles: true });
    return Object.defineProperty(escapeEvent, "key", { value: "Escape" }),
      searchInput.dispatchEvent(escapeEvent),
      false
  }
  await clickSelect2Result(matchedOption),
    await (0, _delay.delay)(100);
  let selectedText = getSelect2ResultText(matchedOption),
    committedOptions = Array.from(select.selectedOptions)
      .filter(selectedOption => normalizeChoiceText(selectedOption.text) === normalizeChoiceText(selectedText));
  return select.isConnected
    && !select.disabled
    && !select.matches(":disabled")
    && select.checkValidity()
    && "true" !== select.getAttribute("aria-invalid")
    && 1 === committedOptions.length
    && !committedOptions[0].disabled
    && !committedOptions[0].closest("optgroup[disabled]")
}
function getSelectedOptionText(select) {
  let optionList = Array.from(select.options || []),
    selectedOption = optionList.find(option => option.selected)
      || optionList[select.selectedIndex]
      || optionList.find(valueOption => valueOption.value === select.value);
  if (selectedOption) return String(selectedOption.textContent ?? selectedOption.text ?? "").trim();
  let renderedSelection = findSelect2Selection(select)?.querySelector(".select2-selection__rendered");
  return cleanSelectionText(renderedSelection?.textContent?.trim() || "")
}
function matchesAnyCandidate(text, candidates) {
  let normalizedText = normalizeChoiceText(text);
  return !!normalizedText && candidates.some(candidate => normalizeChoiceText(candidate) === normalizedText)
}
function findUniqueCandidateResult(resultOptions, candidates) {
  let matchingOptions = resultOptions.filter(resultOption => !isUnselectableSelect2Result(resultOption) && matchesAnyCandidate(getSelect2ResultText(resultOption), candidates));
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
function getResultsSignature(resultOptions) {
  return resultOptions
    .filter(resultOption => !isUnselectableSelect2Result(resultOption))
    .map(enabledOption => `${getSelect2ResultValue(enabledOption)}\u0000${getSelect2ResultText(enabledOption)}`)
    .join("\x01")
}
async function restoreSelectedOption(select, originalText) {
  let isSynced = syncSelectElementToExistingOption(
    select,
    originalText,
    { allowContains: false, updateSelect2Display: true }
  );
  return !!isSynced && getSelectedOptionText(select) === originalText
}
async function fillAvatureGeographicCountryField(select, country, countryAliases = [country]) {
  let countryName = String(country ?? "").trim();
  if (!select || !countryName) return false;
  let candidates = Array.from(new Set([countryName, ...countryAliases].map(alias => String(alias).trim())))
      .filter(Boolean),
    originalSelection = getSelectedOptionText(select),
    hasChangedSelection = false,
    isSelect2 = isSelect2Select(select);
  if (console.info("[Avature][Country] prefill-start", {
    candidateCount: candidates.length,
    current: originalSelection,
    select2: isSelect2
  }),
    matchesAnyCandidate(originalSelection, candidates))
    return console.info("[Avature][Country] already-selected", { current: originalSelection }),
      true;
  for (let candidate of candidates) {
    let isSynced = syncSelectElementToExistingOption(
      select,
      candidate,
      { allowContains: false, updateSelect2Display: true }
    );
    if (isSynced && matchesAnyCandidate(getSelectedOptionText(select), candidates))
      return console.info(
        "[Avature][Country] native-committed",
        { selected: getSelectedOptionText(select) }
      ),
        true;
    isSynced && (hasChangedSelection = true)
  }
  if (!isSelect2)
    return hasChangedSelection && await restoreSelectedOption(select, originalSelection),
      console.warn("[Avature][Country] native-exact-match-missing", {
        candidateCount: candidates.length,
        current: getSelectedOptionText(select),
        restored: hasChangedSelection
      }),
      false;
  let searchInput = null;
  try {
    let select2Search = await openSelect2Search(select);
    if (!select2Search) return false;
    for (let searchCandidate of (searchInput = select2Search.searchInput, candidates)) {
      let initialSignature = getResultsSignature(getSelect2ResultOptions(select, select2Search.selection, searchInput));
      typeSelect2SearchText(searchInput, searchCandidate);
      let startTime = Date.now(),
        previousSignature = initialSignature,
        stablePollCount = 0;
      for (; Date.now() - startTime < 5e3;) {
        let resultOptions = getSelect2ResultOptions(select, select2Search.selection, searchInput),
          isLoading = resultOptions.some(isLoadingSelect2Result),
          currentSignature = getResultsSignature(resultOptions);
        currentSignature && currentSignature === previousSignature ? stablePollCount += 1 : stablePollCount = 0,
          previousSignature = currentSignature;
        let matchedOption = findUniqueCandidateResult(resultOptions, candidates),
          hasResultsChanged = currentSignature !== initialSignature;
        if (matchedOption
          && !isLoading
          && hasResultsChanged
          && stablePollCount >= 1
          && (await clickSelect2Result(matchedOption),
            hasChangedSelection = true,
            matchesAnyCandidate(getSelectedOptionText(select), candidates)))
          return console.info(
            "[Avature][Country] select2-committed",
            { selected: getSelectedOptionText(select) }
          ),
            true;
        if (currentSignature && !isLoading && hasResultsChanged && stablePollCount >= 2) break;
        await (0, _delay.delay)(100)
      }
    }
  } finally {
    closeAvatureSelect2Search(select, searchInput)
  }
  let isRestored = await restoreSelectedOption(select, originalSelection);
  return isRestored || console.warn(
    "[Avature][Country] rollback-failed",
    { reason: "original-selection-not-restored" }
  ),
    console.warn("[Avature][Country] select2-exact-match-missing", {
      candidateCount: candidates.length,
      current: getSelectedOptionText(select),
      restored: isRestored
    }),
    false
}
function findSelect2Selection(select) {
  let selectId = select.id || select.name;
  if (!selectId) return null;
  let fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset"),
    selection = Array.from(fieldContainer?.querySelectorAll(".select2-selection") || [])
      .find(selectionNode => selectionNode.classList.contains(`select2Container${selectId}`));
  return selection || document.querySelector(`.select2-selection.select2Container${selectId}`) || null
}
function findVisibleSelect2SearchInput(select) {
  let selectId = select.id || select.name;
  if (!selectId) return null;
  let resultsId = `select2-${selectId}-results`;
  return Array.from(document.querySelectorAll(".select2-search__field"))
      .find(searchField => null !== searchField.offsetParent
        && (searchField.getAttribute("aria-controls") === resultsId || searchField.id === `${selectId}-search__field`))
    || null
}
function getSelect2ResultValue(resultOption) {
  let rawValue = resultOption.getAttribute("data-value")
      || resultOption.getAttribute("value")
      || resultOption.id
      || resultOption.getAttribute("data-select2-id")
      || "",
    value = rawValue.match(/^li(.+)$/i)?.[1] || rawValue;
  return value.trim()
}
function getSelect2ResultText(resultOption) {
  return (resultOption.textContent || "").replace(/\s+/g, " ").trim()
}
function cleanSelectionText(text) {
  return text.replace(/\s*\u00d7\s*$/u, "").replace(/\s+/g, " ").trim()
}
function splitSelectionTexts(text) {
  return text.split("×").map(part => cleanSelectionText(part)).filter(Boolean)
}
function selectionTextMatches(displayText, expectedText, isMultiple) {
  return isMultiple
    ? splitSelectionTexts(displayText).includes(expectedText)
    : cleanSelectionText(displayText) === expectedText
}
function getSelect2ResultOptions(select, selection, searchInput) {
  let resultsList = findSelect2ResultsList(select, selection, searchInput);
  return resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : []
}
function buildInstitutionCandidates(select, resultOptions) {
  let fieldKey = select.id || select.name || "field", candidates = [];
  for (let[index, resultOption]of resultOptions.entries()) {
    if (isUnselectableSelect2Result(resultOption)) continue;
    let value = getSelect2ResultValue(resultOption),
      text = getSelect2ResultText(resultOption);
    value
      && text
      && candidates.push({
        candidate_key: `avature-${fieldKey}-${index}`.slice(0, 128),
        value: value,
        text: text
      })
  }
  return candidates.slice(0, 25)
}
async function openSelect2Search(select) {
  let selection = findSelect2Selection(select);
  if (!selection)
    return console.warn(
      "[Avature][Education] select2-open-failed",
      JSON.stringify({ phase: "selection", selectId: select.id || "" })
    ),
      null;
  let visibleSearchInput = findVisibleSelect2SearchInput(select);
  if (visibleSearchInput) return { selection: selection, searchInput: visibleSearchInput };
  selection.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    selection.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    selection.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    selection.click();
  let select2Container = selection.closest(".select2-container"),
    findSearchInput = () => select2Container ? findSelect2SearchInput(select, select2Container) : null,
    startTime = Date.now();
  for (; Date.now() - startTime < 2500;) {
    let searchInput = findSearchInput();
    if (searchInput) return { selection: selection, searchInput: searchInput };
    await (0, _delay.delay)(50)
  }
  let ownerWindow = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined),
    jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if ("function" == typeof jQuery) try {
    jQuery(select).select2?.("open")
  } catch {}
  selection.focus(),
    selection.dispatchEvent(new KeyboardEvent(
      "keydown",
      { bubbles: true, cancelable: true, key: "ArrowDown", code: "ArrowDown" }
    )),
    await (0, _delay.delay)(300);
  let searchInputAfterArrow = findSearchInput();
  if (searchInputAfterArrow) return { selection: selection, searchInput: searchInputAfterArrow };
  for (selection.focus(), selection.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter", code: "Enter" })); Date.now() - startTime < 5e3;) {
    let searchInputAfterEnter = findSearchInput();
    if (searchInputAfterEnter) return { selection: selection, searchInput: searchInputAfterEnter };
    await (0, _delay.delay)(50)
  }
  return console.warn(
    "[Avature][Education] select2-open-failed",
    JSON.stringify({
      phase: "search-input",
      selectId: select.id || "",
      hasOpenContainer: !!document.querySelector(".select2-container--open"),
      visibleSearchInputCount: Array.from(document.querySelectorAll(".select2-search__field")).filter(searchField => null !== searchField.offsetParent).length,
      dropdownCount: document.querySelectorAll(".select2-dropdown").length
    })
  ),
    null
}
function closeAvatureSelect2Search(select, searchInput) {
  let ownerWindow = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined),
    jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if ("function" == typeof jQuery) try {
    jQuery(select).select2?.("close")
  } catch {}
  let selection = findSelect2Selection(select);
  if (selection
    && document.querySelector(".select2-container--open")
    && (selection.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      selection.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      selection.click()),
    searchInput) {
    let escapeEvent = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Escape", code: "Escape" });
    for (let[property, keyCode]of [["which", 27], ["keyCode", 27]])
      try {
        Object.defineProperty(escapeEvent, property, { value: keyCode })
      } catch {}
    searchInput.dispatchEvent(escapeEvent),
      searchInput.dispatchEvent(new Event("focusout", { bubbles: true })),
      searchInput.blur()
  }
}
function typeSelect2SearchText(searchInput, searchText) {
  searchInput.focus(),
    searchInput.value = searchText,
    searchInput.dispatchEvent(new Event("input", { bubbles: true })),
    searchInput.dispatchEvent(new KeyboardEvent(
      "keyup",
      { bubbles: true, cancelable: true, key: searchText.slice(-1) || "Enter" }
    ))
}
async function captureAvatureInstitutionCandidates(select, searchText, keepOpen = false) {
  if (!select || !searchText.trim()) return { status: "failed", candidates: [] };
  let searchInput = null;
  try {
    let select2Search = await openSelect2Search(select);
    if (!select2Search)
      return console.warn(
        "[Avature][Education] candidate-capture-failed",
        JSON.stringify({ phase: "open", selectId: select.id || "" })
      ),
        { status: "failed", candidates: [] };
    searchInput = select2Search.searchInput,
      typeSelect2SearchText(searchInput, searchText);
    let startTime = Date.now(),
      previousSignature = "",
      stablePollCount = 0,
      candidates = [];
    for (; Date.now() - startTime < 5e3;) {
      let resultOptions = getSelect2ResultOptions(select, select2Search.selection, searchInput),
        isLoading = resultOptions.some(isLoadingSelect2Result);
      candidates = buildInstitutionCandidates(select, resultOptions);
      let signature = candidates.map(candidate => `${candidate.value}\u0000${candidate.text}`).join("\x01");
      if (isLoading || signature !== previousSignature ? stablePollCount = 0 : stablePollCount += 1,
        previousSignature = signature,
        !isLoading && stablePollCount >= 2) break;
      await (0, _delay.delay)(100)
    }
    return { status: candidates.length > 0 ? "ready" : "no-results", candidates: candidates }
  } catch (error) {
    return console.warn(
      "[Avature][Education] candidate-capture-failed",
      JSON.stringify({
        phase: "capture",
        selectId: select.id || "",
        reason: error instanceof Error ? error.name : "unknown-error"
      })
    ),
      { status: "failed", candidates: [] }
  } finally {
    keepOpen || closeAvatureSelect2Search(select, searchInput)
  }
}
function findResultForCandidate(resultOptions, candidate) {
  return resultOptions.find(resultOption => !isUnselectableSelect2Result(resultOption)
      && getSelect2ResultText(resultOption) === candidate.text
      && getSelect2ResultValue(resultOption) === candidate.value)
    || null
}
function isInstitutionCommitted(select, candidate) {
  let selectedOption = Array.from(select.selectedOptions || [])
    .find(option => option.value === candidate.value && cleanSelectionText(option.text) === candidate.text);
  if (!selectedOption) return false;
  let fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset"),
    renderedSelection = fieldContainer?.querySelector(".select2-selection__rendered")
      || document.getElementById(`select2-${select.id}-container`);
  if (renderedSelection
    && !selectionTextMatches(
      renderedSelection.textContent || "",
      candidate.text,
      true === select.multiple
    )) return false;
  let labelValueElement = document.getElementById(`${select.id}-labelValue`);
  return !labelValueElement
    || selectionTextMatches(
      labelValueElement.textContent || "",
      candidate.text,
      true === select.multiple
    )
}
async function fillResolvedAvatureInstitutionField(select, candidate, searchText) {
  if (!candidate.value.trim() || !candidate.text.trim()) return false;
  if (isInstitutionCommitted(select, candidate)) return true;
  let searchInput = null;
  try {
    let select2Search = await openSelect2Search(select);
    if (!select2Search) return false;
    searchInput = select2Search.searchInput,
      typeSelect2SearchText(searchInput, searchText?.trim() || candidate.text);
    let startTime = Date.now();
    for (; Date.now() - startTime < 5e3;) {
      let matchedOption = findResultForCandidate(
        getSelect2ResultOptions(select, select2Search.selection, searchInput),
        candidate
      );
      if (matchedOption) {
        await clickSelect2Result(matchedOption);
        let commitStartTime = Date.now();
        for (; Date.now() - commitStartTime < 2500;) {
          if (isInstitutionCommitted(select, candidate)) return true;
          await (0, _delay.delay)(50)
        }
        break
      }
      await (0, _delay.delay)(100)
    }
    return false
  } catch (error) {
    return console.warn(
      "[Avature][Education] exact-commit-failed",
      { reason: error instanceof Error ? error.name : "unknown-error" }
    ),
      false
  } finally {
    closeAvatureSelect2Search(select, searchInput)
  }
}
function clearAvatureInstitutionField(select) {
  for (let option of Array.from(select.options || [])) option.selected = false;
  select.selectedIndex = -1,
    select.value = "",
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true }));
  let ownerWindow = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined),
    jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if ("function" == typeof jQuery) try {
    jQuery(select).trigger("change")
  } catch {}
}
async function fillEndDateIfNeeded(entry, record) {
  let isCurrent, endDateValue;
  let firstRecord = Array.isArray(record) ? record[0] : record;
  if (!firstRecord) return;
  if ("isCurrent" in firstRecord && (isCurrent = true === firstRecord.isCurrent),
    true === isCurrent) {
    let currentCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[@type="checkbox" and (contains(normalize-space(.), "current") or contains(@id, "current") or contains(@name, "current") or parent::label[contains(normalize-space(.), "current")])]',
      entry
    );
    currentCheckbox
      && !currentCheckbox.checked
      && (currentCheckbox.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        currentCheckbox.click(),
        currentCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(300));
    return
  }
  try {
    let endDateAnswer = (0, _answer.findValueInRecord)("End Date", firstRecord);
    endDateValue = String(Array.isArray(endDateAnswer) ? endDateAnswer[0] : endDateAnswer)
  } catch {
    try {
      let endAnswer = (0, _answer.findValueInRecord)("End", firstRecord);
      endDateValue = String(Array.isArray(endAnswer) ? endAnswer[0] : endAnswer)
    } catch {
      endDateValue = undefined
    }
  }
  if (!endDateValue || "" === endDateValue.trim()) return;
  let startTime = Date.now(),
    timeout = 4e3,
    endDateInput = null,
    findEndDateInput = () => {
      let endLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          './/div[contains(@class,"datasetlabelText") and contains(normalize-space(.),"End")] | .//label[contains(normalize-space(.),"End")]',
          entry
        ),
        labelFor = endLabel?.getAttribute?.("for")?.trim?.();
      if (labelFor) {
        let labelledInput = document.getElementById(labelFor);
        if (labelledInput) return labelledInput
      }
      let fieldContainer = endLabel?.closest(".datasetFieldContainer");
      if (fieldContainer) {
        let visibleInput = fieldContainer.querySelector('input[type="month"], input[type="text"]');
        if (visibleInput) return visibleInput;
        let hiddenInput = fieldContainer.querySelector('input[type="hidden"]');
        if (hiddenInput) return hiddenInput
      }
      let startDateInput = (0, _xpath.getFirstOrderedNodeSafe)(
        './/div[contains(@class,"datasetlabelText") and contains(normalize-space(.),"Start Date")]/following::input[1]',
        entry
      );
      if (startDateInput?.id) {
        let idMatch = startDateInput.id.match(/^(.+)-(\d+)-(\d+)$/);
        if (idMatch) {
          let endDateInputId = `${idMatch[1]}-${Number(idMatch[2]) + 1}-${idMatch[3]}`,
            inputById = document.getElementById(endDateInputId);
          if (inputById) return inputById
        }
      }
      return null
    };
  for (; Date.now() - startTime < timeout && !endDateInput;) {
    if (!(endDateInput = findEndDateInput())) {
      await (0, _delay.delay)(200);
      continue
    }
    if ("hidden" === endDateInput.type) {
      await (0, _delay.delay)(200);
      let refreshedInput = findEndDateInput();
      refreshedInput && (endDateInput = refreshedInput)
    }
  }
  if (!endDateInput) return;
  let expectedValue = (0, _date.normalizeAvatureDateFillValue)(endDateInput, endDateValue.trim());
  await fillDateField(endDateInput, endDateValue.trim());
  let isFilled = endDateInput.value.trim() === expectedValue;
  return console.debug(
    "[Avature][EndDate] post-fill readback",
    { inputType: endDateInput.type, matched: isFilled }
  ),
    { input: endDateInput, value: endDateValue.trim(), filled: isFilled }
}
