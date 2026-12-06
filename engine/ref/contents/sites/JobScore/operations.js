var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeJobScoreWorkExperienceRecord",
    () => _normalizers.normalizeJobScoreWorkExperienceRecord
  ),
  parcelHelpers.export(
    exports,
    "normalizeWorkExperienceRecords",
    () => _normalizers.normalizeWorkExperienceRecords
  ),
  parcelHelpers.export(
    exports,
    "resetFilledElementsForNewRun",
    () => resetFilledElementsForNewRun
  ),
  parcelHelpers.export(exports, "isStateProvinceField", () => isStateProvinceField),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillRadioField", () => fillRadioField),
  parcelHelpers.export(exports, "isResumeOnlyPage", () => isResumeOnlyPage),
  parcelHelpers.export(
    exports,
    "getResumeOnlyPageRequiredFields",
    () => getResumeOnlyPageRequiredFields
  ),
  parcelHelpers.export(
    exports,
    "restoreResumeProgressAfterRulesUpdate",
    () => restoreResumeProgressAfterRulesUpdate
  ),
  parcelHelpers.export(exports, "executeResumeUpload", () => executeResumeUpload),
  parcelHelpers.export(exports, "hasJobScoreAttachedResume", () => hasJobScoreAttachedResume),
  parcelHelpers.export(exports, "syncResumeFilledProgress", () => syncResumeFilledProgress),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillCoverLetterField", () => fillCoverLetterField),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "normalizeEducationRecords", () => normalizeEducationRecords),
  parcelHelpers.export(exports, "orderWorkExperienceByDom", () => orderWorkExperienceByDom),
  parcelHelpers.export(exports, "clickElementAndWait", () => clickElementAndWait),
  parcelHelpers.export(exports, "clickSeeButton", () => clickSeeButton),
  parcelHelpers.export(exports, "addEmploymentFormElements", () => addEmploymentFormElements),
  parcelHelpers.export(exports, "addEducationFormElements", () => addEducationFormElements),
  parcelHelpers.export(exports, "cleanRules", () => cleanRules);
var _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _answers = require("./answers"),
  _normalizers = require("./normalizers");
let filledElements = new WeakMap;
function resetFilledElementsForNewRun() {
  filledElements = new WeakMap
}
function getFirstAnswerText(answer) {
  let firstValue = Array.isArray(answer) ? answer[0] : answer;
  return String(firstValue ?? "").trim()
}
async function waitForElementVisible(element, options) {
  let maxWait = options?.maxWait ?? 20,
    pollMs = options?.pollMs ?? 100,
    checkLayout = options?.checkLayout ?? false,
    attempts = 0;
  for (; attempts < maxWait;) {
    let display = window.getComputedStyle(element).display,
      hasLayoutBox = "function" != typeof element.getClientRects || element.getClientRects().length > 0,
      isVisible = "none" !== display && (!checkLayout || hasLayoutBox);
    if (isVisible) return true;
    await (0, _delay.delay)(pollMs), attempts++
  }
  let finalDisplay = window.getComputedStyle(element).display,
    finalHasLayoutBox = "function" != typeof element.getClientRects || element.getClientRects().length > 0,
    isFinallyVisible = "none" !== finalDisplay && (!checkLayout || finalHasLayoutBox);
  return isFinallyVisible
}
function getStateDebugSnapshot(select) {
  let display = "unavailable";
  try {
    display = window.getComputedStyle(select).display
  } catch (error) {}
  let formGroup = select.closest(".js-form-group"),
    hiddenInput = formGroup?.querySelector('input[type="hidden"][name*="home_state"], input[type="hidden"][id*="home_state"]'),
    selectedOption = select.options?.[select.selectedIndex],
    liveNode = select.id ? document.getElementById(select.id) : null;
  return {
    id: select.id,
    name: select.name,
    tagName: select.tagName,
    value: select.value,
    selectedIndex: select.selectedIndex,
    selectedText: selectedOption?.textContent?.trim() || "",
    optionCount: select.options?.length ?? 0,
    display: display,
    offsetParentPresent: null !== select.offsetParent,
    layoutRectCount: "function" == typeof select.getClientRects ? select.getClientRects().length : null,
    isConnected: select.isConnected,
    sameLiveNode: select.id ? liveNode === select : null,
    hiddenValue: hiddenInput?.value ?? null,
    hiddenId: hiddenInput?.id ?? null,
    hiddenName: hiddenInput?.name ?? null
  }
}
function logStateDebug(stage, payload) {
  try {
    console.info(`[JobScore][State][debug] ${stage}`, JSON.stringify(payload))
  } catch (error) {
    console.info(`[JobScore][State][debug] ${stage}`, "payload-unserializable")
  }
}
function isElementVisible(element) {
  let style = window.getComputedStyle(element),
    hasLayoutBox = "function" != typeof element.getClientRects || element.getClientRects().length > 0;
  return "none" !== style.display && "hidden" !== style.visibility && hasLayoutBox
}
function findFirstBySelectors(selectors, root = document) {
  for (let selector of selectors)
    try {
      let element = root.querySelector(selector);
      if (element) return element
    } catch (error) {}
  return null
}
async function clickAddButtonUntilCount(addButton, itemSelector, targetCount, options) {
  let root = options?.root ?? document,
    delayAfterClick = options?.delayAfterClick ?? 300,
    retryWithEvents = options?.retryWithEvents ?? true,
    initialCount = root.querySelectorAll(itemSelector).length;
  if (initialCount >= targetCount) return;
  let clicksNeeded = targetCount - initialCount;
  for (let i = 0; i < clicksNeeded; i++)
    try {
      addButton.click(), await (0, _delay.delay)(delayAfterClick);
      let countAfterClick = root.querySelectorAll(itemSelector).length;
      if (retryWithEvents && countAfterClick <= initialCount + i) {
        addButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
          await (0, _delay.delay)(delayAfterClick);
        let countAfterEvents = root.querySelectorAll(itemSelector).length;
        countAfterEvents <= initialCount + i
          && (addButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
            await (0, _delay.delay)(50),
            addButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
            await (0, _delay.delay)(50),
            addButton.dispatchEvent(new MouseEvent("click", { bubbles: true })),
            await (0, _delay.delay)(delayAfterClick))
      }
      await (0, _delay.delay)(500)
    } catch (error) {}
}
function isStateProvinceField(element, label, ruleLabel) {
  if ("function" == typeof element.closest && element.closest('.js-section-questions, [data-context="custom-question"]'))
    return false;
  let elementId = element.id?.toLowerCase() || "",
    elementName = element.name?.toLowerCase() || "";
  return elementId.includes("home_state")
    || elementId.includes("state") && !elementId.includes("work_authorization")
    || elementName.includes("home_state")
    || elementName.includes("state") && !elementName.includes("work_authorization")
    || isStateProvinceLabel(label)
    || isStateProvinceLabel(ruleLabel)
}
function isStateProvinceLabel(label) {
  let normalizedLabel = (label || "").trim().toLowerCase();
  return !(!normalizedLabel || normalizedLabel.includes("?")) && /^(state|province)\b/.test(normalizedLabel)
}
async function fillInputTextField(input, value) {
  let isEditable = () => input?.isConnected && !input.matches(":disabled") && !input.readOnly && !input.closest('[aria-disabled="true"]');
  if (!isEditable() || "string" != typeof value || !value.trim()) return false;
  let fieldInfo = {
      id: input.id,
      name: input.name,
      type: input.type,
      label: input.closest(".js-form-group")?.querySelector("label")?.textContent?.trim() || "",
      value: value
    },
    isNumericCompensation = (0, _answers.isCompensationField)(fieldInfo.label)
      && ("number" === input.type
        || input.classList.contains("js-number")
        || input.closest(".js-form-group")?.getAttribute("data-candidate-question-type") === "number");
  if ((0, _answers.isCompensationField)(fieldInfo.label)
    && !(value = (0, _answers.cleanCompensationValue)(value, fieldInfo.label)))
    return !isNumericCompensation && undefined;
  if (isNumericCompensation && !/^\d+(?:\.\d+)?$/.test(value)) return false;
  let isFilledCorrectly = () => isEditable() && input.value === value && input.checkValidity() && "true" !== input.getAttribute("aria-invalid"),
    filledRecord = filledElements.get(input);
  if (filledRecord && filledRecord.value === value && isFilledCorrectly()) return true;
  let isEmployerField = input.name?.toLowerCase().includes("employer") || input.name?.toLowerCase().includes("company");
  if (!isNumericCompensation
    && !isEmployerField
    && filledRecord
    && filledRecord.value === input.value
    && input.value === value
    && isFilledCorrectly()) return true;
  let isCustomQuestion = null !== input.closest(".js-section-questions");
  if (isCustomQuestion) {
    let isHidden = "none" === window.getComputedStyle(input).display;
    if (isHidden) {
      let becameVisible = await waitForElementVisible(input, { maxWait: 20, pollMs: 100 });
      if (!becameVisible) return false
    }
  }
  return input.focus(),
    await (0, _delay.delay)(100),
    !!isEditable()
      && (input.value = "",
        input.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(100),
        !!isEditable()
          && (input.value = value,
            input.dispatchEvent(new Event("input", { bubbles: true })),
            input.dispatchEvent(new Event("change", { bubbles: true })),
            input.blur(),
            await (0, _delay.delay)(100),
            !!isFilledCorrectly() && (filledElements.set(input, { value: input.value, timestamp: Date.now() }),
              true)))
}
async function fillCheckboxQuestion(questionContainer, rule, answer) {
  let answerText = getFirstAnswerText(answer);
  if (!answerText) return true;
  let isCustomQuestion = null !== questionContainer.closest(".js-section-questions");
  if (isCustomQuestion) {
    let isHidden = "none" === window.getComputedStyle(questionContainer).display;
    if (isHidden) {
      let becameVisible = await waitForElementVisible(questionContainer, { maxWait: 20, pollMs: 100 });
      if (!becameVisible) return false
    }
  }
  let checkboxes = questionContainer.querySelectorAll('input[type="checkbox"]'),
    answerLower = answerText.toLowerCase(),
    checkboxOptions = Array.from(checkboxes)
      .flatMap(checkbox => {
        let checkboxId = checkbox.id, optionText = "";
        if (checkboxId) {
          let label = document.querySelector(`label[for="${checkboxId}"]`);
          label && label.textContent && (optionText = label.textContent.trim())
        }
        if (!optionText) {
          let checkboxContainer = checkbox.closest(".js-checkbox-container");
          if (checkboxContainer) {
            let controlLabel = checkboxContainer.querySelector("label.js-control-label");
            controlLabel && controlLabel.textContent && (optionText = controlLabel.textContent.trim())
          }
        }
        return optionText ? [{ checkbox: checkbox, optionTextLower: optionText.toLowerCase() }] : []
      }),
    exactMatches = checkboxOptions.filter(({ optionTextLower: optionTextLower }) => optionTextLower === answerLower),
    matches = exactMatches.length > 0
      ? exactMatches
      : checkboxOptions.filter(({ optionTextLower: optionTextLower }) => optionTextLower.includes(answerLower) || answerLower.includes(optionTextLower));
  if (1 !== matches.length) return false;
  let previousCheckedStates = checkboxOptions.map(({ checkbox: checkbox }) => !!checkbox.checked),
    [{ checkbox: targetCheckbox }] = matches;
  for (let{ checkbox: otherCheckbox }of checkboxOptions)
    otherCheckbox !== targetCheckbox && otherCheckbox.checked && (otherCheckbox.click(), await (0, _delay.delay)(100));
  targetCheckbox.checked || (targetCheckbox.click(), await (0, _delay.delay)(100));
  let isSelectionCorrect = targetCheckbox.checked
    && checkboxOptions.every(({ checkbox: checkbox }) => checkbox === targetCheckbox || !checkbox.checked);
  if (!isSelectionCorrect) {
    for (let[index, { checkbox: restoredCheckbox }]of checkboxOptions.entries())
      restoredCheckbox.checked !== previousCheckedStates[index]
        && (restoredCheckbox.click(), await (0, _delay.delay)(100));
    return false
  }
  return filledElements.set(questionContainer, { value: answerText, timestamp: Date.now() }),
    true
}
async function fillSelectField(rule, value) {
  let input = rule.$input,
    label = (input.closest(".js-form-group")?.querySelector("label")?.textContent?.trim() || rule.label || "") ?? "",
    checkboxQuestion = null;
  if (input instanceof HTMLElement
    && (checkboxQuestion = input.classList.contains("js-checkbox-question")
      && "checkbox" === input.getAttribute("data-candidate-question-type")
      ? input
      : input.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]')),
    checkboxQuestion)
    return fillCheckboxQuestion(checkboxQuestion, rule, value);
  if (Array.isArray(value) && new Set(value.map(item => String(item ?? "").trim().toLowerCase())).size > 1)
    return false;
  let select = input;
  if (!select) return false;
  let fieldInfo = {
      id: select.id,
      name: select.name,
      label: label,
      value: value,
      currentSelectedIndex: select.selectedIndex,
      currentValue: select.value
    },
    targetValue = getFirstAnswerText(value),
    isStateField = isStateProvinceField(select, label, rule.label);
  if (isStateField
    && logStateDebug("fill:start", {
      label: label || rule.label || "",
      target: targetValue,
      ...getStateDebugSnapshot(select)
    }),
    isStateField) {
    if ("INPUT" === select.tagName) {
      let textInput = select;
      return await fillInputTextField(textInput, targetValue), true
    }
    let internationalRegion = document.getElementById("region_international");
    if (internationalRegion && isElementVisible(internationalRegion)) {
      let internationalInput = internationalRegion.querySelector('input[type="text"], input[autocomplete="address-level1"]');
      if (internationalInput) return await fillInputTextField(internationalInput, targetValue),
        true
    }
    let formGroup = select.closest(".js-form-group");
    if (formGroup) {
      let regionInput = formGroup.querySelector('input[type="text"][autocomplete="address-level1"], input[type="text"][id*="region"], input[type="text"][name*="region"]'),
        isRegionInputVisible = !!regionInput && isElementVisible(regionInput);
      if (regionInput && regionInput !== select && isRegionInputVisible)
        return logStateDebug(
          "fill:use-international-input",
          { reason: "visible-form-group-input", ...getStateDebugSnapshot(select) }
        ),
          await fillInputTextField(regionInput, targetValue),
          true;
      regionInput
        && !isRegionInputVisible
        && logStateDebug("fill:skip-hidden-international-input", {
          reason: "no-visible-layout",
          inputId: regionInput.id,
          inputValue: regionInput.value,
          inputDisplay: window.getComputedStyle(regionInput).display,
          inputLayoutRectCount: "function" == typeof regionInput.getClientRects ? regionInput.getClientRects().length : null,
          ...getStateDebugSnapshot(select)
        })
    }
  }
  if ("SELECT" !== select.tagName && !isStateField) return false;
  let filledRecord = filledElements.get(select);
  if (filledRecord && filledRecord.value === targetValue && select.value === targetValue || select.value === targetValue) return true;
  let isCustomQuestion = null !== select.closest(".js-section-questions"),
    computedDisplay = window.getComputedStyle(select).display,
    hasLayoutBox = "function" != typeof select.getClientRects || select.getClientRects().length > 0,
    isHidden = "none" === computedDisplay || !hasLayoutBox;
  if (isStateField
    && logStateDebug("fill:layout-check", {
      isHidden: isHidden,
      computedDisplay: computedDisplay,
      hasLayoutBox: hasLayoutBox,
      ...getStateDebugSnapshot(select)
    }),
    isHidden) {
    let becameVisible = await waitForElementVisible(select, { maxWait: 20, pollMs: 100, checkLayout: true });
    if (!becameVisible)
      return console.warn("[JobScore][State] control did not become laid out", {
        id: select.id,
        label: label,
        target: targetValue,
        display: computedDisplay,
        hasLayoutBox: hasLayoutBox
      }),
        logStateDebug("fill:layout-timeout", {
          label: label || rule.label || "",
          target: targetValue,
          ...getStateDebugSnapshot(select)
        }),
        false
  }
  if ("SELECT" === select.tagName) {
    let rawValue = Array.isArray(value) ? value[0] : value,
      selectName = select.name?.toLowerCase() || "",
      labelLower = fieldInfo.label.toLowerCase();
    if (null == rawValue || "" === String(rawValue).trim()) {
      let isDateRangeField = selectName.includes("start")
        || selectName.includes("end")
        || selectName.includes("year")
        || labelLower.includes("start")
        || labelLower.includes("end")
        || labelLower.includes("year");
      if (isDateRangeField) return true;
      rawValue = ""
    }
    let optionTarget = String(rawValue).trim(),
      isDateSelect = (0, _answers.isDateSelectField)(select, selectName, labelLower),
      isDegreeField = selectName.includes("degree_id") || selectName.includes("degree") && !selectName.includes("major");
    if (isDegreeField && (optionTarget = (0, _answers.resolveDegreeValue)(optionTarget)),
      isDateSelect) {
      let dateValueLower = optionTarget.toLowerCase();
      if ("present" === dateValueLower
        || "current" === dateValueLower
        || "now" === dateValueLower
        || dateValueLower.includes("present")) optionTarget = "to_present";
      else {
        let yearMatch = optionTarget.match(/\b(\d{4})\b/);
        if (yearMatch) {
          let year = yearMatch[1];
          optionTarget = year
        }
      }
    }
    let stateCandidates = isStateField ? (0, _answers.getStateProvinceCandidates)(optionTarget) : null;
    for (let i = 0; i < select.options.length; i++) {
      let option = select.options[i],
        optionText = (option.textContent?.trim() || option.value).toLowerCase(),
        optionValue = option.value.toLowerCase(),
        optionTargetLower = optionTarget.toLowerCase();
      if (optionValue
        && "" !== optionValue
        && "- select -" !== optionText
        && "select" !== optionText
        && "-select-" !== optionText
        && "select..." !== optionText
        && (optionText === optionTargetLower || optionValue === optionTargetLower || option.value === optionTarget)) {
        isStateField
          && logStateDebug("fill:option-match", {
            matchType: "exact",
            optionIndex: i,
            optionText: option.textContent?.trim() || "",
            optionValue: option.value,
            ...getStateDebugSnapshot(select)
          }),
          select.selectedIndex = i,
          select.dispatchEvent(new Event("change", { bubbles: true })),
          select.dispatchEvent(new Event("input", { bubbles: true }));
        let settleDelay = isCustomQuestion ? 500 : 100;
        if (await (0, _delay.delay)(settleDelay),
          isStateField && logStateDebug("fill:after-events", getStateDebugSnapshot(select)),
          isStateField) {
          let isCommitted = await commitStateSelection(select, option.value);
          if (logStateDebug("fill:state-commit", {
            committed: isCommitted,
            selectedValue: option.value,
            ...getStateDebugSnapshot(select)
          }),
            !isCommitted) return false
        }
        if (select.value !== option.value || select.selectedIndex !== i) return filledElements.delete(select), false;
        return filledElements.set(select, { value: select.value, timestamp: Date.now() }),
          true
      }
    }
    if (stateCandidates && stateCandidates.length > 0) {
      let normalizedCandidates = stateCandidates.map(candidate => candidate.toLowerCase().trim());
      for (let j = 0; j < select.options.length; j++) {
        let candidateOption = select.options[j],
          candidateOptionText = (candidateOption.textContent?.trim() || candidateOption.value).toLowerCase(),
          candidateOptionValue = candidateOption.value.toLowerCase();
        if (!candidateOptionValue
          || "" === candidateOptionValue
          || "- select -" === candidateOptionText
          || "select" === candidateOptionText
          || "-select-" === candidateOptionText
          || "select..." === candidateOptionText) continue;
        let isExactMatch = normalizedCandidates.some(candidate => candidateOptionText === candidate
            || candidateOptionValue === candidate
            || (candidateOption.value || "").toLowerCase() === candidate),
          isPartialMatch = normalizedCandidates.some(candidate => candidateOptionText.includes(candidate)
            || candidate.includes(candidateOptionText)
            || candidateOptionValue.includes(candidate)
            || candidate.includes(candidateOptionValue));
        if (isExactMatch || isPartialMatch) {
          logStateDebug("fill:option-match", {
            matchType: isExactMatch ? "candidate-exact" : "candidate-partial",
            optionIndex: j,
            optionText: candidateOption.textContent?.trim() || "",
            optionValue: candidateOption.value,
            candidates: stateCandidates,
            ...getStateDebugSnapshot(select)
          }),
            select.selectedIndex = j,
            select.dispatchEvent(new Event("change", { bubbles: true })),
            select.dispatchEvent(new Event("input", { bubbles: true }));
          let commitDelay = isCustomQuestion ? 500 : 100;
          if (await (0, _delay.delay)(commitDelay),
            logStateDebug("fill:after-events", getStateDebugSnapshot(select)),
            !await commitStateSelection(select, candidateOption.value))
            return logStateDebug("fill:state-commit", {
              committed: false,
              selectedValue: candidateOption.value,
              ...getStateDebugSnapshot(select)
            }),
              false;
          return logStateDebug("fill:state-commit", {
            committed: true,
            selectedValue: candidateOption.value,
            ...getStateDebugSnapshot(select)
          }),
            filledElements.set(select, { value: select.value, timestamp: Date.now() }),
            true
        }
      }
    }
  }
  return isStateField
    && logStateDebug("fill:no-match", {
      label: label || rule.label || "",
      target: targetValue,
      ...getStateDebugSnapshot(select)
    }),
    false
}
async function commitStateSelection(select, selectedValue) {
  if (!isStateProvinceField(select)) return true;
  logStateDebug(
    "state:commit-start",
    { selectedValue: selectedValue, ...getStateDebugSnapshot(select) }
  );
  let getHiddenInput = () => {
      let formGroup = select.closest(".js-form-group");
      return formGroup?.querySelector('input[type="hidden"][name*="home_state"], input[type="hidden"][id*="home_state"]')
    },
    syncHiddenInput = () => {
      let hiddenInput = getHiddenInput();
      hiddenInput
        && (hiddenInput.value = selectedValue,
          hiddenInput.dispatchEvent(new Event("change", { bubbles: true })),
          hiddenInput.dispatchEvent(new Event("input", { bubbles: true })),
          logStateDebug(
            "state:hidden-sync",
            { selectedValue: selectedValue, ...getStateDebugSnapshot(select) }
          ))
    },
    isCommitted = () => {
      let hiddenInput = getHiddenInput();
      return select.value === selectedValue && (!hiddenInput || hiddenInput.value === selectedValue)
    };
  syncHiddenInput(),
    await (0, _delay.delay)(300),
    logStateDebug(
      "state:after-initial-wait",
      { committed: isCommitted(), ...getStateDebugSnapshot(select) }
    );
  let retryCount = 0, maxRetries = 3;
  for (; retryCount < maxRetries && !isCommitted();) {
    logStateDebug("state:retry", {
      retryCount: retryCount,
      selectedValue: selectedValue,
      ...getStateDebugSnapshot(select)
    });
    let optionIndex = Array.from(select.options).findIndex(option => option.value === selectedValue);
    optionIndex >= 0
      && (select.selectedIndex = optionIndex,
        select.value = selectedValue,
        syncHiddenInput(),
        select.dispatchEvent(new Event("change", { bubbles: true })),
        select.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(300)),
      retryCount++
  }
  let committed = isCommitted();
  return logStateDebug("state:commit-end", {
    committed: committed,
    retryCount: retryCount,
    selectedValue: selectedValue,
    ...getStateDebugSnapshot(select)
  }),
    committed
}
async function fillCheckboxField(rule, value) {
  let checkbox = rule.$input,
    normalizedValues = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim().toLowerCase());
  if (!normalizedValues.length
    || normalizedValues.some(normalizedValue => !["yes", "true", "no", "false"].includes(normalizedValue))) return false;
  let checkedStates = normalizedValues.map(normalizedValue => "yes" === normalizedValue || "true" === normalizedValue);
  if (checkedStates.some(checkedState => checkedState !== checkedStates[0])) return false;
  let shouldCheck = checkedStates[0],
    isEditable = () => checkbox?.isConnected && !checkbox.matches(":disabled") && !checkbox.closest('[aria-disabled="true"]');
  return !!isEditable()
    && (checkbox.checked !== shouldCheck && (checkbox.click(), await (0, _delay.delay)(100)),
      isEditable()
        && checkbox.checked === shouldCheck
        && checkbox.checkValidity()
        && "true" !== checkbox.getAttribute("aria-invalid"))
}
function getRadioLabelText(radio) {
  return radio.labels?.[0]?.textContent?.trim()
    || radio.closest("label")?.textContent?.trim()
    || (radio.nextElementSibling?.tagName === "LABEL" ? radio.nextElementSibling.textContent?.trim() : "")
    || ""
}
async function fillRadioGroupFiled(rule, value) {
  let radios = Array.from(rule.$radioParent?.querySelectorAll('input[type="radio"]') || []);
  return fillRadioField({ ...rule, $input: radios }, value)
}
async function fillRadioField(rule, value) {
  let answerText = getFirstAnswerText(value);
  if (!answerText) return false;
  let radios = rule.$input;
  if (!Array.isArray(radios) || !radios.length) return false;
  let matchedRadio = (0, _choiceMatch.findExactChoice)(radios, answerText, getRadioLabelText, radio => radio.value);
  return !(!matchedRadio?.isConnected || matchedRadio.matches(":disabled"))
    && (matchedRadio.checked || (matchedRadio.click(), await (0, _delay.delay)(100)),
      matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked)
}
function getResumeFileInput() {
  return document.getElementById("resume_document")
}
function isResumeOnlyPage() {
  let hasResumeInput = null !== getResumeFileInput()
      || null !== document.querySelector('input[type="file"][data-context="resume-document-input"]'),
    hasOtherSections = null !== document.querySelector(".js-area-container.contact")
      || null !== document.querySelector(".js-section-cover-letter")
      || null !== document.querySelector(".js-area-container.experience")
      || null !== document.querySelector(".js-area-container.education")
      || null !== document.querySelector(".js-section-questions");
  return hasResumeInput && !hasOtherSections
}
function getResumeOnlyPageRequiredFields(requiredFields) {
  return requiredFields?.length ? requiredFields : [{ label: "Resume/CV", required: true, type: "file" }]
}
function restoreResumeProgressAfterRulesUpdate(params) {
  let{
    resumeStatusBefore: resumeStatusBefore,
    wasResumeFilled: wasResumeFilled,
    updateFieldRequiredStatus: updateFieldRequiredStatus,
    updateFilledProgress: updateFilledProgress
  } = params;
  (wasResumeFilled || resumeStatusBefore)
    && (updateFieldRequiredStatus({ label: "Resume/CV", required: resumeStatusBefore?.required ?? true }),
      wasResumeFilled && updateFilledProgress("Resume/CV"))
}
async function executeResumeUpload(params) {
  let{
    resumeInfo: resumeInfo,
    updateFieldRequiredStatus: updateFieldRequiredStatus,
    updateFilledProgress: updateFilledProgress,
    updateMissedProgress: updateMissedProgress,
    disableUploadResume: disableUploadResume
  } = params;
  disableUploadResume
    ? (await removeResume(), updateMissedProgress("Resume/CV"))
    : (await removeResume(),
      await uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress))
}
function getResumeSection() {
  let resumeSections = document.querySelectorAll(".js-section-resume");
  if (1 === resumeSections.length) return resumeSections[0];
  let loadResumeForm = document.querySelector("form#loadResume");
  return loadResumeForm?.querySelector('#resume_document, input[data-context="resume-document-input"]')
    ? loadResumeForm
    : null
}
function hasAttachedResumeIn(resumeSection) {
  return !!resumeSection
    && (!!resumeSection.querySelector("input#resume_id")?.value.trim()
      || Array.from(resumeSection.querySelectorAll("a[href]"))
        .some(link => "https://careers.jobscore.com" === link.origin
          && /^\/apply_flow\/resumes\/[^/]+\/download\/?$/.test(link.pathname)))
}
function hasJobScoreAttachedResume() {
  return hasAttachedResumeIn(getResumeSection())
}
function syncResumeFilledProgress(updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = getResumeFileInput(),
    hasSelectedFile = resumeInput?.files != null && resumeInput.files.length > 0,
    resumeSection = getResumeSection(),
    hasFileName = Array.from(resumeSection?.querySelectorAll('.fileupload-filename, .file-name, [class*="file-name"], [class*="filename"]')
        ?? [])
      .some(fileNameElement => !!fileNameElement.textContent?.trim());
  (hasSelectedFile || hasFileName || hasAttachedResumeIn(resumeSection))
    && (updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      updateFilledProgress("Resume/CV"))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let documentRadio = document.querySelector('input.resume_radio_button[value="document"], input#doc_radio_button[value="document"]');
  documentRadio && !documentRadio.checked && (documentRadio.click(), await (0, _delay.delay)(100));
  let fileInput = getResumeFileInput();
  if (fileInput || (fileInput = document.querySelector('input[type="file"][data-context="resume-document-input"]')),
    fileInput || (fileInput = document.querySelector('input[type="file"][accept*=".pdf"]')),
    !fileInput)
    return;
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  await (0, _dom.uploadFiles)(
    fileInput,
    resumeDataTransfer,
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  );
  let isUploaded = false,
    uploadTimeoutMs = 1e4,
    startTime = Date.now();
  for (; !isUploaded && Date.now() - startTime < uploadTimeoutMs;) {
    let fileNameElement = document.querySelector('.fileupload-filename, .file-name, [class*="file-name"], [class*="filename"]');
    if (fileNameElement && fileNameElement.textContent && fileNameElement.textContent.trim()) {
      isUploaded = true;
      break
    }
    let currentResumeInput = getResumeFileInput();
    if (!currentResumeInput || "none" === window.getComputedStyle(currentResumeInput).display) {
      let uploadedIndicator = document.querySelector('[class*="uploaded"], [class*="file-uploaded"], [class*="resume-uploaded"]');
      if (uploadedIndicator) {
        isUploaded = true;
        break
      }
    }
    let progressBar = document.querySelector('[class*="progress"], [class*="upload-progress"], .progress-bar');
    if (!progressBar || "none" === window.getComputedStyle(progressBar).display) {
      await (0, _delay.delay)(500), isUploaded = true;
      break
    }
    await (0, _delay.delay)(200)
  }
  isUploaded
    ? (updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      updateFilledProgress("Resume/CV"),
      await (0, _delay.delay)(200))
    : (updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      updateFilledProgress("Resume/CV"))
}
async function removeResume() {
  let resumeSection = getResumeSection();
  if (!resumeSection) return;
  let deleteButtons = Array.from(resumeSection.querySelectorAll('button[aria-label="Delete"], button[class*="delete"]'))
    .filter(button => button.isConnected && !button.matches(":disabled"));
  if (1 !== deleteButtons.length) return;
  let isVisible = element => {
      let style = window.getComputedStyle(element);
      return element.getClientRects().length > 0
        && "none" !== style.display
        && "hidden" !== style.visibility
        && "collapse" !== style.visibility
    },
    visibleButtonsBefore = new Set(Array.from(resumeSection.querySelectorAll("button")).filter(isVisible));
  if (deleteButtons[0].click(),
    await (0, _delay.delay)(500),
    !resumeSection.isConnected) return;
  let confirmButtons = Array.from(resumeSection.querySelectorAll("button"))
    .filter(button => button.isConnected
      && !visibleButtonsBefore.has(button)
      && !button.matches(":disabled")
      && isVisible(button)
      && (button.classList.contains("confirm") || button.textContent?.trim() === "Confirm"));
  1 === confirmButtons.length && (confirmButtons[0].click(), await (0, _delay.delay)(500))
}
async function fillCoverLetterField(coverLetter) {
  let coverLetterText = String(coverLetter ?? "").trim();
  if (!coverLetterText) return false;
  let textarea = document.querySelector('textarea[name="cover_letter"], textarea#cover_letter'),
    editorElement = document.querySelector('.js-section-cover-letter .fr-element.fr-view[contenteditable="true"]');
  if (!textarea && !editorElement) return false;
  let escapeHtml = text => text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(
        /"/g,
        "&quot;"
      )
      .replace(
        /'/g,
        "&#39;"
      ),
    htmlTagPattern = /<\/?[a-z][\s\S]*>/i,
    coverLetterHtml = htmlTagPattern.test(coverLetterText)
      ? coverLetterText
      : escapeHtml(coverLetterText)
        .split(/\n{2,}/)
        .map(paragraph => `<p>${paragraph.replace(/\n/g, "<br>")}</p>`)
        .join(""),
    normalizeWhitespace = text => text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim(),
    templateElement = document.createElement("template"),
    htmlToPlainText = html => (templateElement.innerHTML = html,
      normalizeWhitespace(templateElement.content.textContent || "")),
    expectedPlainText = htmlToPlainText(coverLetterHtml),
    isEditable = () => (!textarea
        || textarea.isConnected
          && !textarea.matches(":disabled")
          && !textarea.readOnly
          && !textarea.closest('[aria-disabled="true"]'))
      && (!editorElement
        || editorElement.isConnected
          && "true" === editorElement.getAttribute("contenteditable")
          && !editorElement.closest('[aria-disabled="true"]'));
  if (!isEditable()) return false;
  let isExpectedTextareaValue = textareaValue => textareaValue === coverLetterText
      || !!editorElement
        && !!expectedPlainText
        && htmlTagPattern.test(textareaValue)
        && htmlToPlainText(textareaValue) === expectedPlainText,
    isFilledCorrectly = () => isEditable()
      && (!textarea
        || isExpectedTextareaValue(textarea.value)
          && textarea.checkValidity()
          && "true" !== textarea.getAttribute("aria-invalid"))
      && (!editorElement
        || !!expectedPlainText
          && normalizeWhitespace(editorElement.textContent || "") === expectedPlainText
          && "true" !== editorElement.getAttribute("aria-invalid")),
    fillTextarea = () => {
      textarea
        && isEditable()
        && (textarea.value = coverLetterText,
          textarea.dispatchEvent(new Event("input", { bubbles: true })),
          textarea.dispatchEvent(new Event("change", { bubbles: true })),
          textarea.dispatchEvent(new Event("blur", { bubbles: true })))
    },
    dispatchEditorEvents = () => {
      if (editorElement && isEditable() && (editorElement.focus(), isEditable())) {
        try {
          editorElement.dispatchEvent(new InputEvent("beforeinput", {
            bubbles: true,
            cancelable: true,
            inputType: "insertText",
            data: coverLetterText
          }))
        } catch (error) {}
        editorElement.dispatchEvent(new Event("input", { bubbles: true })),
          editorElement.dispatchEvent(new Event("change", { bubbles: true })),
          editorElement.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
          editorElement.dispatchEvent(new Event("blur", { bubbles: true }))
      }
    };
  if (!editorElement) return fillTextarea(),
    await (0, _delay.delay)(200),
    isFilledCorrectly();
  if (editorElement) {
    if (editorElement.focus(), !isEditable()) return false;
    if (editorElement.innerHTML = coverLetterHtml,
      fillTextarea(),
      dispatchEditorEvents(),
      await (0, _delay.delay)(200),
      isFilledCorrectly()) return true
  }
  let jquery = window.$ || window.jQuery;
  if (jquery && "function" == typeof jquery.fn.froalaEditor) {
    let editorTargets = [textarea, editorElement].filter(Boolean);
    for (let target of editorTargets) {
      if (!isEditable()) break;
      try {
        if (jquery(target).froalaEditor("html.set", coverLetterHtml),
          fillTextarea(),
          dispatchEditorEvents(),
          await (0, _delay.delay)(200),
          isFilledCorrectly()) return true
      } catch (setHtmlError) {}
      try {
        let froalaEditor = jquery(target).data("froala.editor");
        if (froalaEditor
          && froalaEditor.html
          && "function" == typeof froalaEditor.html.set
          && (froalaEditor.html.set(coverLetterHtml),
            fillTextarea(),
            dispatchEditorEvents(),
            await (0, _delay.delay)(200),
            isFilledCorrectly()))
          return true
      } catch (editorApiError) {}
    }
  }
  return false
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
function normalizeEducationRecords(records) {
  return records && Array.isArray(records)
    ? records.map(record => {
      let isCurrent = true === record.isCurrent || "true" === String(record.isCurrent).toLowerCase();
      return isCurrent && undefined !== record.End && null !== record.End && "" !== String(record.End).trim()
        ? { ...record, End: "present" }
        : record
    })
    : []
}
function orderWorkExperienceByDom(employmentRules, workExperience, normalizeRecords) {
  let normalizedRecords = normalizeRecords(workExperience);
  if (!Array.isArray(employmentRules) || 0 === employmentRules.length) return normalizedRecords;
  if (!Array.isArray(normalizedRecords) || 0 === normalizedRecords.length) return [];
  let recordsByEmployer = new Map;
  for (let record of normalizedRecords) {
    let employer = (0, _normalizers.getEmployerFromRecord)(record);
    recordsByEmployer.has(employer) || recordsByEmployer.set(employer, []),
      recordsByEmployer.get(employer).push(record)
  }
  let getRemainingGroups = () => Array.from(recordsByEmployer.entries()).filter(([, groupRecords]) => groupRecords.length > 0),
    orderedRecords = [];
  for (let employmentRule of employmentRules) {
    let matchedRecord;
    let titleRule = employmentRule?.children?.find(child => {
        let childInput = child?.$input;
        return childInput && "title" === childInput.name
      }),
      titleInput = titleRule?.$input,
      employerWrapper = titleInput?.closest(".employer_wrapper"),
      employerInput = employerWrapper?.querySelector('input[name="employer"]'),
      employerName = String(employerInput?.value ?? "").trim();
    if (employerName && recordsByEmployer.has(employerName) && recordsByEmployer.get(employerName).length) matchedRecord = recordsByEmployer.get(employerName).shift();
    else {
      let remainingGroups = getRemainingGroups();
      remainingGroups.length && (matchedRecord = remainingGroups[0][1].shift())
    }
    matchedRecord && orderedRecords.push(matchedRecord)
  }
  let leftoverRecords = getRemainingGroups().flatMap(([, groupRecords]) => groupRecords);
  return orderedRecords.length < employmentRules.length
    && leftoverRecords.length
    && orderedRecords.push(...leftoverRecords.slice(0, employmentRules.length - orderedRecords.length)),
    orderedRecords.slice(0, employmentRules.length)
}
async function clickElementAndWait(selector, options) {
  let{
      waitForSelector: waitForSelector,
      timeoutMs: timeoutMs = 3e3,
      pollMs: pollMs = 100,
      postClickDelayMs: postClickDelayMs = 0
    } = options || {},
    element = document.querySelector(selector);
  if (!element) return false;
  try {
    element.focus?.()
  } catch {}
  let mouseEventInit = { bubbles: true, cancelable: true, view: window, button: 0 };
  try {
    element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("click", mouseEventInit))
  } catch {}
  try {
    element.click()
  } catch {}
  if (postClickDelayMs > 0 && await (0, _delay.delay)(postClickDelayMs),
    !waitForSelector) return true;
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    if (document.querySelector(waitForSelector)) return true;
    await (0, _delay.delay)(pollMs)
  }
  return !!document.querySelector(waitForSelector)
}
async function clickSeeButton(selector) {
  await clickElementAndWait(selector, { waitForSelector: selector, postClickDelayMs: 500 })
}
async function addEmploymentFormElements(workExperiences) {
  if (!workExperiences || 0 === workExperiences.length) return;
  let recordsByEmployer = new Map;
  for (let record of workExperiences) {
    let employer = (0, _normalizers.getEmployerFromRecord)(record);
    recordsByEmployer.has(employer) || recordsByEmployer.set(employer, []),
      recordsByEmployer.get(employer).push(record)
  }
  let employerCount = recordsByEmployer.size,
    existingEmployerCount = document.querySelectorAll(".employer_wrapper").length;
  if (existingEmployerCount >= employerCount) ;
  else if (employerCount > 1) {
    let addEmployerButton = findFirstBySelectors([
      "#add_employer", "a#add_employer", '[id="add_employer"]', 'a.js-btn[href="#"]',
      'a:contains("Add Employer")'
    ]);
    addEmployerButton && await clickAddButtonUntilCount(addEmployerButton, ".employer_wrapper", employerCount)
  }
  await (0, _delay.delay)(500);
  let employerWrappers = Array.from(document.querySelectorAll(".employer_wrapper")),
    employerIndex = 0;
  for (let[_employer, employerRecords]of recordsByEmployer.entries()) {
    let titles = new Set;
    for (let employerRecord of employerRecords) {
      let title = employerRecord.Title
        || employerRecord.title
        || employerRecord.JobTitle
        || employerRecord.jobTitle
        || employerRecord.Position
        || employerRecord.position
        || "";
      title && titles.add(title)
    }
    let titleCount = titles.size;
    if (titleCount > 1) {
      if (employerIndex >= employerWrappers.length) {
        employerIndex++;
        continue
      }
      let employerWrapper = employerWrappers[employerIndex],
        addTitleButton = employerWrapper.querySelector("a.js-add-title");
      addTitleButton
        && await clickAddButtonUntilCount(
          addTitleButton,
          'input[name="title"]',
          titleCount,
          { root: employerWrapper, delayAfterClick: 300 }
        )
    }
    employerIndex++
  }
  await (0, _delay.delay)(500)
}
async function addEducationFormElements(educations) {
  if (!educations || 0 === educations.length) return;
  let educationCount = educations.length,
    existingRowCount = document.querySelectorAll('[data-context="education-row"]').length;
  if (existingRowCount >= educationCount) ;
  else if (educationCount > 1) {
    let addEducationButton = document.getElementById("add_edu_button");
    addEducationButton
      && await clickAddButtonUntilCount(
        addEducationButton,
        '[data-context="education-row"]',
        educationCount
      )
  }
  await (0, _delay.delay)(500)
}
function cleanRules(rules) {
  let cleanedRules = [], hasEmployment = false, hasEducation = false;
  for (let rule of rules)
    rule.type === _enums.FIELD_TYPE.EMPLOYMENT
      ? hasEmployment || (cleanedRules.push(rule), hasEmployment = true)
      : rule.type === _enums.FIELD_TYPE.EDUCATION
        ? hasEducation || (cleanedRules.push(rule), hasEducation = true)
        : cleanedRules.push(rule);
  return cleanedRules
}
