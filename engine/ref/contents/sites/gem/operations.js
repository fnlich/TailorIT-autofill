var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "getGemCoverLetterStatus", () => getGemCoverLetterStatus),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillCheckboxGroupField", () => fillCheckboxGroupField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField);
var _answer = require("~contents/methods/answer"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _filler = require("~contents/shared/filler"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules");
async function preFillForm() {
  await (0, _delay.delay)(500)
}
function stripRequiredAsterisk(label) {
  return label.replace(/\s*\*\s*$/, "").trim()
}
function getFieldLabelText(container) {
  let labelNode = (0, _xpath.getFirstOrderedNodeSafe)('.//*[contains(@class, "bodyImportant-")]', container);
  return labelNode && stripRequiredAsterisk(labelNode.textContent || "") || null
}
function findGemFileInput(uploadType) {
  let isUploadLabel = "resume" === uploadType ? _rules.isGemResumeUploadLabel : _rules.isGemCoverLetterUploadLabel,
    fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  for (let fileInput of fileInputs) {
    let ancestor = fileInput.parentElement, depth = 0;
    for (; ancestor && depth < 10;) {
      let hasSingleFileInput = 1 === ancestor.querySelectorAll('input[type="file"]').length,
        labelText = hasSingleFileInput ? getFieldLabelText(ancestor) : null;
      if (labelText && isUploadLabel(labelText)) return fileInput;
      ancestor = ancestor.parentElement, depth += 1
    }
  }
  return null
}
function getGemCoverLetterStatus() {
  let coverLetterInput = findGemFileInput("coverLetter");
  return coverLetterInput
    ? coverLetterInput.required
      || "true" === coverLetterInput.getAttribute("aria-required")
      || /\*/.test(_xpath.getFirstOrderedNodeSafe(
          './/*[contains(@class, "bodyImportant-")]',
          coverLetterInput.parentElement
        )?.textContent
        || "")
      ? "required"
      : "optional"
    : ""
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  console.log("[ResumeUploadDebug] gem:uploadResume:start", {
    resumeId: resumeInfo?.id,
    diagnoseId: resumeInfo?.diagnoseId,
    tailorId: resumeInfo?.tailorId,
    hasTailor: !!resumeInfo?.tailor,
    hasTailorResume: !!resumeInfo?.tailorResume,
    resumeName: resumeInfo?.resumeName,
    useOriginalResume: resumeInfo?.useOriginalResume
  });
  let resumeInput = findGemFileInput("resume")
    || document.querySelector('input[type="file"][accept*=".pdf"], input[type="file"][accept*=".doc"]');
  if (resumeInput)
    console.log(
      "[ResumeUploadDebug] gem:uploadResume:input-found",
      { accept: resumeInput.accept, id: resumeInput.id, name: resumeInput.name }
    ),
      await (0, _dom.uploadFiles)(
        resumeInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Resume/CV"
      ),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let uploadContainer = resumeInput?.closest(".container-107");
          if (uploadContainer) {
            let hasFileName = uploadContainer.textContent?.includes(".");
            if (hasFileName && resumeInput?.files && resumeInput.files.length > 0) return uploadContainer
          }
          return null
        },
        () => false,
        50
      );
  else throw new _filler.FillError("(Resume) Could not find resume upload input")
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterInput = findGemFileInput("coverLetter");
  if (!coverLetterInput) return false;
  let isUploaded = false;
  return await (0, _dom.uploadFiles)(
    coverLetterInput,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    fieldLabel => {
      updateFilledProgress(fieldLabel), isUploaded = true
    },
    "Cover Letter",
    "required" === getGemCoverLetterStatus()
  ),
    isUploaded
}
async function removeResume() {
  await (0, _delay.delay)(100)
}
async function fillInputTextField(input, value) {
  if (!value || input.matches(":disabled") || input.readOnly || !input.isConnected) return false;
  let probeInput = input.cloneNode();
  if (probeInput.value = value,
    probeInput.value !== value
      || !probeInput.checkValidity()
      || input.maxLength >= 0 && value.length > input.maxLength
      || input.minLength > 0 && value.length < input.minLength)
    return false;
  input.focus();
  let elementPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  return Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set?.call(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100),
    input.isConnected && !input.matches(":disabled") && !input.readOnly && input.value === value && input.checkValidity()
}
async function fillRadioGroupFiled(rule, values) {
  if (!Array.isArray(values) || values.some(value => "string" != typeof value || !value.trim())) return false;
  let uniqueValues = [...new Set(values.map(value => value.trim()))];
  if (1 !== uniqueValues.length) return false;
  let targetValue = uniqueValues[0], targetRadio = null;
  if (rule.$radioParent) {
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', rule.$radioParent);
    targetRadio = (0, _choiceMatch.findExactChoice)(
        radios,
        targetValue,
        radio => {
          let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${radio.id}"]`, rule.$radioParent),
            labelTextNode = radioLabel
              ? (0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@class, "body-52")]', radioLabel) || radioLabel
              : null,
            optionText = labelTextNode?.textContent?.trim() || radio.value || "";
          return optionText
        },
        radio => radio.value
      )
      || null
  }
  if (!targetRadio && !rule.$radioParent) {
    let radioXPath = `.//input[@type='radio'][
      @value=${(0, _xpath.escapeXPath)(targetValue)} or
      following-sibling::*[normalize-space()=${(0, _xpath.escapeXPath)(targetValue)}] or
      parent::label[normalize-space()=${(0, _xpath.escapeXPath)(targetValue)}]
    ]`;
    targetRadio = (0, _xpath.getFirstOrderedNodeSafe)(radioXPath)
  }
  return !!targetRadio
    && !targetRadio.disabled
    && false !== targetRadio.isConnected
    && (targetRadio
      && !targetRadio.checked
      && (targetRadio.focus(),
        await (0, _delay.delay)(50),
        targetRadio.click(),
        await (0, _delay.delay)(100),
        targetRadio.blur(),
        await (0, _delay.delay)(50)),
      targetRadio.checked && !targetRadio.disabled && false !== targetRadio.isConnected)
}
function getCheckboxLabelText(checkbox, root) {
  let label = checkbox.id && (root || document).querySelector(`label[for="${CSS.escape(checkbox.id)}"]`)
    || checkbox.closest("label");
  if (!label) return checkbox.value || "";
  let labelBody = label.querySelector('div[class*="body-"]');
  return labelBody?.textContent?.trim() || label.textContent?.trim() || checkbox.value || ""
}
function normalizeChoiceText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isSameChoice(optionText, targetText) {
  let normalizedOption = normalizeChoiceText(optionText),
    normalizedTarget = normalizeChoiceText(targetText);
  return !!normalizedOption && !!normalizedTarget && (0, _choiceMatch.isExactChoiceMatch)(normalizedOption, normalizedTarget)
}
async function fillCheckboxGroupField(rule, values) {
  let targetValues = (Array.isArray(values) ? values : [values]).map(value => String(value || "").trim()).filter(Boolean);
  if (!targetValues.length) return false;
  let checkboxes = rule.$checkboxs || [],
    groupRoot = rule.$radioParent || rule.$input?.parentElement,
    targetCheckboxes = new Set;
  for (let targetValue of targetValues) {
    let matchedCheckboxes = checkboxes.filter(checkbox => isSameChoice(getCheckboxLabelText(checkbox, groupRoot), targetValue));
    if (1 !== matchedCheckboxes.length) return false;
    targetCheckboxes.add(matchedCheckboxes[0])
  }
  if (checkboxes.some(checkbox => false === checkbox.isConnected || checkbox.checked !== targetCheckboxes.has(checkbox) && checkbox.disabled)) return false;
  for (let checkbox of checkboxes) {
    if (checkbox.checked === targetCheckboxes.has(checkbox)) continue;
    let checkboxLabel = checkbox.id ? (groupRoot || document).querySelector(`label[for="${CSS.escape(checkbox.id)}"]`) : null;
    (checkboxLabel || checkbox).click(),
      await (0, _delay.delay)(100)
  }
  return checkboxes.every(checkbox => false !== checkbox.isConnected && checkbox.checked === targetCheckboxes.has(checkbox))
}
function isElementVisible(element) {
  if (!element.isConnected || 0 === element.getClientRects().length) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || "true" === ancestor.getAttribute("aria-hidden")) return false;
    let style = getComputedStyle(ancestor);
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return false
  }
  return true
}
function findSelectMenu(trigger) {
  let menuSelector = 'menu, [role="listbox"], [role="menu"]',
    controlledIds = [trigger.getAttribute("aria-controls"), trigger.getAttribute("aria-owns")]
      .filter(Boolean)
      .join(" ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  if (controlledIds.length) {
    let controlledMenus = Array
      .from(new Set(controlledIds))
      .map(id => trigger.ownerDocument.getElementById(id))
      .filter(menu => !!menu && menu.matches(menuSelector) && isElementVisible(menu));
    return 1 === controlledMenus.length ? controlledMenus[0] : null
  }
  let fieldContainer = trigger.closest('div[class*="input-"], div[class*="flex-"]'),
    containerMenus = fieldContainer ? Array.from(fieldContainer.querySelectorAll(menuSelector)).filter(isElementVisible) : [];
  if (containerMenus.length) return 1 === containerMenus.length ? containerMenus[0] : null;
  let visibleMenus = Array.from(trigger.ownerDocument.querySelectorAll(menuSelector)).filter(isElementVisible);
  return 1 === visibleMenus.length ? visibleMenus[0] : null
}
async function fillSelectField(rule, values) {
  let targetValue = values?.[0],
    selectButton = rule.$input,
    isSelectButtonEnabled = () => selectButton?.isConnected && !selectButton.matches(':disabled, [aria-disabled="true"]');
  if (!targetValue
    || !isSelectButtonEnabled()
    || (document.body.click(),
      await (0, _delay.delay)(200),
      !isSelectButtonEnabled())
    || (selectButton.focus(),
      await (0, _delay.delay)(100),
      !isSelectButtonEnabled()))
    return false;
  selectButton.click();
  let menu = null;
  for (let attempt = 0; attempt < 20 && !menu; attempt++) {
    if (await (0, _delay.delay)(50), !isSelectButtonEnabled()) return false;
    menu = findSelectMenu(selectButton)
  }
  let closeMenu = () => {
    selectButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      selectButton.blur()
  };
  if (!menu) return closeMenu(), false;
  let isOptionSelectable = option => menu.contains(option) && isElementVisible(option) && !option.closest('[aria-disabled="true"], [disabled]'),
    matchedOptions = Array.from(menu.querySelectorAll('li[role="menuitem"], li[role="option"], [role="option"], button[role="option"]'))
      .filter(option => {
        let optionTextNode = option.querySelector('div[class*="text-"], div[class*="mainContent-"]') || option;
        return isOptionSelectable(option)
          && (0, _choiceMatch.isExactChoiceMatch)(optionTextNode.textContent?.trim() || "", targetValue)
      });
  if (1 !== matchedOptions.length) return closeMenu(), false;
  let targetOption = matchedOptions[0];
  if (targetOption.focus(),
    await (0, _delay.delay)(50),
    !isSelectButtonEnabled() || !isOptionSelectable(targetOption)) return closeMenu(), false;
  targetOption.click(),
    await (0, _delay.delay)(200),
    selectButton.blur(),
    await (0, _delay.delay)(100);
  let selectedText = selectButton.querySelector('[class*="buttonContentContainer-"]')?.textContent?.trim() || "";
  return !!isSelectButtonEnabled() && (0, _choiceMatch.isExactChoiceMatch)(selectedText, targetValue)
}
