var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersResumeSlot",
    () => getSmartRecruitersResumeSlot
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "clearSmartRecruitersCityField",
    () => clearSmartRecruitersCityField
  ),
  parcelHelpers.export(
    exports,
    "clearSmartRecruitersInstitutionField",
    () => clearSmartRecruitersInstitutionField
  ),
  parcelHelpers.export(
    exports,
    "captureSmartRecruitersCityRequest",
    () => captureSmartRecruitersCityRequest
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersInstitutionCandidate",
    () => getSmartRecruitersInstitutionCandidate
  ),
  parcelHelpers.export(
    exports,
    "captureSmartRecruitersInstitutionQuery",
    () => captureSmartRecruitersInstitutionQuery
  ),
  parcelHelpers.export(
    exports,
    "fillSmartRecruitersInstitutionCustomValue",
    () => fillSmartRecruitersInstitutionCustomValue
  ),
  parcelHelpers.export(
    exports,
    "fillSmartRecruitersInstitutionOriginalValue",
    () => fillSmartRecruitersInstitutionOriginalValue
  ),
  parcelHelpers.export(
    exports,
    "captureSmartRecruitersInstitutionCandidates",
    () => captureSmartRecruitersInstitutionCandidates
  ),
  parcelHelpers.export(
    exports,
    "fillSmartRecruitersInstitutionCandidate",
    () => fillSmartRecruitersInstitutionCandidate
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedSmartRecruitersCityField",
    () => fillResolvedSmartRecruitersCityField
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedSmartRecruitersInstitutionField",
    () => fillResolvedSmartRecruitersInstitutionField
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "isSmartRecruitersDateInput", () => isSmartRecruitersDateInput),
  parcelHelpers.export(
    exports,
    "fillSmartRecruitersDateField",
    () => fillSmartRecruitersDateField
  ),
  parcelHelpers.export(
    exports,
    "selectSmartRecruitersMonthYearDate",
    () => selectSmartRecruitersMonthYearDate
  ),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "isPhoneCountryCodeRule", () => isPhoneCountryCodeRule),
  parcelHelpers.export(exports, "fillPhoneCountryCodeField", () => fillPhoneCountryCodeField),
  parcelHelpers.export(
    exports,
    "getPhoneCountryCodeOptionElements",
    () => getPhoneCountryCodeOptionElements
  ),
  parcelHelpers.export(exports, "findPhoneCountryCodeOption", () => findPhoneCountryCodeOption),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField),
  parcelHelpers.export(exports, "clickAddButton", () => clickAddButton),
  parcelHelpers.export(exports, "clickSaveButton", () => clickSaveButton);
var _choiceMatch = require("../../methods/choice-match"),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _answer2 = require("./answer"),
  _textInput = require("./text-input"),
  _multiselect = require("./multiselect"),
  _rules = require("./rules"),
  _locationOperation = require("./location-operation"),
  _educationOperation = require("./education-operation");
let getSectionTags = isExperience => ({
    sectionTag: isExperience ? "oc-experience" : "oc-education",
    containerTag: isExperience ? "oc-experience-entry" : "oc-education-entry"
  }),
  getResumeUploadOwner = () => {
    let resumeUploads = document.querySelectorAll("oc-resume-upload");
    return 1 === resumeUploads.length ? resumeUploads[0] : null
  },
  findResumeFileInput = owner => {
    let fileInputs = new Set,
      collectFileInputs = root => {
        for (let element of Array.from(root.querySelectorAll("*")))
          element.matches('input[type="file"]') && fileInputs.add(element),
            element.shadowRoot && collectFileInputs(element.shadowRoot)
      };
    if (collectFileInputs(owner),
      owner.shadowRoot && collectFileInputs(owner.shadowRoot),
      1 !== fileInputs.size) return null;
    let[fileInput] = fileInputs;
    return !fileInput.isConnected
      || fileInput.disabled
      || fileInput.matches(":disabled")
      || "true" === fileInput.getAttribute("aria-disabled")
      ? null
      : fileInput
  },
  clickSmartRecruitersOption = async option => {
    let dropdownItem = option.shadowRoot?.querySelector("spl-dropdown-item"),
      clickTarget = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item") || dropdownItem || option;
    clickTarget instanceof HTMLElement
      && clickTarget.isConnected
      && !clickTarget.matches(":disabled")
      && !option.hasAttribute("disabled")
      && "true" !== option.getAttribute("aria-disabled")
      && clickTarget.click()
  },
  clickInstitutionOption = option => {
    if (!(0,
      _educationOperation.isSmartRecruitersInstitutionOptionAvailable)(option)) return;
    let dropdownItem = option.shadowRoot?.querySelector("spl-dropdown-item"),
      dropdownItemInner = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item"),
      clickTarget = dropdownItemInner || dropdownItem || option;
    (0,
      _educationOperation.isSmartRecruitersInstitutionOptionAvailable)(clickTarget) && clickTarget.click()
  },
  normalizeText = value => String(value || "").replace(/\s+/g, " ").trim().toLowerCase(),
  escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  containsWholePhrase = (text, phrase) => {
    let normalizedText = normalizeText(text),
      normalizedPhrase = normalizeText(phrase);
    if (!normalizedText || !normalizedPhrase) return false;
    let phrasePattern = RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedPhrase)}($|[^a-z0-9])`, "i");
    return phrasePattern.test(normalizedText)
  },
  findMatchingOption = (options, answer) => {
    let normalizedAnswer = normalizeText(answer);
    if (!normalizedAnswer) return null;
    let optionEntries = options.map(option => ({
        option: option,
        text: option.textContent?.trim() || "",
        normalizedText: normalizeText(option.textContent?.trim() || "")
      })),
      enabledEntries = optionEntries.filter(({ option: option }) => !option.hasAttribute("disabled") && "true" !== option.getAttribute("aria-disabled")),
      exactMatches = enabledEntries.filter(({ normalizedText: normalizedText }) => normalizedText === normalizedAnswer);
    if (exactMatches.length) return 1 === exactMatches.length ? exactMatches[0].option : null;
    let phraseMatches = enabledEntries.filter(({ text: text }) => containsWholePhrase(text, answer));
    return 1 === phraseMatches.length ? phraseMatches[0].option : null
  },
  matchesOrContains = (element, selector) => element.matches(selector) || null !== element.querySelector(selector),
  isBusy = element => matchesOrContains(element, '[aria-busy="true"]');
function getSmartRecruitersResumeSlot() {
  let owner = getResumeUploadOwner();
  return owner ? {
    owner: owner,
    required: (0, _rules.isSmartRecruitersSectionRequired)(owner)
  } : null
}
async function uploadResume(resume, { owner: owner, required: required }) {
  if (getResumeUploadOwner() !== owner) return "unconfirmed";
  let fileInput = findResumeFileInput(owner);
  if (!fileInput || isBusy(owner)) return "unconfirmed";
  let initialFiles = Array.from(fileInput.files ?? []),
    initialName = fileInput.name,
    initialForm = fileInput.form,
    hasUserInteraction = false,
    handleTrustedEvent = event => {
      event.isTrusted && (hasUserInteraction = true)
    };
  owner.addEventListener("click", handleTrustedEvent, true),
    owner.addEventListener("change", handleTrustedEvent, true);
  try {
    let dataTransfer;
    try {
      dataTransfer = await (0, _answer.fetchPdfAsBlob)(resume)
    } catch {
      return (0, _cancellation.checkpoint)(), "rejected"
    }
    (0, _cancellation.checkpoint)();
    let[resumeFile, extraFile] = Array.from(dataTransfer.files);
    if (!resumeFile?.size || extraFile) return "rejected";
    let currentFiles = Array.from(fileInput.files ?? []);
    if (hasUserInteraction
      || getResumeUploadOwner() !== owner
      || findResumeFileInput(owner) !== fileInput
      || fileInput.name !== initialName
      || fileInput.form !== initialForm
      || isBusy(owner)
      || currentFiles.length !== initialFiles.length
      || currentFiles.some((file, index) => file !== initialFiles[index]))
      return "unconfirmed";
    let uploadResult = await (0, _dom.uploadFiles)(fileInput, dataTransfer, () => {}, () => {}, "Resume/CV", required);
    if ("assigned" === uploadResult.status
      && (hasUserInteraction || getResumeUploadOwner() !== owner || matchesOrContains(owner, '[aria-invalid="true"]'))) return "unconfirmed";
    return uploadResult.status
  } finally {
    owner.removeEventListener("click", handleTrustedEvent, true),
      owner.removeEventListener("change", handleTrustedEvent, true)
  }
}
let simulateTyping = async(input, text) => {
    let eventInit = { bubbles: true, cancelable: true, composed: true };
    if (input.focus(),
      input.dispatchEvent(new FocusEvent("focusin", eventInit)),
      setNativeInputValue(input, ""),
      input.dispatchEvent(new InputEvent("input", { ...eventInit, data: null, inputType: "deleteContentBackward" })),
      await (0, _delay.delay)(50),
      text)
      for (let partialText of (0, _locationOperation.getSmartRecruitersCityInputSequence)(text)) {
        let lastCharacter = Array.from(partialText).at(-1) || "";
        input.dispatchEvent(new KeyboardEvent("keydown", { ...eventInit, key: lastCharacter })),
          input.dispatchEvent(new InputEvent("beforeinput", { ...eventInit, data: lastCharacter, inputType: "insertText" })),
          setNativeInputValue(input, partialText),
          input.dispatchEvent(new InputEvent("input", { ...eventInit, data: lastCharacter, inputType: "insertText" })),
          input.dispatchEvent(new KeyboardEvent("keyup", { ...eventInit, key: lastCharacter })),
          await (0, _delay.delay)(20)
      }
  },
  clearSmartRecruitersCityField = async input => {
    await simulateTyping(input, ""),
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
      input.blur()
  },
  clearSmartRecruitersInstitutionField = async input => {
    await simulateTyping(input, ""),
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
      input.blur()
  },
  captureSmartRecruitersCityRequest = async(input, locationValue, maxAttempts = 30) => {
    let bootstrapQuery = (0, _locationOperation.getSmartRecruitersCityBootstrapQuery)(locationValue);
    if (!bootstrapQuery) return "";
    let performanceApi = input.ownerDocument.defaultView?.performance ?? performance,
      startTime = performanceApi.now();
    await simulateTyping(input, bootstrapQuery);
    let requestUrl = "", resourceEntries = [];
    for (let attempt = 0; attempt < maxAttempts && !requestUrl; attempt += 1)
      await (0, _delay.delay)(100),
        resourceEntries = performanceApi.getEntriesByType("resource"),
        requestUrl = (0, _locationOperation.findSmartRecruitersCityRequestUrl)(
          resourceEntries,
          bootstrapQuery,
          startTime
        );
    let captureSource = requestUrl ? "resource-timing" : "validated-fallback";
    return requestUrl
      || (requestUrl = (0,
        _locationOperation.buildSmartRecruitersCityFallbackRequestUrl)({
        pageUrl: input.ownerDocument.location.href,
        query: bootstrapQuery,
        language: input.ownerDocument.documentElement.lang
      })),
      console.info("[SmartRecruiters][City] autocomplete-capture", {
        captured: !!requestUrl,
        captureSource: captureSource,
        probeLength: bootstrapQuery.length,
        resourceCount: resourceEntries.length
      }),
      await clearSmartRecruitersCityField(input),
      requestUrl
  },
  findControlledListbox = input => {
    let listboxId = input.getAttribute("aria-controls");
    if (!listboxId) return null;
    let currentNode = input, visitedNodes = new Set;
    for (; currentNode && !visitedNodes.has(currentNode);) {
      visitedNodes.add(currentNode);
      let rootNode = currentNode.getRootNode(),
        listbox = rootNode.querySelector?.(`[id="${listboxId}"]`);
      if (listbox instanceof HTMLElement) return listbox;
      currentNode = currentNode.parentElement || rootNode.host || null
    }
    return null
  },
  findAutocompleteHost = input => {
    let currentNode = input, visitedNodes = new Set;
    for (; currentNode && !visitedNodes.has(currentNode);) {
      if (visitedNodes.add(currentNode),
        currentNode.tagName?.toLowerCase() === "spl-autocomplete") return currentNode;
      let rootNode = currentNode.getRootNode();
      currentNode = currentNode.parentElement || rootNode.host || null
    }
    return null
  },
  getAutocompleteValue = autocomplete => autocomplete.value ?? autocomplete.getAttribute("value"),
  normalizeWhitespace = value => String(value ?? "").replace(/\s+/g, " ").trim();
function getSmartRecruitersInstitutionCandidate(option, index) {
  if (!(0,
    _educationOperation.isSmartRecruitersInstitutionOptionAvailable)(option)) return null;
  let optionValue = option.getAttribute("value")?.trim() || "";
  if (!optionValue || "#spl-custom-option" === optionValue) return null;
  let optionText = normalizeWhitespace(option.querySelector?.("spl-typography-body")?.textContent)
    || normalizeWhitespace(option.shadowRoot?.querySelector?.("spl-truncate")?.textContent)
    || normalizeWhitespace(option.getAttribute("label"))
    || optionValue;
  return optionText ? {
    candidate_key: `smartrecruiters-institution-${index + 1}`,
    value: optionValue,
    text: optionText
  } : null
}
let getSelectOptions = listbox => Array.from(listbox?.querySelectorAll?.("spl-select-option") || []),
  readInstitutionCandidates = listbox => {
    let candidates = getSelectOptions(listbox)
      .map((option, index) => getSmartRecruitersInstitutionCandidate(option, index))
      .filter(candidate => !!candidate);
    return {
      candidates: candidates,
      signature: JSON.stringify(candidates.map(candidate => [candidate.value, candidate.text]))
    }
  };
async function captureSmartRecruitersInstitutionQuery(input, query) {
  let trimmedQuery = query.trim(),
    autocomplete = findAutocompleteHost(input);
  if (!trimmedQuery || !autocomplete) return { status: "failed", candidates: [] };
  let hasLoaded = false,
    handleLoaded = event => {
      let detail = event.detail;
      event.target === autocomplete
        && detail?.queryLength === trimmedQuery.length
        && detail?.nextPage !== true
        && input.value === trimmedQuery
        && (hasLoaded = true)
    };
  autocomplete.addEventListener("spl-loaded", handleLoaded);
  try {
    await simulateTyping(input, trimmedQuery);
    let previousSignature = "", stableCount = 0;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await (0, _delay.delay)(100);
      let listbox = findControlledListbox(input);
      if (!hasLoaded || !listbox || input.value !== trimmedQuery || true === autocomplete.isLoading) {
        stableCount = 0;
        continue
      }
      let snapshot = readInstitutionCandidates(listbox);
      if (stableCount = snapshot.signature === previousSignature ? stableCount + 1 : 1,
        previousSignature = snapshot.signature,
        !(stableCount < 2))
        return {
          status: snapshot.candidates.length > 0 ? "ready" : "no-results",
          candidates: snapshot.candidates.slice(0, 25),
          searchInput: trimmedQuery
        }
    }
    return { status: "failed", candidates: [] }
  } finally {
    autocomplete.removeEventListener("spl-loaded", handleLoaded)
  }
}
async function fillSmartRecruitersInstitutionCustomValue(input, customValue) {
  let trimmedValue = customValue.trim(),
    autocomplete = findAutocompleteHost(input),
    listbox = findControlledListbox(input),
    customOptions = getSelectOptions(listbox)
      .filter(option => "#spl-custom-option" === option.getAttribute("value")
        && (0,
          _educationOperation.isSmartRecruitersInstitutionOptionAvailable)(option)
        && normalizeWhitespace(option.textContent) === normalizeWhitespace(trimmedValue));
  if (!trimmedValue
    || !autocomplete
    || input.value !== trimmedValue
    || input.readOnly
    || !(0,
      _educationOperation.isSmartRecruitersInstitutionOptionAvailable)(input)
    || true === autocomplete.isLoading
    || 0 !== readInstitutionCandidates(listbox).candidates.length
    || 1 !== customOptions.length
    || !(0, _educationOperation.isSmartRecruitersInstitutionModelEmpty)(getAutocompleteValue(autocomplete)))
    return await clearSmartRecruitersInstitutionField(input), false;
  clickInstitutionOption(customOptions[0]);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await (0, _delay.delay)(100);
    let isCommitted = () => (0, _educationOperation.isSmartRecruitersInstitutionCommitted)({
        inputValue: input.value,
        resolvedValue: trimmedValue,
        expanded: input.getAttribute("aria-expanded"),
        autocompleteValue: getAutocompleteValue(autocomplete)
      })
      && getAutocompleteValue(autocomplete) === trimmedValue;
    if (isCommitted()) {
      if (input.blur(), await (0, _delay.delay)(50), isCommitted()) return true;
      break
    }
  }
  return await clearSmartRecruitersInstitutionField(input), false
}
async function fillSmartRecruitersInstitutionOriginalValue(input, originalValue) {
  let trimmedValue = originalValue.trim(),
    captureResult = await captureSmartRecruitersInstitutionQuery(input, trimmedValue);
  return "ready" === captureResult.status && captureResult.candidates.length > 0
    ? fillSmartRecruitersInstitutionCandidate(input, captureResult.candidates[0], trimmedValue)
    : "no-results" === captureResult.status && 0 === captureResult.candidates.length
      ? fillSmartRecruitersInstitutionCustomValue(input, trimmedValue)
      : (await clearSmartRecruitersInstitutionField(input), false)
}
async function captureSmartRecruitersInstitutionCandidates(input, institutionName) {
  let searchSequence = (0,
    _educationOperation.getSmartRecruitersInstitutionSearchSequence)(institutionName);
  if (0 === searchSequence.length) return { status: "no-results", candidates: [] };
  let lastResult = { status: "no-results", candidates: [] };
  for (let[attemptIndex, searchInput]of searchSequence.entries()) {
    if ("ready" === (lastResult = await captureSmartRecruitersInstitutionQuery(input, searchInput)).status) return { ...lastResult, searchInput: searchInput };
    if ("failed" === lastResult.status) return lastResult;
    attemptIndex < searchSequence.length - 1
      && console.info("[SmartRecruiters][Institution] retrying shorter query", {
        attempt: attemptIndex + 2,
        totalAttempts: searchSequence.length,
        reason: "empty-results"
      })
  }
  return { ...lastResult, searchInput: searchSequence.at(-1) }
}
async function fillSmartRecruitersInstitutionCandidate(input, candidate, searchText) {
  let candidateValue = candidate.value.trim(),
    searchQuery = (searchText || candidate.text).trim();
  if (!candidateValue || !searchQuery) return await clearSmartRecruitersInstitutionField(input), false;
  let autocomplete = findAutocompleteHost(input);
  if (!autocomplete) return await clearSmartRecruitersInstitutionField(input), false;
  if ((0, _educationOperation.isSmartRecruitersInstitutionCommitted)({
    inputValue: input.value,
    resolvedValue: candidateValue,
    expanded: input.getAttribute("aria-expanded"),
    autocompleteValue: getAutocompleteValue(autocomplete)
  }))
    return true;
  await clearSmartRecruitersInstitutionField(input);
  for (let clearAttempt = 0; clearAttempt < 10
    && (await (0, _delay.delay)(100),
      !(0, _educationOperation.isSmartRecruitersInstitutionModelEmpty)(getAutocompleteValue(autocomplete))); clearAttempt += 1)
    if (9 === clearAttempt) return false;
  await simulateTyping(input, searchQuery);
  let matchedOption = null;
  for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
    await (0, _delay.delay)(100);
    let options = getSelectOptions(findControlledListbox(input));
    matchedOption = (0,
      _educationOperation.findExactSmartRecruitersInstitutionOption)(options, candidateValue)
  }
  if (!matchedOption) return await clearSmartRecruitersInstitutionField(input), false;
  clickInstitutionOption(matchedOption);
  for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1)
    if (await (0, _delay.delay)(100),
      (0, _educationOperation.isSmartRecruitersInstitutionCommitted)({
        inputValue: input.value,
        resolvedValue: candidateValue,
        expanded: input.getAttribute("aria-expanded"),
        autocompleteValue: getAutocompleteValue(autocomplete)
      }))
      return input.blur(), true;
  return await clearSmartRecruitersInstitutionField(input), false
}
let fillResolvedSmartRecruitersCityField = async(input, cityValue) => {
    await simulateTyping(input, cityValue);
    let matchedOption = null;
    for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
      await (0, _delay.delay)(100);
      let options = Array.from(findControlledListbox(input)?.querySelectorAll("spl-select-option") || []);
      matchedOption = (0, _locationOperation.findExactSmartRecruitersCityOption)(options, cityValue)
    }
    if (!matchedOption) return await clearSmartRecruitersCityField(input), false;
    await clickSmartRecruitersOption(matchedOption);
    for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1) {
      await (0, _delay.delay)(100);
      let autocomplete = findAutocompleteHost(input);
      if ((0, _locationOperation.isSmartRecruitersCityCommitted)({
        inputValue: input.value,
        resolvedValue: cityValue,
        expanded: input.getAttribute("aria-expanded"),
        autocompleteValue: autocomplete?.value ?? autocomplete?.getAttribute("value")
      }))
        return input.blur(), true
    }
    return await clearSmartRecruitersCityField(input), false
  },
  fillResolvedSmartRecruitersInstitutionField = async(input, institutionValue) => {
    if (!institutionValue.trim()) return await clearSmartRecruitersInstitutionField(input), false;
    let autocomplete = findAutocompleteHost(input);
    if (await clearSmartRecruitersInstitutionField(input),
      !autocomplete) return await clearSmartRecruitersInstitutionField(input), false;
    let isModelEmpty = false;
    for (let clearAttempt = 0; clearAttempt < 10 && !isModelEmpty; clearAttempt += 1)
      await (0, _delay.delay)(100),
        isModelEmpty = (0, _educationOperation.isSmartRecruitersInstitutionModelEmpty)(getAutocompleteValue(autocomplete));
    if (!isModelEmpty) return await clearSmartRecruitersInstitutionField(input), false;
    await simulateTyping(input, institutionValue);
    let matchedOption = null;
    for (let searchAttempt = 0; searchAttempt < 30 && !matchedOption; searchAttempt += 1) {
      await (0, _delay.delay)(100);
      let options = Array.from(findControlledListbox(input)?.querySelectorAll("spl-select-option") || []);
      matchedOption = (0,
        _educationOperation.findExactSmartRecruitersInstitutionOption)(
        options,
        institutionValue
      )
    }
    if (!matchedOption
      || !(0, _educationOperation.isSmartRecruitersInstitutionModelEmpty)(getAutocompleteValue(autocomplete))) return await clearSmartRecruitersInstitutionField(input), false;
    clickInstitutionOption(matchedOption);
    for (let commitAttempt = 0; commitAttempt < 10; commitAttempt += 1)
      if (await (0, _delay.delay)(100),
        (0, _educationOperation.isSmartRecruitersInstitutionCommitted)({
          inputValue: input.value,
          resolvedValue: institutionValue,
          expanded: input.getAttribute("aria-expanded"),
          autocompleteValue: getAutocompleteValue(autocomplete)
        }))
        return input.blur(), true;
    return await clearSmartRecruitersInstitutionField(input), false
  },
  fillInputTextField = async(input, value) => {
    if (isSmartRecruitersDateInput(input)) return fillSmartRecruitersDateField(input, value);
    let eventInit = { bubbles: true, composed: true },
      rootNode = input.getRootNode(),
      shadowHost = rootNode.host;
    if (/^(text|email|url|search|password|textarea)$/.test(input.type)
      && !shadowHost?.closest('div[slot*="trigger"]')
      && !findAutocompleteHost(input)
      && !input.matches('[role="combobox"], [aria-autocomplete="list"], [aria-autocomplete="both"]')) {
      let{ name: initialName, form: initialForm, type: initialType } = input,
        isStillWritable = () => input.isConnected
          && !input.readOnly
          && !input.matches(":disabled")
          && input.getRootNode() === rootNode
          && input.name === initialName
          && input.form === initialForm
          && input.type === initialType;
      return (0, _cancellation.checkpoint)(),
        !!isStillWritable()
          && (input.focus(),
            !!isStillWritable()
              && (input.value = value,
                input.dispatchEvent(new Event("input", eventInit)),
                !!isStillWritable()
                  && (input.dispatchEvent(new Event("change", eventInit)),
                    !!isStillWritable()
                      && (input.blur(),
                        isStillWritable()
                          && input.validity.valid
                          && "true" !== input.getAttribute("aria-invalid")
                          && shadowHost?.getAttribute("aria-invalid") !== "true"
                          && (0, _textInput.isSmartRecruitersTextCommitted)(input, value)))))
    }
    input.focus(),
      input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      await (0, _delay.delay)(100),
      input.value = "",
      input.dispatchEvent(new Event("input", eventInit)),
      input.dispatchEvent(new Event("change", eventInit)),
      await (0, _delay.delay)(100),
      input.click(),
      input.value = value,
      input.dispatchEvent(new Event("input", eventInit));
    let lastCharacter = value.charAt(value.length - 1) || " ";
    input.dispatchEvent(new KeyboardEvent("keydown", { ...eventInit, key: lastCharacter })),
      input.dispatchEvent(new KeyboardEvent("keyup", { ...eventInit, key: lastCharacter })),
      await (0, _delay.delay)(500);
    let dropdownPanel = null,
      triggerHost = input.getRootNode()?.host;
    if (triggerHost?.closest('div[slot*="trigger"]')
      && (dropdownPanel = await (0, _getTargetOrTimeoutDefault.default)(
        () => triggerHost.closest('div[slot*="trigger"]')?.nextElementSibling,
        () => false,
        30
      )),
      dropdownPanel) {
      let dropdownItem = null;
      (dropdownItem = await (0, _getTargetOrTimeoutDefault.default)(
          () => dropdownPanel?.querySelector("spl-select-option:not([value='goToManualLocationMode'])")?.shadowRoot?.querySelector("spl-dropdown-item")?.shadowRoot?.querySelector("div[class*='c-spl-dropdown-item']"),
          () => false,
          30
        ))
        && (dropdownItem.dispatchEvent(new MouseEvent("mouseenter", eventInit)),
          dropdownItem.dispatchEvent(new MouseEvent("mousedown", eventInit)),
          dropdownItem.click(),
          dropdownItem.dispatchEvent(new MouseEvent("mouseup", eventInit)),
          dropdownItem.blur())
    }
    input.dispatchEvent(new Event("change", eventInit)),
      input.blur(),
      await (0, _delay.delay)(100);
    let autocomplete = findAutocompleteHost(input);
    if (autocomplete) {
      let autocompleteValue = getAutocompleteValue(autocomplete);
      return !!input.value.trim()
        && null != autocompleteValue
        && "" !== autocompleteValue
        && "true" !== input.getAttribute("aria-expanded")
    }
    return (0, _textInput.isSmartRecruitersTextCommitted)(input, value)
  };
function isSmartRecruitersDateInput(input) {
  if (!(input instanceof HTMLInputElement)) return false;
  let ariaLabel = input.getAttribute("aria-label") || "",
    placeholder = input.getAttribute("placeholder") || "",
    host = input.getRootNode()?.host;
  return ("From" === ariaLabel || "To" === ariaLabel)
    && "Pick a date" === placeholder
    && host?.tagName?.toLowerCase() === "spl-date-picker"
}
let fillSmartRecruitersDateField = async(input, value) => {
  let isWritable = () => input.isConnected && !input.matches(":disabled");
  if (!isWritable()) return false;
  let normalizedDate = (0, _answer2.normalizeSmartRecruitersDate)(value);
  if (!normalizedDate || !parseIsoDate(normalizedDate)) return false;
  if (await selectSmartRecruitersMonthYearDate(input, normalizedDate)) return isWritable();
  if (!isWritable()) return false;
  let eventInit = { bubbles: true, composed: true };
  return input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", eventInit)),
    await (0, _delay.delay)(50),
    !!isWritable()
      && (setNativeInputValue(input, ""),
        input.dispatchEvent(new Event("input", eventInit)),
        input.dispatchEvent(new Event("change", eventInit)),
        await (0, _delay.delay)(50),
        !!isWritable()
          && (setNativeInputValue(input, normalizedDate),
            input.dispatchEvent(new InputEvent("beforeinput", { ...eventInit, data: normalizedDate, inputType: "insertText" })),
            input.dispatchEvent(new InputEvent("input", { ...eventInit, data: normalizedDate, inputType: "insertText" })),
            input.dispatchEvent(new Event("change", eventInit)),
            input.dispatchEvent(new KeyboardEvent("keydown", { ...eventInit, key: "Enter" })),
            input.dispatchEvent(new KeyboardEvent("keyup", { ...eventInit, key: "Enter" })),
            input.blur(),
            input.dispatchEvent(new FocusEvent("focusout", eventInit)),
            await (0, _delay.delay)(200),
            isWritable() && input.value === normalizedDate))
};
async function selectSmartRecruitersMonthYearDate(input, dateValue) {
  if (!input.isConnected || input.matches(":disabled")) return false;
  let parsedDate = parseIsoDate(dateValue);
  if (!parsedDate) return false;
  let datePicker = getShadowHost(input),
    datePickerHost = datePicker ? getParentHost(datePicker) : null,
    pickerType = datePicker?.getAttribute?.("type") || datePickerHost?.getAttribute?.("type") || "";
  if ("month-year" !== pickerType) return false;
  let pickerShadowRoot = datePicker?.shadowRoot,
    yearInput = pickerShadowRoot?.querySelector("input.cur-year"),
    prevMonthButton = pickerShadowRoot?.querySelector(".flatpickr-prev-month"),
    nextMonthButton = pickerShadowRoot?.querySelector(".flatpickr-next-month"),
    monthCells = Array.from(pickerShadowRoot?.querySelectorAll(".flatpickr-monthSelect-month") || []),
    targetMonthCell = monthCells[parsedDate.month - 1];
  if (!yearInput
    || !targetMonthCell
    || (input.focus(),
      input.click(),
      await (0, _delay.delay)(50),
      !input.isConnected || input.matches(":disabled")))
    return false;
  let currentYear = Number(yearInput.value || yearInput.textContent || "");
  if (!Number.isFinite(currentYear)) return false;
  let yearDelta = parsedDate.year - currentYear,
    navigationButton = yearDelta < 0 ? prevMonthButton : nextMonthButton;
  if (0 !== yearDelta && !navigationButton) return false;
  for (let step = 0; step < Math.abs(yearDelta); step++) {
    if (!input.isConnected || input.matches(":disabled")) return false;
    clickElement(navigationButton), await (0, _delay.delay)(10)
  }
  return !(!input.isConnected || input.matches(":disabled"))
    && (clickElement(targetMonthCell),
      await (0, _delay.delay)(150),
      !(!input.isConnected || input.matches(":disabled")) && isMonthYearDateCommitted(input, datePickerHost, dateValue))
}
function parseIsoDate(dateString) {
  let match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  let year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  let date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day),
    date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    ? null
    : { year: year, month: month, day: day }
}
function clickElement(element) {
  element && element.click()
}
function isMonthYearDateCommitted(input, datePickerHost, expectedDate) {
  if (input.value !== expectedDate) return false;
  let hostValue = datePickerHost?.getAttribute?.("value") || datePickerHost?.value || "";
  return !!isSameYearMonth(hostValue, expectedDate)
}
function isSameYearMonth(actualValue, expectedDate) {
  if (actualValue === expectedDate) return true;
  let parsedExpected = parseIsoDate(expectedDate);
  if (!parsedExpected) return false;
  let actualDate = new Date(actualValue);
  return !Number.isNaN(actualDate.getTime())
    && actualDate.getFullYear() === parsedExpected.year
    && actualDate.getMonth() + 1 === parsedExpected.month
}
function getShadowHost(input) {
  return input.getRootNode()?.host || null
}
function getParentHost(element) {
  return element.getRootNode()?.host || null
}
function setNativeInputValue(input, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
let fillRadioGroupFiled = async(rule, values) => {
    let label = rule.label, answer = values?.[0];
    if (!answer) {
      console.warn("[fillRadioGroupFiled] No value provided");
      return
    }
    let matchedLabel = null;
    if (rule.$radioParent) {
      let radios = [...rule.$radioParent.querySelectorAll("spl-radio")],
        radioLabels = [];
      for (let radioLabel of (radios.length > 0
        && (radioLabels = radios.map(radio => {
          let labelWrapper = radio.shadowRoot.querySelector('span[class*="c-spl-form-field-label-wrapper"]');
          return labelWrapper
        })),
        radioLabels)) {
        let labelText = radioLabel?.textContent?.trim() || "",
          isMatch = (0, _choiceMatch.isExactChoiceMatch)(labelText, answer);
        if (isMatch) {
          matchedLabel = radioLabel;
          break
        }
      }
    }
    if (matchedLabel) {
      let radioHost = matchedLabel.getRootNode().host,
        radioInput = radioHost?.shadowRoot?.querySelector("input[type='radio']");
      return !(!matchedLabel.isConnected
          || !radioHost
          || radioHost.hasAttribute("disabled")
          || "true" === radioHost.getAttribute("aria-disabled")
          || radioInput?.matches(":disabled"))
        && (matchedLabel.focus(),
          await (0, _delay.delay)(50),
          matchedLabel.click(),
          await (0, _delay.delay)(100),
          matchedLabel.blur(),
          await (0, _delay.delay)(50),
          !(!matchedLabel.isConnected
              || radioHost.hasAttribute("disabled")
              || "true" === radioHost.getAttribute("aria-disabled")
              || radioInput?.matches(":disabled"))
            && (radioInput ? radioInput.checked : radioHost?.checked === true || radioHost?.getAttribute("aria-checked") === "true"))
    }
    if (!matchedLabel)
      throw console.error(`[fillRadioGroupFiled] ❌ No radio found for: "${answer}"`),
        new _filler.FillError(`(Radio) No option "${answer}" found for label: "${label}"`)
  },
  fillSelectField = async(rule, values) => {
    if (!values || 0 === values.length) return false;
    let answer = Array.isArray(values) ? values[0] : values;
    if (isPhoneCountryCodeRule(rule)) {
      let isFilled = await fillPhoneCountryCodeField(rule, answer);
      if (!isFilled) throw new _filler.FillError(`(Select) Could not find phone country code: "${answer}"`);
      return true
    }
    let input = null;
    if (!(input = rule.$input))
      throw new _filler.FillError(`(Select) Could not find field for label: "${rule.label}"`);
    if (input instanceof HTMLInputElement) {
      if (!input.isConnected || input.matches(":disabled")) return false;
      input.focus(), input.click(), await (0, _delay.delay)(150);
      let options = [
          ...Array.from(input.getRootNode()?.host?.closest('div[class*="c-spl-autocomplete-trigger"]')?.nextElementSibling?.querySelectorAll("spl-select-option")
            || [])
        ],
        matchedOption = findMatchingOption(options, answer);
      if (matchedOption && matchedOption instanceof HTMLElement)
        return await clickSmartRecruitersOption(matchedOption),
          await (0, _delay.delay)(100),
          input.isConnected
            && !input.matches(":disabled")
            && (0, _choiceMatch.isExactChoiceMatch)(input.value, matchedOption.textContent || "")
    }
    return false
  },
  isPhoneCountryCodeRule = rule => rule.label === _rules.SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL
    && rule.$input?.tagName?.toLowerCase() === "spl-select",
  fillPhoneCountryCodeField = async(rule, answer) => {
    let select = rule.$input,
      options = getPhoneCountryCodeOptionElements(select);
    if (!select || 0 === options.length) return false;
    let matchedOption = findPhoneCountryCodeOption(options, answer);
    if (!matchedOption
      || !select.isConnected
      || select.hasAttribute("disabled")
      || "true" === select.getAttribute("aria-disabled"))
      return false;
    let optionValue = matchedOption.getAttribute("value") || matchedOption.value;
    if ("string" != typeof optionValue || !optionValue.trim()) return false;
    let isSelected = () => {
      let currentValue = select.value,
        selectedValue = "string" == typeof currentValue ? currentValue : select.getAttribute("value");
      return select.isConnected
        && !select.hasAttribute("disabled")
        && "true" !== select.getAttribute("aria-disabled")
        && selectedValue === optionValue
    };
    if (isSelected()) return true;
    select.shadowRoot?.querySelector("button[aria-label='Country code'], button")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true })),
      await (0, _delay.delay)(100);
    let dropdownItem = matchedOption.shadowRoot?.querySelector("spl-dropdown-item"),
      clickTarget = dropdownItem?.shadowRoot?.querySelector(".c-spl-dropdown-item") || dropdownItem || matchedOption;
    if (!(clickTarget instanceof HTMLElement)
      || !clickTarget.isConnected
      || clickTarget.matches(":disabled")
      || matchedOption.hasAttribute("disabled")
      || "true" === matchedOption.getAttribute("aria-disabled"))
      return false;
    clickTarget.click();
    for (let attempt = 0; attempt < 10; attempt++)
      if (await (0, _delay.delay)(100), isSelected()) return true;
    return false
  };
function getPhoneCountryCodeOptionElements(select) {
  if (!select) return [];
  let lightOptions = Array.from(select.querySelectorAll("spl-select-option"));
  return lightOptions.length > 0 ? lightOptions : Array.from(select.shadowRoot?.querySelectorAll("spl-select-option") || [])
}
function findPhoneCountryCodeOption(options, answer) {
  let normalizedAnswer = normalizeOptionText(answer);
  if (!normalizedAnswer) return null;
  let optionEntries = options.map(option => ({ option: option, text: normalizeOptionText(option.textContent || "") })),
    exactMatches = optionEntries.filter(({ text: text }) => text === normalizedAnswer);
  if (exactMatches.length) return 1 === exactMatches.length ? exactMatches[0].option : null;
  let nameMatches = optionEntries.filter(({ text: text }) => text.replace(/\s+\+\d+$/, "") === normalizedAnswer);
  if (nameMatches.length) return 1 === nameMatches.length ? nameMatches[0].option : null;
  let dialCodeMatches = optionEntries.filter(({ text: text }) => /^(?:\+|00)\d+$/.test(normalizedAnswer)
    && text.match(/\+(\d+)$/)?.[1] === normalizedAnswer.replace(/^(?:\+|00)/, ""));
  return 1 === dialCodeMatches.length ? dialCodeMatches[0].option : null
}
function normalizeOptionText(value) {
  return String(value || "").replace(/\s+/g, " ").trim().toLowerCase()
}
let fillCheckboxField = async(rule, values) => {
    let rawValue = values?.[0],
      normalizedValue = "string" == typeof rawValue ? rawValue.trim().toLowerCase() : rawValue,
      shouldCheck = true === normalizedValue
        || "true" === normalizedValue
        || "yes" === normalizedValue
        || false !== normalizedValue && "false" !== normalizedValue && "no" !== normalizedValue && null,
      checkbox = rule.$checkboxs[0];
    return !(null === shouldCheck || !checkbox || !checkbox.isConnected || checkbox.matches(":disabled"))
      && (checkbox.checked !== shouldCheck
        && (checkbox.focus(),
          checkbox.click(),
          await (0, _delay.delay)(100),
          checkbox.blur()),
        checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === shouldCheck)
  },
  fillMultiSelectField = async(rule, values) => {
    let input = rule.$input;
    if (!Array.isArray(values) || !values.length || !input?.isConnected || input.matches(":disabled")) return false;
    for (let value of values) {
      if ((0, _multiselect.readSmartRecruitersCommittedMultiSelect)(input)
        .some(committedValue => (0, _choiceMatch.isExactChoiceMatch)(committedValue, value)))
        continue;
      input.focus(), input.click(), await (0, _delay.delay)(500);
      let dropdownPanel = input.closest('div[class*="c-spl-multiselect-autocomplete-trigger"]')?.nextElementSibling,
        options = Array.from(dropdownPanel?.querySelectorAll("spl-select-option") || []),
        matchedOption = findMatchingOption(options, value);
      if (!matchedOption
        || (await clickSmartRecruitersOption(matchedOption),
          input.blur(),
          await (0, _delay.delay)(100),
          !input.isConnected || input.matches(":disabled")))
        return false
    }
    let committedValues = (0, _multiselect.readSmartRecruitersCommittedMultiSelect)(input);
    return values.every(expectedValue => committedValues.some(committedValue => (0, _choiceMatch.isExactChoiceMatch)(committedValue, expectedValue)))
  },
  getEntryButton = (entry, index) => entry.querySelectorAll("oc-button")[index]?.querySelector("spl-button")?.shadowRoot?.querySelector("button")
    ?? null,
  TRACKED_EVENT_TYPES = ["beforeinput", "input", "change", "click", "keydown"];
function isTrustedUserEvent(event) {
  if (!event.isTrusted) return false;
  if ("input" === event.type || "change" === event.type) {
    let target = event.composedPath?.()[0];
    if (target?.tagName === "INPUT" && "checkbox" === target.type) return false
  }
  return true
}
async function waitForNewEntry(section, containerSelector, addButton, existingEntries) {
  let hasInterference = false,
    handleEvent = event => {
      isTrustedUserEvent(event) && (hasInterference = true)
    };
  for (let eventType of TRACKED_EVENT_TYPES)
    section.addEventListener(eventType, handleEvent, true);
  try {
    return addButton.click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let entries = Array.from(section.querySelectorAll(containerSelector)),
            [newEntry, extraEntry] = entries.filter(entry => !existingEntries.includes(entry));
          if (extraEntry || !existingEntries.every(entry => entries.includes(entry))) return hasInterference = true, null;
          if (!newEntry) return null;
          let cancelButton = getEntryButton(newEntry, 0),
            saveButton = getEntryButton(newEntry, 1);
          return cancelButton && saveButton ? {
            entry: newEntry,
            cancelButton: cancelButton,
            saveButton: saveButton,
            entries: entries
          } : null
        },
        () => hasInterference || !section.isConnected,
        6
      )
  } finally {
    for (let eventType of TRACKED_EVENT_TYPES)
      section.removeEventListener(eventType, handleEvent, true)
  }
}
async function clickAddButton(isExperience, count) {
  let{ sectionTag: sectionTag, containerTag: containerTag } = getSectionTags(isExperience),
    section = document.querySelector(sectionTag);
  if (!section) return [];
  let addedEntries = [];
  try {
    let knownEntries = Array.from(section.querySelectorAll(containerTag));
    for (let i = 0; i < count; i++) {
      let[addSplButton, extraButton] = Array.from(section.querySelectorAll("spl-button")).filter(button => !button.closest(containerTag)),
        addButton = addSplButton?.shadowRoot?.querySelector("button");
      if (!addButton || extraButton || addButton.matches(':disabled, [aria-disabled="true"]')) break;
      let currentEntries = Array.from(section.querySelectorAll(containerTag));
      if (currentEntries.length !== knownEntries.length || !currentEntries.every(entry => knownEntries.includes(entry))) break;
      let newEntryResult = await waitForNewEntry(section, containerTag, addButton, currentEntries);
      if (!newEntryResult) break;
      let{ entry: entry, cancelButton: cancelButton, saveButton: saveButton, entries: entries } = newEntryResult;
      knownEntries = entries;
      let hasInterference = false,
        isSaveRequested = false,
        handleEvent = event => {
          isTrustedUserEvent(event) && (hasInterference = true)
        };
      for (let eventType of TRACKED_EVENT_TYPES)
        entry.addEventListener(eventType, handleEvent, true);
      let isWritable = () => !hasInterference
          && section.isConnected
          && section.contains(entry)
          && getEntryButton(entry, 0) === cancelButton
          && getEntryButton(entry, 1) === saveButton,
        isClickable = button => !button.matches(':disabled, [aria-disabled="true"]') && button.getClientRects().length > 0;
      addedEntries.push({
        entry: entry,
        isWritable: isWritable,
        save: async() => !!(isWritable() && isClickable(saveButton))
          && (isSaveRequested = true,
            saveButton.click(),
            !!await (0, _getTargetOrTimeoutDefault.default)(
              () => getEntryButton(entry, 1) !== saveButton || !saveButton.getClientRects().length,
              () => !section.contains(entry) || hasInterference,
              6
            )),
        cancel: () => {
          !isSaveRequested
            && isWritable()
            && !(0, _rules.isSmartRecruitersSectionRequired)(section)
            && isClickable(cancelButton)
            && cancelButton.click()
        },
        dispose: () => {
          for (let eventType of TRACKED_EVENT_TYPES)
            entry.removeEventListener(eventType, handleEvent, true)
        }
      }),
        i + 1 < count && await (0, _delay.delay)(50)
    }
  } catch (error) {
    for (let addedEntry of addedEntries.reverse()) addedEntry.cancel(), addedEntry.dispose();
    throw error
  }
  return addedEntries
}
async function clickSaveButton(entries) {
  let allSaved = true;
  for (let entry of entries) await entry.save() || (allSaved = false);
  return allSaved
}
