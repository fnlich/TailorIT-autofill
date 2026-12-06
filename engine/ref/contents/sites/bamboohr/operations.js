var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getBamboohrCoverLetterUploadDom",
    () => getBamboohrCoverLetterUploadDom
  ),
  parcelHelpers.export(
    exports,
    "getBamboohrCoverLetterStatus",
    () => getBamboohrCoverLetterStatus
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "getSelectOptionList", () => getSelectOptionList),
  parcelHelpers.export(exports, "clearInputField", () => clearInputField),
  parcelHelpers.export(exports, "fillInputField", () => fillInputField),
  parcelHelpers.export(exports, "clearCustomSelectField", () => clearCustomSelectField),
  parcelHelpers.export(exports, "fillCustomSelectField", () => fillCustomSelectField),
  parcelHelpers.export(exports, "clearCustomCheckboxField", () => clearCustomCheckboxField),
  parcelHelpers.export(exports, "fillCustomCheckboxField", () => fillCustomCheckboxField),
  parcelHelpers.export(exports, "fillVeteranField", () => fillVeteranField),
  parcelHelpers.export(exports, "injectStyle", () => injectStyle),
  parcelHelpers.export(exports, "removeStyle", () => removeStyle),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "submitObserver", () => submitObserver);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _string = require("~utils/string");
async function preFillForm() {
  let applyButton = (0, _xpath.getFirstOrderedNodeSafe)('.//button[child::span[text()="Apply for This Job"]]');
  applyButton && (applyButton?.click(), await (0, _delay.delay)(500))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let getResumeHiddenInput = () => document.querySelector('input[name="resumeFileId"]'),
    getResumeFileInput = () => getResumeHiddenInput()?.closest("div")?.querySelector('input[type="file"]'),
    hiddenInput = getResumeHiddenInput();
  if (!hiddenInput?.isConnected) return false;
  if (hiddenInput.value) {
    let uploadedFileName = hiddenInput.closest("div")?.textContent?.trim();
    if (uploadedFileName && uploadedFileName !== resumeInfo.resumeName) {
      let removeButton = hiddenInput.closest("div")?.querySelector("button");
      if (!removeButton || removeButton.disabled) return false;
      removeButton.click();
      for (let attempt = 0; attempt < 10
        && (await (0, _delay.delay)(100),
          hiddenInput = getResumeHiddenInput(),
          !hiddenInput?.isConnected || hiddenInput.value); attempt++)
        ;
      if (!hiddenInput?.isConnected || hiddenInput.value) return false
    }
  }
  let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    fileInput = getResumeFileInput();
  if (!fileInput?.isConnected || fileInput.disabled || fileInput.matches(":disabled")) return false;
  let isUploaded = false;
  return await (0, _dom.uploadFiles)(
    fileInput,
    resumeBlob,
    updateFieldRequiredStatus,
    label => {
      isUploaded = true, updateFilledProgress(label)
    },
    "Resume/CV"
  ),
    isUploaded
}
function getBamboohrCoverLetterUploadDom() {
  let hiddenInput = document.querySelector('input[name="coverLetterFileId"][type="hidden"], input[name="coverLetterFileId"]'),
    uploadContainer = hiddenInput?.closest('[data-fabric-component="FileUpload"]') || hiddenInput?.parentElement || null,
    fileInput = uploadContainer?.querySelector('input[type="file"][aria-label="file-input"], input[type="file"]') || null,
    fileList = uploadContainer?.querySelector('[data-fabric-component="FileUploadList"]') || null,
    uploadedFileName = fileList?.querySelector('[class*="-name"], [class*="FileUploadList"] span') || null,
    removeButton = uploadContainer?.querySelector('button[aria-label="remove file"], button[aria-label*="remove" i]') || null;
  return {
    input: fileInput,
    hiddenInput: hiddenInput,
    uploadedFileName: uploadedFileName,
    removeButton: removeButton
  }
}
function getBamboohrCoverLetterStatus() {
  let{ hiddenInput: hiddenInput, input: fileInput, uploadedFileName: uploadedFileName } = getBamboohrCoverLetterUploadDom();
  return hiddenInput && (fileInput || uploadedFileName || hiddenInput.value) ? "optional" : ""
}
function getUploadedCoverLetterName() {
  return getBamboohrCoverLetterUploadDom().uploadedFileName?.textContent?.trim() || ""
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getBamboohrCoverLetterUploadDom();
  if (!uploadDom.hiddenInput) return false;
  let hasUploadedFile = !!(uploadDom.hiddenInput.value || uploadDom.uploadedFileName);
  if (hasUploadedFile && !uploadDom.removeButton
    || (hasUploadedFile
      && (uploadDom.removeButton.click(),
        uploadDom = await (0, _getTargetOrTimeoutDefault.default)(() => {
            let refreshedDom = getBamboohrCoverLetterUploadDom();
            return refreshedDom.input ? refreshedDom : null
          })
          || getBamboohrCoverLetterUploadDom()),
      !uploadDom.input))
    return false;
  await (0, _dom.uploadFiles)(
    uploadDom.input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    () => {},
    "Cover Letter",
    false
  );
  let uploadedName = await (0, _getTargetOrTimeoutDefault.default)(
    () => getUploadedCoverLetterName() || null,
    undefined,
    30
  );
  return !!uploadedName && (updateFilledProgress("Cover Letter"), true)
}
async function getSelectOptionList(selectToggle, isRetry = false) {
  let menuId = selectToggle?.getAttribute("data-menu-id"),
    optionContainer = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        selectToggle.dispatchEvent(new Event("click", { bubbles: true }));
        let menuElement = menuId ? document.getElementById(menuId) : null;
        return menuElement?.querySelector(".fab-MenuOption")
          ? menuElement
          : (0, _xpath.getFirstOrderedNode)(`//div[@data-fabric-component="Menu" and @data-helium-id="${menuId}"]`)
      },
      null,
      isRetry ? 15 : 1
    );
  if (!optionContainer)
    return (console.warn("[BambooHR][Select] option-container-missing", {
      expanded: selectToggle.getAttribute("aria-expanded"),
      menuIdPresent: !!menuId
    }),
      isRetry)
      ? []
      : await getOptionListAndCloseMenu(selectToggle);
  let optionNodes = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let menuOptions = optionContainer.querySelectorAll(".fab-MenuOption");
      return menuOptions.length > 0 ? menuOptions : null
    },
    null,
    15
  );
  return optionNodes?.length
    ? (console.debug("[BambooHR][Select] option-container-ready", {
      lookup: optionContainer.id === menuId ? "id" : "legacy-data-helium-id",
      optionCount: optionNodes.length
    }),
      Array.from(optionNodes))
    : []
}
async function getOptionListAndCloseMenu(selectToggle) {
  let optionList = await getSelectOptionList(selectToggle, true),
    pageRoot = document.querySelector("#applicationFormWrapper") || document.querySelector("#poRoot");
  return pageRoot?.dispatchEvent(new Event("click", { bubbles: true, cancelable: false })),
    optionList
}
async function setInputValue(input, value) {
  input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
async function clearInputField(input) {
  await setInputValue(input, "")
}
async function fillInputField(input, value) {
  let isInputEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isInputEditable() && "string" == typeof value && value.trim())
    && (input.focus(),
      input.dispatchEvent(new FocusEvent("focus", { bubbles: true })),
      value !== input.value && await setInputValue(input, value),
      await (0, _delay.delay)(200),
      input.blur(),
      input.dispatchEvent(new FocusEvent("blur", { bubbles: true })),
      await (0, _delay.delay)(100),
      !!(isInputEditable() && input.value === value && input.checkValidity()))
}
async function clearCustomSelectField(selectToggle) {
  let clearButton = selectToggle.parentElement.querySelector(".fab-SelectToggle__clearButtonContainer button");
  clearButton?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
async function fillCustomSelectField(selectToggle, values) {
  let isToggleEnabled = () => selectToggle?.isConnected
    && !selectToggle.matches(":disabled")
    && !selectToggle.hasAttribute("disabled")
    && "true" !== selectToggle.getAttribute("aria-disabled");
  if (!isToggleEnabled()) return false;
  let targetValue = values?.[0] ?? "",
    getSelectedText = () => selectToggle.querySelector(".fab-SelectToggle__content")?.textContent?.trim() || "",
    isFilled = false,
    otherInput = null;
  try {
    if (selectToggle.focus(),
      selectToggle.dispatchEvent(new FocusEvent("focus", { bubbles: true })),
      targetValue) {
      if (isSameOptionText(getSelectedText(), targetValue)) isFilled = true;
      else {
        selectToggle.dispatchEvent(new Event("click", { bubbles: true })),
          await (0, _delay.delay)(200);
        let optionList = await getSelectOptionList(selectToggle, true);
        if (!optionList) return false;
        let enabledOptions = optionList.filter(option => option.isConnected
            && !option.matches(":disabled")
            && !option.hasAttribute("disabled")
            && "true" !== option.getAttribute("aria-disabled")),
          matchedOptions = enabledOptions.filter(enabledOption => isSameOptionText(enabledOption.textContent?.trim() || "", targetValue));
        if (matchedOptions.length > 1) return false;
        if (1 === matchedOptions.length)
          matchedOptions[0].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
            await (0, _delay.delay)(200),
            isFilled = isSameOptionText(getSelectedText(), targetValue);
        else {
          let otherOptions = enabledOptions.filter(candidateOption => candidateOption.textContent?.trim().toLowerCase() === "other");
          if (1 !== otherOptions.length) return false;
          otherOptions[0].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
            await (0, _delay.delay)(200);
          let nativeSelect = selectToggle.closest(".fab-Select")?.querySelector("select"),
            fieldName = nativeSelect?.name || nativeSelect?.id,
            otherTextInput = fieldName ? document.querySelector(`input[name^="${fieldName}"], input[id^="${fieldName}"]`) : null;
          otherInput = otherTextInput,
            isFilled = !!otherTextInput && await fillInputField(otherTextInput, targetValue) && "other" === getSelectedText().toLowerCase()
        }
      }
    } else
      await clearCustomSelectField(selectToggle),
        await (0, _delay.delay)(200),
        isFilled = "" === getSelectedText()
  } catch {
    isFilled = false
  } finally {
    await (0, _delay.delay)(200),
      selectToggle.blur(),
      selectToggle.dispatchEvent(new FocusEvent("blur", { bubbles: true })),
      await (0, _delay.delay)(100)
  }
  return isToggleEnabled()
    && isFilled
    && (targetValue
      ? otherInput
        ? otherInput.isConnected
          && !otherInput.disabled
          && !otherInput.readOnly
          && !otherInput.matches(":disabled")
          && otherInput.value === targetValue
          && otherInput.checkValidity()
          && "other" === getSelectedText().toLowerCase()
        : isSameOptionText(getSelectedText(), targetValue)
      : "" === getSelectedText())
}
function normalizeOptionText(text) {
  return text
    .replace(/don't/gi, "do not")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim()
}
function getCanonicalOptionKey(text) {
  let normalizedText = normalizeOptionText(text);
  return normalizedText.startsWith("no i do not have a disability")
    ? "disability:no"
    : normalizedText.startsWith("yes i have a disability")
      ? "disability:yes"
      : "decline to answer" === normalizedText
        || "i do not want to answer" === normalizedText
        || "i do not wish to self identify" === normalizedText
        || "i prefer not to respond" === normalizedText
        ? "self-identify:decline"
        : null
}
function isSameOptionText(selectedText, targetText) {
  if (selectedText === targetText) return true;
  let selectedKey = getCanonicalOptionKey(selectedText),
    targetKey = getCanonicalOptionKey(targetText);
  return !!selectedKey && selectedKey === targetKey
}
function findCommonAncestor(elements) {
  if (!elements || 0 === elements.length) return null;
  if (1 === elements.length) return elements[0].parentElement;
  let getPairCommonAncestor = (firstNode, secondNode) => {
      let ancestors = new Set, currentNode = firstNode;
      for (; currentNode;) ancestors.add(currentNode),
        currentNode = currentNode.parentElement;
      for (currentNode = secondNode; currentNode;) {
        if (ancestors.has(currentNode)) return currentNode;
        currentNode = currentNode.parentElement
      }
      return null
    },
    commonAncestor = elements[0];
  for (let i = 1; i < elements.length; i++) {
    if (!commonAncestor) return null;
    commonAncestor = getPairCommonAncestor(commonAncestor, elements[i])
  }
  return commonAncestor
}
function setCheckboxChecked(checkbox, checked) {
  if (!(checkbox instanceof HTMLInputElement) || "checkbox" !== checkbox.type) {
    console.error("Error type error or value null", checkbox);
    return
  }
  checkbox.checked !== checked
    && (checkbox.checked = checked,
      checkbox.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })))
}
async function clearCustomCheckboxField(rule) {
  try {
    let input = rule.$input;
    if ("radio" === input.type) {
      let radioWrapper = input.closest("div.fab-Radio")
          || input.closest('[data-fabric-component="Radio"]')
          || input.closest('[data-fabric-component="Checkbox"]'),
        clonedWrapper = radioWrapper.cloneNode(true),
        dummyInput = clonedWrapper.querySelector("input[type='radio'], input[type='checkbox']");
      dummyInput.value = undefined, dummyInput.style.display = "none";
      let groupContainer = findCommonAncestor(rule.$checkboxs);
      groupContainer.appendChild(dummyInput),
        dummyInput.checked = true,
        dummyInput.dispatchEvent(new MouseEvent("click", { bubbles: true })),
        dummyInput.click(),
        await (0, _delay.delay)(100),
        groupContainer.removeChild(dummyInput)
    } else if ("checkbox" === input.type) {
      let checkboxes = Array.from(rule.$checkboxs);
      for (let checkbox of checkboxes) setCheckboxChecked(checkbox, false);
      await (0, _delay.delay)(100)
    }
  } catch (error) {
    console.error("Error clear checkbox:", error)
  }
}
async function fillCustomCheckboxField(rule, answers) {
  let checkboxes = Array.from(rule.$checkboxs || []);
  if (1 !== checkboxes.length || "checkbox" !== checkboxes[0].type) return await (0, _dom.fillCheckBoxesField)(rule, answers);
  {
    let checkbox = checkboxes[0],
      normalizedAnswer = answers?.length === 1 ? String(answers[0]).trim().toLowerCase() : "",
      truthyValues = ["yes", "true", "1"],
      falsyValues = ["no", "false", "0"],
      isCheckboxEnabled = () => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
    if (![...truthyValues, ...falsyValues].includes(normalizedAnswer) || !isCheckboxEnabled()) return false;
    let shouldCheck = truthyValues.includes(normalizedAnswer);
    return checkbox.checked !== shouldCheck && checkbox.click(),
      await (0, _delay.delay)(200),
      isCheckboxEnabled() && checkbox.checked === shouldCheck
  }
}
async function fillVeteranField(rule, answers) {
  let answer = answers[0],
    optionIndex = rule.options.indexOf(answer);
  if (optionIndex < 0) return false;
  try {
    if (await clearCustomCheckboxField(rule), optionIndex < 2) {
      if (!await (0, _dom.fillCheckBoxesField)(rule, [answer])) return false
    } else {
      if (!await (0, _dom.fillCheckBoxesField)(rule, ["Veteran"])) return false;
      let veteranSelectToggle = document.querySelector(".CandidateField--veteranStatuses .fab-Select .fab-SelectToggle");
      if (!await fillCustomSelectField(veteranSelectToggle, [])
        || !await fillCustomSelectField(veteranSelectToggle, [answer])) return false
    }
    return true
  } catch (error) {
    return console.error("An unexpected error occurred:", error), false
  }
}
function injectStyle() {
  let styleId = "fabric-menu-hide-style";
  if (document.getElementById(styleId))
    return console.warn("The style already exists and does not need to be injected again"),
      document.getElementById(styleId);
  let styleElement = document.createElement("style");
  return styleElement.id = styleId,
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
  `,
    document.head.appendChild(styleElement),
    styleElement
}
function removeStyle() {
  let styleId = "fabric-menu-hide-style",
    styleElement = document.getElementById(styleId);
  return !!styleElement && (styleElement.remove(), true)
}
function blurPage() {
  let careersRoot = (0, _xpath.getFirstOrderedNode)('//*[@id="js-careers-root"]');
  if (careersRoot)
    for (let i = 0; i < 3; i++)
      (0, _dom.triggerEvents)(careersRoot, ["click"]),
        (0, _dom.triggerEvents)(careersRoot, ["mousedown"]),
        (0, _dom.triggerEvents)(careersRoot, ["mouseup"])
}
function submitObserver(submitButton) {
  if (submitButton) {
    let observer = new MutationObserver(() => {
        let successContainer = _xpath.getFirstOrderedNodeSafe(
          '//p[contains(text(), "Your application was submitted successfully")]',
          document
        )?.parentElement?.parentElement?.parentElement;
        successContainer
          && successContainer.offsetHeight > 0
          && (observer.disconnect(),
            setTimeout(
              () => {
                window.top?.postMessage(
                  _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentSubmitClicked }),
                  { targetOrigin: "*" }
                )
              },
              1e3
            ))
      }),
      careersRoot = document.getElementById("js-careers-root");
    careersRoot && observer.observe(careersRoot, { childList: true, subtree: true })
  }
}
