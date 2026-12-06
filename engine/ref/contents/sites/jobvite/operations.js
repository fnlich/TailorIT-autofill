var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputField", () => fillInputField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioField", () => fillRadioField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "hasCoverLetterSlot", () => hasCoverLetterSlot),
  parcelHelpers.export(exports, "waitForCoverLetterSlot", () => waitForCoverLetterSlot),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "uploadFiles", () => uploadFiles),
  parcelHelpers.export(exports, "submitObserver", () => submitObserver),
  parcelHelpers.export(exports, "hasUploadedResume", () => hasUploadedResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _xpath = require("~core/xpath"),
  _answer = require("~contents/methods/answer"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay");
let fillInputField = async(input, value, label) => {
    if (!input
      || !input.isConnected
      || input.disabled
      || input.readOnly
      || input.matches?.(":disabled")
      || "string" != typeof value
      || !value.trim())
      return false;
    if (input instanceof HTMLInputElement
      && "text" === input.type
      && /^(?:job\s+)?duties$/i.test(label?.trim() || "")
      && (value = value.replace(/[\t ]*[\r\n]+[\t ]*/g, " ")),
      "number" === input.type) {
      let numberText = value.trim();
      if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(numberText))
        return false;
      value = numberText.replace(/,/g, "").replace(/^\+/, "")
    }
    if (input.maxLength >= 0 && value.length > input.maxLength) return false;
    let validationProbe = input.cloneNode(false);
    if (validationProbe.value = value,
      validationProbe.value !== value || !validationProbe.checkValidity()) return false;
    input.focus();
    let valuePrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      valueSetter = Object.getOwnPropertyDescriptor(valuePrototype, "value")?.set;
    return valueSetter ? valueSetter.call(input, value) : input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      input.blur(),
      await (0, _delay.delay)(100),
      input.isConnected
        && !input.disabled
        && !input.readOnly
        && !input.matches?.(":disabled")
        && input.value === value
        && input.checkValidity()
  },
  fillSelectField = async(select, values) => {
    if (!select || !select.isConnected || select.disabled || select.matches?.(":disabled") || !values?.length) return false;
    let uniqueValues = [...new Set(values.map(value => "string" == typeof value ? value.trim() : "").filter(Boolean))];
    if (1 !== uniqueValues.length) return false;
    let matchedOptions = Array.from(select.options)
      .filter(option => !option.disabled
        && !option.parentElement?.matches("optgroup[disabled]")
        && (0, _choiceMatch.isExactChoiceMatch)(option.text, uniqueValues[0]));
    if (1 !== matchedOptions.length) return false;
    let matchedOption = matchedOptions[0];
    return select.value = matchedOption.value,
      select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      select.blur(),
      await (0, _delay.delay)(100),
      select.isConnected
        && !select.disabled
        && !select.matches?.(":disabled")
        && matchedOption.isConnected
        && !matchedOption.disabled
        && !matchedOption.parentElement?.matches("optgroup[disabled]")
        && select.value === matchedOption.value
        && matchedOption.selected
        && ("function" != typeof select.checkValidity || select.checkValidity())
  },
  fillRadioField = async(radios, values) => {
    if (!radios?.length || values?.length !== 1 || "string" != typeof values[0] || !values[0].trim()) return false;
    let matchedRadios = radios.filter(radio => (0, _choiceMatch.isExactChoiceMatch)(
      (radio.labels?.[0] || radio.closest("label") || radio.nextElementSibling)?.textContent?.trim() || "",
      values[0]
    ));
    if (1 !== matchedRadios.length) return false;
    let targetRadio = matchedRadios[0],
      isRadioEnabled = () => targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
    return !!isRadioEnabled()
      && "radio" === targetRadio.type
      && (targetRadio.checked || targetRadio.click(),
        targetRadio.blur(),
        await (0, _delay.delay)(100),
        isRadioEnabled()
          && targetRadio.checked
          && targetRadio.checkValidity()
          && radios.every(otherRadio => otherRadio.isConnected && (otherRadio === targetRadio || !otherRadio.checked)))
  },
  fillCheckboxField = async(checkboxes, values) => {
    if (!checkboxes?.length || !values?.length) return false;
    let getCheckboxLabel = checkbox => (checkbox.labels?.[0] || checkbox.closest("label") || checkbox.nextElementSibling)?.textContent?.trim() || "",
      targetCheckboxes = values.map(value => {
        let matchedCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkbox), value));
        return 1 === matchedCheckboxes.length ? matchedCheckboxes[0] : undefined
      });
    if (targetCheckboxes.some(checkbox => !checkbox)) return false;
    let selectedCheckboxes = new Set(targetCheckboxes),
      isCheckboxLocked = checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled");
    if (checkboxes.some(checkbox => !checkbox.isConnected
      || isCheckboxLocked(checkbox)
        && (selectedCheckboxes.has(checkbox) || checkbox.checked !== selectedCheckboxes.has(checkbox)))) return false;
    for (let checkbox of checkboxes) {
      if (!checkbox.isConnected
        || isCheckboxLocked(checkbox)
          && (selectedCheckboxes.has(checkbox) || checkbox.checked !== selectedCheckboxes.has(checkbox))) return false;
      checkbox.checked !== selectedCheckboxes.has(checkbox) && checkbox.click(),
        checkbox.blur()
    }
    return await (0, _delay.delay)(100),
      checkboxes.every(checkbox => checkbox.isConnected
        && checkbox.checked === selectedCheckboxes.has(checkbox)
        && (!selectedCheckboxes.has(checkbox) || !isCheckboxLocked(checkbox)))
  },
  fillDateField = async(input, value) => {
    let isInputEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
    if (!isInputEditable() || "string" != typeof value || !value.trim()) return false;
    let normalizedDate = value.trim();
    if (/^\d{4}$/.test(normalizedDate)
      ? normalizedDate += "-01-01"
      : /^\d{4}[-/]\d{2}$/.test(normalizedDate) && (normalizedDate = normalizedDate.replace("/", "-") + "-01"),
      !/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate))
      return false;
    let parsedDate = new Date(normalizedDate + "T00:00:00Z");
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== normalizedDate) return false;
    input.focus();
    let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    return valueSetter ? valueSetter.call(input, normalizedDate) : input.value = normalizedDate,
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      input.blur(),
      await (0, _delay.delay)(100),
      isInputEditable() && input.value === normalizedDate && input.checkValidity()
  },
  blurPage = () => {
    let activeElement = document.activeElement;
    activeElement && activeElement.blur()
  },
  uploadResume = async resumeInfo => {
    let fileInput = (0, _xpath.getFirstOrderedNode)('//input[@id="file-input-0"]');
    fileInput && await uploadFiles(fileInput, await (0, _answer.fetchPdfAsBlob)(resumeInfo))
  },
  normalizeText = text => text?.replace(/\s+/g, " ").trim().toLowerCase() || "",
  isCoverLetterButton = button => {
    let buttonText = [
        button.getAttribute("attachment-label"),
        button.getAttribute("pasted-label"),
        button.getAttribute("aria-label"),
        button.textContent
      ]
      .map(normalizeText)
      .filter(Boolean)
      .join(" ");
    return buttonText.includes("cover letter")
  },
  findCoverLetterButton = () => {
    let buttons = Array.from(document.querySelectorAll("button[jv-add-attachment], button[attachment-label], button[aria-label]"));
    return buttons.find(isCoverLetterButton) ?? null
  },
  getCoverLetterSection = (button = findCoverLetterButton()) => button?.closest(".jv-additional-files, .jv-apply-section") ?? null,
  getFileInputs = () => Array.from(document.querySelectorAll('input[type="file"]')),
  isResumeFileInput = input => "file-input-0" === input.id,
  isCoverLetterFileInput = (input, section) => {
    if (isResumeFileInput(input)) return false;
    let inputText = [
        input.id,
        input.name,
        input.getAttribute("aria-label"),
        input.getAttribute("data-automation-id"),
        input.closest("[aria-label]")?.getAttribute("aria-label"),
        input.closest("label")?.textContent,
        input.closest(".jv-additional-files, .jv-apply-section")?.textContent
      ]
      .map(normalizeText)
      .filter(Boolean)
      .join(" ");
    return "file-input-1" === input.id || inputText.includes("cover letter") || !!section?.contains(input)
  },
  findCoverLetterFileInput = (knownInputs = new Set, button = findCoverLetterButton()) => {
    let section = getCoverLetterSection(button),
      fileInputs = getFileInputs(),
      newInput = fileInputs.find(input => !knownInputs.has(input) && !isResumeFileInput(input));
    if (newInput) return newInput;
    let candidates = fileInputs.filter(input => isCoverLetterFileInput(input, section));
    return candidates.at(-1) ?? null
  },
  getCoverLetterStatus = () => {
    let button = findCoverLetterButton();
    if (!button) return "";
    let section = getCoverLetterSection(button),
      statusText = [
          section?.textContent,
          button.getAttribute("attachment-label"),
          button.getAttribute("pasted-label"),
          button.getAttribute("aria-label"),
          button.textContent
        ]
        .map(normalizeText)
        .filter(Boolean)
        .join(" ");
    return statusText.includes("optional") ? "optional" : "required"
  },
  hasCoverLetterSlot = () => "" !== getCoverLetterStatus(),
  waitForCoverLetterSlot = async() => await (0, _observer.waitForCondition)(
    () => hasCoverLetterSlot(),
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  ),
  ensureCoverLetterFileInput = async() => {
    let button = findCoverLetterButton(),
      existingInput = findCoverLetterFileInput(new Set, button);
    if (existingInput) return existingInput;
    if (!button) return null;
    let knownInputs = new Set(getFileInputs());
    button.click();
    let hasAppeared = await (0, _observer.waitForCondition)(() => !!findCoverLetterFileInput(knownInputs, button), {
      timeout: 2e3,
      interval: 50,
      observeTarget: getCoverLetterSection(button) ?? document.body
    });
    return hasAppeared ? findCoverLetterFileInput(knownInputs, button) : null
  },
  uploadCoverLetter = async coverLetter => {
    let fileInput = await ensureCoverLetterFileInput();
    return !!fileInput && await uploadFiles(fileInput, await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter))
  },
  uploadFiles = async(input, dataTransfer) => {
    try {
      if (input?.files)
        return input.files = dataTransfer.files,
          input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false })),
          true
    } catch (error) {
      console.error("Error uploading files:", error)
    }
    return false
  },
  submitObserver = () => {},
  hasUploadedResume = async() => {
    let resumeInput = (0, _xpath.getFirstOrderedNode)('//input[@id="file-input-0"]'),
      resumeHeader = (0, _xpath.getFirstOrderedNode)('//h3[@id="jv-resume-header"]');
    return !!(resumeInput && resumeHeader)
  }
