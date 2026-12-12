import { fillCheckbox as fillCheckboxFromCheckbox } from "../crawler/utils/checkbox";
import { fillDefaultInputField } from "../crawler/utils/input";
import "./answer";
import { normalizeRadioCheckText, getRadioCheckText } from "./checkbox-label";
import { isExactChoiceMatch, normalizeChoiceText, findExactChoice } from "./choice-match";
import { updateFileInputFieldFocusRule } from "../../core/dom";
import { MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { cleanObject } from "../../utils/string";
import { CHOICE_ALIASES } from "../../constants/fill/methods";
/** A number as an <input type="number"> takes it (the HTML's valid floating-point number). */
const PLAIN_NUMBER = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;
export async function fillInputTextField(input, value) {
  // 2026-12-11 (the owner's Ashby report: Chrome logged 'The specified value "undefined" cannot be parsed'): no value is
  // nothing to fill, and a number box is given a number only, never assigned anything else (not even its probe).
  if (value == null) return false;
  if (input?.type === "number" && !PLAIN_NUMBER.test(String(value).trim())) return false;
  let expectedValueAsNumber;
  const originalName = input?.name;
  const originalForm = input?.form;
  const inputType = input?.type;
  const isSameInput = () => input?.name === originalName && input?.form === originalForm && input?.type === inputType;
  const supportsMinLength = field => field.tagName === "TEXTAREA" || /^(text|search|url|tel|email|password)$/.test(field.type);
  const isTooShort = (field, text) => supportsMinLength(field) && field.minLength >= 0 && text.length > 0 && text.length < field.minLength;
  const isDateLikeInput = /^(date|datetime-local|month|week|time)$/.test(inputType);
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return false;
  if (input && typeof input.cloneNode === "function") {
    const probeInput = input.cloneNode(false);
    probeInput.value = value;
    if (isDateLikeInput && probeInput.value !== "") expectedValueAsNumber = probeInput.valueAsNumber;
    if (isTooShort(probeInput, probeInput.value)) return false;
  }
  const isFilled = await fillDefaultInputField(input, value);
  if (isFilled === false) return false;
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return false;
  return !(!isSameInput() || input?.getAttribute?.("aria-invalid") === "true" || String(value).length > 0 && input.value === "" || inputType === "number" && String(value).length > 0 && Number(input.value) !== Number(value) || isDateLikeInput && expectedValueAsNumber !== undefined && input.valueAsNumber !== expectedValueAsNumber || isTooShort(input, input.value)) && isFilled;
}
function getChoiceLabelText(input) {
  return normalizeRadioCheckText(getRadioCheckText(input)) || normalizeRadioCheckText((getFirstOrderedNode("./preceding::label[1]", input) as HTMLLabelElement)?.innerText || "");
}
function matchesChoiceText(text, target) {
  const normalizedTarget = target?.toLowerCase().trim();
  return !!normalizedTarget && isExactChoiceMatch(text, normalizedTarget);
}
function isElementLocked(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return true;
  return element.isConnected === false || element.disabled || element.matches?.(":disabled") === true || element.getAttribute?.("aria-disabled") === "true";
}
function isFieldValid(input, allowMissingInGroup = false) {
  if (input.getAttribute?.("aria-invalid") === "true") return false;
  const validity = input.validity;
  return allowMissingInGroup && input.type === "checkbox" && !input.checked && validity?.valueMissing ? ["badInput", "customError", "patternMismatch", "rangeOverflow", "rangeUnderflow", "stepMismatch", "tooLong", "tooShort", "typeMismatch"].every(validityFlag => !validity[validityFlag]) : input.checkValidity?.() !== false;
}
export async function fillCheckBoxesField(rule, values, fillCheckbox = fillCheckboxFromCheckbox, options: Record<string, any> = {}) {
  const targetValues = (Array.isArray(values) ? values : [values]).filter(value => normalizeChoiceText(value));
  if (!targetValues.length) return false;
  const checkboxes = Array.from(rule.$checkboxs ?? []);
  const snapshots = checkboxes.map(checkbox => ({
    element: checkbox,
    type: checkbox.type,
    name: checkbox.name,
    value: checkbox.value,
    form: checkbox.form,
    text: getChoiceLabelText(checkbox)
  }));
  const isUnchanged = checkbox => {
    const snapshot = snapshots.find(entry => entry.element === checkbox);
    return !!snapshot && checkbox.type === snapshot.type && checkbox.name === snapshot.name && checkbox.value === snapshot.value && checkbox.form === snapshot.form && normalizeChoiceText(getChoiceLabelText(checkbox)) === normalizeChoiceText(snapshot.text);
  };
  if (checkboxes.length > 1 || checkboxes.some(checkbox => checkbox.type === "radio")) {
    const targetCheckboxes = new Set();
    const isRadioGroup = checkboxes.every(checkbox => checkbox.type === "radio");
    const isRequiredCheckboxGroup = options.requiredAsGroup === true && rule.required === true && checkboxes.length > 1 && checkboxes.every(checkbox => checkbox.type === "checkbox" && !!checkbox.name && checkbox.name === checkboxes[0].name && checkbox.form === checkboxes[0].form);
    for (const targetValue of targetValues) {
      const normalizedTarget = normalizeChoiceText(targetValue);
      if (!normalizedTarget) continue;
      const exactMatches = checkboxes.filter(checkbox => isExactChoiceMatch(getChoiceLabelText(checkbox), normalizedTarget));
      if (exactMatches.length > 1) return false;
      let matchedCheckbox = findExactChoice(checkboxes, normalizedTarget, getChoiceLabelText);
      if (!matchedCheckbox) {
        const alias = CHOICE_ALIASES[normalizedTarget];
        if (alias) {
          const aliasMatches = checkboxes.filter(checkbox => isExactChoiceMatch(getChoiceLabelText(checkbox), alias));
          if (aliasMatches.length > 1) return false;
          matchedCheckbox = findExactChoice(checkboxes, alias, getChoiceLabelText);
        }
      }
      if (!matchedCheckbox) {
        if (isRadioGroup) continue;
        return false;
      }
      targetCheckboxes.add(matchedCheckbox);
      if (isRadioGroup) break;
    }
    if (!targetCheckboxes.size) return false;
    const changedCheckboxes = new Set(checkboxes.filter(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox)));
    const radioContainer = isRadioGroup ? [checkboxes[0].closest?.('[role="radiogroup"]'), checkboxes[0].closest?.("fieldset"), rule.$label].find(container => container?.isConnected && checkboxes.every(radio => container.contains(radio)) && container.querySelectorAll('input[type="radio"]').length === checkboxes.length) : undefined;
    const expectedRadioStates = radioContainer ? checkboxes.map(radio => ({
      type: radio.type,
      name: radio.name,
      value: radio.value,
      text: getChoiceLabelText(radio),
      form: radio.form,
      checked: targetCheckboxes.has(radio),
      needsAvailability: targetCheckboxes.has(radio) || changedCheckboxes.has(radio)
    })) : [];
    if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && isElementLocked(checkbox) || checkbox.isConnected === false)) return false;
    if (!isRadioGroup) {
      if (checkboxes.some(checkbox => checkbox.disabled && checkbox.checked !== targetCheckboxes.has(checkbox))) return false;
      for (const otherCheckbox of checkboxes) if (!targetCheckboxes.has(otherCheckbox) && otherCheckbox.checked && (isElementLocked(otherCheckbox) || (otherCheckbox.click(), !isUnchanged(otherCheckbox)))) return false;
    }
    for (const targetCheckbox of targetCheckboxes) if (isElementLocked(targetCheckbox) || !isUnchanged(targetCheckbox) || (await fillCheckbox(targetCheckbox, true), checkboxes.some(checkbox => checkbox.isConnected !== false && !isUnchanged(checkbox)))) return false;
    if (isRadioGroup && checkboxes.some(checkbox => checkbox.isConnected === false)) {
      if (!radioContainer?.isConnected) return false;
      const currentRadios = Array.from(radioContainer.querySelectorAll('input[type="radio"]'));
      if (currentRadios.length !== expectedRadioStates.length) return false;
      const matchedRadios = new Set();
      for (const expectedState of expectedRadioStates) {
        const radioMatches = currentRadios.filter(radio => radio.type === expectedState.type && radio.name === expectedState.name && radio.value === expectedState.value && getChoiceLabelText(radio) === expectedState.text && radio.form === expectedState.form);
        if (radioMatches.length !== 1 || matchedRadios.has(radioMatches[0])) return false;
        const currentRadio = radioMatches[0];
        if (currentRadio.isConnected === false || currentRadio.checked !== expectedState.checked || !isFieldValid(currentRadio) || expectedState.needsAvailability && isElementLocked(currentRadio)) return false;
        matchedRadios.add(currentRadio);
      }
      return true;
    }
    return checkboxes.every(checkbox => checkbox.isConnected !== false && isUnchanged(checkbox) && isFieldValid(checkbox, isRequiredCheckboxGroup) && (!(targetCheckboxes.has(checkbox) || changedCheckboxes.has(checkbox)) || !isElementLocked(checkbox)) && (typeof checkbox.checked !== "boolean" || checkbox.checked === targetCheckboxes.has(checkbox)));
  }
  if (!checkboxes.length) return false;
  const singleCheckbox = checkboxes[0];
  if (isElementLocked(singleCheckbox)) return false;
  const checkboxText = getChoiceLabelText(singleCheckbox);
  const desiredStates = new Set();
  for (const value of targetValues) {
    const normalizedValue = normalizeChoiceText(value);
    if (normalizedValue === "false" || normalizedValue === "no") desiredStates.add(false);else {
      if (!(normalizedValue === "true" || normalizedValue === "yes" || matchesChoiceText(checkboxText, value))) return false;
      desiredStates.add(true);
    }
  }
  if (desiredStates.size !== 1) return false;
  if (desiredStates.has(false)) {
    if (singleCheckbox.checked) singleCheckbox.click();
    return !isElementLocked(singleCheckbox) && isUnchanged(singleCheckbox) && isFieldValid(singleCheckbox) && singleCheckbox.checked === false;
  }
  const shouldCheck = desiredStates.has(true);
  return !!shouldCheck && (!singleCheckbox.disabled || !!singleCheckbox.checked) && (await fillCheckbox(singleCheckbox, true), !isElementLocked(singleCheckbox) && isUnchanged(singleCheckbox) && isFieldValid(singleCheckbox) && singleCheckbox.checked === true);
}
function isOptionUnavailable(option) {
  return option.hidden || option.parentElement?.hidden === true || option.disabled || option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled;
}
export function fillSelectField(select, values) {
  if (!select.isConnected || select.multiple || isElementLocked(select)) return false;
  const originalName = select.name;
  const originalForm = select.form;
  const isSameSelect = () => select.name === originalName && select.form === originalForm;
  const focusEvent = new FocusEvent("focus", {
    bubbles: true,
    cancelable: true,
    view: window
  });
  select.dispatchEvent(focusEvent);
  select.focus();
  if (!select.isConnected || !isSameSelect() || select.multiple || isElementLocked(select)) return false;
  const availableOptions = Array.from(select.options ?? []).filter(option => option.value && option.text && !isOptionUnavailable(option));
  for (const value of values) {
    const matchedOption = findExactChoice(availableOptions, value, option => option.text);
    if (!matchedOption) continue;
    const optionValue = matchedOption.value;
    const optionText = matchedOption.text;
    matchedOption.click();
    matchedOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    matchedOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    if (!select.isConnected || !isSameSelect() || select.multiple || isElementLocked(select) || !matchedOption.isConnected || isOptionUnavailable(matchedOption) || !select.contains(matchedOption) || matchedOption.value !== optionValue || !isExactChoiceMatch(matchedOption.text, optionText)) return false;
    matchedOption.selected = true;
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    select.blur();
    return select.isConnected && isSameSelect() && !select.multiple && matchedOption.isConnected && !isOptionUnavailable(matchedOption) && select.contains(matchedOption) && !isElementLocked(select) && matchedOption.selected && matchedOption.value === optionValue && isExactChoiceMatch(matchedOption.text, optionText) && select.value === optionValue && select.checkValidity?.() !== false && select.getAttribute?.("aria-invalid") !== "true";
  }
  select.blur();
  return false;
}
export function fillOriginSelectField(select, values) {
  const options = select.options;
  if (!options) {
    console.error("No options found for select element", values);
    return;
  }
  for (const value of values) for (let i = 0; i < options.length; i++) if (options[i].text === value || options[i].title === value) {
    options[i].selected = true;
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    return;
  }
}
function isFileAccepted(input, file) {
  const acceptTokens = (input.accept || "").toLowerCase().split(",").map(token => token.trim()).filter(token => /^\.[a-z0-9][a-z0-9._+-]*$/.test(token) || /^(?:audio|video|image)\/\*$/.test(token) || /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(token));
  if (!acceptTokens.length) return true;
  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();
  return acceptTokens.some(token => token.startsWith(".") ? fileName.endsWith(token) : token.endsWith("/*") ? fileType.startsWith(token.slice(0, -1)) : fileType === token);
}
export async function uploadFiles(input, dataTransfer, updateProgress, updateFilledProgress, label = "Resume/CV", required = true) {
  let hasDispatched = false;
  const buildResult = (status, reason?) => ({
    status,
    dispatched: hasDispatched,
    ...(reason ? {
      reason
    } : {})
  });
  try {
    const originalName = input?.name;
    const originalForm = input?.form;
    const inputType = input?.type;
    const isSameInput = () => input?.name === originalName && input?.form === originalForm && input?.type === inputType;
    const hasLockedAncestor = () => {
      for (let ancestor = input; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute?.("inert") != null || ancestor.getAttribute?.("aria-disabled") === "true") return true;
      return false;
    };
    if (!input || inputType !== "file") return buildResult("rejected", "input-unavailable");
    if (input.isConnected === false) return buildResult("rejected", "input-detached");
    if (input.getAttribute?.("aria-invalid") === "true") return buildResult("rejected", "input-invalid");
    if (hasLockedAncestor() || input.disabled || input.matches?.(":disabled")) return buildResult("rejected", "input-locked");
    const files = Array.from(dataTransfer.files);
    if (!input.files || !files.length) return buildResult("rejected", "no-files");
    if (files.some(file => !isFileAccepted(input, file))) return buildResult("rejected", "file-type-rejected");
    const getFailureResult = () => input.isConnected === false ? buildResult("unconfirmed", "input-detached") : isSameInput() ? input.getAttribute?.("aria-invalid") === "true" ? buildResult("rejected", "input-invalid") : files.some(file => !isFileAccepted(input, file)) ? buildResult("rejected", "file-type-rejected") : hasLockedAncestor() || input.disabled || input.matches?.(":disabled") ? buildResult("unconfirmed", "input-locked") : input.files?.length ? input.checkValidity?.() === false ? buildResult("rejected", "input-invalid") : input.files.length !== files.length || Array.from(input.files).some((assignedFile, index) => {
      const expectedFile = files[index];
      return assignedFile.name !== expectedFile.name || assignedFile.size !== expectedFile.size || assignedFile.type !== expectedFile.type;
    }) ? buildResult("rejected", "files-changed") : null : buildResult("unconfirmed", "files-cleared") : buildResult("rejected", "input-owner-changed");
    if (input?.files && files.length > 0) {
      input.files = dataTransfer.files;
      hasDispatched = true;
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
      await Promise.resolve();
      const failure = getFailureResult();
      if (failure) return failure;
      const assignedFiles = Array.from(input.files);
      for (let i = 0; i < assignedFiles.length; i++) {
        const assignedFile = assignedFiles[i];
        const sourceFile = files[i];
        if (assignedFile === sourceFile) continue;
        const [assignedBuffer, sourceBuffer] = await Promise.all([assignedFile.arrayBuffer(), sourceFile.arrayBuffer()]);
        const assignedBytes = new Uint8Array(assignedBuffer);
        const sourceBytes = new Uint8Array(sourceBuffer);
        if (assignedBytes.length !== sourceBytes.length || assignedBytes.some((byte, byteIndex) => byte !== sourceBytes[byteIndex])) return buildResult("rejected", "file-content-changed");
      }
      const failureAfterCompare = getFailureResult();
      if (failureAfterCompare) return failureAfterCompare;
      if (Array.from(input.files).some((file, index) => file !== assignedFiles[index])) return buildResult("rejected", "files-changed");
      updateProgress({
        label,
        required,
        ...(label === "Cover Letter" ? {
          type: "file"
        } : {})
      });
      updateFileInputFieldFocusRule(label, input);
      updateFilledProgress(label);
      return buildResult("assigned");
    }
    return buildResult("rejected", "no-files");
  } catch {
    return buildResult(hasDispatched ? "unconfirmed" : "rejected", "upload-exception");
  }
}
export function triggerEvents(element, eventNames) {
  eventNames.forEach(eventName => {
    if (element) {
      let event;
      event = (eventName === "mousedown" || eventName === "mouseup" || eventName === "click") && typeof MouseEvent === "function" ? new MouseEvent(eventName, {
        bubbles: true,
        cancelable: true
      }) : (eventName === "focus" || eventName === "blur") && typeof FocusEvent === "function" ? new FocusEvent(eventName, {
        bubbles: true,
        cancelable: true
      }) : eventName === "input" && typeof InputEvent === "function" ? new InputEvent(eventName, {
        bubbles: true,
        cancelable: true,
        data: "value" in element && typeof element.value === "string" ? element.value : null,
        inputType: "insertText"
      }) : new Event(eventName, {
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(event);
    }
  });
}
export function postCoverLetterStatus(status) {
  window.top?.postMessage(cleanObject({
    type: MESSAGE_EVENTS.agentCheckCoverLetter,
    status
  }), {
    targetOrigin: "*"
  });
}
