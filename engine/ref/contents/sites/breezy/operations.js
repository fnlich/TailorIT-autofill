var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "stabilizeBreezyAngularLocation",
    () => stabilizeBreezyAngularLocation
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "afterUploadResume", () => afterUploadResume),
  parcelHelpers.export(
    exports,
    "clearBreezyRepeatableSection",
    () => clearBreezyRepeatableSection
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadFiles", () => uploadFiles),
  parcelHelpers.export(exports, "waitForBreezyResumeReady", () => waitForBreezyResumeReady),
  parcelHelpers.export(exports, "fillInputField", () => fillInputField),
  parcelHelpers.export(exports, "fillNumberField", () => fillNumberField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioField", () => fillRadioField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "clickDeleteItemButton", () => clickDeleteItemButton),
  parcelHelpers.export(exports, "clickAddItemButton", () => clickAddItemButton),
  parcelHelpers.export(
    exports,
    "ensureEducationAndWorkExperienceContainers",
    () => ensureEducationAndWorkExperienceContainers
  ),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "getSnapshot", () => getSnapshot),
  parcelHelpers.export(exports, "submitObserver", () => submitObserver);
var _answer = require("~contents/methods/answer"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _url = require("~store/url"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules"),
  _submissionAttribution = require("./submission-attribution");
let stabilizeBreezyAngularLocation = ({
    currentTabUrl: currentTabUrl,
    currentUrl: currentUrl = window.location.href,
    history: historyApi = window.history,
    setCurrentTabUrl: setCurrentTabUrl
  } = {}) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(currentUrl)
    } catch {
      return null
    }
    if (!parsedUrl.searchParams.has("ti_id")) return null;
    let preservedAutofillUrl = currentTabUrl || (0, _url.useUrlStore).getState().currentTabUrl || currentUrl;
    parsedUrl.searchParams.delete("ti_id");
    let visibleUrl = parsedUrl.toString();
    return visibleUrl === currentUrl
      ? null
      : ("undefined" != typeof document && (0, _submissionAttribution.rememberBreezySubmissionUrl)(document, currentUrl),
        historyApi.replaceState(historyApi.state, "", visibleUrl),
        (setCurrentTabUrl || (0, _url.useUrlStore).getState().setCurrentTabUrl)(preservedAutofillUrl),
        { visibleUrl: visibleUrl, preservedAutofillUrl: preservedAutofillUrl })
  },
  clickWithoutNavigation = link => {
    let preventDefaultOnce = event => {
      event.preventDefault()
    };
    document.addEventListener("click", preventDefaultOnce, { capture: true, once: true });
    try {
      link.click()
    } finally {
      document.removeEventListener("click", preventDefaultOnce, { capture: true })
    }
  },
  preFillForm = async() => {
    let applyButton = (0, _xpath.getFirstOrderedNodeSafe)('.//a[child::span[text()="Apply To Position"]]');
    if (applyButton) {
      applyButton?.click();
      return
    }
  },
  afterUploadResume = async() => {
    let attachedIndicator = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let attachedContainer = (0, _xpath.getFirstOrderedNode)("//div[contains(@class, 'file-input-container') and .//span[text()='Attached']]");
        if (attachedContainer) return attachedContainer
      },
      () => false,
      100
    );
    attachedIndicator
      && (await clearBreezyRepeatableSection(_rules.hardCodeConfig[_rules.HARDCODE_KEY.education].container),
        await clearBreezyRepeatableSection(_rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience].container),
        await clickAddItemButton(
          document,
          _rules.hardCodeConfig[_rules.HARDCODE_KEY.education].addButton,
          (0, _xpath.getOrderedNodes)(_rules.hardCodeConfig[_rules.HARDCODE_KEY.education].container).length > 0 ? 0 : 1
        ),
        await clickAddItemButton(
          document,
          _rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience].addButton,
          (0, _xpath.getOrderedNodes)(_rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience].container).length > 0 ? 0 : 1
        ))
  },
  clearBreezyRepeatableSection = async(containerXpath, maxDeletions = 50) => {
    let deletedCount = 0;
    for (; deletedCount < maxDeletions;) {
      let sectionItem = (0, _xpath.getFirstOrderedNode)(containerXpath, document);
      if (!sectionItem) break;
      let deleteButton = (0, _xpath.getFirstOrderedNode)('.//a[normalize-space()="Delete"]', sectionItem);
      if (!deleteButton) break;
      clickWithoutNavigation(deleteButton),
        deletedCount += 1,
        await (0, _delay.delay)(300)
    }
    return deletedCount
  },
  uploadResume = async resumeInfo => {
    let resumeInput = (0, _xpath.getFirstOrderedNode)('//input[@name="cResume"]');
    resumeInput && await uploadFiles(resumeInput, await (0, _answer.fetchPdfAsBlob)(resumeInfo)),
      await afterUploadResume()
  },
  uploadFiles = async(fileInput, dataTransfer) => {
    if (fileInput && dataTransfer) {
      try {
        fileInput.files = dataTransfer.files,
          fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }))
      } catch (error) {
        console.error("Error uploading files:", error);
        return
      }
      await waitForBreezyResumeReady()
    }
  },
  waitForBreezyResumeReady = async(timeoutMs = 15e3) => {
    let startTime = Date.now(),
      attachedContainer = await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNode)("//div[contains(@class, 'file-input-container') and .//span[text()='Attached']]"),
        () => Date.now() - startTime > timeoutMs,
        Math.max(1, Math.ceil((timeoutMs - (Date.now() - startTime)) / 100))
      );
    if (!attachedContainer) return;
    let httpService = window.angular?.element?.(document.body)?.injector?.()?.get?.("$http");
    if (!httpService?.pendingRequests) {
      await waitForFormMutationsToSettle(attachedContainer, startTime, timeoutMs);
      return
    }
    let idleSince = 0;
    for (; Date.now() - startTime < timeoutMs;) {
      if (0 === httpService.pendingRequests.length) {
        if (idleSince || (idleSince = Date.now()), Date.now() - idleSince >= 500) return
      } else idleSince = 0;
      await (0, _delay.delay)(100)
    }
  },
  waitForFormMutationsToSettle = async(attachedContainer, startTime, timeoutMs, quietPeriodMs = 500, minWaitMs = 1e3) => {
    if ("undefined" == typeof MutationObserver) {
      await (0, _delay.delay)(minWaitMs);
      return
    }
    let observeRoot = attachedContainer.closest("form") || document.body,
      lastMutationTime = Date.now(),
      observer = new MutationObserver(() => {
        lastMutationTime = Date.now()
      });
    observer.observe(observeRoot, { attributes: true, childList: true, subtree: true });
    try {
      for (; Date.now() - startTime < timeoutMs;) {
        let elapsedMs = Date.now() - startTime,
          quietMs = Date.now() - lastMutationTime;
        if (elapsedMs >= minWaitMs && quietMs >= quietPeriodMs) return;
        await (0, _delay.delay)(100)
      }
    } finally {
      observer.disconnect()
    }
  };
function isEditableElement(element) {
  return !!element?.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly)
}
function getChoiceLabelText(choiceInput) {
  return choiceInput.labels?.[0]?.textContent?.trim()
    || choiceInput.closest("label")?.textContent?.trim()
    || choiceInput.nextElementSibling?.textContent?.trim()
    || ""
}
let fillInputField = async(input, value) => {
    if (!isEditableElement(input) || null == value || "" === String(value)) return false;
    let valueText = String(value), probeInput = input.cloneNode();
    return probeInput.value = valueText,
      !!(probeInput.value === valueText && probeInput.checkValidity())
        && (input.focus(),
          input.value = valueText,
          input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
          input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
          await (0, _delay.delay)(100),
          input.blur(),
          isEditableElement(input) && input.value === valueText && input.checkValidity())
  },
  fillNumberField = async(input, value) => {
    let rawValue = Array.isArray(value) && 1 === value.length ? value[0] : value;
    if ("string" != typeof rawValue && "number" != typeof rawValue) return false;
    let numberText = String(rawValue).trim();
    return !!(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(numberText) && Number.isFinite(Number(numberText)))
      && fillInputField(input, numberText)
  },
  fillDateField = async(input, value) => {
    let rawDate = Array.isArray(value) ? value[0] : value;
    if ("string" != typeof rawDate || !rawDate.trim() || !isEditableElement(input)) return false;
    let dateText = rawDate.trim();
    /^\d{4}$/.test(dateText)
      ? dateText += "-01-01"
      : /^\d{4}[-/]\d{2}$/.test(dateText) && (dateText = `${dateText.replace("/", "-")}-01`);
    let probeInput = input.cloneNode();
    return probeInput.type = "date",
      probeInput.value = dateText,
      !!(probeInput.value === dateText && probeInput.checkValidity()) && fillInputField(input, dateText)
  },
  fillSelectField = async(select, values) => {
    if (!isEditableElement(select) || !Array.isArray(values) || !values.length) return false;
    let matchedOption = (0, _choiceMatch.findExactChoice)(Array.from(select.options), values[0], option => option.text);
    return !(!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled"))
      && (select.value = matchedOption.value,
        select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
        select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(100),
        select.blur(),
        isEditableElement(select) && matchedOption.isConnected && matchedOption.selected && select.checkValidity())
  },
  fillRadioField = async(radios, value) => {
    let targetValue = Array.isArray(value) ? value[0] : value,
      matchedRadio = (0, _choiceMatch.findExactChoice)(radios, targetValue, getChoiceLabelText);
    return !!(matchedRadio && isEditableElement(matchedRadio))
      && (matchedRadio.checked
        || (matchedRadio.click(),
          matchedRadio.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
          await (0, _delay.delay)(100),
          matchedRadio.blur()),
        isEditableElement(matchedRadio) && matchedRadio.checked)
  },
  fillCheckboxField = async(checkboxes, values) => {
    if (!Array.isArray(values) || !values.length || !checkboxes.length) return false;
    let matchedCheckboxes = values.map(value => (0, _choiceMatch.findExactChoice)(checkboxes, value, getChoiceLabelText));
    if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox || !isEditableElement(matchedCheckbox))) return false;
    for (let checkbox of new Set(matchedCheckboxes))
      checkbox.checked
        || (checkbox.click(),
          checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
          await (0, _delay.delay)(100),
          checkbox.blur());
    return matchedCheckboxes.every(filledCheckbox => isEditableElement(filledCheckbox) && filledCheckbox.checked)
  },
  clickDeleteItemButton = async container => {
    if (!container) return;
    let deleteButtons = (0, _xpath.getOrderedNodes)('.//a[text()="Delete"]', container) || [];
    for (let deleteButton of deleteButtons)
      clickWithoutNavigation(deleteButton),
        await (0, _delay.delay)(300)
  },
  clickAddItemButton = async(root, addButtonXpath, clickCount) => {
    if (!(clickCount <= 0)) {
      for (let i = 0; i < clickCount; i++) {
        let addButton = (0, _xpath.getFirstOrderedNode)(addButtonXpath, root);
        if (!addButton) break;
        clickWithoutNavigation(addButton),
          await (0, _delay.delay)(500)
      }
      await (0, _delay.delay)(500)
    }
  },
  ensureEducationAndWorkExperienceContainers = async() => {
    for (let sectionConfig of [
      _rules.hardCodeConfig[_rules.HARDCODE_KEY.education],
      _rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience]
    ]) {
      let addButton = (0, _xpath.getFirstOrderedNode)(sectionConfig.addButton, document),
        containers = (0, _xpath.getOrderedNodes)(sectionConfig.container, document);
      addButton && 0 === containers.length && await clickAddItemButton(document, sectionConfig.addButton, 1)
    }
  },
  blurPage = () => {
    let activeElement = document.activeElement;
    activeElement && activeElement.blur()
  },
  getSnapshot = rules => {
    let snapshot = {};
    for (let rule of rules) {
      let label = rule.label;
      if (!label) continue;
      let typedRule = rule;
      switch (rule.type) {
        case _enums.FIELD_TYPE.TEXT:
        case _enums.FIELD_TYPE.DATE: {
          let input = typedRule.$input;
          snapshot[label] = input?.value || "";
          break
        }
        case _enums.FIELD_TYPE.SELECT: {
          let select = typedRule.$input;
          if (select && select.selectedIndex >= 0) {
            let selectedOption = select.options[select.selectedIndex];
            snapshot[label] = selectedOption?.text?.trim() || ""
          } else snapshot[label] = "";
          break
        }
        case _enums.FIELD_TYPE.RADIO: {
          let radios = typedRule.$input,
            checkedRadio = radios?.find(radio => radio.checked);
          if (checkedRadio) {
            let radioLabel = checkedRadio.closest("label") || checkedRadio.nextElementSibling;
            snapshot[label] = radioLabel?.textContent?.trim() || checkedRadio.value
          } else snapshot[label] = "";
          break
        }
        case _enums.FIELD_TYPE.CHECKBOX: {
          let checkboxes = typedRule.$checkboxs, checkedLabels = [];
          if (checkboxes) {
            for (let checkbox of checkboxes)
              if (checkbox.checked) {
                let checkboxLabel = checkbox.closest("label") || checkbox.nextElementSibling;
                checkedLabels.push(checkboxLabel?.textContent?.trim() || checkbox.value)
              }
          }
          snapshot[label] = checkedLabels
        }
      }
    }
    let educationItems = (0, _xpath.getOrderedNodes)(_rules.hardCodeConfig[_rules.HARDCODE_KEY.education].snapshot);
    if (educationItems.length > 0) {
      let educationFields = _rules.hardCodeConfig[_rules.HARDCODE_KEY.education].fields,
        educationEntries = [];
      for (let educationItem of educationItems) {
        let educationEntry = {};
        for (let educationField of educationFields) {
          let educationInput = (0, _xpath.getFirstOrderedNode)(educationField.xpath, educationItem);
          educationEntry[educationField.key] = educationInput?.value || ""
        }
        Object.values(educationEntry).every(fieldValue => !fieldValue) || educationEntries.push(educationEntry)
      }
      snapshot.education = educationEntries
    }
    let employmentItems = (0, _xpath.getOrderedNodes)(_rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience].snapshot);
    if (employmentItems.length > 0) {
      let employmentFields = _rules.hardCodeConfig[_rules.HARDCODE_KEY.workExperience].fields,
        employmentEntries = [];
      for (let employmentItem of employmentItems) {
        let employmentEntry = {};
        for (let employmentField of employmentFields) {
          let employmentInput = (0, _xpath.getFirstOrderedNode)(employmentField.xpath, employmentItem);
          employmentEntry[employmentField.key] = employmentInput?.value || ""
        }
        Object.values(employmentEntry).every(fieldValue => !fieldValue) || employmentEntries.push(employmentEntry)
      }
      snapshot.employment = employmentEntries
    }
    return snapshot
  },
  submitObserver = submitButton => {
    if (!submitButton) return;
    let observer = new MutationObserver(mutations => {
      for (let mutation of mutations) mutation.type
    });
    observer.observe(document.body, { childList: true, subtree: true })
  }
