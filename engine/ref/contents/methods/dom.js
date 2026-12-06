var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillCheckBoxesField", () => fillCheckBoxesField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillOriginSelectField", () => fillOriginSelectField),
  parcelHelpers.export(exports, "uploadFiles", () => uploadFiles),
  parcelHelpers.export(exports, "triggerEvents", () => triggerEvents),
  parcelHelpers.export(exports, "postCoverLetterStatus", () => postCoverLetterStatus);
var _checkbox = require("~contents/crawler/utils/checkbox"),
  _input = require("~contents/crawler/utils/input"),
  _checkboxLabel = (require("~contents/methods/answer"),
    require("~contents/methods/checkbox-label")),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _string = require("~utils/string");
async function fillInputTextField(input, value) {
  let expectedValueAsNumber;
  let originalName = input?.name,
    originalForm = input?.form,
    inputType = input?.type,
    isSameInput = () => input?.name === originalName && input?.form === originalForm && input?.type === inputType,
    supportsMinLength = field => "TEXTAREA" === field.tagName || /^(text|search|url|tel|email|password)$/.test(field.type),
    isTooShort = (field, text) => supportsMinLength(field) && field.minLength >= 0 && text.length > 0 && text.length < field.minLength,
    isDateLikeInput = /^(date|datetime-local|month|week|time)$/.test(inputType);
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return false;
  if (input && "function" == typeof input.cloneNode) {
    let probeInput = input.cloneNode(false);
    if (probeInput.value = value,
      isDateLikeInput && "" !== probeInput.value && (expectedValueAsNumber = probeInput.valueAsNumber),
      isTooShort(probeInput, probeInput.value)) return false
  }
  let isFilled = await (0, _input.fillDefaultInputField)(input, value);
  if (false === isFilled) return false;
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return false;
  return !(!isSameInput()
      || input?.getAttribute?.("aria-invalid") === "true"
      || String(value).length > 0 && "" === input.value
      || "number" === inputType && String(value).length > 0 && Number(input.value) !== Number(value)
      || isDateLikeInput && undefined !== expectedValueAsNumber && input.valueAsNumber !== expectedValueAsNumber
      || isTooShort(input, input.value))
    && isFilled
}
function getChoiceLabelText(input) {
  return (0, _checkboxLabel.normalizeRadioCheckText)((0, _checkboxLabel.getRadioCheckText)(input))
    || (0, _checkboxLabel.normalizeRadioCheckText)(_xpath.getFirstOrderedNode("./preceding::label[1]", input)?.innerText || "")
}
function matchesChoiceText(text, target) {
  let normalizedTarget = target?.toLowerCase().trim();
  return !!normalizedTarget && (0, _choiceMatch.isExactChoiceMatch)(text, normalizedTarget)
}
function isElementLocked(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return true;
  return false === element.isConnected
    || element.disabled
    || element.matches?.(":disabled") === true
    || element.getAttribute?.("aria-disabled") === "true"
}
function isFieldValid(input, allowMissingInGroup = false) {
  if (input.getAttribute?.("aria-invalid") === "true") return false;
  let validity = input.validity;
  return allowMissingInGroup && "checkbox" === input.type && !input.checked && validity?.valueMissing
    ? [
      "badInput", "customError", "patternMismatch", "rangeOverflow", "rangeUnderflow", "stepMismatch",
      "tooLong", "tooShort", "typeMismatch"
    ].every(validityFlag => !validity[validityFlag])
    : input.checkValidity?.() !== false
}
async function fillCheckBoxesField(rule, values, fillCheckbox = _checkbox.fillCheckbox, options = {}) {
  let targetValues = (Array.isArray(values) ? values : [values]).filter(value => (0, _choiceMatch.normalizeChoiceText)(value));
  if (!targetValues.length) return false;
  let checkboxes = Array.from(rule.$checkboxs ?? []),
    snapshots = checkboxes.map(checkbox => ({
      element: checkbox,
      type: checkbox.type,
      name: checkbox.name,
      value: checkbox.value,
      form: checkbox.form,
      text: getChoiceLabelText(checkbox)
    })),
    isUnchanged = checkbox => {
      let snapshot = snapshots.find(entry => entry.element === checkbox);
      return !!snapshot
        && checkbox.type === snapshot.type
        && checkbox.name === snapshot.name
        && checkbox.value === snapshot.value
        && checkbox.form === snapshot.form
        && (0, _choiceMatch.normalizeChoiceText)(getChoiceLabelText(checkbox)) === (0, _choiceMatch.normalizeChoiceText)(snapshot.text)
    };
  if (checkboxes.length > 1 || checkboxes.some(checkbox => "radio" === checkbox.type)) {
    let targetCheckboxes = new Set,
      isRadioGroup = checkboxes.every(checkbox => "radio" === checkbox.type),
      isRequiredCheckboxGroup = true === options.requiredAsGroup
        && true === rule.required
        && checkboxes.length > 1
        && checkboxes.every(checkbox => "checkbox" === checkbox.type
          && !!checkbox.name
          && checkbox.name === checkboxes[0].name
          && checkbox.form === checkboxes[0].form);
    for (let targetValue of targetValues) {
      let normalizedTarget = (0, _choiceMatch.normalizeChoiceText)(targetValue);
      if (!normalizedTarget) continue;
      let exactMatches = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getChoiceLabelText(checkbox), normalizedTarget));
      if (exactMatches.length > 1) return false;
      let matchedCheckbox = (0, _choiceMatch.findExactChoice)(checkboxes, normalizedTarget, getChoiceLabelText);
      if (!matchedCheckbox) {
        let choiceAliases = { true: "yes", false: "no", linkedin: "linkedin.com", indeed: "indeed.com" },
          alias = choiceAliases[normalizedTarget];
        if (alias) {
          let aliasMatches = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getChoiceLabelText(checkbox), alias));
          if (aliasMatches.length > 1) return false;
          matchedCheckbox = (0, _choiceMatch.findExactChoice)(checkboxes, alias, getChoiceLabelText)
        }
      }
      if (!matchedCheckbox) {
        if (isRadioGroup) continue;
        return false
      }
      if (targetCheckboxes.add(matchedCheckbox), isRadioGroup) break
    }
    if (!targetCheckboxes.size) return false;
    let changedCheckboxes = new Set(checkboxes.filter(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox))),
      radioContainer = isRadioGroup
        ? [checkboxes[0].closest?.('[role="radiogroup"]'), checkboxes[0].closest?.("fieldset"), rule.$label].find(container => container?.isConnected
          && checkboxes.every(radio => container.contains(radio))
          && container.querySelectorAll('input[type="radio"]').length === checkboxes.length)
        : undefined,
      expectedRadioStates = radioContainer
        ? checkboxes.map(radio => ({
          type: radio.type,
          name: radio.name,
          value: radio.value,
          text: getChoiceLabelText(radio),
          form: radio.form,
          checked: targetCheckboxes.has(radio),
          needsAvailability: targetCheckboxes.has(radio) || changedCheckboxes.has(radio)
        }))
        : [];
    if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && isElementLocked(checkbox) || false === checkbox.isConnected)) return false;
    if (!isRadioGroup) {
      if (checkboxes.some(checkbox => checkbox.disabled && checkbox.checked !== targetCheckboxes.has(checkbox))) return false;
      for (let otherCheckbox of checkboxes)
        if (!targetCheckboxes.has(otherCheckbox)
          && otherCheckbox.checked
          && (isElementLocked(otherCheckbox) || (otherCheckbox.click(), !isUnchanged(otherCheckbox)))) return false
    }
    for (let targetCheckbox of targetCheckboxes)
      if (isElementLocked(targetCheckbox)
        || !isUnchanged(targetCheckbox)
        || (await fillCheckbox(targetCheckbox, true),
          checkboxes.some(checkbox => false !== checkbox.isConnected && !isUnchanged(checkbox)))) return false;
    if (isRadioGroup && checkboxes.some(checkbox => false === checkbox.isConnected)) {
      if (!radioContainer?.isConnected) return false;
      let currentRadios = Array.from(radioContainer.querySelectorAll('input[type="radio"]'));
      if (currentRadios.length !== expectedRadioStates.length) return false;
      let matchedRadios = new Set;
      for (let expectedState of expectedRadioStates) {
        let radioMatches = currentRadios.filter(radio => radio.type === expectedState.type
          && radio.name === expectedState.name
          && radio.value === expectedState.value
          && getChoiceLabelText(radio) === expectedState.text
          && radio.form === expectedState.form);
        if (1 !== radioMatches.length || matchedRadios.has(radioMatches[0])) return false;
        let currentRadio = radioMatches[0];
        if (false === currentRadio.isConnected
          || currentRadio.checked !== expectedState.checked
          || !isFieldValid(currentRadio)
          || expectedState.needsAvailability && isElementLocked(currentRadio)) return false;
        matchedRadios.add(currentRadio)
      }
      return true
    }
    return checkboxes.every(checkbox => false !== checkbox.isConnected
      && isUnchanged(checkbox)
      && isFieldValid(checkbox, isRequiredCheckboxGroup)
      && (!(targetCheckboxes.has(checkbox) || changedCheckboxes.has(checkbox)) || !isElementLocked(checkbox))
      && ("boolean" != typeof checkbox.checked || checkbox.checked === targetCheckboxes.has(checkbox)))
  }
  if (!checkboxes.length) return false;
  let singleCheckbox = checkboxes[0];
  if (isElementLocked(singleCheckbox)) return false;
  let checkboxText = getChoiceLabelText(singleCheckbox),
    desiredStates = new Set;
  for (let value of targetValues) {
    let normalizedValue = (0, _choiceMatch.normalizeChoiceText)(value);
    if ("false" === normalizedValue || "no" === normalizedValue) desiredStates.add(false);
    else {
      if (!("true" === normalizedValue || "yes" === normalizedValue || matchesChoiceText(checkboxText, value))) return false;
      desiredStates.add(true)
    }
  }
  if (1 !== desiredStates.size) return false;
  if (desiredStates.has(false)) return singleCheckbox.checked && singleCheckbox.click(),
    !isElementLocked(singleCheckbox)
      && isUnchanged(singleCheckbox)
      && isFieldValid(singleCheckbox)
      && false === singleCheckbox.checked;
  let shouldCheck = desiredStates.has(true);
  return !!shouldCheck
    && (!singleCheckbox.disabled || !!singleCheckbox.checked)
    && (await fillCheckbox(singleCheckbox, true),
      !isElementLocked(singleCheckbox)
        && isUnchanged(singleCheckbox)
        && isFieldValid(singleCheckbox)
        && true === singleCheckbox.checked)
}
function isOptionUnavailable(option) {
  return option.hidden
    || option.parentElement?.hidden === true
    || option.disabled
    || option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled
}
function fillSelectField(select, values) {
  if (!select.isConnected || select.multiple || isElementLocked(select)) return false;
  let originalName = select.name,
    originalForm = select.form,
    isSameSelect = () => select.name === originalName && select.form === originalForm,
    focusEvent = new FocusEvent("focus", { bubbles: true, cancelable: true, view: window });
  if (select.dispatchEvent(focusEvent),
    select.focus(),
    !select.isConnected || !isSameSelect() || select.multiple || isElementLocked(select)) return false;
  let availableOptions = Array.from(select.options ?? [])
    .filter(option => option.value && option.text && !isOptionUnavailable(option));
  for (let value of values) {
    let matchedOption = (0, _choiceMatch.findExactChoice)(availableOptions, value, option => option.text);
    if (!matchedOption) continue;
    let optionValue = matchedOption.value,
      optionText = matchedOption.text;
    if (matchedOption.click(),
      matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      !select.isConnected
        || !isSameSelect()
        || select.multiple
        || isElementLocked(select)
        || !matchedOption.isConnected
        || isOptionUnavailable(matchedOption)
        || !select.contains(matchedOption)
        || matchedOption.value !== optionValue
        || !(0, _choiceMatch.isExactChoiceMatch)(matchedOption.text, optionText))
      return false;
    return matchedOption.selected = true,
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      select.blur(),
      select.isConnected
        && isSameSelect()
        && !select.multiple
        && matchedOption.isConnected
        && !isOptionUnavailable(matchedOption)
        && select.contains(matchedOption)
        && !isElementLocked(select)
        && matchedOption.selected
        && matchedOption.value === optionValue
        && (0, _choiceMatch.isExactChoiceMatch)(matchedOption.text, optionText)
        && select.value === optionValue
        && select.checkValidity?.() !== false
        && select.getAttribute?.("aria-invalid") !== "true"
  }
  return select.blur(), false
}
function fillOriginSelectField(select, values) {
  let options = select.options;
  if (!options) {
    console.error("No options found for select element", values);
    return
  }
  for (let value of values)
    for (let i = 0; i < options.length; i++)
      if (options[i].text === value || options[i].title === value) {
        options[i].selected = true,
          select.dispatchEvent(new Event("change", { bubbles: true }));
        return
      }
}
function isFileAccepted(input, file) {
  let acceptTokens = (input.accept || "")
    .toLowerCase()
    .split(",")
    .map(token => token.trim())
    .filter(token => /^\.[a-z0-9][a-z0-9._+-]*$/.test(token)
      || /^(?:audio|video|image)\/\*$/.test(token)
      || /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(token));
  if (!acceptTokens.length) return true;
  let fileName = file.name.toLowerCase(),
    fileType = file.type.toLowerCase();
  return acceptTokens.some(token => token.startsWith(".")
    ? fileName.endsWith(token)
    : token.endsWith("/*") ? fileType.startsWith(token.slice(0, -1)) : fileType === token)
}
async function uploadFiles(input, dataTransfer, updateProgress, updateFilledProgress, label = "Resume/CV", required = true) {
  let hasDispatched = false,
    buildResult = (status, reason) => ({ status: status, dispatched: hasDispatched, ...reason ? { reason: reason } : {} });
  try {
    let originalName = input?.name,
      originalForm = input?.form,
      inputType = input?.type,
      isSameInput = () => input?.name === originalName && input?.form === originalForm && input?.type === inputType,
      hasLockedAncestor = () => {
        for (let ancestor = input; ancestor; ancestor = ancestor.parentElement)
          if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return true;
        return false
      };
    if (!input || "file" !== inputType) return buildResult("rejected", "input-unavailable");
    if (false === input.isConnected) return buildResult("rejected", "input-detached");
    if (input.getAttribute?.("aria-invalid") === "true") return buildResult("rejected", "input-invalid");
    if (hasLockedAncestor() || input.disabled || input.matches?.(":disabled")) return buildResult("rejected", "input-locked");
    let files = Array.from(dataTransfer.files);
    if (!input.files || !files.length) return buildResult("rejected", "no-files");
    if (files.some(file => !isFileAccepted(input, file))) return buildResult("rejected", "file-type-rejected");
    let getFailureResult = () => false === input.isConnected
      ? buildResult("unconfirmed", "input-detached")
      : isSameInput()
        ? input.getAttribute?.("aria-invalid") === "true"
          ? buildResult("rejected", "input-invalid")
          : files.some(file => !isFileAccepted(input, file))
            ? buildResult("rejected", "file-type-rejected")
            : hasLockedAncestor() || input.disabled || input.matches?.(":disabled")
              ? buildResult("unconfirmed", "input-locked")
              : input.files?.length
                ? input.checkValidity?.() === false
                  ? buildResult("rejected", "input-invalid")
                  : input.files.length !== files.length
                    || Array.from(input.files)
                      .some((assignedFile, index) => {
                        let expectedFile = files[index];
                        return assignedFile.name !== expectedFile.name
                          || assignedFile.size !== expectedFile.size
                          || assignedFile.type !== expectedFile.type
                      })
                    ? buildResult("rejected", "files-changed")
                    : null
                : buildResult("unconfirmed", "files-cleared")
        : buildResult("rejected", "input-owner-changed");
    if (input?.files && files.length > 0) {
      input.files = dataTransfer.files,
        hasDispatched = true,
        input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false })),
        await Promise.resolve();
      let failure = getFailureResult();
      if (failure) return failure;
      let assignedFiles = Array.from(input.files);
      for (let i = 0; i < assignedFiles.length; i++) {
        let assignedFile = assignedFiles[i], sourceFile = files[i];
        if (assignedFile === sourceFile) continue;
        let[assignedBuffer, sourceBuffer] = await Promise.all([assignedFile.arrayBuffer(), sourceFile.arrayBuffer()]),
          assignedBytes = new Uint8Array(assignedBuffer),
          sourceBytes = new Uint8Array(sourceBuffer);
        if (assignedBytes.length !== sourceBytes.length || assignedBytes.some((byte, byteIndex) => byte !== sourceBytes[byteIndex]))
          return buildResult("rejected", "file-content-changed")
      }
      let failureAfterCompare = getFailureResult();
      if (failureAfterCompare) return failureAfterCompare;
      if (Array.from(input.files).some((file, index) => file !== assignedFiles[index])) return buildResult("rejected", "files-changed");
      return updateProgress({
        label: label,
        required: required,
        ..."Cover Letter" === label ? { type: "file" } : {}
      }),
        (0, _dom.updateFileInputFieldFocusRule)(label, input),
        updateFilledProgress(label),
        buildResult("assigned")
    }
    return buildResult("rejected", "no-files")
  } catch {
    return buildResult(hasDispatched ? "unconfirmed" : "rejected", "upload-exception")
  }
}
function triggerEvents(element, eventNames) {
  eventNames.forEach(eventName => {
    if (element) {
      let event;
      event = ("mousedown" === eventName || "mouseup" === eventName || "click" === eventName) && "function" == typeof MouseEvent
        ? new MouseEvent(eventName, { bubbles: true, cancelable: true })
        : ("focus" === eventName || "blur" === eventName) && "function" == typeof FocusEvent
          ? new FocusEvent(eventName, { bubbles: true, cancelable: true })
          : "input" === eventName && "function" == typeof InputEvent
            ? new InputEvent(eventName, {
              bubbles: true,
              cancelable: true,
              data: "value" in element && "string" == typeof element.value ? element.value : null,
              inputType: "insertText"
            })
            : new Event(eventName, { bubbles: true, cancelable: true }),
        element.dispatchEvent(event)
    }
  })
}
function postCoverLetterStatus(status) {
  window.top?.postMessage(
    _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentCheckCoverLetter, status: status }),
    { targetOrigin: "*" }
  )
}
