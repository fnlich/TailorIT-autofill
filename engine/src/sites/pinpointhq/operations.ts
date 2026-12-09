import { findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR, PINPOINT_COUNTRY_NATIVE_SELECT, getPinpointAddressSchemaSignature, isPinpointCountrySelectionSettled, isPinpointAddressSchemaCompatibleWithCountry, isPinpointCountryCommitSettled, waitForPinpointAddressSchemaSettlement } from "./country";
import { findPinpointPhoneCountryOption, formatPinpointPhoneValue, PINPOINT_PHONE_COUNTRY_CODE_LABEL, getPinpointPhoneCountryOptionElements, parsePinpointPhoneCountryOption, readPinpointPhoneCountryCode, getPinpointPhoneContainer } from "./phone-country-code";
import { COUNTRY_COMMIT_MAX_POLLS, COUNTRY_NAME_TO_ISO2 } from "../../constants/sites/pinpointhq";
export { findPinpointPhoneCountryOption, formatPinpointPhoneValue, resolvePinpointPhoneCountryCode } from "./phone-country-code";
function normalizeCountryText(text) {
  return (typeof text === "string" ? text : "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
export function isPinpointCountryOptionMatched(option, countryValue) {
  const normalizedTarget = normalizeCountryText(countryValue);
  if (!normalizedTarget) return false;
  const normalizedLabel = normalizeCountryText(option.label);
  const normalizedValue = normalizeCountryText(option.value);
  const countryAliases = {
    us: ["united states", "united states of america", "usa"],
    gb: ["united kingdom", "uk", "great britain"]
  };
  const aliases = countryAliases[normalizedValue] || [];
  return normalizedValue === normalizedTarget || normalizedLabel === normalizedTarget || aliases.includes(normalizedTarget);
}
function matchesCountryOption(option, countryValue) {
  const normalizedTarget = normalizeCountryText(countryValue);
  if (!normalizedTarget) return false;
  const normalizedLabel = normalizeCountryText(option.label);
  const normalizedValue = normalizeCountryText(option.value);
  const countryAliases = {
    us: ["united states", "united states of america", "usa"],
    gb: ["united kingdom", "uk", "great britain"]
  };
  return normalizedValue === normalizedTarget || normalizedLabel === normalizedTarget || (countryAliases[normalizedValue] || []).includes(normalizedTarget);
}
function getSelectOptions(select) {
  return Array.from(select.options).filter(optionElement => optionElement.value && optionElement.value !== "blank").map(optionElement => ({
    value: optionElement.value.trim(),
    label: optionElement.textContent?.trim() || optionElement.value.trim()
  }));
}
export function findPinpointCountryOption(options, countryValue) {
  return options.find(option => matchesCountryOption(option, countryValue)) || options.find(option => isPinpointCountryOptionMatched(option, countryValue)) || null;
}
function findCountrySelect() {
  return Array.from(document.querySelectorAll("select")).find(select => select.id.includes("[country]") || select.name.includes("[country]") || select.closest("#address-country")) || null;
}
export function resolvePinpointCountryIso2(countryValue, countrySelect = findCountrySelect()) {
  const normalizedCountry = normalizeCountryText(countryValue);
  if (!normalizedCountry) return null;
  if (normalizedCountry === "uk") return "GB";
  if (/^[a-z]{2}$/.test(normalizedCountry)) return normalizedCountry.toUpperCase();
  if (countrySelect) {
    const matchedOption = findPinpointCountryOption(getSelectOptions(countrySelect), countryValue);
    if (matchedOption?.value) return matchedOption.value.toUpperCase();
  }
  return COUNTRY_NAME_TO_ISO2[normalizedCountry] || null;
}
function setNativeInputValue(input, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
function setNativeSelectValue(select, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(select, value);else select.value = value;
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function typeIntoInput(input, text) {
  setNativeInputValue(input, text);
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    data: text,
    inputType: "insertText"
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function isCountryVisibleValueCommitted(container, option) {
  return normalizeCountryText(container.querySelector(PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR)?.textContent) === normalizeCountryText(option.label);
}
async function waitForCountryVisibleValue(container, option, maxAttempts = 10) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (isCountryVisibleValueCommitted(container, option)) return true;
    await delay(50);
  }
  return false;
}
function findCountrySubmitInput(container, select) {
  const hiddenInputs = Array.from((container || document).querySelectorAll('input[type="hidden"]'));
  return hiddenInputs.find(hiddenInput => hiddenInput.name === select.id || hiddenInput.name === select.name || hiddenInput.name.includes("[country]")) || null;
}
async function selectReactSelectCountry(container, option) {
  const control = container?.querySelector(".react-select__control");
  const combobox = container?.querySelector('input.react-select__input[role="combobox"], input[role="combobox"]');
  if (!control || !combobox) {
    console.info("[PinpointHQ][Country] react-select-unavailable", {
      hasControl: !!control,
      hasCombobox: !!combobox
    });
    return false;
  }
  console.info("[PinpointHQ][Country] react-select-open", {
    hasControl: true,
    hasCombobox: true
  });
  control.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  control.click();
  combobox.focus();
  await delay(100);
  typeIntoInput(combobox, option.label);
  await delay(300);
  const visibleOptions = Array.from(document.querySelectorAll('.react-select__option, [id^="react-select-"][id*="-option-"], [role="option"]')).filter(optionElement => {
    const optionText = optionElement.textContent?.trim();
    return !!optionText && getComputedStyle(optionElement).display !== "none";
  });
  const targetOption = (visibleOptions.find(optionElement => normalizeCountryText(optionElement.textContent) === normalizeCountryText(option.label)) || visibleOptions.find(optionElement => isPinpointCountryOptionMatched({
    value: option.value,
    label: optionElement.textContent?.trim() || ""
  }, option.label))) as HTMLOptionElement;
  console.info("[PinpointHQ][Country] react-select-option", {
    visibleOptionCount: visibleOptions.length,
    targetFound: !!targetOption
  });
  if (!targetOption) {
    combobox.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter",
      keyCode: 13,
      bubbles: true,
      cancelable: true
    }));
    await delay(100);
    return false;
  }
  targetOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  targetOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  targetOption.click();
  await delay(150);
  if (await waitForCountryVisibleValue(container, option)) {
    console.info("[PinpointHQ][Country] react-select-option-clicked", {
      visibleValueCommitted: true
    });
    return true;
  }
  const comboboxInput = container.querySelector('input.react-select__input[role="combobox"], input[role="combobox"]');
  comboboxInput?.focus();
  comboboxInput?.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    code: "ArrowDown",
    keyCode: 40,
    bubbles: true,
    cancelable: true
  }));
  await delay(50);
  comboboxInput?.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    bubbles: true,
    cancelable: true
  }));
  const visibleValueCommitted = await waitForCountryVisibleValue(container, option);
  console.info("[PinpointHQ][Country] react-select-keyboard-fallback", {
    visibleValueCommitted
  });
  return visibleValueCommitted;
}
export async function fillInputTextField(input, value, phoneCountryCode?) {
  if (!input || !input.isConnected || input.disabled || input.readOnly || input.matches?.(":disabled") || typeof value !== "string" || !value.trim()) return false;
  if (input instanceof HTMLInputElement && input.type === "number") {
    const trimmedValue = value.trim();
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmedValue) || !Number.isFinite(Number(trimmedValue))) return false;
    value = trimmedValue;
  }
  input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  if (input instanceof HTMLInputElement && isPhoneInput(input)) {
    const phoneValue = formatPinpointPhoneValue(value, phoneCountryCode);
    await fillDefaultInputField(input, phoneValue);
    await delay(100);
    if (phoneCountryCode && !(await fillPhoneCountryCode({
      type: FIELD_TYPE.SELECT,
      label: PINPOINT_PHONE_COUNTRY_CODE_LABEL,
      $input: input
    }, [phoneCountryCode]))) return false;
    const countryOption = phoneCountryCode ? findPinpointPhoneCountryOption(phoneCountryCode, getPinpointPhoneCountryOptionElements(input)) : null;
    const parsedCountryOption = countryOption ? parsePinpointPhoneCountryOption(countryOption) : null;
    const phoneWrapper = input.closest('[id^="Shared::Form::Phonenumberinput"]') || input.closest(".intl-tel-input")?.parentElement;
    const iso2Input = (phoneWrapper?.querySelector('input[type="hidden"][name*="[phone_iso2]"], #phone-country-code-dropdown') || document.getElementById("phone-country-code-dropdown")) as HTMLInputElement;
    const isPhoneCommitted = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && !input.closest('[aria-disabled="true"], [inert]') && input.value === phoneValue && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && (!phoneCountryCode || !!countryOption?.isConnected && !!parsedCountryOption && !countryOption.matches(":disabled") && !countryOption.closest('[aria-disabled="true"]') && findPinpointPhoneCountryOption(readPinpointPhoneCountryCode(input), [countryOption]) === countryOption && (!iso2Input || iso2Input.isConnected && iso2Input.value.trim().toLowerCase() === parsedCountryOption.countryCode.toLowerCase()));
    return !!isPhoneCommitted() && (await delay(100), isPhoneCommitted());
  }
  await fillDefaultInputField(input, value);
  await delay(100);
  return input.isConnected && !input.disabled && !input.readOnly && input.value === value && (!(input instanceof HTMLInputElement) || input.type !== "number" || input.checkValidity());
}
export async function fillSelectField(rule, answers) {
  if (!answers || answers.length === 0) return false;
  const answer = answers[0];
  const label = rule.label;
  const select = rule.$input;
  if (!select) return false;
  const isCountryField = label.toLowerCase().trim() === "country";
  const isSelectUsable = () => select.isConnected && !select.matches(":disabled");
  if (!isCountryField && !isSelectUsable()) return false;
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const options = getSelectOptions(select);
  const matchedOptions = isCountryField ? [] : options.filter(option => matchesCountryOption(option, answer) || isPinpointCountryOptionMatched(option, answer));
  if (!isCountryField && matchedOptions.length !== 1) return false;
  const targetOption = isCountryField ? findPinpointCountryOption(options, answer) : matchedOptions[0];
  if (!targetOption) return false;
  if (isCountryField) {
    const fieldContainer = rule.$label?.closest(".col-1-1, .col-md-1-1") || select.closest(".col-1-1, .col-md-1-1");
    const reactSelectClicked = await selectReactSelectCountry(fieldContainer, targetOption);
    if (!reactSelectClicked || !select.isConnected) return false;
    setNativeSelectValue(select, targetOption.value);
    const submitInput = findCountrySubmitInput(fieldContainer, select);
    if (submitInput && reactSelectClicked) setNativeInputValue(submitInput, targetOption.value);
    console.info("[PinpointHQ][Country] controls-updated", {
      nativeMatchesExpected: select.value === targetOption.value,
      reactSelectClicked,
      submitInputPresent: !!submitInput
    });
    return reactSelectClicked && select.value === targetOption.value;
  }
  const matchingOptionElements = Array.from(select.options).filter(optionElement => optionElement.value.trim() === targetOption.value);
  if (matchingOptionElements.length !== 1) return false;
  const targetOptionElement = matchingOptionElements[0];
  return !(!isSelectUsable() || !targetOptionElement || targetOptionElement.disabled || targetOptionElement.parentElement?.matches("optgroup:disabled")) && (setNativeSelectValue(select, targetOptionElement.value), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), isSelectUsable() && targetOptionElement.isConnected && targetOptionElement.selected && !targetOptionElement.disabled && !targetOptionElement.parentElement?.matches("optgroup:disabled") && select.value === targetOptionElement.value && select.checkValidity());
}
export async function prefillPinpointCountry(country) {
  const nativeSelect = document.querySelector<HTMLSelectElement>(PINPOINT_COUNTRY_NATIVE_SELECT);
  if (!nativeSelect?.closest("#address-country")) {
    console.info("[PinpointHQ][Country] prefill-skipped", {
      reason: "missing-native-control"
    });
    return {
      committed: false,
      countryCode: ""
    };
  }
  const targetOption = findPinpointCountryOption(getSelectOptions(nativeSelect), country);
  if (!targetOption) {
    console.info("[PinpointHQ][Country] prefill-skipped", {
      reason: "missing-live-option"
    });
    return {
      committed: false,
      countryCode: ""
    };
  }
  const getCountryControls = () => {
    const select = document.querySelector(PINPOINT_COUNTRY_NATIVE_SELECT);
    return {
      select,
      section: select?.closest("#address-country") ?? null
    };
  };
  const readCountryState = () => {
    const controls = getCountryControls();
    return {
      expectedCode: targetOption.value,
      expectedLabel: targetOption.label,
      nativeCode: (controls.select as HTMLSelectElement)?.value ?? "",
      submittedCode: controls.select && controls.section ? findCountrySubmitInput(controls.section, controls.select)?.value ?? "" : "",
      visibleLabel: controls.section?.querySelector(PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR)?.textContent ?? ""
    };
  };
  const initialSchemaSignature = getPinpointAddressSchemaSignature();
  const initialState = readCountryState();
  const countrySelectionAlreadyLive = isPinpointCountrySelectionSettled(initialState);
  const addressSchemaAlreadyCompatible = isPinpointAddressSchemaCompatibleWithCountry(initialSchemaSignature, targetOption.value);
  const alreadyCommitted = isPinpointCountryCommitSettled(initialState);
  if (!alreadyCommitted) await fillSelectField({
    type: FIELD_TYPE.SELECT,
    label: "Country",
    required: false,
    options: Array.from(nativeSelect.options).map(optionElement => optionElement.textContent?.trim() || ""),
    $input: nativeSelect,
    $label: nativeSelect.closest(".col-1-1, .col-md-1-1")
  }, [country]);
  let settledStreak = 0;
  let countryControlsCommitted = false;
  for (let attempt = 0; attempt < COUNTRY_COMMIT_MAX_POLLS; attempt++) {
    if (attempt > 0) await delay(50);
    if (isPinpointCountryCommitSettled(readCountryState())) {
      if ((settledStreak += 1) >= 2) {
        countryControlsCommitted = true;
        break;
      }
    } else settledStreak = 0;
  }
  const addressSchemaSettled = !!countryControlsCommitted && !alreadyCommitted && (countrySelectionAlreadyLive || addressSchemaAlreadyCompatible || (await waitForPinpointAddressSchemaSettlement(() => getPinpointAddressSchemaSignature(), initialSchemaSignature)));
  const committed = countryControlsCommitted && (alreadyCommitted || addressSchemaSettled);
  const countryCode = committed ? String((getCountryControls().select as HTMLSelectElement)?.value ?? "").trim() : "";
  console.info("[PinpointHQ][Country] prefill-result", {
    committed,
    countryControlsCommitted,
    countryCode: countryCode || null,
    alreadyCommitted,
    countrySelectionAlreadyLive,
    addressSchemaAlreadyCompatible,
    addressSchemaSettled,
    nativeControlRemounted: getCountryControls().select !== nativeSelect
  });
  return {
    committed,
    countryCode
  };
}
function isPhoneInput(input) {
  return input.type === "tel" || input.name.toLowerCase().includes("[phone]") || input.id.toLowerCase().includes("phone") || !!input.closest(".intl-tel-input");
}
export async function fillPhoneCountryCode(rule, answers) {
  if (rule.label !== PINPOINT_PHONE_COUNTRY_CODE_LABEL) return false;
  const answer = (Array.isArray(answers) ? answers : [answers]).find(candidate => String(candidate ?? "").trim());
  const countryCodeText = String(answer ?? "").trim();
  if (!countryCodeText) return false;
  const input = rule.$input;
  if (!input || !input.isConnected || input.disabled || input.readOnly || input.matches(":disabled")) return false;
  const optionElements = getPinpointPhoneCountryOptionElements(input);
  const countryOption = findPinpointPhoneCountryOption(countryCodeText, optionElements);
  if (!countryOption || !countryOption.isConnected || countryOption.matches(":disabled") || countryOption.closest('[aria-disabled="true"]')) return false;
  const parsedOption = parsePinpointPhoneCountryOption(countryOption);
  if (!parsedOption.countryCode) return false;
  const phoneWrapper = input.closest('[id^="Shared::Form::Phonenumberinput"]') || input.closest(".intl-tel-input")?.parentElement;
  const iso2Input = phoneWrapper?.querySelector('input[type="hidden"][name*="[phone_iso2]"], #phone-country-code-dropdown') || document.getElementById("phone-country-code-dropdown");
  const isCountryCodeCommitted = () => {
    const isIso2Synced = !iso2Input || iso2Input.isConnected && iso2Input.value.trim().toLowerCase() === parsedOption.countryCode.toLowerCase();
    const isFlagSynced = findPinpointPhoneCountryOption(readPinpointPhoneCountryCode(input), [countryOption]) === countryOption;
    return input.isConnected && !input.disabled && !input.readOnly && countryOption.isConnected && !countryOption.matches(":disabled") && !countryOption.closest('[aria-disabled="true"]') && !input.matches(":disabled") && isIso2Synced && isFlagSynced;
  };
  if (isCountryCodeCommitted()) return true;
  const phoneContainer = getPinpointPhoneContainer(input);
  const selectedFlag = phoneContainer?.querySelector(".selected-flag");
  if (selectedFlag && countryOption) {
    selectedFlag.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    selectedFlag.click();
    await delay(100);
    if (!countryOption.isConnected || countryOption.matches(":disabled") || countryOption.closest('[aria-disabled="true"]')) return false;
    countryOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    countryOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    countryOption.click();
    await delay(100);
  }
  if (iso2Input) {
    setNativeInputValue(iso2Input, parsedOption.countryCode.toUpperCase());
    dispatchInputAndChange(iso2Input);
  }
  await delay(100);
  return isCountryCodeCommitted();
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !Array.isArray(answers) || !answers.length) return false;
  const isCheckboxUsable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && !checkbox.closest('[aria-disabled="true"]');
  const choices = checkboxes.map((checkbox, index) => {
    const labelElement = checkbox.labels?.[0] || checkbox.closest("label");
    const labelClone = labelElement?.cloneNode(true);
    labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove());
    return {
      checkbox,
      text: labelClone?.textContent?.trim() || rule.options?.[index] || ""
    };
  });
  const targetCheckboxes = answers.map(answer => findExactChoice(choices, answer, choice => choice.text)?.checkbox);
  if (targetCheckboxes.some(checkbox => !checkbox || !isCheckboxUsable(checkbox))) return false;
  const targetSet = new Set(targetCheckboxes);
  if (checkboxes.some(checkbox => checkbox.checked && !targetSet.has(checkbox) && !isCheckboxUsable(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked && !targetSet.has(checkbox)) checkbox.click();
  for (const checkbox of targetSet) {
    if (!checkbox || !isCheckboxUsable(checkbox) || (checkbox.scrollIntoView({
      behavior: "smooth",
      block: "center"
    }), await delay(100), !isCheckboxUsable(checkbox))) return false;
    if (!checkbox.checked) checkbox.click();
    await delay(100);
  }
  return checkboxes.every(checkbox => checkbox.checked === targetSet.has(checkbox)) && targetCheckboxes.every(checkbox => !!checkbox && isCheckboxUsable(checkbox) && checkbox.checked && checkbox.checkValidity() && checkbox.getAttribute("aria-invalid") !== "true");
}
export async function fillRadioGroupField(rule, answers) {
  if (!Array.isArray(answers) || answers.length !== 1) return false;
  const answer = answers[0];
  if (!answer) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent || !radioParent.isConnected) return false;
  radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const radioChoices = [];
  for (const radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    let labelText = "";
    const forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";else {
      const wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        const labelClone = wrappingLabel.cloneNode(true);
        const nestedRadio = labelClone.querySelector('input[type="radio"]');
        if (nestedRadio) nestedRadio.remove();
        labelText = labelClone.textContent?.trim() || "";
      } else {
        const nextSibling = radio.nextElementSibling;
        if (nextSibling && nextSibling.tagName === "LABEL") labelText = nextSibling.textContent?.trim() || "";
      }
    }
    radioChoices.push({
      radio,
      label: labelText
    });
  }
  const targetRadio = findExactChoice(radioChoices, answer, choice => choice.label, choice => choice.radio.value)?.radio;
  return !!targetRadio && (radioParent.querySelector(`label[for="${targetRadio.id}"]`), targetRadio.checked || targetRadio.click(), await delay(100), targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled") && targetRadio.checked);
}
export async function agreementCheckboxField() {
  const agreementCheckbox = document.querySelector<HTMLInputElement>('input[type="checkbox"][id="application_process_information"]');
  if (agreementCheckbox) {
    agreementCheckbox.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(100);
    if (!agreementCheckbox.checked) {
      agreementCheckbox.checked = true;
      agreementCheckbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      agreementCheckbox.dispatchEvent(new Event("click", {
        bubbles: true
      }));
      agreementCheckbox.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      await delay(50);
    }
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getFirstOrderedNodeSafe('.//input[@type="file"]', document.body);
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
