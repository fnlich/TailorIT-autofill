var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSearchField", () => fillSearchField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioField", () => fillRadioField),
  parcelHelpers.export(exports, "getUploadSlotDom", () => getUploadSlotDom),
  parcelHelpers.export(exports, "hasCoverLetterSlot", () => hasCoverLetterSlot),
  parcelHelpers.export(exports, "removeUploadedFile", () => removeUploadedFile),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _filler = require("~contents/shared/filler"),
  _delay = require("~utils/delay");
let UPLOAD_SLOTS = {
    resume: {
      slotSelector: ".hs-field__resume",
      inputSelector: 'input#resume[name="resume"][type="file"]',
      fieldLabel: "Resume/CV",
      required: true
    },
    coverLetter: {
      slotSelector: ".hs-field__cover_letter",
      inputSelector: 'input#cover_letter[name="cover_letter"][type="file"]',
      fieldLabel: "Cover Letter",
      required: true
    }
  },
  normalizeText = text => text?.replace(/\s+/g, " ").trim() || "",
  dispatchInputAndChange = element => {
    element.dispatchEvent(new Event("input", { bubbles: true })),
      element.dispatchEvent(new Event("change", { bubbles: true }))
  },
  setNativeInputValue = (input, value) => {
    let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (valueSetter) {
      valueSetter.call(input, value);
      return
    }
    input.value = value
  },
  findVisiblePacItem = () => Array.from(document.querySelectorAll(".pac-container .pac-item"))
    .find(pacItem => {
      if (!pacItem.isConnected || !pacItem.getClientRects().length) return false;
      for (let ancestor = pacItem; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor.hidden || "true" === ancestor.getAttribute("aria-hidden") || ancestor.inert) return false;
        let computedStyle = window.getComputedStyle(ancestor);
        if ("none" === computedStyle.display || "hidden" === computedStyle.visibility || "collapse" === computedStyle.visibility) return false
      }
      return true
    }),
  waitForPacItem = async(timeout = 1500) => {
    let startTime = Date.now();
    for (; Date.now() - startTime < timeout;) {
      let pacItem = findVisiblePacItem();
      if (pacItem) return pacItem;
      await (0, _delay.delay)(100)
    }
  },
  simulateMouseClick = async element => {
    let rect = element.getBoundingClientRect(),
      mouseEventInit = {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2
      };
    element.dispatchEvent(new MouseEvent("mouseover", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mousemove", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("click", mouseEventInit)),
      await (0, _delay.delay)(100)
  },
  dispatchKeyEvents = (element, key, keyCode) => {
    let keyboardEventInit = {
      key: key,
      code: key,
      keyCode: keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
      composed: true
    };
    for (let eventType of ["keydown", "keypress", "keyup"]) {
      let keyboardEvent = new KeyboardEvent(eventType, keyboardEventInit);
      Object.defineProperty(keyboardEvent, "keyCode", { get: () => keyCode }),
        Object.defineProperty(keyboardEvent, "which", { get: () => keyCode }),
        element.dispatchEvent(keyboardEvent)
    }
  },
  selectFirstSuggestionByKeyboard = async input => {
    input.focus(),
      dispatchKeyEvents(input, "ArrowDown", 40),
      await (0, _delay.delay)(100),
      dispatchKeyEvents(input, "Enter", 13),
      await (0, _delay.delay)(300)
  },
  dismissSuggestions = async input => {
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
      input.blur(),
      dispatchKeyEvents(input, "Escape", 27),
      await (0, _delay.delay)(100)
  },
  isEditable = element => element.isConnected
    && !element.matches(":disabled")
    && !("readOnly" in element && element.readOnly)
    && "true" !== element.getAttribute("aria-disabled");
async function fillInputTextField(input, value) {
  if (!input || "string" != typeof value || !value || !isEditable(input)) return false;
  let probeInput = input.cloneNode();
  if (probeInput.value = value,
    probeInput.value !== value
      || !probeInput.validity.valid
      || probeInput.maxLength >= 0 && value.length > probeInput.maxLength
      || (input.focus(), !isEditable(input)))
    return false;
  let prototype = "TEXTAREA" === input.tagName ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  return valueSetter ? valueSetter.call(input, value) : input.value = value,
    dispatchInputAndChange(input),
    await (0, _delay.delay)(50),
    input.blur(),
    await (0, _delay.delay)(30),
    isEditable(input) && input.value === value && input.validity.valid && "true" !== input.getAttribute("aria-invalid")
}
async function fillSearchField(rule, value) {
  let location = Array.isArray(value) ? value[0] : value;
  if (!rule.$input || !location) return;
  rule.$input.focus(),
    setNativeInputValue(rule.$input, ""),
    rule.$input.dispatchEvent(new Event("input", { bubbles: true })),
    await (0, _delay.delay)(30),
    setNativeInputValue(rule.$input, location),
    rule.$input.dispatchEvent(new Event("input", { bubbles: true })),
    rule.$input.dispatchEvent(new Event("change", { bubbles: true }));
  let pacItem = await waitForPacItem();
  if (!pacItem) throw new _filler.FillError("(Search) Could not find Location option");
  if (await selectFirstSuggestionByKeyboard(rule.$input),
    findVisiblePacItem() && (await simulateMouseClick(pacItem),
      await (0, _delay.delay)(300)),
    !rule.$input.value.trim())
    throw new _filler.FillError("(Search) Failed to fill Location");
  if (findVisiblePacItem() && await dismissSuggestions(rule.$input),
    findVisiblePacItem())
    throw new _filler.FillError("(Search) Location option did not commit")
}
async function fillSelectField(rule, values) {
  let select = rule.$input, value = values?.[0];
  if (!select || select.multiple || "string" != typeof value || 1 !== values.length || !value || !isEditable(select)) return false;
  let normalizedValue = normalizeText(value).toLowerCase(),
    matchedOptions = Array.from(select.options)
      .filter(option => {
        let optionText = normalizeText(option.textContent).toLowerCase();
        return !option.disabled
          && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)
          && (optionText === normalizedValue || option.value.toLowerCase() === normalizedValue)
      });
  if (1 !== matchedOptions.length) return false;
  let matchedOption = matchedOptions[0];
  return 1 === Array.from(select.options).filter(candidateOption => candidateOption.value === matchedOption.value).length
    && (select.focus(),
      !!isEditable(select)
        && (select.value = matchedOption.value,
          dispatchInputAndChange(select),
          await (0, _delay.delay)(50),
          select.blur(),
          await (0, _delay.delay)(30),
          isEditable(select)
            && matchedOption.isConnected
            && !matchedOption.disabled
            && !(matchedOption.parentElement instanceof HTMLOptGroupElement && matchedOption.parentElement.disabled)
            && matchedOption.selected
            && select.value === matchedOption.value
            && select.validity.valid
            && "true" !== select.getAttribute("aria-invalid")))
}
let getChoiceLabel = input => normalizeText(input.labels?.[0]?.textContent || input.closest("label")?.textContent || input.value)
    .toLowerCase(),
  isChoiceEnabled = input => input.isConnected && !input.matches(":disabled") && !input.closest('[aria-disabled="true"], [inert]');
async function fillCheckboxField(rule, values) {
  let targetLabels = [...new Set((values || []).map(value => normalizeText(value).toLowerCase()).filter(Boolean))],
    checkboxes = Array.from(rule.$checkboxs || []);
  if (!targetLabels.length || !checkboxes.length) return false;
  let targetCheckboxes = new Set;
  for (let targetLabel of targetLabels) {
    let matchedCheckboxes = checkboxes.filter(candidate => getChoiceLabel(candidate) === targetLabel);
    if (1 !== matchedCheckboxes.length) return false;
    targetCheckboxes.add(matchedCheckboxes[0])
  }
  if (checkboxes.some(input => !input.isConnected
    || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input)) && !isChoiceEnabled(input))) return false;
  for (let checkbox of checkboxes)
    if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
      if (!isChoiceEnabled(checkbox)) return false;
      checkbox.click(),
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(30)
    }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkboxInput => checkboxInput.isConnected
      && checkboxInput.checked === targetCheckboxes.has(checkboxInput)
      && (!targetCheckboxes.has(checkboxInput) || isChoiceEnabled(checkboxInput))
      && checkboxInput.checkValidity())
}
async function fillRadioField(rule, values) {
  let targetLabels = [...new Set((values || []).map(value => normalizeText(value).toLowerCase()).filter(Boolean))],
    radios = rule.$input;
  if (1 !== targetLabels.length || !radios?.length) return false;
  let targetLabel = targetLabels[0],
    matchedRadios = radios.filter(radio => getChoiceLabel(radio) === targetLabel || normalizeText(radio.value).toLowerCase() === targetLabel);
  if (1 !== matchedRadios.length) return false;
  let targetRadio = matchedRadios[0];
  return !!isChoiceEnabled(targetRadio)
    && (targetRadio.checked || (targetRadio.click(),
      targetRadio.dispatchEvent(new Event("change", { bubbles: true }))),
      await (0, _delay.delay)(100),
      isChoiceEnabled(targetRadio)
        && targetRadio.checked
        && targetRadio.checkValidity()
        && radios.every(radioInput => radioInput === targetRadio || !radioInput.checked))
}
function getUploadSlotDom(slotName) {
  let slotConfig = UPLOAD_SLOTS[slotName],
    slot = document.querySelector(slotConfig.slotSelector),
    input = slot?.querySelector(slotConfig.inputSelector) ?? null,
    uploadedValue = slot?.querySelector('[class*="sc-fAjcbJ"]') ?? null,
    deleteButton = slot?.querySelector('[class*="sc-caSCKo"], [class*="sc-iRbamj"], svg') ?? null;
  return {
    slot: slot,
    input: input,
    uploadedValue: uploadedValue,
    deleteButton: deleteButton
  }
}
function hasCoverLetterSlot() {
  return !!getUploadSlotDom("coverLetter").input
}
async function removeUploadedFile(slotName) {
  let{ uploadedValue: uploadedValue, deleteButton: deleteButton } = getUploadSlotDom(slotName);
  uploadedValue && normalizeText(uploadedValue.textContent) && (deleteButton?.click(), await (0, _delay.delay)(100))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let slotConfig = UPLOAD_SLOTS.resume;
  await removeUploadedFile("resume");
  let{ input: input } = getUploadSlotDom("resume");
  input
    && await (0, _dom.uploadFiles)(
      input,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      slotConfig.fieldLabel,
      slotConfig.required
    )
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let slotConfig = UPLOAD_SLOTS.coverLetter;
  await removeUploadedFile("coverLetter");
  let{ input: input } = getUploadSlotDom("coverLetter");
  input
    && await (0, _dom.uploadFiles)(
      input,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
      updateFieldRequiredStatus,
      updateFilledProgress,
      slotConfig.fieldLabel,
      slotConfig.required
    )
}
