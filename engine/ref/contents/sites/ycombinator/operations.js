var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(
    exports,
    "getYCombinatorResumeUploadState",
    () => getYCombinatorResumeUploadState
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _choiceMatch = require("../../methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _phoneValue = require("./phone-value");
function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function normalizeDialCodeText(text) {
  return normalizeWhitespace(text).replace(/\((\+\d+)\)/g, "$1")
}
function getPhoneOptionLabel(optionEl) {
  return normalizeDialCodeText(optionEl.getAttribute("aria-label") || optionEl.getAttribute("title") || optionEl.textContent)
}
function getVisiblePhoneCountryOptions() {
  return Array.from(document.querySelectorAll('[role="option"], [cmdk-item], [data-value], [class*="option"], li, button'))
    .filter(candidate => {
      let label = getPhoneOptionLabel(candidate);
      if (!label || !/\+\d{1,4}\b/.test(label)) return false;
      let rect = candidate.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0
    })
}
async function waitForPhoneCountryOption(countryCode) {
  let startTime = Date.now();
  for (; Date.now() - startTime < 1500;) {
    let options = getVisiblePhoneCountryOptions();
    if (options.length) {
      let optionLabels = options.map(getPhoneOptionLabel),
        matchedLabel = (0, _phoneValue.findYCombinatorPhoneCountryOptionLabel)(countryCode, optionLabels);
      if (matchedLabel) {
        let matchedIndex = optionLabels.indexOf(matchedLabel);
        if (matchedIndex >= 0) return options[matchedIndex]
      }
    }
    await (0, _delay.delay)(100)
  }
  return null
}
async function typeIntoSearchInput(input, text) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set,
    setInputValue = value => {
      nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
        input.dispatchEvent(new Event("input", { bubbles: true }))
    };
  setInputValue(""), await (0, _delay.delay)(50);
  let typedText = "";
  for (let char of text) setInputValue(typedText += char), await (0, _delay.delay)(30);
  await (0, _delay.delay)(150)
}
async function selectPhoneCountryCode(input, countryCode) {
  for (let searchTerm of (input.focus(),
    input.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    input.click(),
    (0, _phoneValue.getYCombinatorPhoneCountrySearchTerms)(countryCode))) {
    await typeIntoSearchInput(input, searchTerm);
    let option = await waitForPhoneCountryOption(countryCode);
    if (option) {
      option.scrollIntoView({ behavior: "auto", block: "nearest" }),
        option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
        option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
        option.click(),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(150);
      return
    }
  }
  await typeIntoSearchInput(input, ""), input.blur()
}
async function fillLocationAutocomplete(input, value) {
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  input.focus();
  let valueDescriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value"),
    nativeValueSetter = valueDescriptor?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value;
  try {
    let inputEvent = new window.InputEvent(
      "input",
      { bubbles: true, cancelable: true, inputType: "insertText", data: value }
    );
    input.dispatchEvent(inputEvent)
  } catch {
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }
  let suggestion = await new Promise(resolve => {
    let startTime = Date.now(),
      pollTimer = window.setInterval(
        () => {
          let firstOption = document.querySelector('#PlacesAutocomplete__autocomplete-container [role="option"]');
          firstOption
            ? (window.clearInterval(pollTimer), resolve(firstOption))
            : Date.now() - startTime > 5e3 && (window.clearInterval(pollTimer), resolve(null))
        },
        100
      )
  });
  if (!suggestion || !isEditable() || !suggestion.isConnected || "true" === suggestion.getAttribute("aria-disabled")) return false;
  let suggestionDescription = suggestion.getAttribute("data-description") || suggestion.getAttribute("aria-label"),
    suggestionClone = suggestion.cloneNode(true);
  suggestionClone.querySelectorAll('[aria-hidden="true"]').forEach(hiddenNode => hiddenNode.remove());
  let normalizeForCompare = text => normalizeWhitespace(text).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    expectedValue = normalizeForCompare(suggestionDescription || suggestionClone.textContent);
  return !!expectedValue
    && (suggestion.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      suggestion.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      suggestion.click(),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(100),
      isEditable()
        && input.validity.valid
        && "true" !== input.getAttribute("aria-invalid")
        && normalizeForCompare(input.value) === expectedValue)
}
async function fillInputTextField(rule, answer, phoneCountryCodeAnswer) {
  let input = rule.$input;
  if (!input || "string" != typeof answer || "" === answer.trim()) return false;
  input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let isPhoneCountryCodeField = rule.label.toLowerCase().replace(/[^a-z]/g, "").includes("phonecountrycode");
  if (isPhoneCountryCodeField) {
    if (input instanceof HTMLInputElement) {
      await selectPhoneCountryCode(input, answer);
      return
    }
    answer = (0, _phoneValue.resolveYCombinatorPhoneCountryCodeValue)(answer, rule.options)
  } else
    rule.label.toLowerCase().includes("phone")
      && (answer = (0, _phoneValue.resolveYCombinatorPhoneValue)(answer, phoneCountryCodeAnswer));
  let labelLower = (rule.label || "").toLowerCase();
  if (labelLower.includes("location") && input instanceof HTMLInputElement) return fillLocationAutocomplete(input, answer);
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  let probeInput = input.cloneNode();
  return probeInput.value = answer,
    probeInput.value === answer
      && !!probeInput.validity.valid
      && (await (0, _input.fillDefaultInputField)(input, answer),
        await (0, _delay.delay)(100),
        isEditable() && input.value === answer && input.validity.valid && "true" !== input.getAttribute("aria-invalid"))
}
async function fillSelectField(rule, answers) {
  if (!answers || 0 === answers.length) return false;
  let answer = answers[0], input = rule.$input;
  if (!input) return false;
  let isNativeSelect = "undefined" != typeof HTMLSelectElement && input instanceof HTMLSelectElement;
  if (!isNativeSelect) return fillInputTextField(rule, answer);
  input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let isEditable = () => input.isConnected && !input.matches(":disabled") && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable() || input.multiple || !normalizeWhitespace(answer)) return false;
  let options = Array.from(input.options),
    matchedOptions = options.filter(option => option.textContent.trim().toLowerCase() === answer.toLowerCase()
      || option.value.toLowerCase() === answer.toLowerCase());
  if (1 !== matchedOptions.length) return false;
  let targetOption = matchedOptions[0],
    isTargetOptionSelectable = () => targetOption.isConnected
      && !targetOption.disabled
      && !targetOption.closest("optgroup")?.disabled
      && 1 === Array.from(input.options).filter(option => option.value === targetOption.value).length;
  return !!isTargetOptionSelectable()
    && (targetOption
      && (input.value = targetOption.value,
        input.dispatchEvent(new Event("change", { bubbles: true })),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.blur(),
        await (0, _delay.delay)(100)),
      isEditable()
        && isTargetOptionSelectable()
        && targetOption.selected
        && input.value === targetOption.value
        && input.validity.valid)
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = rule.$checkboxs || [];
  if (!Array.isArray(answers) || !answers.length || !checkboxes.length) return false;
  let getCheckboxLabel = checkbox => {
      let labelClone = checkbox.closest("label")?.cloneNode(true);
      return labelClone?.querySelector('input[type="checkbox"]')?.remove(),
        labelClone?.textContent?.trim() || ""
    },
    isEditable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && "true" !== checkbox.getAttribute("aria-disabled"),
    selectedCheckboxes = [];
  for (let answer of answers) {
    if ("string" != typeof answer || !answer.trim()) return false;
    let matchedCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkbox), answer));
    if (1 !== matchedCheckboxes.length || !isEditable(matchedCheckboxes[0])) return false;
    selectedCheckboxes.push(matchedCheckboxes[0])
  }
  let selectedSet = new Set(selectedCheckboxes);
  if (checkboxes.some(checkbox => checkbox.checked !== selectedSet.has(checkbox) && !isEditable(checkbox))) return false;
  for (let checkbox of checkboxes)
    if (checkbox.checked !== selectedSet.has(checkbox)) {
      if (!isEditable(checkbox)) return false;
      checkbox.click(), await (0, _delay.delay)(100)
    }
  return checkboxes.every(checkbox => checkbox.isConnected
    && checkbox.checked === selectedSet.has(checkbox)
    && (!selectedSet.has(checkbox) || isEditable(checkbox))
    && checkbox.checkValidity()
    && "true" !== checkbox.getAttribute("aria-invalid"))
}
async function fillRadioGroupField(rule, answers) {
  let uniqueAnswers = [...new Set((answers || []).map(answer => "string" == typeof answer ? answer.trim() : "").filter(Boolean))],
    radioParent = rule.$radioParent;
  if (1 !== uniqueAnswers.length || !radioParent) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchedRadios = radios.filter(radio => (0, _choiceMatch.isExactChoiceMatch)(
      radio.labels?.[0]?.textContent || radio.closest("label")?.textContent || radio.nextElementSibling?.textContent,
      uniqueAnswers[0]
    ));
  if (1 !== matchedRadios.length) return false;
  let targetRadio = matchedRadios[0],
    isEditable = () => targetRadio.isConnected && !targetRadio.matches(":disabled") && "true" !== targetRadio.getAttribute("aria-disabled");
  return !!isEditable()
    && (targetRadio.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !!isEditable()
        && (targetRadio.checked
          || (targetRadio.click(),
            targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
            targetRadio.dispatchEvent(new Event("change", { bubbles: true }))),
          await (0, _delay.delay)(100),
          isEditable()
            && targetRadio.checked
            && targetRadio.checkValidity()
            && "true" !== targetRadio.getAttribute("aria-invalid")
            && radios.every(radio => radio === targetRadio || !radio.checked)))
}
function getYCombinatorResumeUploadState() {
  for (let fileInput of Array.from(document.querySelectorAll('input[type="file"]'))) {
    let labelText = Array.from(fileInput.labels || []).map(label => label.textContent || "").join(" "),
      hintText = fileInput.closest('div[class^="mb-"], div[class^="my-"]')?.querySelector("p.text-sm")?.textContent || "",
      labelledByText = (fileInput.getAttribute("aria-labelledby") || "")
        .split(/\s+/)
        .map(labelId => document.getElementById(labelId)?.textContent || "")
        .join(" "),
      descriptorText = [fileInput.id, fileInput.name, fileInput.getAttribute("aria-label"), labelText, hintText, labelledByText]
        .filter(Boolean)
        .join(" ")
        .replace(
          /[_-]+/g,
          " "
        );
    if (/resume|r\u00e9sum\u00e9|\bcv\b|curriculum\s+vitae/i.test(descriptorText))
      return {
        input: fileInput,
        required: fileInput.required
          || "true" === fileInput.getAttribute("aria-required")
          || [labelText, hintText, labelledByText].some(text => text.includes("*"))
      }
  }
  return null
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadState = getYCombinatorResumeUploadState();
  uploadState
    && await (0, _dom.uploadFiles)(
      uploadState.input,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      uploadState.required
    )
}
