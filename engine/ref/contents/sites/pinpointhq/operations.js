var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findPinpointPhoneCountryOption",
    () => _phoneCountryCode.findPinpointPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatPinpointPhoneValue",
    () => _phoneCountryCode.formatPinpointPhoneValue
  ),
  parcelHelpers.export(
    exports,
    "resolvePinpointPhoneCountryCode",
    () => _phoneCountryCode.resolvePinpointPhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "isPinpointCountryOptionMatched",
    () => isPinpointCountryOptionMatched
  ),
  parcelHelpers.export(exports, "findPinpointCountryOption", () => findPinpointCountryOption),
  parcelHelpers.export(exports, "resolvePinpointCountryIso2", () => resolvePinpointCountryIso2),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "prefillPinpointCountry", () => prefillPinpointCountry),
  parcelHelpers.export(exports, "fillPhoneCountryCode", () => fillPhoneCountryCode),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "agreementCheckboxField", () => agreementCheckboxField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _country = require("./country"),
  _phoneCountryCode = require("./phone-country-code");
let COUNTRY_COMMIT_MAX_POLLS = 100;
function normalizeCountryText(text) {
  return ("string" == typeof text ? text : "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}
function isPinpointCountryOptionMatched(option, countryValue) {
  let normalizedTarget = normalizeCountryText(countryValue);
  if (!normalizedTarget) return false;
  let normalizedLabel = normalizeCountryText(option.label),
    normalizedValue = normalizeCountryText(option.value),
    countryAliases = {
      us: ["united states", "united states of america", "usa"],
      gb: ["united kingdom", "uk", "great britain"]
    },
    aliases = countryAliases[normalizedValue] || [];
  return normalizedValue === normalizedTarget || normalizedLabel === normalizedTarget || aliases.includes(normalizedTarget)
}
function matchesCountryOption(option, countryValue) {
  let normalizedTarget = normalizeCountryText(countryValue);
  if (!normalizedTarget) return false;
  let normalizedLabel = normalizeCountryText(option.label),
    normalizedValue = normalizeCountryText(option.value),
    countryAliases = {
      us: ["united states", "united states of america", "usa"],
      gb: ["united kingdom", "uk", "great britain"]
    };
  return normalizedValue === normalizedTarget
    || normalizedLabel === normalizedTarget
    || (countryAliases[normalizedValue] || []).includes(normalizedTarget)
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .filter(optionElement => optionElement.value && "blank" !== optionElement.value)
    .map(optionElement => ({
      value: optionElement.value.trim(),
      label: optionElement.textContent?.trim() || optionElement.value.trim()
    }))
}
function findPinpointCountryOption(options, countryValue) {
  return options.find(option => matchesCountryOption(option, countryValue))
    || options.find(option => isPinpointCountryOptionMatched(option, countryValue))
    || null
}
function findCountrySelect() {
  return Array.from(document.querySelectorAll("select"))
      .find(select => select.id.includes("[country]") || select.name.includes("[country]") || select.closest("#address-country"))
    || null
}
function resolvePinpointCountryIso2(countryValue, countrySelect = findCountrySelect()) {
  let normalizedCountry = normalizeCountryText(countryValue);
  if (!normalizedCountry) return null;
  if ("uk" === normalizedCountry) return "GB";
  if (/^[a-z]{2}$/.test(normalizedCountry)) return normalizedCountry.toUpperCase();
  if (countrySelect) {
    let matchedOption = findPinpointCountryOption(getSelectOptions(countrySelect), countryValue);
    if (matchedOption?.value) return matchedOption.value.toUpperCase()
  }
  let countryNameToIso2 = {
    "united states": "US",
    "united states of america": "US",
    usa: "US",
    canada: "CA",
    "united kingdom": "GB",
    uk: "GB",
    "great britain": "GB",
    "new zealand": "NZ",
    australia: "AU",
    china: "CN",
    india: "IN"
  };
  return countryNameToIso2[normalizedCountry] || null
}
function setNativeInputValue(input, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
function setNativeSelectValue(select, value) {
  let valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  valueSetter ? valueSetter.call(select, value) : select.value = value
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true })),
    element.dispatchEvent(new Event("change", { bubbles: true }))
}
function typeIntoInput(input, text) {
  setNativeInputValue(input, text),
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function isCountryVisibleValueCommitted(container, option) {
  return normalizeCountryText(container.querySelector(_country.PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR)?.textContent) === normalizeCountryText(option.label)
}
async function waitForCountryVisibleValue(container, option, maxAttempts = 10) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (isCountryVisibleValueCommitted(container, option)) return true;
    await (0, _delay.delay)(50)
  }
  return false
}
function findCountrySubmitInput(container, select) {
  let hiddenInputs = Array.from((container || document).querySelectorAll('input[type="hidden"]'));
  return hiddenInputs.find(hiddenInput => hiddenInput.name === select.id || hiddenInput.name === select.name || hiddenInput.name.includes("[country]"))
    || null
}
async function selectReactSelectCountry(container, option) {
  let control = container?.querySelector(".react-select__control"),
    combobox = container?.querySelector('input.react-select__input[role="combobox"], input[role="combobox"]');
  if (!control || !combobox)
    return console.info(
      "[PinpointHQ][Country] react-select-unavailable",
      { hasControl: !!control, hasCombobox: !!combobox }
    ),
      false;
  console.info("[PinpointHQ][Country] react-select-open", { hasControl: true, hasCombobox: true }),
    control.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    control.click(),
    combobox.focus(),
    await (0, _delay.delay)(100),
    typeIntoInput(combobox, option.label),
    await (0, _delay.delay)(300);
  let visibleOptions = Array.from(document.querySelectorAll('.react-select__option, [id^="react-select-"][id*="-option-"], [role="option"]'))
      .filter(optionElement => {
        let optionText = optionElement.textContent?.trim();
        return !!optionText && "none" !== getComputedStyle(optionElement).display
      }),
    targetOption = visibleOptions.find(optionElement => normalizeCountryText(optionElement.textContent) === normalizeCountryText(option.label))
      || visibleOptions.find(optionElement => isPinpointCountryOptionMatched(
        { value: option.value, label: optionElement.textContent?.trim() || "" },
        option.label
      ));
  if (console.info(
    "[PinpointHQ][Country] react-select-option",
    { visibleOptionCount: visibleOptions.length, targetFound: !!targetOption }
  ),
    !targetOption)
    return combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true, cancelable: true })),
      await (0, _delay.delay)(100),
      false;
  if (targetOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    targetOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    targetOption.click(),
    await (0, _delay.delay)(150),
    await waitForCountryVisibleValue(container, option))
    return console.info(
      "[PinpointHQ][Country] react-select-option-clicked",
      { visibleValueCommitted: true }
    ),
      true;
  let comboboxInput = container.querySelector('input.react-select__input[role="combobox"], input[role="combobox"]');
  comboboxInput?.focus(),
    comboboxInput?.dispatchEvent(new KeyboardEvent("keydown", {
      key: "ArrowDown",
      code: "ArrowDown",
      keyCode: 40,
      bubbles: true,
      cancelable: true
    })),
    await (0, _delay.delay)(50),
    comboboxInput?.dispatchEvent(new KeyboardEvent(
      "keydown",
      { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true }
    ));
  let visibleValueCommitted = await waitForCountryVisibleValue(container, option);
  return console.info(
    "[PinpointHQ][Country] react-select-keyboard-fallback",
    { visibleValueCommitted: visibleValueCommitted }
  ),
    visibleValueCommitted
}
async function fillInputTextField(input, value, phoneCountryCode) {
  if (!input
    || !input.isConnected
    || input.disabled
    || input.readOnly
    || input.matches?.(":disabled")
    || "string" != typeof value
    || !value.trim())
    return false;
  if (input instanceof HTMLInputElement && "number" === input.type) {
    let trimmedValue = value.trim();
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmedValue) || !Number.isFinite(Number(trimmedValue)))
      return false;
    value = trimmedValue
  }
  if (input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    input instanceof HTMLInputElement && isPhoneInput(input)) {
    let phoneValue = (0, _phoneCountryCode.formatPinpointPhoneValue)(value, phoneCountryCode);
    if (await (0, _input.fillDefaultInputField)(input, phoneValue),
      await (0, _delay.delay)(100),
      phoneCountryCode
        && !await fillPhoneCountryCode(
          {
            type: _enums.FIELD_TYPE.SELECT,
            label: _phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL,
            $input: input
          },
          [phoneCountryCode]
        ))
      return false;
    let countryOption = phoneCountryCode
        ? (0, _phoneCountryCode.findPinpointPhoneCountryOption)(
          phoneCountryCode,
          (0, _phoneCountryCode.getPinpointPhoneCountryOptionElements)(input)
        )
        : null,
      parsedCountryOption = countryOption ? (0, _phoneCountryCode.parsePinpointPhoneCountryOption)(countryOption) : null,
      phoneWrapper = input.closest('[id^="Shared::Form::Phonenumberinput"]') || input.closest(".intl-tel-input")?.parentElement,
      iso2Input = phoneWrapper?.querySelector('input[type="hidden"][name*="[phone_iso2]"], #phone-country-code-dropdown')
        || document.getElementById("phone-country-code-dropdown"),
      isPhoneCommitted = () => input.isConnected
        && !input.disabled
        && !input.readOnly
        && !input.matches(":disabled")
        && !input.closest('[aria-disabled="true"], [inert]')
        && input.value === phoneValue
        && input.validity.valid
        && "true" !== input.getAttribute("aria-invalid")
        && (!phoneCountryCode
          || !!countryOption?.isConnected
            && !!parsedCountryOption
            && !countryOption.matches(":disabled")
            && !countryOption.closest('[aria-disabled="true"]')
            && (0, _phoneCountryCode.findPinpointPhoneCountryOption)(
              (0, _phoneCountryCode.readPinpointPhoneCountryCode)(input),
              [countryOption]
            ) === countryOption
            && (!iso2Input
              || iso2Input.isConnected && iso2Input.value.trim().toLowerCase() === parsedCountryOption.countryCode.toLowerCase()));
    return !!isPhoneCommitted() && (await (0, _delay.delay)(100), isPhoneCommitted())
  }
  return await (0, _input.fillDefaultInputField)(input, value),
    await (0, _delay.delay)(100),
    input.isConnected
      && !input.disabled
      && !input.readOnly
      && input.value === value
      && (!(input instanceof HTMLInputElement) || "number" !== input.type || input.checkValidity())
}
async function fillSelectField(rule, answers) {
  if (!answers || 0 === answers.length) return false;
  let answer = answers[0], label = rule.label, select = rule.$input;
  if (!select) return false;
  let isCountryField = "country" === label.toLowerCase().trim(),
    isSelectUsable = () => select.isConnected && !select.matches(":disabled");
  if (!isCountryField && !isSelectUsable()) return false;
  select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let options = getSelectOptions(select),
    matchedOptions = isCountryField
      ? []
      : options.filter(option => matchesCountryOption(option, answer) || isPinpointCountryOptionMatched(option, answer));
  if (!isCountryField && 1 !== matchedOptions.length) return false;
  let targetOption = isCountryField ? findPinpointCountryOption(options, answer) : matchedOptions[0];
  if (!targetOption) return false;
  if (isCountryField) {
    let fieldContainer = rule.$label?.closest(".col-1-1, .col-md-1-1") || select.closest(".col-1-1, .col-md-1-1"),
      reactSelectClicked = await selectReactSelectCountry(fieldContainer, targetOption);
    if (!reactSelectClicked || !select.isConnected) return false;
    setNativeSelectValue(select, targetOption.value);
    let submitInput = findCountrySubmitInput(fieldContainer, select);
    return submitInput && reactSelectClicked && setNativeInputValue(submitInput, targetOption.value),
      console.info("[PinpointHQ][Country] controls-updated", {
        nativeMatchesExpected: select.value === targetOption.value,
        reactSelectClicked: reactSelectClicked,
        submitInputPresent: !!submitInput
      }),
      reactSelectClicked && select.value === targetOption.value
  }
  let matchingOptionElements = Array.from(select.options).filter(optionElement => optionElement.value.trim() === targetOption.value);
  if (1 !== matchingOptionElements.length) return false;
  let targetOptionElement = matchingOptionElements[0];
  return !(!isSelectUsable()
      || !targetOptionElement
      || targetOptionElement.disabled
      || targetOptionElement.parentElement?.matches("optgroup:disabled"))
    && (setNativeSelectValue(select, targetOptionElement.value),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      isSelectUsable()
        && targetOptionElement.isConnected
        && targetOptionElement.selected
        && !targetOptionElement.disabled
        && !targetOptionElement.parentElement?.matches("optgroup:disabled")
        && select.value === targetOptionElement.value
        && select.checkValidity())
}
async function prefillPinpointCountry(country) {
  let nativeSelect = document.querySelector(_country.PINPOINT_COUNTRY_NATIVE_SELECT);
  if (!nativeSelect?.closest("#address-country"))
    return console.info("[PinpointHQ][Country] prefill-skipped", { reason: "missing-native-control" }),
      { committed: false, countryCode: "" };
  let targetOption = findPinpointCountryOption(getSelectOptions(nativeSelect), country);
  if (!targetOption)
    return console.info("[PinpointHQ][Country] prefill-skipped", { reason: "missing-live-option" }),
      { committed: false, countryCode: "" };
  let getCountryControls = () => {
      let select = document.querySelector(_country.PINPOINT_COUNTRY_NATIVE_SELECT);
      return { select: select, section: select?.closest("#address-country") ?? null }
    },
    readCountryState = () => {
      let controls = getCountryControls();
      return {
        expectedCode: targetOption.value,
        expectedLabel: targetOption.label,
        nativeCode: controls.select?.value ?? "",
        submittedCode: controls.select && controls.section ? findCountrySubmitInput(controls.section, controls.select)?.value ?? "" : "",
        visibleLabel: controls.section?.querySelector(_country.PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR)?.textContent ?? ""
      }
    },
    initialSchemaSignature = (0, _country.getPinpointAddressSchemaSignature)(),
    initialState = readCountryState(),
    countrySelectionAlreadyLive = (0, _country.isPinpointCountrySelectionSettled)(initialState),
    addressSchemaAlreadyCompatible = (0, _country.isPinpointAddressSchemaCompatibleWithCountry)(
      initialSchemaSignature,
      targetOption.value
    ),
    alreadyCommitted = (0, _country.isPinpointCountryCommitSettled)(initialState);
  alreadyCommitted
    || await fillSelectField(
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: "Country",
        required: false,
        options: Array.from(nativeSelect.options).map(optionElement => optionElement.textContent?.trim() || ""),
        $input: nativeSelect,
        $label: nativeSelect.closest(".col-1-1, .col-md-1-1")
      },
      [country]
    );
  let settledStreak = 0, countryControlsCommitted = false;
  for (let attempt = 0; attempt < COUNTRY_COMMIT_MAX_POLLS; attempt++)
    if (attempt > 0 && await (0, _delay.delay)(50),
      (0, _country.isPinpointCountryCommitSettled)(readCountryState())) {
      if ((settledStreak += 1) >= 2) {
        countryControlsCommitted = true;
        break
      }
    } else settledStreak = 0;
  let addressSchemaSettled = !!countryControlsCommitted
      && !alreadyCommitted
      && (countrySelectionAlreadyLive
        || addressSchemaAlreadyCompatible
        || await (0, _country.waitForPinpointAddressSchemaSettlement)(
          () => (0, _country.getPinpointAddressSchemaSignature)(),
          initialSchemaSignature
        )),
    committed = countryControlsCommitted && (alreadyCommitted || addressSchemaSettled),
    countryCode = committed ? String(getCountryControls().select?.value ?? "").trim() : "";
  return console.info("[PinpointHQ][Country] prefill-result", {
    committed: committed,
    countryControlsCommitted: countryControlsCommitted,
    countryCode: countryCode || null,
    alreadyCommitted: alreadyCommitted,
    countrySelectionAlreadyLive: countrySelectionAlreadyLive,
    addressSchemaAlreadyCompatible: addressSchemaAlreadyCompatible,
    addressSchemaSettled: addressSchemaSettled,
    nativeControlRemounted: getCountryControls().select !== nativeSelect
  }),
    { committed: committed, countryCode: countryCode }
}
function isPhoneInput(input) {
  return "tel" === input.type
    || input.name.toLowerCase().includes("[phone]")
    || input.id.toLowerCase().includes("phone")
    || !!input.closest(".intl-tel-input")
}
async function fillPhoneCountryCode(rule, answers) {
  if (rule.label !== _phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL) return false;
  let answer = (Array.isArray(answers) ? answers : [answers]).find(candidate => String(candidate ?? "").trim()),
    countryCodeText = String(answer ?? "").trim();
  if (!countryCodeText) return false;
  let input = rule.$input;
  if (!input || !input.isConnected || input.disabled || input.readOnly || input.matches(":disabled")) return false;
  let optionElements = (0, _phoneCountryCode.getPinpointPhoneCountryOptionElements)(input),
    countryOption = (0, _phoneCountryCode.findPinpointPhoneCountryOption)(countryCodeText, optionElements);
  if (!countryOption
    || !countryOption.isConnected
    || countryOption.matches(":disabled")
    || countryOption.closest('[aria-disabled="true"]'))
    return false;
  let parsedOption = (0, _phoneCountryCode.parsePinpointPhoneCountryOption)(countryOption);
  if (!parsedOption.countryCode) return false;
  let phoneWrapper = input.closest('[id^="Shared::Form::Phonenumberinput"]') || input.closest(".intl-tel-input")?.parentElement,
    iso2Input = phoneWrapper?.querySelector('input[type="hidden"][name*="[phone_iso2]"], #phone-country-code-dropdown')
      || document.getElementById("phone-country-code-dropdown"),
    isCountryCodeCommitted = () => {
      let isIso2Synced = !iso2Input
          || iso2Input.isConnected && iso2Input.value.trim().toLowerCase() === parsedOption.countryCode.toLowerCase(),
        isFlagSynced = (0, _phoneCountryCode.findPinpointPhoneCountryOption)(
          (0, _phoneCountryCode.readPinpointPhoneCountryCode)(input),
          [countryOption]
        ) === countryOption;
      return input.isConnected
        && !input.disabled
        && !input.readOnly
        && countryOption.isConnected
        && !countryOption.matches(":disabled")
        && !countryOption.closest('[aria-disabled="true"]')
        && !input.matches(":disabled")
        && isIso2Synced
        && isFlagSynced
    };
  if (isCountryCodeCommitted()) return true;
  let phoneContainer = (0, _phoneCountryCode.getPinpointPhoneContainer)(input),
    selectedFlag = phoneContainer?.querySelector(".selected-flag");
  if (selectedFlag && countryOption) {
    if (selectedFlag.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      selectedFlag.click(),
      await (0, _delay.delay)(100),
      !countryOption.isConnected
        || countryOption.matches(":disabled")
        || countryOption.closest('[aria-disabled="true"]'))
      return false;
    countryOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      countryOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      countryOption.click(),
      await (0, _delay.delay)(100)
  }
  return iso2Input
    && (setNativeInputValue(iso2Input, parsedOption.countryCode.toUpperCase()),
      dispatchInputAndChange(iso2Input)),
    await (0, _delay.delay)(100),
    isCountryCodeCommitted()
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !Array.isArray(answers) || !answers.length) return false;
  let isCheckboxUsable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && !checkbox.closest('[aria-disabled="true"]'),
    choices = checkboxes.map((checkbox, index) => {
      let labelElement = checkbox.labels?.[0] || checkbox.closest("label"),
        labelClone = labelElement?.cloneNode(true);
      return labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove()),
        {
          checkbox: checkbox,
          text: labelClone?.textContent?.trim() || rule.options?.[index] || ""
        }
    }),
    targetCheckboxes = answers.map(answer => _choiceMatch.findExactChoice(choices, answer, choice => choice.text)?.checkbox);
  if (targetCheckboxes.some(checkbox => !checkbox || !isCheckboxUsable(checkbox))) return false;
  let targetSet = new Set(targetCheckboxes);
  if (checkboxes.some(checkbox => checkbox.checked && !targetSet.has(checkbox) && !isCheckboxUsable(checkbox))) return false;
  for (let checkbox of checkboxes)
    checkbox.checked && !targetSet.has(checkbox) && checkbox.click();
  for (let checkbox of targetSet) {
    if (!checkbox
      || !isCheckboxUsable(checkbox)
      || (checkbox.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        !isCheckboxUsable(checkbox)))
      return false;
    checkbox.checked || checkbox.click(),
      await (0, _delay.delay)(100)
  }
  return checkboxes.every(checkbox => checkbox.checked === targetSet.has(checkbox))
    && targetCheckboxes.every(checkbox => !!checkbox
      && isCheckboxUsable(checkbox)
      && checkbox.checked
      && checkbox.checkValidity()
      && "true" !== checkbox.getAttribute("aria-invalid"))
}
async function fillRadioGroupField(rule, answers) {
  if (!Array.isArray(answers) || 1 !== answers.length) return false;
  let answer = answers[0];
  if (!answer) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent || !radioParent.isConnected) return false;
  radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    radioChoices = [];
  for (let radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    let labelText = "",
      forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";
    else {
      let wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        let labelClone = wrappingLabel.cloneNode(true),
          nestedRadio = labelClone.querySelector('input[type="radio"]');
        nestedRadio && nestedRadio.remove(),
          labelText = labelClone.textContent?.trim() || ""
      } else {
        let nextSibling = radio.nextElementSibling;
        nextSibling && "LABEL" === nextSibling.tagName && (labelText = nextSibling.textContent?.trim() || "")
      }
    }
    radioChoices.push({ radio: radio, label: labelText })
  }
  let targetRadio = _choiceMatch.findExactChoice(
    radioChoices,
    answer,
    choice => choice.label,
    choice => choice.radio.value
  )?.radio;
  return !!targetRadio
    && (radioParent.querySelector(`label[for="${targetRadio.id}"]`),
      targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled") && targetRadio.checked)
}
async function agreementCheckboxField() {
  let agreementCheckbox = document.querySelector('input[type="checkbox"][id="application_process_information"]');
  agreementCheckbox
    && (agreementCheckbox.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      agreementCheckbox.checked
        || (agreementCheckbox.checked = true,
          agreementCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
          agreementCheckbox.dispatchEvent(new Event("click", { bubbles: true })),
          agreementCheckbox.dispatchEvent(new Event("input", { bubbles: true })),
          await (0, _delay.delay)(50)))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file"]', document.body);
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
