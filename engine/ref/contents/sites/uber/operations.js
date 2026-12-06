var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "reinitializeEducationAndEmployment",
    () => reinitializeEducationAndEmployment
  ),
  parcelHelpers.export(
    exports,
    "reapplyFirstLastNameFromRecord",
    () => reapplyFirstLastNameFromRecord
  ),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addExperienceSection", () => addExperienceSection),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "isLinkField", () => isLinkField),
  parcelHelpers.export(exports, "isDescriptionField", () => isDescriptionField),
  parcelHelpers.export(exports, "isZipCodeField", () => isZipCodeField),
  parcelHelpers.export(
    exports,
    "createLinksFieldOperationHandler",
    () => createLinksFieldOperationHandler
  ),
  parcelHelpers.export(
    exports,
    "createZipCodeFieldOperationHandler",
    () => createZipCodeFieldOperationHandler
  ),
  parcelHelpers.export(
    exports,
    "createDescriptionFieldOperationHandler",
    () => createDescriptionFieldOperationHandler
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(
    exports,
    "fillConditionalZipCodeField",
    () => fillConditionalZipCodeField
  ),
  parcelHelpers.export(
    exports,
    "fillConditionalAccommodationsQuestion",
    () => fillConditionalAccommodationsQuestion
  ),
  parcelHelpers.export(
    exports,
    "validateRequiredRadioGroups",
    () => validateRequiredRadioGroups
  ),
  parcelHelpers.export(
    exports,
    "checkConditionalZipCodeRequirement",
    () => checkConditionalZipCodeRequirement
  ),
  parcelHelpers.export(
    exports,
    "checkConditionalAccommodationsRequirement",
    () => checkConditionalAccommodationsRequirement
  ),
  parcelHelpers.export(exports, "scrollToField", () => scrollToField),
  parcelHelpers.export(
    exports,
    "fillEducationAndEmploymentSections",
    () => fillEducationAndEmploymentSections
  );
var _choiceMatch = require("../../methods/choice-match"),
  _sectionResults = require("~contents/methods/section-results"),
  _cancellation = require("~contents/methods/cancellation"),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules"),
  _answer2 = require("./answer");
let EXPANDABLE_SECTION_KEYWORDS = ["education", "experience", "employment", "work", "add", "edit"],
  MONTH_NAME_TO_NUMBER = {
    jan: "01",
    january: "01",
    feb: "02",
    february: "02",
    mar: "03",
    march: "03",
    apr: "04",
    april: "04",
    may: "05",
    jun: "06",
    june: "06",
    jul: "07",
    july: "07",
    aug: "08",
    august: "08",
    sep: "09",
    sept: "09",
    september: "09",
    oct: "10",
    october: "10",
    nov: "11",
    november: "11",
    dec: "12",
    december: "12"
  };
function findStartMonthInput(form, sectionName, sectionIndex, startYearInput) {
  if (!startYearInput) return null;
  let container = startYearInput.closest('[data-baseweb="flex-grid-item"]')
      || startYearInput.closest('[data-baseweb="block"]')
      || startYearInput.parentElement,
    startMonthInput = container?.querySelector('input[role="combobox"][id*="start-date-month"]');
  if (startMonthInput
    || (startMonthInput = form.querySelector(`input[role="combobox"][name="${sectionName}.${sectionIndex}.startDate.month"]`)),
    !startMonthInput) {
    let candidates = Array.from(form.querySelectorAll('input[role="combobox"][id*="start-date-month"]'));
    if (candidates.length > 0) {
      let anchorRect = startYearInput.getBoundingClientRect(),
        closestInput = null,
        closestDistance = 1 / 0;
      for (let candidate of candidates) {
        let candidateRect = candidate.getBoundingClientRect(),
          distance = Math.abs(candidateRect.top - anchorRect.top) + Math.abs(candidateRect.left - anchorRect.left);
        distance < closestDistance && (closestDistance = distance, closestInput = candidate)
      }
      startMonthInput = closestInput
    }
  }
  return startMonthInput
}
async function waitForListbox(combobox) {
  let isVisible = element => {
      if (!element.isConnected) return false;
      let computedStyle = window.getComputedStyle(element);
      if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
      let rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0
    },
    getRectDistance = (fromRect, toRect) => {
      let deltaX = fromRect.left - toRect.left,
        deltaY = fromRect.top - toRect.top;
      return Math.hypot(deltaX, deltaY)
    },
    findListbox = () => {
      let listboxId = combobox.getAttribute("aria-controls");
      if (listboxId) {
        let controlledListbox = document.getElementById(listboxId);
        if (controlledListbox && "listbox" === controlledListbox.getAttribute("role")) {
          let options = controlledListbox.querySelectorAll('[role="option"]');
          if (options.length > 0 && isVisible(controlledListbox)) return controlledListbox
        }
      }
      let listboxes = Array.from(document.querySelectorAll('[role="listbox"]')),
        visibleListboxes = listboxes.filter(candidate => !!isVisible(candidate) && candidate.querySelectorAll('[role="option"]').length > 0);
      if (visibleListboxes.length > 0) {
        let comboboxRect = combobox.getBoundingClientRect(),
          bestMatch = null;
        for (let listbox of visibleListboxes) {
          let distance = getRectDistance(listbox.getBoundingClientRect(), comboboxRect);
          (!bestMatch || distance < bestMatch.score) && (bestMatch = { element: listbox, score: distance })
        }
        if (bestMatch) return bestMatch.element
      }
      return null
    };
  return await (0, _getTargetOrTimeoutDefault.default)(findListbox, () => false, 25)
}
async function preFillForm() {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) {
    await (0, _delay.delay)(200);
    return
  }
  let expandSection = toggle => {
      let ariaExpanded = toggle.getAttribute("aria-expanded");
      if ("false" === ariaExpanded) {
        try {
          toggle.scrollIntoView({ block: "center", inline: "nearest" })
        } catch {}
        return toggle.click(), true
      }
      return false
    },
    collapsedToggles = Array.from(mainForm.querySelectorAll('[aria-expanded="false"]'));
  for (let toggle of collapsedToggles) {
    let toggleText = (toggle.textContent || "").toLowerCase();
    EXPANDABLE_SECTION_KEYWORDS.some(keyword => toggleText.includes(keyword))
      && expandSection(toggle)
      && await (0, _delay.delay)(80)
  }
  try {
    mainForm.scrollIntoView({ block: "start", inline: "nearest" })
  } catch {}
  await (0, _delay.delay)(120);
  let scrollingElement = document.scrollingElement || document.documentElement,
    maxScrollTop = scrollingElement.scrollHeight - scrollingElement.clientHeight,
    scrollSteps = 6;
  for (let downStep = 0; downStep <= scrollSteps; downStep++)
    scrollingElement.scrollTop = Math.floor(maxScrollTop * downStep / scrollSteps),
      await (0, _delay.delay)(180);
  for (let upStep = scrollSteps; upStep >= 0; upStep--)
    scrollingElement.scrollTop = Math.floor(maxScrollTop * upStep / scrollSteps),
      await (0, _delay.delay)(120);
  await (0, _delay.delay)(200)
}
async function clickButtonByText(container, buttonText) {
  let lowerText = buttonText.toLowerCase(),
    buttons = Array.from(container.querySelectorAll("button")),
    button = buttons.find(candidate => (candidate.textContent || "").toLowerCase().includes(lowerText));
  if (!button || button.disabled) return null;
  try {
    button.scrollIntoView({ block: "center", inline: "nearest" })
  } catch {}
  return button.click(), button
}
async function addSectionsUntilCount(selector, buttonText, targetCount) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let countSections = () => mainForm.querySelectorAll(selector).length,
    currentCount = countSections(),
    maxAttempts = 20,
    maxPolls = 25;
  for (let attempt = 0; attempt < maxAttempts && currentCount < targetCount; attempt++) {
    let clickedButton = await clickButtonByText(mainForm, buttonText);
    if (!clickedButton) break;
    for (let poll = 0; poll < maxPolls; poll++) {
      await (0, _delay.delay)(120);
      let newCount = countSections();
      if (newCount > currentCount) {
        currentCount = newCount;
        break
      }
    }
  }
}
async function removeSectionEntry(sectionBlock) {
  let buttons = Array.from(sectionBlock.querySelectorAll("button")),
    removeButton = buttons.find(button => {
      let buttonText = (button.textContent || "").toLowerCase(),
        ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
      return buttonText.includes("remove")
        || buttonText.includes("delete")
        || buttonText.includes("trash")
        || ariaLabel.includes("remove")
        || ariaLabel.includes("delete")
    });
  if (!removeButton || removeButton.disabled) return false;
  try {
    removeButton.scrollIntoView({ block: "center", inline: "nearest" })
  } catch {}
  removeButton.click(), await (0, _delay.delay)(200);
  let allButtons = Array.from(document.querySelectorAll("button")),
    confirmButton = allButtons.find(button => {
      let buttonText = (button.textContent || "").toLowerCase().trim();
      return "remove" === buttonText || "delete" === buttonText || "confirm" === buttonText
    });
  return confirmButton && !confirmButton.disabled && (confirmButton.click(), await (0, _delay.delay)(250)),
    true
}
async function removeAllSectionEntries(sectionName) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let anchorSelector = "educations" === sectionName
      ? 'input[name^="educations."][name$=".schoolName"]'
      : 'input[name^="experiences."][name$=".companyName"]',
    getSectionIndices = () => Array
      .from(new Set(Array.from(mainForm.querySelectorAll(anchorSelector))
        .map(input => {
          let inputName = input.name || "",
            indexMatch = inputName.match(RegExp(`^${sectionName}\\.(\\d+)\\.`));
          return indexMatch ? Number(indexMatch[1]) : null
        })))
      .filter(index => Number.isFinite(index))
      .sort((indexA, indexB) => indexB - indexA);
  for (let sectionIndex of getSectionIndices()) {
    let anchorField = "educations" === sectionName ? "schoolName" : "companyName",
      anchorInput = mainForm.querySelector(`input[name="${sectionName}.${sectionIndex}.${anchorField}"]`);
    if (!anchorInput) continue;
    let sectionBlock = anchorInput.closest('[data-baseweb="block"]')
      || anchorInput.closest('[data-baseweb="flex-grid"]')
      || anchorInput.closest("fieldset")
      || anchorInput.parentElement;
    if (!sectionBlock) continue;
    let countBefore = mainForm.querySelectorAll(anchorSelector).length,
      removed = await removeSectionEntry(sectionBlock);
    if (!removed) continue;
    let maxPolls = 25;
    for (let poll = 0; poll < maxPolls; poll++) {
      await (0, _delay.delay)(120);
      let countAfter = mainForm.querySelectorAll(anchorSelector).length;
      if (countAfter < countBefore) break
    }
  }
}
async function reinitializeEducationAndEmployment() {
  await removeAllSectionEntries("educations"),
    await removeAllSectionEntries("experiences")
}
async function reapplyFirstLastNameFromRecord(form, record) {
  if (!form || !record) return;
  let firstNameValue = record["First Name"],
    lastNameValue = record["Last Name"],
    firstName = null == firstNameValue ? "" : String(Array.isArray(firstNameValue) ? firstNameValue[0] : firstNameValue).trim(),
    lastName = null == lastNameValue ? "" : String(Array.isArray(lastNameValue) ? lastNameValue[0] : lastNameValue).trim(),
    firstNameInput = form.querySelector('input[name="firstName"]'),
    lastNameInput = form.querySelector('input[name="lastName"]');
  firstNameInput?.isConnected && firstName && await fillInputTextField(firstNameInput, firstName),
    lastNameInput?.isConnected && lastName && await fillInputTextField(lastNameInput, lastName)
}
async function addEducationSection(educationCount) {
  educationCount
    && !(educationCount <= 0)
    && await addSectionsUntilCount(
      'input[name^="educations."][name$=".schoolName"]',
      "add education",
      educationCount
    )
}
async function addExperienceSection(experienceCount) {
  experienceCount
    && !(experienceCount <= 0)
    && await addSectionsUntilCount(
      'input[name^="experiences."][name$=".companyName"]',
      "add experience",
      experienceCount
    )
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.querySelector('input[type="file"][accept*=".pdf"]')
    || document.querySelector('input[type="file"][accept*=".doc"]')
    || document.querySelector('input[type="file"]');
  fileInput
    && (await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    ),
      await (0, _delay.delay)(400))
}
async function removeResume() {
  let removeButtons = Array.from(document.querySelectorAll("button"))
      .filter(button => {
        let buttonText = (button.textContent || "").toLowerCase().trim();
        return !!buttonText
          && (buttonText.includes("remove")
            || buttonText.includes("delete")
            || buttonText.includes("clear")
            || buttonText.includes("discard"))
      }),
    removeButton = removeButtons[0];
  if (removeButton && !removeButton.disabled) try {
    removeButton.click(), await (0, _delay.delay)(300)
  } catch {}
}
function isLinkField(label) {
  return /linkedin|github|portfolio/i.test(label)
}
function normalizeUrl(url) {
  if (!url || "string" != typeof url) return "";
  let trimmedUrl = url.trim();
  return trimmedUrl
    ? /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : trimmedUrl.startsWith("//") ? `https:${trimmedUrl}` : (/^www\./i.test(trimmedUrl),`https://${trimmedUrl}`)
    : ""
}
async function fillLinkFieldSafely(input, value) {
  if (!input || !value || "" === value.trim() || input.disabled || input.hasAttribute("readonly")) return false;
  let normalizedUrl = normalizeUrl(value);
  if (!normalizedUrl) return false;
  try {
    let previousValue = input.value;
    input.value = normalizedUrl;
    try {
      let valueTracker = input?._valueTracker;
      valueTracker
        && valueTracker.setValue
        && (valueTracker.setValue(previousValue),
          valueTracker.setValue(normalizedUrl))
    } catch (trackerError) {}
    await (0, _delay.delay)(100);
    let currentValue = input.value || "",
      hasValue = "" !== currentValue.trim();
    return hasValue
  } catch (error) {
    console.warn("[uber][fillLinkFieldSafely] Error:", error);
    try {
      input.value = normalizedUrl, await (0, _delay.delay)(100);
      let fallbackValue = input.value || "",
        hasFallbackValue = "" !== fallbackValue.trim();
      return hasFallbackValue
    } catch (fallbackError) {
      return console.warn("[uber][fillLinkFieldSafely] Error in fallback:", fallbackError),
        false
    }
  }
}
async function clearInputValue(input) {
  if (!input || input.disabled || input.hasAttribute("readonly")) return;
  let currentValue = input.value || "";
  if ("" !== currentValue.trim())
    try {
      let previousValue = input.value;
      input.value = "";
      try {
        let valueTracker = input?._valueTracker;
        valueTracker && valueTracker.setValue && (valueTracker.setValue(previousValue),
          valueTracker.setValue(""))
      } catch {}
      input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(50)
    } catch {}
}
function isDescriptionField(label) {
  return /description\s*\(optional\)|description/i.test(label) && !isLinkField(label)
}
function isZipCodeField(label) {
  return /^zip\s*code|zipcode|zip_code/i.test(label)
}
function createLinksFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async(rule, record, shouldUpdateProgress = true) => {
    try {
      let linkValue = (0, _answer2.findLinksValueInRecord)(rule.label, record);
      if (!linkValue) try {
        linkValue = (0, _answer.findValueInRecord)(rule.label, record)
      } catch {
        linkValue = null
      }
      let value = Array.isArray(linkValue) ? linkValue[0] : linkValue,
        isEmpty = null == value || "string" == typeof value && "" === value.trim();
      if (isEmpty) {
        rule.$input && await clearInputValue(rule.$input),
          shouldUpdateProgress && updateMissedProgress(rule.label);
        return
      }
      if (!rule.$input) {
        shouldUpdateProgress && updateMissedProgress(rule.label);
        return
      }
      let urlValue = String(value ?? ""),
        filled = await fillLinkFieldSafely(rule.$input, urlValue),
        inputValue = rule.$input.value || "";
      filled && inputValue.trim()
        ? shouldUpdateProgress && updateFilledProgress(rule.label)
        : shouldUpdateProgress && updateMissedProgress(rule.label)
    } catch (error) {
      let isLinkResourceError = error
        && "object" == typeof error
        && "target" in error
        && "type" in error
        && "error" === error.type
        && error.target !== rule.$input
        && error.target?.tagName === "LINK";
      if (isLinkResourceError) return;
      console.warn(`[uber][links] Error filling "${rule.label}":`, error),
        shouldUpdateProgress && updateMissedProgress(rule.label)
    }
  }
}
function createZipCodeFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async(rule, record, shouldUpdateProgress = true) => {
    try {
      let zipCodeKeys = ["Zip code", "Zip Code", "ZIP code", "ZIP Code", "zipcode", "zip_code", "Zip", "zip"],
        zipValue = null;
      for (let key of zipCodeKeys)
        if (undefined !== record[key] && null !== record[key] && "" !== record[key]) {
          zipValue = record[key];
          break
        }
      if (!zipValue) {
        let{ findValueInRecord: findValueInRecord } = await require("6653ca6748e08ee0");  // src/contents/methods/answer.js
        try {
          zipValue = findValueInRecord(rule.label, record)
        } catch (lookupError) {}
      }
      let value = Array.isArray(zipValue) ? zipValue[0] : zipValue;
      if (null == value || "string" == typeof value && "" === value.trim() || !rule.$input) {
        shouldUpdateProgress && updateMissedProgress(rule.label);
        return
      }
      let zipCode = String(value ?? "").trim(),
        filled = await fillInputTextField(rule.$input, zipCode, rule),
        inputValue = rule.$input.value || "";
      filled && inputValue.trim()
        ? shouldUpdateProgress && updateFilledProgress(rule.label)
        : shouldUpdateProgress && updateMissedProgress(rule.label)
    } catch (error) {
      console.warn(`[uber][zipcode] Error filling "${rule.label}":`, error),
        shouldUpdateProgress && updateMissedProgress(rule.label)
    }
  }
}
function createDescriptionFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async(rule, record, shouldUpdateProgress = true) => {
    let descriptionValue, matchedKey;
    let descriptionKeys = [
      "Description (optional)", "Description", "description", "jobDescriptions", "Job Description",
      "jobDescription"
    ];
    for (let key of descriptionKeys)
      if (record.hasOwnProperty(key)) {
        let value = record[key];
        if (null != value && "" !== value) {
          descriptionValue = value, matchedKey = key;
          break
        }
      }
    if (null == descriptionValue || "" === descriptionValue) {
      let recordKeys = Object.keys(record);
      for (let recordKey of recordKeys) {
        let normalizedRecordKey = recordKey.toLowerCase().trim();
        for (let descriptionKey of descriptionKeys) {
          let normalizedDescriptionKey = descriptionKey.toLowerCase().trim(),
            compactRecordKey = normalizedRecordKey.replace(/[()]/g, "").replace(/\s+/g, ""),
            compactDescriptionKey = normalizedDescriptionKey.replace(/[()]/g, "").replace(/\s+/g, "");
          if (compactRecordKey === compactDescriptionKey || normalizedRecordKey === normalizedDescriptionKey) {
            let matchedValue = record[recordKey];
            if (null != matchedValue && "" !== matchedValue) {
              descriptionValue = matchedValue, matchedKey = recordKey;
              break
            }
          }
        }
        if (null != descriptionValue && "" !== descriptionValue) break
      }
    }
    let description = Array.isArray(descriptionValue) ? descriptionValue[0] : descriptionValue;
    if (null == description || "string" == typeof description && "" === description.trim()) {
      shouldUpdateProgress && updateMissedProgress(rule.label);
      return
    }
    let filled = await fillInputTextField(rule.$input, String(description ?? ""), rule);
    if (false === filled) {
      shouldUpdateProgress && updateMissedProgress(rule.label);
      return
    }
    let input = rule.$input;
    if (input) {
      let inputValue = (input.value || "").trim(),
        companyName = String(record.Company || record.company || "").trim();
      if (inputValue === companyName && "" !== companyName || !inputValue) {
        shouldUpdateProgress && updateMissedProgress(rule.label);
        return
      }
    }
    shouldUpdateProgress && updateFilledProgress(rule.label)
  }
}
async function fillInputTextField(input, value, rule) {
  if (!value || "" === value.trim()) return false;
  let inputName = input.name || "",
    isEndYearField = inputName.includes(".endDate.year");
  if (isEndYearField) {
    let form = input.closest("form");
    if (form) {
      let sectionMatch = inputName.match(/^(educations|experiences)\.(\d+)\./);
      if (sectionMatch) {
        let[, sectionName, sectionIndex] = sectionMatch,
          startYearInput = form.querySelector(`input[name="${sectionName}.${sectionIndex}.startDate.year"]`);
        if (startYearInput) {
          let maxWaits = 20;
          for (let attempt = 0; attempt < maxWaits && (!startYearInput.value || "" === startYearInput.value.trim()); attempt++)
            await (0, _delay.delay)(100);
          if (!startYearInput.value || "" === startYearInput.value.trim()) return false
        }
        if (input.disabled || input.hasAttribute("disabled")) {
          let currentCheckbox = form.querySelector(`input[type="checkbox"][name="${sectionName}.${sectionIndex}.isCurrent"]`);
          if (currentCheckbox && currentCheckbox.checked && (currentCheckbox.click(),
            await (0, _delay.delay)(300),
            input.disabled)) return false
        }
        if (startYearInput && startYearInput.value && value) {
          let startYear = parseInt(startYearInput.value, 10),
            endYear = parseInt(value, 10);
          if (endYear < startYear) return false
        }
      }
    }
  }
  if (input.disabled || input.hasAttribute("readonly")) return false;
  try {
    input.scrollIntoView({ block: "center", inline: "nearest" })
  } catch {}
  let safeDispatch = event => {
    try {
      input.dispatchEvent(event)
    } catch (dispatchError) {}
  };
  try {
    input.focus(),
      safeDispatch(new FocusEvent("focusin", { bubbles: true })),
      await (0, _delay.delay)(50);
    let nativeValueSetter = Object.getOwnPropertyDescriptor(
        input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
        "value"
      )?.set,
      setValue = nextValue => {
        try {
          nativeValueSetter ? nativeValueSetter.call(input, nextValue) : input.value = nextValue
        } catch (setterError) {
          input.value = nextValue
        }
      };
    if (isEndYearField) {
      setValue(""),
        safeDispatch(new Event("input", { bubbles: true, composed: true })),
        await (0, _delay.delay)(30),
        setValue(value),
        safeDispatch(new Event("input", { bubbles: true, composed: true }));
      try {
        let valueTracker = input?._valueTracker;
        valueTracker && valueTracker.setValue && (valueTracker.setValue(""), valueTracker.setValue(value))
      } catch (trackerError) {}
    } else
      setValue(""),
        safeDispatch(new Event("input", { bubbles: true, composed: true })),
        safeDispatch(new Event("change", { bubbles: true, composed: true })),
        await (0, _delay.delay)(30),
        setValue(value),
        safeDispatch(new Event("input", { bubbles: true, composed: true })),
        safeDispatch(new Event("change", { bubbles: true, composed: true }));
    await (0, _delay.delay)(60),
      safeDispatch(new FocusEvent("focusout", { bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(60)
  } catch (error) {
    try {
      input.value = value, await (0, _delay.delay)(100)
    } catch (fallbackError) {
      return false
    }
  }
  let currentValue = input.value || "",
    expectedValue = value.trim(),
    actualValue = currentValue.trim();
  if (!actualValue) return false;
  let label = rule?.label || "", isLink = isLinkField(label);
  if (isLink) {
    if (actualValue) {
      let normalizeLink = url => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "").toLowerCase().trim(),
        normalizedExpected = normalizeLink(expectedValue),
        normalizedActual = normalizeLink(actualValue);
      if (normalizedActual === normalizedExpected) return true;
      if (normalizedActual && normalizedExpected) {
        let getHost = url => {
            let segments = url.split("/");
            return segments[0] || url
          },
          expectedHost = getHost(normalizedExpected),
          actualHost = getHost(normalizedActual);
        if (actualHost === expectedHost || normalizedActual.includes(expectedHost) || normalizedExpected.includes(actualHost)) return true;
        normalizedActual.length,
          normalizedExpected.length,
          normalizedActual.length,
          normalizedExpected.length
      }
      return true
    }
    return false
  }
  return actualValue === expectedValue || actualValue === expectedValue.slice(0, actualValue.length)
}
function normalizeMonth(value) {
  let trimmed = (value || "").trim();
  if (!trimmed) return trimmed;
  if (/^\d{1,2}$/.test(trimmed)) {
    let monthNumber = Number(trimmed);
    if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber).padStart(2, "0")
  }
  let lowerValue = trimmed.toLowerCase();
  return MONTH_NAME_TO_NUMBER[lowerValue] || trimmed
}
function findSelectOption(options, value, isMonthField) {
  let exactChoice = (0, _choiceMatch.findExactChoice)(options, value, option => option.textContent);
  if (exactChoice || !isMonthField) return exactChoice;
  let normalizedMonth = normalizeMonth(value.trim().toLowerCase());
  if (normalizedMonth) return (0, _choiceMatch.findExactChoice)(
    options,
    normalizedMonth,
    monthOption => normalizeMonth((monthOption.textContent || "").trim().toLowerCase())
  )
}
async function fillSelectField(rule, values) {
  let label = rule.label,
    rawValue = Array.isArray(values) ? values?.[0] : values;
  if (null == rawValue) return;
  let targetValue = String(rawValue ?? "").trim();
  if (!targetValue) return;
  let isMonthField = label.toLowerCase().includes("month");
  isMonthField && (targetValue = normalizeMonth(targetValue));
  let input = rule.$input;
  if (!input) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if (input instanceof HTMLInputElement && "combobox" === input.getAttribute("role")) {
    input.name;
    let isEndMonthField = label.toLowerCase().includes("end date") && label.toLowerCase().includes("month"),
      sectionName = null,
      sectionIndex = null;
    if (isEndMonthField) {
      let form = input.closest("form");
      if (form) {
        let container = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement,
          endYearInput = container?.querySelector('input[name$=".endDate.year"]');
        if (endYearInput) {
          let sectionMatch = endYearInput.name.match(/^(educations|experiences)\.(\d+)\./);
          if (sectionMatch) {
            let[, matchedSection, matchedIndex] = sectionMatch;
            sectionName = matchedSection, sectionIndex = matchedIndex;
            let startYearInput = form.querySelector(`input[name="${matchedSection}.${matchedIndex}.startDate.year"]`);
            if (startYearInput && (!startYearInput.value || "" === startYearInput.value.trim())) return;
            if (input.disabled) {
              let currentCheckbox = form.querySelector(`input[type="checkbox"][name="${matchedSection}.${matchedIndex}.isCurrent"]`);
              if (currentCheckbox && currentCheckbox.checked && (currentCheckbox.click(),
                await (0, _delay.delay)(300),
                input.disabled)) return
            }
            if (startYearInput && startYearInput.value && endYearInput.value && targetValue) {
              let startYear = parseInt(startYearInput.value, 10),
                endYear = parseInt(endYearInput.value, 10);
              if (endYear < startYear) return;
              if (endYear === startYear) {
                let startMonthInput = findStartMonthInput(form, matchedSection, matchedIndex, startYearInput);
                if (startMonthInput) {
                  let maxWaits = 30;
                  for (let attempt = 0; attempt < maxWaits && (!startMonthInput.value || "" === startMonthInput.value.trim()); attempt++)
                    await (0, _delay.delay)(100);
                  if (startMonthInput.value && "" !== startMonthInput.value.trim()) {
                    let startMonth = parseInt(normalizeMonth(startMonthInput.value), 10),
                      endMonth = parseInt(normalizeMonth(targetValue), 10);
                    if (endMonth < startMonth) return
                  }
                }
              }
            }
          }
        }
      }
    }
    if (input.disabled && !isEndMonthField) return;
    let openDropdown = async() => {
      let selectRoot = input.closest('[data-baseweb="select"]'),
        openTargets = [];
      if (selectRoot) {
        openTargets.push(selectRoot);
        let toggleButton = selectRoot.querySelector('[aria-haspopup="listbox"], [role="button"]');
        toggleButton && openTargets.push(toggleButton);
        let selectControl = selectRoot.querySelector('[data-baseweb="select"] [data-baseweb="select-control"], [data-baseweb="select-control"]');
        selectControl && openTargets.push(selectControl)
      }
      try {
        (selectRoot || input).scrollIntoView({ block: "center", inline: "nearest" })
      } catch {}
      for (let openTarget of openTargets)
        if (openTarget.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
          openTarget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
          openTarget.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
          openTarget.dispatchEvent(new MouseEvent("click", { bubbles: true })),
          openTarget.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })),
          await (0, _delay.delay)(60),
          "true" === input.getAttribute("aria-expanded"))
          break;
      if (input.focus(),
        input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
        input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
        input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
        input.click(),
        input.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })),
        await (0, _delay.delay)(60),
        "true" !== input.getAttribute("aria-expanded")) {
        let dropdownIcon = input.closest('[data-baseweb="select"]')?.querySelector('[data-baseweb="icon"]')
          || input.parentElement?.querySelector('svg[data-baseweb="icon"]');
        dropdownIcon?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
          dropdownIcon?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
          dropdownIcon?.click?.(),
          dropdownIcon?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })),
          await (0, _delay.delay)(80)
      }
      if ("true" !== input.getAttribute("aria-expanded")) {
        let arrowDownEvent = new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", bubbles: true });
        Object.defineProperty(arrowDownEvent, "keyCode", { get: () => 40 }),
          Object.defineProperty(arrowDownEvent, "which", { get: () => 40 }),
          input.dispatchEvent(arrowDownEvent),
          await (0, _delay.delay)(80)
      }
    };
    await openDropdown();
    let listbox = await waitForListbox(input);
    if (!listbox) {
      try {
        input.value = targetValue,
          input.dispatchEvent(new Event("input", { bubbles: true })),
          await (0, _delay.delay)(120);
        let enterEvent = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true });
        if (Object.defineProperty(enterEvent, "keyCode", { get: () => 13 }),
          Object.defineProperty(enterEvent, "which", { get: () => 13 }),
          input.dispatchEvent(enterEvent),
          await (0, _delay.delay)(120),
          input.value?.trim()) {
          input.blur();
          return
        }
      } catch {}
      throw new _filler.FillError(`(Select) Listbox not found for label: "${label}"`)
    }
    let options = Array.from(listbox.querySelectorAll('[role="option"]'));
    if (0 === options.length) throw new _filler.FillError(`(Select) No options found for label: "${label}"`);
    let matchedOption = findSelectOption(options, targetValue, isMonthField);
    if (!matchedOption) throw new _filler.FillError(`(Select) No exact option found for "${targetValue}"`);
    let option = matchedOption,
      clickTarget = option.firstElementChild || option;
    clickTarget.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
      clickTarget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      clickTarget.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      clickTarget.dispatchEvent(new MouseEvent("click", { bubbles: true })),
      clickTarget.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })),
      await (0, _delay.delay)(150);
    try {
      input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true }))
    } catch {}
    if (input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(80),
      isEndMonthField && sectionName && sectionIndex) {
      let formElement = input.closest("form");
      if (formElement) {
        let startYearField = formElement.querySelector(`input[name="${sectionName}.${sectionIndex}.startDate.year"]`),
          startMonthField = findStartMonthInput(formElement, sectionName, sectionIndex, startYearField);
        if (startMonthField && startYearField && startYearField.value) {
          let maxChecks = 10, hasStartMonth = false;
          for (let check = 0; check < maxChecks; check++) {
            if (startMonthField.value && "" !== startMonthField.value.trim()) {
              hasStartMonth = true;
              break
            }
            await (0, _delay.delay)(100)
          }
          if (hasStartMonth) {
            startYearField.dispatchEvent(new Event("input", { bubbles: true })),
              startYearField.dispatchEvent(new Event("change", { bubbles: true })),
              await (0, _delay.delay)(50),
              startMonthField.dispatchEvent(new Event("input", { bubbles: true })),
              startMonthField.dispatchEvent(new Event("change", { bubbles: true })),
              await (0, _delay.delay)(50);
            let endYearField = formElement.querySelector(`input[name="${sectionName}.${sectionIndex}.endDate.year"]`);
            endYearField
              && (endYearField.dispatchEvent(new Event("input", { bubbles: true })),
                endYearField.dispatchEvent(new Event("change", { bubbles: true })),
                await (0, _delay.delay)(50)),
              input.dispatchEvent(new Event("input", { bubbles: true })),
              input.dispatchEvent(new Event("change", { bubbles: true })),
              await (0, _delay.delay)(100);
            let fieldContainer = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement,
              errorCaption = fieldContainer?.querySelector('[data-baseweb="form-control-caption"]');
            errorCaption
              && errorCaption.textContent?.includes("End date must be equal to or after start date")
              && (input.blur(),
                await (0, _delay.delay)(50),
                input.focus(),
                await (0, _delay.delay)(50),
                input.dispatchEvent(new Event("input", { bubbles: true })),
                input.dispatchEvent(new Event("change", { bubbles: true })),
                await (0, _delay.delay)(100),
                input.blur())
          }
        }
      }
    }
    return
  }
  if (input instanceof HTMLSelectElement) {
    let selectOptions = Array.from(input.options),
      lowerValue = targetValue.toLowerCase(),
      matchedSelectOption = selectOptions.find(option => (option.textContent || "").trim().toLowerCase() === lowerValue)
        || selectOptions.find(option => (option.value || "").trim().toLowerCase() === lowerValue);
    if (!matchedSelectOption) throw new _filler.FillError(`(Select) Option not found for label: "${label}"`);
    input.value = matchedSelectOption.value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(80);
    return
  }
  if (input instanceof HTMLInputElement) {
    let filled = await fillInputTextField(input, targetValue, rule);
    if (!filled)
      throw new _filler.FillError(`(Select fallback to text) Failed to fill input for label: "${label}"`)
  }
}
async function fillCheckboxField(rule, values) {
  let checkbox = rule.$checkboxs?.[0] || rule.$input;
  if (!checkbox || checkbox.disabled) return;
  let rawValue = Array.isArray(values) ? values?.[0] : values;
  if (null == rawValue) return;
  let normalizedValue = String(rawValue).trim().toLowerCase(),
    shouldCheck = "yes" === normalizedValue
      || "true" === normalizedValue
      || "1" === normalizedValue
      || "y" === normalizedValue
      || true === rawValue
      || 1 === rawValue;
  checkbox.checked === shouldCheck
    || (checkbox.click(),
      await (0, _delay.delay)(120),
      "Current" !== rule.label || shouldCheck || await (0, _delay.delay)(200))
}
async function fillRadioGroupFiled(rule, values) {
  let value = Array.isArray(values) ? values?.[0] : values,
    isEmpty = null == value || "string" == typeof value && "" === value.trim();
  if (isEmpty && rule.required)
    throw new _filler.FillError(`(Radio) Required field "${rule.label}" has no value`);
  if (isEmpty) return;
  let normalizedValue = String(value).trim().toLowerCase();
  if (!normalizedValue) return;
  let input = rule.$input,
    radioGroup = input?.closest('[role="radiogroup"]'),
    searchRoot = radioGroup || document,
    radios = Array.from(searchRoot.querySelectorAll('input[type="radio"]')),
    getRadioLabel = radio => {
      let labelElement = radio.closest('label[data-baseweb="radio"]');
      return (labelElement?.textContent || "").trim().toLowerCase()
    },
    selectRadio = async radio => !(!radio || radio.disabled || radio.matches?.(":disabled"))
      && (!!radio.checked
        || (radio.click(),
          await (0, _delay.delay)(120),
          false !== radio.isConnected && !radio.disabled && !radio.matches?.(":disabled") && radio.checked)),
    matchedRadio = (0, _choiceMatch.findExactChoice)(radios, normalizedValue, getRadioLabel, radio => radio.value);
  if (!await selectRadio(matchedRadio))
    throw new _filler.FillError(`(Radio) No option "${value}" found for label: "${rule.label}". Available options: ${radios.map(radio => {
        let labelElement = radio.closest('label[data-baseweb="radio"]');
        return labelElement?.textContent?.trim() || radio.value || "unknown"
      })
      .join(", ")}`)
}
async function fillConditionalZipCodeField(answer) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let residencyQuestion = "Do you reside in the United States?",
    residencyAnswer = (answer?.regular || {})[residencyQuestion],
    residencyValue = String(Array.isArray(residencyAnswer) ? residencyAnswer?.[0] : residencyAnswer).trim().toLowerCase(),
    hasZipCode = !!(answer?.regular?.["Zip code"] || answer?.regular?.zipcode || answer?.regular?.zip_code),
    hasZipWithoutAnswer = !residencyValue && hasZipCode;
  if (!residencyValue && !hasZipWithoutAnswer) return;
  let findResidencyRadioGroup = () => {
      let labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
        questionLabel = labels.find(label => (label.textContent || "").trim() === residencyQuestion);
      if (!questionLabel) return null;
      let container = questionLabel.closest('[data-baseweb="flex-grid-item"]')
        || questionLabel.closest('[data-baseweb="block"]')
        || questionLabel.parentElement;
      return container?.querySelector('[role="radiogroup"]')
    },
    radioGroup = findResidencyRadioGroup();
  if (!radioGroup) return;
  let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]')),
    yesRadio = radios.find(radio => {
      let labelElement = radio.closest('label[data-baseweb="radio"]'),
        labelText = (labelElement?.textContent || "").trim().toLowerCase();
      return labelText.includes("yes")
    });
  yesRadio && !yesRadio.checked && (yesRadio.click(), await (0, _delay.delay)(200));
  let findZipInput = () => mainForm.querySelector('input[name*="zip"], input[name*="postal"], input[name*="postcode"]'),
    zipInput = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let candidateInput = findZipInput();
        return candidateInput && null !== candidateInput.offsetParent ? candidateInput : null
      },
      () => false,
      30
    );
  if (!zipInput) return;
  let profileData = answer?.profile_data || answer?.profileData,
    zipCodeValue = answer?.regular?.["Zip code"]
      || answer?.regular?.zipcode
      || answer?.regular?.zip_code
      || answer?.regular?.["Zip Code"]
      || answer?.regular?.["ZIP code"]
      || answer?.regular?.["ZIP Code"]
      || (profileData && "object" == typeof profileData
        ? profileData["Zip code"]
          || profileData.zipcode
          || profileData.zip_code
          || profileData["Zip Code"]
          || profileData["ZIP code"]
          || profileData["ZIP Code"]
          || (() => {
            for (let key in profileData) {
              let section = profileData[key];
              if (section && "object" == typeof section && !Array.isArray(section)) {
                let nestedZipCode = section["Zip code"] || section.zipcode || section.zip_code;
                if (nestedZipCode) return nestedZipCode
              }
            }
            return null
          })()
        : null);
  if (!zipCodeValue) return;
  let zipCode = String(Array.isArray(zipCodeValue) ? zipCodeValue[0] : zipCodeValue).trim();
  if (zipCode) {
    zipInput.value = zipCode;
    try {
      let valueTracker = zipInput?._valueTracker;
      valueTracker && valueTracker.setValue && (valueTracker.setValue(""), valueTracker.setValue(zipCode))
    } catch (error) {}
    zipInput.dispatchEvent(new Event("input", { bubbles: true })),
      zipInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100)
  }
}
async function fillConditionalAccommodationsQuestion(answer) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let checkedDisability = mainForm.querySelector('input[type="radio"][name="disability"]:checked'),
    disabilityValue = (checkedDisability?.value || "").toLowerCase();
  if (!disabilityValue) return;
  let hasDisability = disabilityValue.startsWith("yes") || disabilityValue.includes("prefer");
  if (!hasDisability) return;
  let accommodationsQuestion = "Do you need to request accommodations during the recruiting process due to disability?",
    accommodationsAnswer = (answer?.regular || {})[accommodationsQuestion],
    accommodationsValue = String(Array.isArray(accommodationsAnswer) ? accommodationsAnswer?.[0] : accommodationsAnswer)
      .trim()
      .toLowerCase();
  if (!accommodationsValue) return;
  let findAccommodationsRadioGroup = () => {
      let labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
        questionLabel = labels.find(label => (label.textContent || "").includes("request accommodations"));
      if (!questionLabel) return null;
      let container = questionLabel.closest('[data-baseweb="block"]') || questionLabel.parentElement;
      return container?.querySelector('[role="radiogroup"]')
    },
    radioGroup = null,
    maxAttempts = 30;
  for (let attempt = 0; attempt < maxAttempts && !(radioGroup = findAccommodationsRadioGroup()); attempt++)
    await (0, _delay.delay)(100);
  if (!radioGroup) return;
  let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]')),
    matchedRadio = (0, _choiceMatch.findExactChoice)(radios, accommodationsValue, radio => radio.value);
  matchedRadio && !matchedRadio.checked && (matchedRadio.click(), await (0, _delay.delay)(120))
}
function validateRequiredRadioGroups(progressTracker) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let requiredStatuses = progressTracker.fieldStatus.fieldRequiredStatus || [];
  for (let requiredField of requiredStatuses)
    if (requiredField.required && "radio" === requiredField.type) {
      let label = requiredField.label,
        labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
        matchedLabel = labels.find(labelElement => {
          let labelText = (labelElement.textContent || "").trim();
          return labelText === label
        });
      if (!matchedLabel) continue;
      let container = matchedLabel.closest('[data-baseweb="flex-grid-item"]')
          || matchedLabel.closest('[data-baseweb="block"]')
          || matchedLabel.parentElement,
        radioGroup = container?.querySelector('[role="radiogroup"]');
      if (!radioGroup) continue;
      let checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
      checkedRadio || progressTracker.updateMissedProgress(label)
    }
}
function checkConditionalZipCodeRequirement(progressTracker) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let residencyQuestion = "Do you reside in the United States?",
    zipInput = mainForm.querySelector('input[name*="zip"], input[name*="postal"], input[name*="postcode"]');
  if (!zipInput) return;
  let zipValue = zipInput.value?.trim() || "",
    labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
    questionLabel = labels.find(labelElement => {
      let labelText = (labelElement.textContent || "").trim();
      return labelText === residencyQuestion
    });
  if (!questionLabel) return;
  let container = questionLabel.closest('[data-baseweb="flex-grid-item"]')
      || questionLabel.closest('[data-baseweb="block"]')
      || questionLabel.parentElement,
    radioGroup = container?.querySelector('[role="radiogroup"]');
  if (!radioGroup) return;
  let checkedYesRadio = Array.from(radioGroup.querySelectorAll('input[type="radio"]'))
    .find(radio => {
      let radioLabel = radio.closest('label[data-baseweb="radio"]'),
        radioText = (radioLabel?.textContent || "").trim().toLowerCase();
      return radioText.includes("yes") && radio.checked
    });
  checkedYesRadio && !zipValue && progressTracker.updateMissedProgress(residencyQuestion)
}
function checkConditionalAccommodationsRequirement(progressTracker) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  let disabilityQuestion = "Please check one of the boxes below",
    accommodationsQuestion = "Do you need to request accommodations during the recruiting process due to disability?",
    labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
    disabilityLabel = labels.find(labelElement => {
      let labelText = (labelElement.textContent || "").trim();
      return labelText === disabilityQuestion
    });
  if (!disabilityLabel) return;
  let disabilityContainer = disabilityLabel.closest('[data-baseweb="flex-grid-item"]')
      || disabilityLabel.closest('[data-baseweb="block"]')
      || disabilityLabel.parentElement,
    disabilityRadioGroup = disabilityContainer?.querySelector('[role="radiogroup"]');
  if (!disabilityRadioGroup) return;
  let checkedDisabilityRadio = disabilityRadioGroup.querySelector('input[type="radio"]:checked');
  if (!checkedDisabilityRadio) return;
  let radioLabel = checkedDisabilityRadio.closest('label[data-baseweb="radio"]'),
    disabilityAnswer = (radioLabel?.textContent || "").trim().toLowerCase(),
    needsAccommodations = disabilityAnswer.includes("yes") || disabilityAnswer.includes("prefer not to say");
  if (!needsAccommodations) return;
  let accommodationsLabel = labels.find(labelElement => {
    let labelText = (labelElement.textContent || "").trim();
    return labelText === accommodationsQuestion
  });
  if (!accommodationsLabel) return;
  let accommodationsContainer = accommodationsLabel.closest('[data-baseweb="flex-grid-item"]')
      || accommodationsLabel.closest('[data-baseweb="block"]')
      || accommodationsLabel.parentElement,
    accommodationsRadioGroup = accommodationsContainer?.querySelector('[role="radiogroup"]');
  if (!accommodationsRadioGroup) return;
  let checkedAccommodationsRadio = accommodationsRadioGroup.querySelector('input[type="radio"]:checked');
  checkedAccommodationsRadio || progressTracker.updateMissedProgress(disabilityQuestion)
}
function scrollToField(fieldLabel) {
  let mainForm = (0, _rules.findMainForm)();
  if (!mainForm) return;
  if ("Employment" === fieldLabel || fieldLabel.toLowerCase().includes("employment")) {
    let companyInput = mainForm.querySelector('input[name^="experiences."][name$=".companyName"]');
    if (companyInput) {
      let experienceBlock = companyInput.closest('[data-baseweb="block"]')
        || companyInput.closest('[data-baseweb="flex-grid"]')
        || companyInput.closest("fieldset")
        || companyInput.parentElement;
      if (experienceBlock) {
        experienceBlock.scrollIntoView({ behavior: "smooth", block: "center" });
        return
      }
    }
    let addExperienceButton = Array.from(mainForm.querySelectorAll("button"))
      .find(button => (button.textContent || "").toLowerCase().includes("add experience"));
    if (addExperienceButton) {
      addExperienceButton.scrollIntoView({ behavior: "smooth", block: "center" });
      return
    }
  }
  if ("Education" === fieldLabel || fieldLabel.toLowerCase().includes("education")) {
    let schoolInput = mainForm.querySelector('input[name^="educations."][name$=".schoolName"]');
    if (schoolInput) {
      let educationBlock = schoolInput.closest('[data-baseweb="block"]')
        || schoolInput.closest('[data-baseweb="flex-grid"]')
        || schoolInput.closest("fieldset")
        || schoolInput.parentElement;
      if (educationBlock) {
        educationBlock.scrollIntoView({ behavior: "smooth", block: "center" });
        return
      }
    }
    let addEducationButton = Array.from(mainForm.querySelectorAll("button"))
      .find(button => (button.textContent || "").toLowerCase().includes("add education"));
    if (addEducationButton) {
      addEducationButton.scrollIntoView({ behavior: "smooth", block: "center" });
      return
    }
  }
  let labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]')),
    matchedLabel = labels.find(labelElement => {
      let labelText = (labelElement.textContent || "").trim();
      return labelText === fieldLabel || labelText.replace(/\s*\*\s*$/, "") === fieldLabel
    });
  if (matchedLabel) {
    let container = matchedLabel.closest('[data-baseweb="flex-grid-item"]')
      || matchedLabel.closest('[data-baseweb="block"]')
      || matchedLabel.parentElement;
    if (container) {
      container.scrollIntoView({ behavior: "smooth", block: "center" });
      return
    }
    matchedLabel.scrollIntoView({ behavior: "smooth", block: "center" })
  }
}
function buildSectionOperations(sectionName, rowIndex, rules, record, operationConfig, sequentialReporter, shouldReportSectionResults) {
  if (!shouldReportSectionResults) return (0, _answer.getRegularOperations)(rules, record, operationConfig, false);
  let sectionReporter = (0, _answer.createSectionResultReporter)(
      sectionName,
      sequentialReporter.forRecord(rowIndex, [{ label: sectionName, children: rules }])
    ),
    row = sectionReporter.ensureRow(0, record);
  return sectionReporter.emit(),
    rules.map(rule => async() => {
      let displayValue;
      try {
        let recordValue = (0, _answer.findValueInRecord)(rule.label, record);
        displayValue = (Array.isArray(recordValue) ? recordValue.join(", ") : String(recordValue ?? "")).trim() || undefined
      } catch {}
      try {
        let operation = operationConfig[rule.type],
          result = await operation?.(rule, record, false);
        sectionReporter.updateField(
          row,
          rule.label,
          displayValue,
          operation && displayValue && false !== result ? "filled" : "missed"
        )
      } catch (error) {
        throw sectionReporter.updateField(
          row,
          rule.label,
          displayValue,
          error instanceof _cancellation.SkippedError ? "skipped" : "missed"
        ),
          error
      } finally {
        sectionReporter.emit()
      }
    })
}
async function fillEducationAndEmploymentSections(answer, taskQueue, operationConfig, getEducationRules, getEmploymentRules, sortEducationFields, sortEmploymentFields, callbacks) {
  let educationReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
      "education",
      { updateSectionResult: callbacks?.onSectionResultChanged },
      "Education"
    ),
    employmentReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
      "employment",
      { updateSectionResult: callbacks?.onSectionResultChanged },
      "Employment"
    );
  try {
    taskQueue.add(async() => {
      try {
        await reinitializeEducationAndEmployment()
      } catch (error) {}
    }),
      taskQueue.add(async() => {
        try {
          await addEducationSection(answer?.education?.length || 0)
        } catch (error) {}
      }),
      taskQueue.add(async() => {
        try {
          await addExperienceSection(answer?.workExperience?.length || 0)
        } catch (error) {}
      }),
      await taskQueue.run(),
      await (0, _delay.delay)(300);
    let educationOperations = [], employmentOperations = [];
    try {
      let educationRules = getEducationRules(),
        educations = answer?.education || [];
      if (educationRules.length > 0 && educations.length > 0) {
        let educationSection = educationRules[0],
          educationRows = educationSection.children || [];
        for (let educationIndex = 0; educationIndex < educations.length; educationIndex++) {
          let educationRecord = educations[educationIndex];
          if (educationIndex >= educationRows.length) continue;
          let educationRow = educationRows[educationIndex];
          if (educationRow && educationRow.children) {
            let sortedEducationRules = sortEducationFields(educationRow.children);
            (educationRecord["End Date - Year"] || educationRecord["End Date - Month"]) && (educationRecord.Current = "No"),
              educationOperations.push(...buildSectionOperations(
                "education",
                educationIndex,
                sortedEducationRules,
                educationRecord,
                operationConfig,
                educationReporter,
                !!callbacks?.onSectionResultChanged
              ))
          }
        }
      }
    } catch (error) {}
    try {
      let employmentRules = getEmploymentRules(),
        workExperiences = answer?.workExperience || [];
      if (employmentRules.length > 0 && workExperiences.length > 0) {
        let employmentSection = employmentRules[0],
          employmentRows = employmentSection.children || [];
        for (let employmentIndex = 0; employmentIndex < workExperiences.length; employmentIndex++) {
          let experienceRecord = workExperiences[employmentIndex];
          if (employmentIndex >= employmentRows.length) continue;
          let employmentRow = employmentRows[employmentIndex];
          if (employmentRow && employmentRow.children) {
            let sortedEmploymentRules = sortEmploymentFields(employmentRow.children);
            (experienceRecord["End Date - Year"] || experienceRecord["End Date - Month"]) && (experienceRecord.Current = "No"),
              employmentOperations.push(...buildSectionOperations(
                "employment",
                employmentIndex,
                sortedEmploymentRules,
                experienceRecord,
                operationConfig,
                employmentReporter,
                !!callbacks?.onSectionResultChanged
              ))
          }
        }
      }
    } catch (error) {}
    for (let operation of [...educationOperations, ...employmentOperations])
      taskQueue.add(async() => {
        try {
          await operation()
        } catch (error) {}
      });
    await taskQueue.run(),
      educationOperations.length > 0 && callbacks?.onEducationCompleted?.(),
      employmentOperations.length > 0 && callbacks?.onEmploymentCompleted?.()
  } catch (error) {}
}
