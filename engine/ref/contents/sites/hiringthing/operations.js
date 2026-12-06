var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasHiringThingApplicationForm",
    () => hasHiringThingApplicationForm
  ),
  parcelHelpers.export(
    exports,
    "clearHiringThingFileInputByKind",
    () => clearHiringThingFileInputByKind
  ),
  parcelHelpers.export(exports, "clearHiringThingFileInputs", () => clearHiringThingFileInputs),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDateTextField", () => fillDateTextField),
  parcelHelpers.export(exports, "fillPhoneField", () => fillPhoneField),
  parcelHelpers.export(exports, "fillNativeSelectField", () => fillNativeSelectField),
  parcelHelpers.export(
    exports,
    "fillHiringThingPhoneCountryCodeField",
    () => fillHiringThingPhoneCountryCodeField
  ),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "isHiringThingCountryRule", () => isHiringThingCountryRule),
  parcelHelpers.export(
    exports,
    "isHiringThingStateProvinceRule",
    () => isHiringThingStateProvinceRule
  ),
  parcelHelpers.export(
    exports,
    "waitForHiringThingStateOptions",
    () => waitForHiringThingStateOptions
  ),
  parcelHelpers.export(
    exports,
    "getHiringThingCountrySelectionValue",
    () => getHiringThingCountrySelectionValue
  ),
  parcelHelpers.export(exports, "fillReactSelectField", () => fillReactSelectField),
  parcelHelpers.export(
    exports,
    "ensureHiringThingStructuredRows",
    () => ensureHiringThingStructuredRows
  ),
  parcelHelpers.export(
    exports,
    "getHiringThingCoverLetterStatus",
    () => getHiringThingCoverLetterStatus
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _filler = require("~contents/shared/filler"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules");
function hasHiringThingApplicationForm() {
  return !!document.querySelector("form#job-application-form")
}
function resetFileInput(fileInput) {
  try {
    fileInput.value = "",
      "undefined" != typeof DataTransfer && (fileInput.files = new DataTransfer().files)
  } catch {
    fileInput.value = ""
  }
  fileInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
function removeDropzonePreviews(root) {
  let removeButtons = Array.from((root || document).querySelectorAll(".dz-remove[data-dz-remove]"));
  for (let removeButton of removeButtons) removeButton.click();
  return removeButtons.length
}
async function waitForDropzonePreviewsCleared(root) {
  await (0, _getTargetOrTimeoutDefault.default)(
    () => !(root || document).querySelector(".dz-preview"),
    () => false,
    10
  ),
    await (0, _delay.delay)(100)
}
async function clearHiringThingFileInputByKind(kind) {
  let dropzone = getUploadDropzone(kind);
  if (!dropzone) return;
  let removedCount = removeDropzonePreviews(dropzone),
    fileInput = getUploadFileInput(kind);
  fileInput && resetFileInput(fileInput),
    removedCount > 0 && await waitForDropzonePreviewsCleared(dropzone)
}
async function clearHiringThingFileInputs() {
  let removedCount = removeDropzonePreviews(null);
  for (let fileInput of Array.from(document.querySelectorAll('input[type="file"].dz-hidden-input')))
    resetFileInput(fileInput);
  removedCount > 0 && await waitForDropzonePreviewsCleared(null)
}
async function preFillForm() {
  if (!hasHiringThingApplicationForm()) {
    let applyButton = (0, _xpath.getFirstOrderedNodeSafe)(
      '//button[contains(normalize-space(.), "Apply for this position")]',
      document.body
    );
    applyButton && applyButton.click()
  }
  await (0, _getTargetOrTimeoutDefault.default)(
    () => document.querySelector("form#job-application-form"),
    () => false,
    80
  ),
    await (0, _delay.delay)(800),
    await clearHiringThingFileInputs()
}
async function fillInputTextField(input, value) {
  if (!input
    || "string" != typeof value
    || !value.trim()
    || (input instanceof HTMLInputElement && (value = value.replace(/[\t ]*[\r\n]+[\t ]*/g, " ")),
      input.maxLength >= 0 && value.length > input.maxLength))
    return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isEditable()) return false;
  let probeInput = input.cloneNode();
  return probeInput.value = value,
    !!(probeInput.value === value && probeInput.checkValidity())
      && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        !!isEditable()
          && (await (0, _input.fillDefaultInputField)(input, value),
            await (0, _delay.delay)(100),
            isEditable() && input.value === value && input.checkValidity()))
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
async function fillDateTextField(input, dateValue) {
  let isEditable = () => !!(input?.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled"));
  if (!input || !dateValue?.trim() || !isEditable()) return false;
  let probeInput = input.cloneNode();
  if (probeInput.value = dateValue,
    probeInput.value !== dateValue
      || !probeInput.validity.valid
      || (input.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        !isEditable()))
    return false;
  input.focus(),
    setNativeInputValue(input, dateValue),
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })),
    input.blur(),
    document.body?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(100);
  let committed = isEditable() && input.value === dateValue && input.validity.valid && "true" !== input.getAttribute("aria-invalid");
  return console.info("[HiringThing][Employment] date commit result", {
    field: /\.end_date$/.test(input.name || input.id) ? "end" : "start",
    committed: committed
  }),
    committed
}
function getPhoneCountrySelect() {
  return document.querySelector('select[name="user.phoneCountry"]')
}
function getPhoneCountryValue() {
  return getPhoneCountrySelect()?.value || ""
}
async function fillPhoneField(input, phone) {
  if (!input || !phone?.trim()) return false;
  let phoneCountryBefore = getPhoneCountryValue(),
    normalizedPhone = (0, _rules.normalizeHiringThingPhoneValue)(phone, phoneCountryBefore);
  await fillInputTextField(input, normalizedPhone);
  let phoneCountryAfter = getPhoneCountryValue();
  if (phoneCountryAfter !== phoneCountryBefore) {
    let countryBefore = (0, _phoneCountryCode.getCountryByIso2)(phoneCountryBefore),
      countryAfter = (0, _phoneCountryCode.getCountryByIso2)(phoneCountryAfter),
      phoneCountrySelect = getPhoneCountrySelect();
    phoneCountrySelect
      && countryBefore
      && countryAfter
      && countryBefore.dialCode === countryAfter.dialCode
      && (await fillHiringThingPhoneCountryCodeField({ $input: phoneCountrySelect }, phoneCountryBefore),
        phoneCountryAfter = getPhoneCountryValue())
  }
  console.info("[HiringThing][Phone] text-fill-complete", {
    phoneCountryBefore: phoneCountryBefore,
    phoneCountryAfter: phoneCountryAfter,
    phoneCountryChanged: phoneCountryBefore !== phoneCountryAfter
  });
  let extractDigits = text => /^\+?[\d\s().-]+$/.test(text.trim()) ? text.replace(/\D/g, "") : "",
    expectedDigits = extractDigits(normalizedPhone);
  if (expectedDigits.length < 7 || expectedDigits.length > 15) return false;
  let isPhoneCommitted = () => input.isConnected
    && !input.matches(":disabled")
    && !input.readOnly
    && "true" !== input.getAttribute("aria-disabled")
    && "true" !== input.getAttribute("aria-invalid")
    && input.validity.valid
    && getPhoneCountryValue() === phoneCountryBefore
    && extractDigits(input.value) === expectedDigits;
  return !!(phoneCountryAfter === phoneCountryBefore && isPhoneCommitted())
    && (await (0, _delay.delay)(100), isPhoneCommitted())
}
function normalizeOptionText(value) {
  return String(value ?? "").replace(/[^a-z0-9+]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function findUniqueSelectOption(select, values, allowPhoneCountryMatch = false) {
  let matchedOption;
  let valueList = Array.isArray(values) ? values : [values];
  if (valueList.length) {
    for (let value of valueList) {
      if ("string" != typeof value || !value.trim()) return;
      let normalizedValue = normalizeOptionText(value),
        matchingOptions = Array.from(select.options)
          .filter(option => normalizeOptionText(option.value) === normalizedValue || normalizeOptionText(option.textContent) === normalizedValue);
      if (!matchingOptions.length && allowPhoneCountryMatch) {
        let phoneCountryOptions = Array.from(select.options)
            .flatMap(option => {
              let country = (0, _phoneCountryCode.getCountryByIso2)(option.value);
              return country
                ? [
                  {
                    countryName: country.name,
                    dialCode: country.dialCode,
                    iso2: country.iso2,
                    label: option.textContent || option.value
                  }
                ]
                : []
            }),
          matchedIso2 = _phoneCountryCode.findPhoneCountryOption(
            value,
            phoneCountryOptions,
            { bareDialPolicy: "reject-shared" }
          )?.iso2;
        if (!matchedIso2) return;
        matchingOptions = Array.from(select.options)
          .filter(option => normalizeOptionText(option.value) === normalizeOptionText(matchedIso2))
      }
      if (1 !== matchingOptions.length || matchedOption && matchedOption !== matchingOptions[0]) return;
      matchedOption = matchingOptions[0]
    }
    return matchedOption
  }
}
async function fillNativeSelectField(rule, value) {
  let select = rule.$input;
  if (!select || !isEnabledElement(select) || select.multiple) return false;
  let targetOption = findUniqueSelectOption(select, value);
  if (!targetOption) return false;
  let isOptionSelectable = () => targetOption.isConnected
    && !targetOption.disabled
    && !targetOption.closest("optgroup")?.disabled
    && 1 === Array.from(select.options).filter(option => option.value === targetOption.value).length;
  return !!isOptionSelectable()
    && (select.value = targetOption.value,
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      isEnabledElement(select)
        && isOptionSelectable()
        && targetOption.selected
        && select.value === targetOption.value
        && select.checkValidity())
}
async function fillHiringThingPhoneCountryCodeField(rule, value) {
  let select = rule.$input;
  if (!select || select.multiple || !isEnabledElement(select)) return false;
  let targetOption = findUniqueSelectOption(select, value, true);
  return !!targetOption && fillNativeSelectField(rule, targetOption.value)
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getRadioLabel(radio) {
  return (radio.getAttribute("aria-label") || radio.value || radio.closest("label")?.textContent || "").trim()
}
function isRadioChoiceMatch(optionLabel, answer) {
  let normalizedLabel = normalizeText(optionLabel),
    normalizedAnswer = normalizeText(answer);
  return normalizedLabel === normalizedAnswer
    || "true" === normalizedAnswer && "yes" === normalizedLabel
    || "false" === normalizedAnswer && "no" === normalizedLabel
}
function isEnabledElement(element) {
  return element.isConnected && !element.matches(":disabled")
}
async function fillRadioGroupField(rule, values) {
  let answer = values?.[0], radioParent = rule.$radioParent;
  if (!answer?.trim() || !radioParent?.isConnected) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchingRadios = radios.filter(radio => isRadioChoiceMatch(getRadioLabel(radio), answer));
  if (1 !== matchingRadios.length) return false;
  let targetRadio = matchingRadios[0];
  return !!isEnabledElement(targetRadio)
    && (targetRadio.checked
      || (targetRadio.scrollIntoView({ behavior: "smooth", block: "center" }),
        targetRadio.click(),
        targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true }))),
      await (0, _delay.delay)(100),
      radioParent.isConnected
        && radioParent.contains(targetRadio)
        && isEnabledElement(targetRadio)
        && targetRadio.checked
        && radios.every(radio => radio === targetRadio || !radio.checked))
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length || checkboxes.some(checkbox => !isEnabledElement(checkbox))) return false;
  let checkboxesToCheck = new Set,
    isSingleCheckbox = 1 === checkboxes.length && !checkboxes[0].closest(".checkbox-option-label");
  if (isSingleCheckbox && 1 === values.length && ["true", "yes", "false", "no"].includes(normalizeText(values[0])))
    ["true", "yes"].includes(normalizeText(values[0])) && checkboxesToCheck.add(checkboxes[0]);
  else
    for (let value of values) {
      let matchingCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(
        (0, _rules.getHiringThingCheckboxLabel)(checkbox),
        value
      ));
      if (matchingCheckboxes.length > 1) return false;
      1 === matchingCheckboxes.length && checkboxesToCheck.add(matchingCheckboxes[0])
    }
  let shouldUncheck = isSingleCheckbox && 1 === values.length && ["false", "no"].includes(normalizeText(values[0]));
  if (!checkboxesToCheck.size && !shouldUncheck) return false;
  for (let checkbox of checkboxes) {
    if (!isEnabledElement(checkbox)) return false;
    checkbox.checked !== checkboxesToCheck.has(checkbox)
      && (checkbox.click(),
        checkbox.dispatchEvent(new Event("change", { bubbles: true })))
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isEnabledElement(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox))
}
let US_STATE_ABBREVIATIONS = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY"
};
function getSelectContainer(input) {
  return input.closest(".Select")
}
function getVisibleSelectInput(selectContainer, input) {
  return ("hidden" === input.type || input.disabled)
      && Array.from(selectContainer.querySelectorAll("input"))
        .find(candidate => "hidden" !== candidate.type && !candidate.disabled)
    || input
}
function getSelectSearchCandidates(value, includeStateAbbreviation = true) {
  let normalizedValue = value.replace(/\s+/g, " ").trim(),
    candidates = [normalizedValue],
    stateAbbreviation = US_STATE_ABBREVIATIONS[normalizedValue.toLowerCase()];
  return includeStateAbbreviation && stateAbbreviation && candidates.push(stateAbbreviation),
    Array.from(new Set(candidates.filter(Boolean)))
}
function isSelectOptionMatch(optionText, value, _isCountry = false) {
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, value)
}
function isCountryLabel(label) {
  return "country" === normalizeText(label)
}
function isHiringThingCountryRule(rule) {
  return isCountryLabel(rule.label)
}
function isHiringThingStateProvinceRule(rule) {
  return "stateprovince" === normalizeText(rule.label).replace(/[^a-z]/g, "")
}
function clickSelectOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    option.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    option.click()
}
function openSelectMenu(selectContainer) {
  let control = selectContainer.querySelector(".Select-control") || selectContainer;
  control.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    control.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    control.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    control.click()
}
function getSelectOptionTexts(input) {
  let listId = input.getAttribute("aria-owns"),
    listElement = listId ? document.getElementById(listId) : null;
  return listElement
    ? Array
      .from(listElement.querySelectorAll(".Select-option"))
      .map(option => normalizeText(option.textContent))
      .filter(Boolean)
    : []
}
function getOptionsSignature(optionTexts) {
  return optionTexts.map(normalizeText).filter(Boolean).join("|")
}
function pressEscape(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }))
}
async function waitForHiringThingStateOptions(initialOptions, options = {}) {
  let initialSignature = getOptionsSignature(initialOptions),
    maxAttempts = options.maxAttempts ?? 50,
    delayMs = options.delayMs ?? 100,
    lastOptionCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let stateInput = document.querySelector("input#user\\.state"),
      selectContainer = stateInput && getSelectContainer(stateInput);
    if (!stateInput || !selectContainer) {
      attempt + 1 < maxAttempts && await (0, _delay.delay)(delayMs);
      continue
    }
    let wasOpen = selectContainer.classList.contains("is-open");
    openSelectMenu(selectContainer);
    let currentOptions = getSelectOptionTexts(stateInput);
    lastOptionCount = currentOptions.length;
    let currentSignature = getOptionsSignature(currentOptions);
    if (wasOpen || pressEscape(stateInput),
      currentSignature && (!initialSignature || currentSignature !== initialSignature))
      return console.info("[HiringThing][State] dependent-region-ready", {
        attempt: attempt + 1,
        initialOptionCount: initialOptions.length,
        optionCount: currentOptions.length
      }),
        true;
    attempt + 1 < maxAttempts && await (0, _delay.delay)(delayMs)
  }
  return console.warn(
    "[HiringThing][State] dependent-region-timeout",
    { initialOptionCount: initialOptions.length, optionCount: lastOptionCount }
  ),
    false
}
function getHiringThingCountrySelectionValue() {
  let countryInput = document.querySelector("input#user\\.country"),
    selectContainer = countryInput && getSelectContainer(countryInput),
    selectedLabel = selectContainer?.querySelector(".Select-value-label")?.textContent,
    hiddenValue = selectContainer?.querySelector('input[name="user.country"]')?.value;
  return normalizeText(selectedLabel || hiddenValue)
}
async function waitForSelectOptions(input, selectContainer) {
  let visibleOptions = [];
  return await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let listId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns"),
        optionsRoot = listId ? document.getElementById(listId) : selectContainer;
      return (visibleOptions = Array.from(optionsRoot?.querySelectorAll(".Select-option") || [])
          .filter(option => option.isConnected && option.checkVisibility()))[0]
        || null
    },
    () => false,
    20
  ),
    visibleOptions
}
async function waitForSelectValue(selectContainer, value, isCountry = false) {
  let isMatched = false;
  return await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let valueLabel = selectContainer.querySelector(".Select-value-label");
      return (isMatched = isSelectOptionMatch(valueLabel?.textContent || "", value, isCountry)) ? valueLabel : null
    },
    () => false,
    10
  ),
    isMatched
}
function setInputValueAndNotify(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
function getExpectedSelectValue(label, value) {
  let normalizedValue = value.replace(/\s+/g, " ").trim(),
    stateAbbreviation = US_STATE_ABBREVIATIONS[normalizedValue.toLowerCase()];
  return stateAbbreviation || (/country/i.test(label) && /^united states$/i.test(normalizedValue) ? "US" : normalizedValue)
}
async function fillReactSelectField(rule, values) {
  let answer = values?.[0],
    input = rule.$input,
    selectContainer = getSelectContainer(input);
  if (!answer || !input || !selectContainer) return false;
  let searchInput = getVisibleSelectInput(selectContainer, input),
    isCountry = isCountryLabel(rule.label),
    isEditable = () => input.isConnected
      && searchInput.isConnected
      && selectContainer.isConnected
      && !input.matches(":disabled")
      && !searchInput.matches(":disabled")
      && !searchInput.readOnly
      && "true" !== searchInput.getAttribute("aria-disabled")
      && "true" !== selectContainer.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  for (let candidate of (selectContainer.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    getSelectSearchCandidates(String(answer), !isCountry))) {
    if (!isEditable()) break;
    openSelectMenu(selectContainer),
      await (0, _delay.delay)(100),
      searchInput.focus(),
      setInputValueAndNotify(searchInput, candidate),
      searchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })),
      await (0, _delay.delay)(200);
    let options = await waitForSelectOptions(searchInput, selectContainer),
      matchingOptions = options.filter(option => isSelectOptionMatch(option.textContent || "", candidate, isCountry)),
      targetOption = 1 === matchingOptions.length ? matchingOptions[0] : null;
    if (matchingOptions.length > 1
      || targetOption?.getAttribute("aria-disabled") === "true"
      || targetOption?.classList.contains("is-disabled")
      || targetOption?.classList.contains("Select-option--is-disabled"))
      break;
    if (isCountry
      && console.info(
        "[HiringThing][Country] candidate resolution",
        { optionCount: options.length, matchedExactOption: !!targetOption }
      ),
      targetOption) {
      if (!isEditable()) return false;
      clickSelectOption(targetOption);
      let isCommitted = await waitForSelectValue(selectContainer, candidate, isCountry);
      if (!isEditable()
        || (isCommitted
          || (searchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true })),
            isCommitted = await waitForSelectValue(selectContainer, candidate, isCountry)),
          isCountry && console.info("[HiringThing][Country] commit result", { committedExactOption: isCommitted }),
          !isCommitted))
        return false;
      searchInput.dispatchEvent(new Event("change", { bubbles: true })),
        searchInput.blur(),
        await (0, _delay.delay)(100);
      let selectedLabel = selectContainer.querySelector(".Select-value-label")?.textContent || "",
        hiddenInputs = Array.from(selectContainer.querySelectorAll('input[type="hidden"][name]')),
        inputName = input.name || input.id,
        ownHiddenInputs = hiddenInputs.filter(hiddenInput => hiddenInput === input || hiddenInput.name === inputName),
        valueInputs = ownHiddenInputs.length ? ownHiddenInputs : hiddenInputs,
        expectedValue = targetOption.getAttribute("data-value")
          || targetOption.getAttribute("value")
          || getExpectedSelectValue(rule.label, candidate),
        isHiddenValueCommitted = 0 === valueInputs.length
          || 1 === valueInputs.length
            && valueInputs[0].isConnected
            && !valueInputs[0].matches(":disabled")
            && isSelectOptionMatch(valueInputs[0].value, expectedValue);
      return isEditable()
        && isSelectOptionMatch(selectedLabel, candidate, isCountry)
        && isHiddenValueCommitted
        && "true" !== input.getAttribute("aria-invalid")
        && "true" !== searchInput.getAttribute("aria-invalid")
    }
  }
  return false
}
function countStructuredRows(kind) {
  let fieldNamePattern = "employment" === kind
      ? /job_assessment\.question_\d+\.response\.(\d+)\.(?:name|position|duties|reason)$/
      : /job_assessment\.question_\d+\.response\.(\d+)\.(?:institution|degree|completed)$/,
    rowIndexes = new Set;
  for (let field of Array.from(document.querySelectorAll("input, textarea"))) {
    let fieldName = field.name || field.id || "",
      match = fieldName.match(fieldNamePattern);
    match && rowIndexes.add(Number(match[1]))
  }
  return rowIndexes.size
}
function findAddRowButton(kind) {
  let buttonText = "employment" === kind ? "Add Another Position" : "Add More Education History";
  return Array.from(document.querySelectorAll("button"))
      .find(button => (button.getAttribute("aria-label") || button.textContent || "").replace(/\s+/g, " ").includes(buttonText))
    || null
}
async function ensureHiringThingStructuredRows(kind, targetCount) {
  if (targetCount <= 1) return;
  let rowCount = countStructuredRows(kind);
  for (; rowCount < targetCount;) {
    let addButton = findAddRowButton(kind);
    if (!addButton) return;
    let expectedCount = rowCount + 1;
    addButton.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      addButton.click(),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => rowCount = countStructuredRows(kind),
        currentCount => currentCount >= expectedCount,
        30
      ),
      await (0, _delay.delay)(300),
      rowCount = countStructuredRows(kind)
  }
}
function findUploadLabel(dropzone) {
  let ancestor = dropzone, depth = 0;
  for (; ancestor && depth < 8;) {
    let uploadLabel = Array
      .from(ancestor.querySelectorAll("label, h3, h4"))
      .map(labelElement => labelElement.textContent || "")
      .find(labelText => (0, _rules.isHiringThingUploadLabel)(labelText));
    if (uploadLabel) return uploadLabel;
    ancestor = ancestor.parentElement, depth += 1
  }
  return ""
}
function getUploadKind(dropzone) {
  let fileField = dropzone.closest(".file-field-input"),
    fileFieldId = fileField?.id || "";
  return /files\.resume/i.test(fileFieldId)
    ? "resume"
    : /files\.coverletter/i.test(fileFieldId)
      ? "coverLetter"
      : /files\.other/i.test(fileFieldId)
        ? "additional"
        : (0, _rules.getHiringThingUploadKindFromLabel)(findUploadLabel(dropzone))
}
function getUploadFileInput(kind) {
  let dropzone = getUploadDropzone(kind);
  if (!dropzone) return null;
  let hiddenFileInput = dropzone.dropzone?.hiddenFileInput;
  if (hiddenFileInput instanceof HTMLInputElement) return hiddenFileInput;
  let dropzones = Array.from(document.querySelectorAll(".filepicker.dropzone")),
    fileInputs = Array.from(document.querySelectorAll('input[type="file"].dz-hidden-input'));
  if ("additional" === kind) return fileInputs.find(fileInput => fileInput.multiple) || null;
  let singleFileInputs = fileInputs.filter(fileInput => !fileInput.multiple),
    documentDropzones = dropzones.filter(candidateDropzone => {
      let uploadKind = getUploadKind(candidateDropzone);
      return "coverLetter" === uploadKind || "resume" === uploadKind
    }),
    dropzoneIndex = documentDropzones.indexOf(dropzone),
    emptyDropzones = documentDropzones.filter(documentDropzone => !documentDropzone.querySelector(".dz-preview"));
  return 1 === emptyDropzones.length && emptyDropzones[0] === dropzone
    ? singleFileInputs[0] || null
    : emptyDropzones.length > 1
      ? singleFileInputs[dropzoneIndex] || singleFileInputs[0] || null
      : singleFileInputs[singleFileInputs.length - 1] || null
}
function getUploadDropzone(kind) {
  let dropzones = Array.from(document.querySelectorAll(".filepicker.dropzone")),
    matchedDropzone = dropzones.find(dropzone => getUploadKind(dropzone) === kind);
  if (matchedDropzone) return matchedDropzone;
  let dropzoneIndex = (0, _rules.getHiringThingUploadInputIndex)(dropzones.map(findUploadLabel), kind);
  return dropzoneIndex >= 0 && dropzones[dropzoneIndex] || null
}
function normalizeFileName(fileName) {
  return fileName.replace(/\s+/g, " ").trim().toLowerCase()
}
function getUploadStatus(dropzone, dataTransfer, existingPreviews) {
  if (!dropzone?.isConnected) return "failed";
  let fileNames = Array.from(dataTransfer.files).map(file => normalizeFileName(file.name));
  if (!fileNames.length || new Set(fileNames).size !== fileNames.length) return "failed";
  let newPreviews = Array.from(dropzone.querySelectorAll(".dz-preview")).filter(preview => !existingPreviews.has(preview));
  if (!newPreviews.length) return "not-received";
  if (newPreviews.length > fileNames.length
    || newPreviews.some(preview => preview.classList.contains("dz-error") || preview.querySelector("[data-dz-errormessage]")?.textContent?.trim()))
    return "failed";
  let previewsByFile = fileNames.map(fileName => newPreviews.filter(preview => Array.from(preview.querySelectorAll("[data-dz-name], .dz-filename"))
    .some(nameElement => normalizeFileName(nameElement.textContent || "") === fileName)));
  return previewsByFile.some(previews => previews.length > 1)
    ? "failed"
    : previewsByFile.every(previews => 1 === previews.length
      && previews[0].classList.contains("dz-complete")
      && (previews[0].classList.contains("dz-success") || previews[0].classList.contains("dz-processing")))
      ? "success"
      : "pending"
}
function dispatchFileDrop(dropzone, dataTransfer) {
  if (!dropzone || 0 === dataTransfer.files.length) return false;
  try {
    for (let eventType of ["dragenter", "dragover", "drop"])
      dropzone.dispatchEvent(new DragEvent(eventType, { bubbles: true, cancelable: true, dataTransfer: dataTransfer }));
    return true
  } catch {
    return false
  }
}
async function uploadFileToDropzone(fallbackInput, dataTransfer, addFilledRule, addFilledLabel, label, kind, required) {
  let dropzone = getUploadDropzone(kind);
  if (!dropzone?.isConnected) return false;
  let existingPreviews = new Set(dropzone?.querySelectorAll(".dz-preview") || []),
    hasReceivedFile = false,
    getStatus = () => {
      if (getUploadDropzone(kind) !== dropzone) return "failed";
      let status = getUploadStatus(dropzone, dataTransfer, existingPreviews);
      return "not-received" !== status && (hasReceivedFile = true), status
    };
  if (dispatchFileDrop(dropzone, dataTransfer),
    await (0, _getTargetOrTimeoutDefault.default)(() => "not-received" !== getStatus(), () => false, 15),
    "failed" === getStatus())
    return false;
  if (!hasReceivedFile) {
    let fileInput = getUploadFileInput(kind) || fallbackInput;
    if (!fileInput.isConnected || fileInput.disabled) return false;
    fileInput.files = dataTransfer.files,
      fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }))
  }
  return await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let status = getStatus();
      return "success" === status || "failed" === status
    },
    () => false,
    150
  ),
    "success" === getStatus()
      && (addFilledRule({
        label: label,
        required: required,
        ..."Cover Letter" === label ? { type: "file" } : {}
      }),
        addFilledLabel(label),
        true)
}
function getHiringThingCoverLetterStatus() {
  return getUploadFileInput("coverLetter") ? "optional" : ""
}
async function uploadResume(resumeUrl, addFilledRule, addFilledLabel) {
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeUrl);
  await clearHiringThingFileInputByKind("resume");
  let resumeInput = getUploadFileInput("resume");
  if (!resumeInput) throw new _filler.FillError("(Resume) Could not find HiringThing resume upload input");
  let isUploaded = await uploadFileToDropzone(
    resumeInput,
    resumeDataTransfer,
    addFilledRule,
    addFilledLabel,
    _rules.HIRINGTHING_RESUME_LABEL,
    "resume",
    false
  );
  if (!isUploaded) throw new _filler.FillError("(Resume) HiringThing resume upload did not complete")
}
async function uploadCoverLetter(coverLetterUrl, addFilledRule, addFilledLabel) {
  try {
    let coverLetterDataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterUrl);
    await clearHiringThingFileInputByKind("coverLetter");
    let coverLetterInput = getUploadFileInput("coverLetter");
    if (!coverLetterInput) return false;
    return uploadFileToDropzone(
      coverLetterInput,
      coverLetterDataTransfer,
      addFilledRule,
      addFilledLabel,
      _rules.HIRINGTHING_COVER_LETTER_LABEL,
      "coverLetter",
      false
    )
  } catch (error) {
    return console.error("Error uploading HiringThing cover letter:", error),
      false
  }
}
