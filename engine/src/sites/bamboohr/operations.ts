import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles, fillCheckBoxesField, triggerEvents } from "../../fill/methods/dom";
import { MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { cleanObject } from "../../utils/string";
import { TRUTHY_VALUES, FALSY_VALUES, STYLE_ID } from "../../constants/sites/bamboohr";
export async function preFillForm() {
  const applyButton = getFirstOrderedNodeSafe('.//button[child::span[text()="Apply for This Job"]]') as HTMLButtonElement;
  if (applyButton) {
    applyButton?.click();
    await delay(500);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const getResumeHiddenInput = () => document.querySelector('input[name="resumeFileId"]');
  const getResumeFileInput = () => getResumeHiddenInput()?.closest("div")?.querySelector('input[type="file"]');
  let hiddenInput: any = getResumeHiddenInput();
  if (!hiddenInput?.isConnected) return false;
  if (hiddenInput.value) {
    const uploadedFileName = hiddenInput.closest("div")?.textContent?.trim();
    if (uploadedFileName && uploadedFileName !== resumeInfo.resumeName) {
      const removeButton = hiddenInput.closest("div")?.querySelector("button");
      if (!removeButton || removeButton.disabled) return false;
      removeButton.click();
      for (let attempt = 0; attempt < 10 && (await delay(100), hiddenInput = getResumeHiddenInput(), !hiddenInput?.isConnected || hiddenInput.value); attempt++);
      if (!hiddenInput?.isConnected || hiddenInput.value) return false;
    }
  }
  const resumeBlob = await fetchPdfAsBlob(resumeInfo);
  const fileInput = getResumeFileInput() as HTMLInputElement;
  if (!fileInput?.isConnected || fileInput.disabled || fileInput.matches(":disabled")) return false;
  let isUploaded = false;
  await uploadFiles(fileInput, resumeBlob, updateFieldRequiredStatus, label => {
    isUploaded = true;
    updateFilledProgress(label);
  }, "Resume/CV");
  return isUploaded;
}
export function getBamboohrCoverLetterUploadDom() {
  const hiddenInput = document.querySelector('input[name="coverLetterFileId"][type="hidden"], input[name="coverLetterFileId"]');
  const uploadContainer = hiddenInput?.closest('[data-fabric-component="FileUpload"]') || hiddenInput?.parentElement || null;
  const fileInput = uploadContainer?.querySelector('input[type="file"][aria-label="file-input"], input[type="file"]') || null;
  const fileList = uploadContainer?.querySelector('[data-fabric-component="FileUploadList"]') || null;
  const uploadedFileName = fileList?.querySelector('[class*="-name"], [class*="FileUploadList"] span') || null;
  const removeButton = uploadContainer?.querySelector('button[aria-label="remove file"], button[aria-label*="remove" i]') || null;
  return {
    input: fileInput,
    hiddenInput,
    uploadedFileName,
    removeButton
  };
}
export function getBamboohrCoverLetterStatus() {
  const {
    hiddenInput,
    input: fileInput,
    uploadedFileName
  } = getBamboohrCoverLetterUploadDom();
  return hiddenInput && (fileInput || uploadedFileName || (hiddenInput as HTMLInputElement).value) ? "optional" : "";
}
function getUploadedCoverLetterName() {
  return getBamboohrCoverLetterUploadDom().uploadedFileName?.textContent?.trim() || "";
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getBamboohrCoverLetterUploadDom();
  if (!uploadDom.hiddenInput) return false;
  const hasUploadedFile = !!((uploadDom.hiddenInput as HTMLInputElement).value || uploadDom.uploadedFileName);
  if (hasUploadedFile && !uploadDom.removeButton || (hasUploadedFile && ((uploadDom.removeButton as HTMLButtonElement).click(), uploadDom = (await getTargetOrTimeout(() => {
    const refreshedDom = getBamboohrCoverLetterUploadDom();
    return refreshedDom.input ? refreshedDom : null;
  })) || getBamboohrCoverLetterUploadDom()), !uploadDom.input)) return false;
  await uploadFiles(uploadDom.input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, () => {}, "Cover Letter", false);
  const uploadedName = await getTargetOrTimeout(() => getUploadedCoverLetterName() || null, undefined, 30);
  return !!uploadedName && (updateFilledProgress("Cover Letter"), true);
}
export async function getSelectOptionList(selectToggle, isRetry = false) {
  const menuId = selectToggle?.getAttribute("data-menu-id");
  const optionContainer = await getTargetOrTimeout(() => {
    selectToggle.dispatchEvent(new Event("click", {
      bubbles: true
    }));
    const menuElement = menuId ? document.getElementById(menuId) : null;
    return menuElement?.querySelector(".fab-MenuOption") ? menuElement : getFirstOrderedNode(`//div[@data-fabric-component="Menu" and @data-helium-id="${menuId}"]`);
  }, null, isRetry ? 15 : 1);
  if (!optionContainer) return (console.warn("[BambooHR][Select] option-container-missing", {
    expanded: selectToggle.getAttribute("aria-expanded"),
    menuIdPresent: !!menuId
  }), isRetry) ? [] : await getOptionListAndCloseMenu(selectToggle);
  const optionNodes = await getTargetOrTimeout(() => {
    const menuOptions = optionContainer.querySelectorAll(".fab-MenuOption");
    return menuOptions.length > 0 ? menuOptions : null;
  }, null, 15);
  return optionNodes?.length ? (console.debug("[BambooHR][Select] option-container-ready", {
    lookup: optionContainer.id === menuId ? "id" : "legacy-data-helium-id",
    optionCount: optionNodes.length
  }), Array.from(optionNodes)) : [];
}
async function getOptionListAndCloseMenu(selectToggle) {
  const optionList = await getSelectOptionList(selectToggle, true);
  const pageRoot = document.querySelector("#applicationFormWrapper") || document.querySelector("#poRoot");
  pageRoot?.dispatchEvent(new Event("click", {
    bubbles: true,
    cancelable: false
  }));
  return optionList;
}
async function setInputValue(input, value) {
  input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
export async function clearInputField(input) {
  await setInputValue(input, "");
}
export async function fillInputField(input, value) {
  const isInputEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isInputEditable() && typeof value === "string" && value.trim()) && (input.focus(), input.dispatchEvent(new FocusEvent("focus", {
    bubbles: true
  })), value !== input.value && (await setInputValue(input, value)), await delay(200), input.blur(), input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true
  })), await delay(100), !!(isInputEditable() && input.value === value && input.checkValidity()));
}
export async function clearCustomSelectField(selectToggle) {
  const clearButton = selectToggle.parentElement.querySelector(".fab-SelectToggle__clearButtonContainer button");
  clearButton?.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
export async function fillCustomSelectField(selectToggle, values) {
  const isToggleEnabled = () => selectToggle?.isConnected && !selectToggle.matches(":disabled") && !selectToggle.hasAttribute("disabled") && selectToggle.getAttribute("aria-disabled") !== "true";
  if (!isToggleEnabled()) return false;
  const targetValue = values?.[0] ?? "";
  const getSelectedText = () => selectToggle.querySelector(".fab-SelectToggle__content")?.textContent?.trim() || "";
  let isFilled = false;
  let otherInput = null;
  try {
    selectToggle.focus();
    selectToggle.dispatchEvent(new FocusEvent("focus", {
      bubbles: true
    }));
    if (targetValue) {
      if (isSameOptionText(getSelectedText(), targetValue)) isFilled = true;else {
        selectToggle.dispatchEvent(new Event("click", {
          bubbles: true
        }));
        await delay(200);
        const optionList = await getSelectOptionList(selectToggle, true);
        if (!optionList) return false;
        const enabledOptions = optionList.filter(option => option.isConnected && !option.matches(":disabled") && !option.hasAttribute("disabled") && option.getAttribute("aria-disabled") !== "true");
        const matchedOptions = enabledOptions.filter(enabledOption => isSameOptionText(enabledOption.textContent?.trim() || "", targetValue));
        if (matchedOptions.length > 1) return false;
        if (matchedOptions.length === 1) {
          matchedOptions[0].dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window
          }));
          await delay(200);
          isFilled = isSameOptionText(getSelectedText(), targetValue);
        } else {
          const otherOptions = enabledOptions.filter(candidateOption => candidateOption.textContent?.trim().toLowerCase() === "other");
          if (otherOptions.length !== 1) return false;
          otherOptions[0].dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window
          }));
          await delay(200);
          const nativeSelect = selectToggle.closest(".fab-Select")?.querySelector("select");
          const fieldName = nativeSelect?.name || nativeSelect?.id;
          const otherTextInput = fieldName ? document.querySelector(`input[name^="${fieldName}"], input[id^="${fieldName}"]`) : null;
          otherInput = otherTextInput;
          isFilled = !!otherTextInput && (await fillInputField(otherTextInput, targetValue)) && getSelectedText().toLowerCase() === "other";
        }
      }
    } else {
      await clearCustomSelectField(selectToggle);
      await delay(200);
      isFilled = getSelectedText() === "";
    }
  } catch {
    isFilled = false;
  } finally {
    await delay(200);
    selectToggle.blur();
    selectToggle.dispatchEvent(new FocusEvent("blur", {
      bubbles: true
    }));
    await delay(100);
  }
  return isToggleEnabled() && isFilled && (targetValue ? otherInput ? otherInput.isConnected && !otherInput.disabled && !otherInput.readOnly && !otherInput.matches(":disabled") && otherInput.value === targetValue && otherInput.checkValidity() && getSelectedText().toLowerCase() === "other" : isSameOptionText(getSelectedText(), targetValue) : getSelectedText() === "");
}
function normalizeOptionText(text) {
  return text.replace(/don't/gi, "do not").replace(/[^a-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").toLowerCase().trim();
}
function getCanonicalOptionKey(text) {
  const normalizedText = normalizeOptionText(text);
  return normalizedText.startsWith("no i do not have a disability") ? "disability:no" : normalizedText.startsWith("yes i have a disability") ? "disability:yes" : normalizedText === "decline to answer" || normalizedText === "i do not want to answer" || normalizedText === "i do not wish to self identify" || normalizedText === "i prefer not to respond" ? "self-identify:decline" : null;
}
function isSameOptionText(selectedText, targetText) {
  if (selectedText === targetText) return true;
  const selectedKey = getCanonicalOptionKey(selectedText);
  const targetKey = getCanonicalOptionKey(targetText);
  return !!selectedKey && selectedKey === targetKey;
}
function findCommonAncestor(elements) {
  if (!elements || elements.length === 0) return null;
  if (elements.length === 1) return elements[0].parentElement;
  const getPairCommonAncestor = (firstNode, secondNode) => {
    const ancestors = new Set();
    let currentNode = firstNode;
    while (currentNode) {
      ancestors.add(currentNode);
      currentNode = currentNode.parentElement;
    }
    currentNode = secondNode;
    while (currentNode) {
      if (ancestors.has(currentNode)) return currentNode;
      currentNode = currentNode.parentElement;
    }
    return null;
  };
  let commonAncestor = elements[0];
  for (let i = 1; i < elements.length; i++) {
    if (!commonAncestor) return null;
    commonAncestor = getPairCommonAncestor(commonAncestor, elements[i]);
  }
  return commonAncestor;
}
function setCheckboxChecked(checkbox, checked) {
  if (!(checkbox instanceof HTMLInputElement) || checkbox.type !== "checkbox") {
    console.error("Error type error or value null", checkbox);
    return;
  }
  if (checkbox.checked !== checked) {
    checkbox.checked = checked;
    checkbox.dispatchEvent(new Event("click", {
      bubbles: true,
      cancelable: true
    }));
  }
}
export async function clearCustomCheckboxField(rule) {
  try {
    const input = rule.$input;
    if (input.type === "radio") {
      const radioWrapper = input.closest("div.fab-Radio") || input.closest('[data-fabric-component="Radio"]') || input.closest('[data-fabric-component="Checkbox"]');
      const clonedWrapper = radioWrapper.cloneNode(true);
      const dummyInput = clonedWrapper.querySelector("input[type='radio'], input[type='checkbox']");
      dummyInput.value = undefined;
      dummyInput.style.display = "none";
      const groupContainer = findCommonAncestor(rule.$checkboxs);
      groupContainer.appendChild(dummyInput);
      dummyInput.checked = true;
      dummyInput.dispatchEvent(new MouseEvent("click", {
        bubbles: true
      }));
      dummyInput.click();
      await delay(100);
      groupContainer.removeChild(dummyInput);
    } else if (input.type === "checkbox") {
      const checkboxes = Array.from(rule.$checkboxs);
      for (const checkbox of checkboxes) setCheckboxChecked(checkbox, false);
      await delay(100);
    }
  } catch (error) {
    console.error("Error clear checkbox:", error);
  }
}
export async function fillCustomCheckboxField(rule, answers) {
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (checkboxes.length !== 1 || checkboxes[0].type !== "checkbox") return await fillCheckBoxesField(rule, answers);
  {
    const checkbox = checkboxes[0];
    const normalizedAnswer = answers?.length === 1 ? String(answers[0]).trim().toLowerCase() : "";
    const isCheckboxEnabled = () => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
    if (![...TRUTHY_VALUES, ...FALSY_VALUES].includes(normalizedAnswer) || !isCheckboxEnabled()) return false;
    const shouldCheck = TRUTHY_VALUES.includes(normalizedAnswer);
    if (checkbox.checked !== shouldCheck) checkbox.click();
    await delay(200);
    return isCheckboxEnabled() && checkbox.checked === shouldCheck;
  }
}
export async function fillVeteranField(rule, answers) {
  const answer = answers[0];
  const optionIndex = rule.options.indexOf(answer);
  if (optionIndex < 0) return false;
  try {
    await clearCustomCheckboxField(rule);
    if (optionIndex < 2) {
      if (!(await fillCheckBoxesField(rule, [answer]))) return false;
    } else {
      if (!(await fillCheckBoxesField(rule, ["Veteran"]))) return false;
      const veteranSelectToggle = document.querySelector(".CandidateField--veteranStatuses .fab-Select .fab-SelectToggle");
      if (!(await fillCustomSelectField(veteranSelectToggle, [])) || !(await fillCustomSelectField(veteranSelectToggle, [answer]))) return false;
    }
    return true;
  } catch (error) {
    console.error("An unexpected error occurred:", error);
    return false;
  }
}
export function injectStyle() {
  if (document.getElementById(STYLE_ID)) {
    console.warn("The style already exists and does not need to be injected again");
    return document.getElementById(STYLE_ID);
  }
  const styleElement = document.createElement("style");
  styleElement.id = STYLE_ID;
  styleElement.textContent = `
    div[data-fabric-component="Menu"] {
      opacity: 0 !important;
      pointer-events: none !important;
    }
    .CandidateField--veteranStatusesShown {
      opacity: 0 !important;
      pointer-events: none !important;
    }
    .fab-Radio__input:checked+.fab-Radio__label {
      color: inherit !important;
      font-weight: inherit !important;
    }
    .fab-Radio__input:checked+.fab-Radio__label::before,
    .fab-Radio__input:checked+.fab-Radio__label::after {
	    transform: scale(0) !important;
      box-shadow: none !important;
    }
    .fab-TextInput--error,
    .fab-SelectToggle__innerFacade--errorCondition,
    .fab-SelectToggle__toggleButton--errorCondition {
      border-color: #c6c2bf !important;
    }
    .fab-Label::before {
      display:none !important;
    }
    .fab-Label--error {
      color: #38312f !important;
    }
  `;
  document.head.appendChild(styleElement);
  return styleElement;
}
export function removeStyle() {
  const styleElement = document.getElementById(STYLE_ID);
  return !!styleElement && (styleElement.remove(), true);
}
export function blurPage() {
  const careersRoot = getFirstOrderedNode('//*[@id="js-careers-root"]');
  if (careersRoot) for (let i = 0; i < 3; i++) {
    triggerEvents(careersRoot, ["click"]);
    triggerEvents(careersRoot, ["mousedown"]);
    triggerEvents(careersRoot, ["mouseup"]);
  }
}
export function submitObserver(submitButton) {
  if (submitButton) {
    const observer = new MutationObserver(() => {
      const successContainer = getFirstOrderedNodeSafe('//p[contains(text(), "Your application was submitted successfully")]', document)?.parentElement?.parentElement?.parentElement;
      if (successContainer && successContainer.offsetHeight > 0) {
        observer.disconnect();
        setTimeout(() => {
          window.top?.postMessage(cleanObject({
            type: MESSAGE_EVENTS.agentSubmitClicked
          }), {
            targetOrigin: "*"
          });
        }, 1000);
      }
    });
    const careersRoot = document.getElementById("js-careers-root");
    if (careersRoot) observer.observe(careersRoot, {
      childList: true,
      subtree: true
    });
  }
}
