import { findExactChoice } from "../../fill/methods/choice-match";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { SkippedError } from "../../fill/methods/cancellation";
import { FillError } from "../../fill/shared/filler";
import { fetchPdfAsBlob, findValueInRecord as findValueInRecordFromAnswer, getRegularOperations, createSectionResultReporter } from "../../fill/methods/answer";
import * as answerModule from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { findMainForm } from "./rules";
import { findLinksValueInRecord } from "./answer";
import { MONTH_NAME_TO_NUMBER, EXTRACT_RULE_FROM_CONTAINER_MAX_ATTEMPTS, MAX_POLLS, WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS } from "../../constants/sites/shared";
import { EXPANDABLE_SECTION_KEYWORDS, ZIP_KEYS, SCROLL_STEPS, DESCRIPTION_KEYS, FILL_INPUT_TEXT_FIELD_MAX_WAITS, FILL_SELECT_FIELD_MAX_WAITS, MAX_CHECKS, RESIDENCY_QUESTION, ACCOMMODATIONS_QUESTION, DISABILITY_QUESTION } from "../../constants/sites/uber";
function findStartMonthInput(form, sectionName, sectionIndex, startYearInput) {
  if (!startYearInput) return null;
  const container = startYearInput.closest('[data-baseweb="flex-grid-item"]') || startYearInput.closest('[data-baseweb="block"]') || startYearInput.parentElement;
  let startMonthInput = container?.querySelector('input[role="combobox"][id*="start-date-month"]');
  if (!startMonthInput) startMonthInput = form.querySelector(`input[role="combobox"][name="${sectionName}.${sectionIndex}.startDate.month"]`);
  if (!startMonthInput) {
    const candidates = Array.from(form.querySelectorAll('input[role="combobox"][id*="start-date-month"]'));
    if (candidates.length > 0) {
      const anchorRect = startYearInput.getBoundingClientRect();
      let closestInput = null;
      let closestDistance = 1 / 0;
      for (const candidate of candidates) {
        const candidateRect = candidate.getBoundingClientRect();
        const distance = Math.abs(candidateRect.top - anchorRect.top) + Math.abs(candidateRect.left - anchorRect.left);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestInput = candidate;
        }
      }
      startMonthInput = closestInput;
    }
  }
  return startMonthInput;
}
async function waitForListbox(combobox) {
  const isVisible = element => {
    if (!element.isConnected) return false;
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const getRectDistance = (fromRect, toRect) => {
    const deltaX = fromRect.left - toRect.left;
    const deltaY = fromRect.top - toRect.top;
    return Math.hypot(deltaX, deltaY);
  };
  const findListbox = () => {
    const listboxId = combobox.getAttribute("aria-controls");
    if (listboxId) {
      const controlledListbox = document.getElementById(listboxId);
      if (controlledListbox && controlledListbox.getAttribute("role") === "listbox") {
        const options = controlledListbox.querySelectorAll('[role="option"]');
        if (options.length > 0 && isVisible(controlledListbox)) return controlledListbox;
      }
    }
    const listboxes = Array.from(document.querySelectorAll('[role="listbox"]'));
    const visibleListboxes = listboxes.filter(candidate => !!isVisible(candidate) && candidate.querySelectorAll('[role="option"]').length > 0);
    if (visibleListboxes.length > 0) {
      const comboboxRect = combobox.getBoundingClientRect();
      let bestMatch = null;
      for (const listbox of visibleListboxes) {
        const distance = getRectDistance(listbox.getBoundingClientRect(), comboboxRect);
        if (!bestMatch || distance < bestMatch.score) bestMatch = {
          element: listbox,
          score: distance
        };
      }
      if (bestMatch) return bestMatch.element;
    }
    return null;
  };
  return await getTargetOrTimeout(findListbox, () => false, 25);
}
export async function preFillForm() {
  const mainForm = findMainForm();
  if (!mainForm) {
    await delay(200);
    return;
  }
  const expandSection = toggle => {
    const ariaExpanded = toggle.getAttribute("aria-expanded");
    if (ariaExpanded === "false") {
      try {
        toggle.scrollIntoView({
          block: "center",
          inline: "nearest"
        });
      } catch {}
      toggle.click();
      return true;
    }
    return false;
  };
  const collapsedToggles = Array.from(mainForm.querySelectorAll('[aria-expanded="false"]'));
  for (const toggle of collapsedToggles) {
    const toggleText = (toggle.textContent || "").toLowerCase();
    if (EXPANDABLE_SECTION_KEYWORDS.some(keyword => toggleText.includes(keyword)) && expandSection(toggle)) await delay(80);
  }
  try {
    mainForm.scrollIntoView({
      block: "start",
      inline: "nearest"
    });
  } catch {}
  await delay(120);
  const scrollingElement = document.scrollingElement || document.documentElement;
  const maxScrollTop = scrollingElement.scrollHeight - scrollingElement.clientHeight;
  for (let downStep = 0; downStep <= SCROLL_STEPS; downStep++) {
    scrollingElement.scrollTop = Math.floor(maxScrollTop * downStep / SCROLL_STEPS);
    await delay(180);
  }
  for (let upStep = SCROLL_STEPS; upStep >= 0; upStep--) {
    scrollingElement.scrollTop = Math.floor(maxScrollTop * upStep / SCROLL_STEPS);
    await delay(120);
  }
  await delay(200);
}
async function clickButtonByText(container, buttonText) {
  const lowerText = buttonText.toLowerCase();
  const buttons = Array.from(container.querySelectorAll("button"));
  const button = buttons.find(candidate => (candidate.textContent || "").toLowerCase().includes(lowerText));
  if (!button || button.disabled) return null;
  try {
    button.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
  } catch {}
  button.click();
  return button;
}
async function addSectionsUntilCount(selector, buttonText, targetCount) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const countSections = () => mainForm.querySelectorAll(selector).length;
  let currentCount = countSections();
  for (let attempt = 0; attempt < EXTRACT_RULE_FROM_CONTAINER_MAX_ATTEMPTS && currentCount < targetCount; attempt++) {
    const clickedButton = await clickButtonByText(mainForm, buttonText);
    if (!clickedButton) break;
    for (let poll = 0; poll < MAX_POLLS; poll++) {
      await delay(120);
      const newCount = countSections();
      if (newCount > currentCount) {
        currentCount = newCount;
        break;
      }
    }
  }
}
async function removeSectionEntry(sectionBlock) {
  const buttons = Array.from(sectionBlock.querySelectorAll("button"));
  const removeButton = buttons.find(button => {
    const buttonText = (button.textContent || "").toLowerCase();
    const ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
    return buttonText.includes("remove") || buttonText.includes("delete") || buttonText.includes("trash") || ariaLabel.includes("remove") || ariaLabel.includes("delete");
  });
  if (!removeButton || removeButton.disabled) return false;
  try {
    removeButton.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
  } catch {}
  removeButton.click();
  await delay(200);
  const allButtons = Array.from(document.querySelectorAll("button"));
  const confirmButton = allButtons.find(button => {
    const buttonText = (button.textContent || "").toLowerCase().trim();
    return buttonText === "remove" || buttonText === "delete" || buttonText === "confirm";
  });
  if (confirmButton && !confirmButton.disabled) {
    confirmButton.click();
    await delay(250);
  }
  return true;
}
async function removeAllSectionEntries(sectionName) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const anchorSelector = sectionName === "educations" ? 'input[name^="educations."][name$=".schoolName"]' : 'input[name^="experiences."][name$=".companyName"]';
  const getSectionIndices = () => Array.from(new Set(Array.from(mainForm.querySelectorAll<HTMLInputElement>(anchorSelector)).map(input => {
    const inputName = input.name || "";
    const indexMatch = inputName.match(RegExp(`^${sectionName}\\.(\\d+)\\.`));
    return indexMatch ? Number(indexMatch[1]) : null;
  }))).filter(index => Number.isFinite(index)).sort((indexA, indexB) => indexB - indexA);
  for (const sectionIndex of getSectionIndices()) {
    const anchorField = sectionName === "educations" ? "schoolName" : "companyName";
    const anchorInput = mainForm.querySelector(`input[name="${sectionName}.${sectionIndex}.${anchorField}"]`);
    if (!anchorInput) continue;
    const sectionBlock = anchorInput.closest('[data-baseweb="block"]') || anchorInput.closest('[data-baseweb="flex-grid"]') || anchorInput.closest("fieldset") || anchorInput.parentElement;
    if (!sectionBlock) continue;
    const countBefore = mainForm.querySelectorAll(anchorSelector).length;
    const removed = await removeSectionEntry(sectionBlock);
    if (!removed) continue;
    for (let poll = 0; poll < MAX_POLLS; poll++) {
      await delay(120);
      const countAfter = mainForm.querySelectorAll(anchorSelector).length;
      if (countAfter < countBefore) break;
    }
  }
}
export async function reinitializeEducationAndEmployment() {
  await removeAllSectionEntries("educations");
  await removeAllSectionEntries("experiences");
}
export async function reapplyFirstLastNameFromRecord(form, record) {
  if (!form || !record) return;
  const firstNameValue = record["First Name"];
  const lastNameValue = record["Last Name"];
  const firstName = firstNameValue == null ? "" : String(Array.isArray(firstNameValue) ? firstNameValue[0] : firstNameValue).trim();
  const lastName = lastNameValue == null ? "" : String(Array.isArray(lastNameValue) ? lastNameValue[0] : lastNameValue).trim();
  const firstNameInput = form.querySelector('input[name="firstName"]');
  const lastNameInput = form.querySelector('input[name="lastName"]');
  if (firstNameInput?.isConnected && firstName) await fillInputTextField(firstNameInput, firstName);
  if (lastNameInput?.isConnected && lastName) await fillInputTextField(lastNameInput, lastName);
}
export async function addEducationSection(educationCount) {
  if (educationCount && !(educationCount <= 0)) await addSectionsUntilCount('input[name^="educations."][name$=".schoolName"]', "add education", educationCount);
}
export async function addExperienceSection(experienceCount) {
  if (experienceCount && !(experienceCount <= 0)) await addSectionsUntilCount('input[name^="experiences."][name$=".companyName"]', "add experience", experienceCount);
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = document.querySelector('input[type="file"][accept*=".pdf"]') || document.querySelector('input[type="file"][accept*=".doc"]') || document.querySelector('input[type="file"]');
  if (fileInput) {
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
    await delay(400);
  }
}
export async function removeResume() {
  const removeButtons = Array.from(document.querySelectorAll("button")).filter(button => {
    const buttonText = (button.textContent || "").toLowerCase().trim();
    return !!buttonText && (buttonText.includes("remove") || buttonText.includes("delete") || buttonText.includes("clear") || buttonText.includes("discard"));
  });
  const removeButton = removeButtons[0];
  if (removeButton && !removeButton.disabled) try {
    removeButton.click();
    await delay(300);
  } catch {}
}
export function isLinkField(label) {
  return /linkedin|github|portfolio/i.test(label);
}
function normalizeUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmedUrl = url.trim();
  return trimmedUrl ? /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : trimmedUrl.startsWith("//") ? `https:${trimmedUrl}` : (/^www\./i.test(trimmedUrl), `https://${trimmedUrl}`) : "";
}
async function fillLinkFieldSafely(input, value) {
  if (!input || !value || value.trim() === "" || input.disabled || input.hasAttribute("readonly")) return false;
  const normalizedUrl = normalizeUrl(value);
  if (!normalizedUrl) return false;
  try {
    const previousValue = input.value;
    input.value = normalizedUrl;
    try {
      const valueTracker = input?._valueTracker;
      if (valueTracker && valueTracker.setValue) {
        valueTracker.setValue(previousValue);
        valueTracker.setValue(normalizedUrl);
      }
    } catch (trackerError) {}
    await delay(100);
    const currentValue = input.value || "";
    const hasValue = currentValue.trim() !== "";
    return hasValue;
  } catch (error) {
    console.warn("[uber][fillLinkFieldSafely] Error:", error);
    try {
      input.value = normalizedUrl;
      await delay(100);
      const fallbackValue = input.value || "";
      const hasFallbackValue = fallbackValue.trim() !== "";
      return hasFallbackValue;
    } catch (fallbackError) {
      console.warn("[uber][fillLinkFieldSafely] Error in fallback:", fallbackError);
      return false;
    }
  }
}
async function clearInputValue(input) {
  if (!input || input.disabled || input.hasAttribute("readonly")) return;
  const currentValue = input.value || "";
  if (currentValue.trim() !== "") try {
    const previousValue = input.value;
    input.value = "";
    try {
      const valueTracker = input?._valueTracker;
      if (valueTracker && valueTracker.setValue) {
        valueTracker.setValue(previousValue);
        valueTracker.setValue("");
      }
    } catch {}
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(50);
  } catch {}
}
export function isDescriptionField(label) {
  return /description\s*\(optional\)|description/i.test(label) && !isLinkField(label);
}
export function isZipCodeField(label) {
  return /^zip\s*code|zipcode|zip_code/i.test(label);
}
export function createLinksFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async (rule, record, shouldUpdateProgress = true) => {
    try {
      let linkValue = findLinksValueInRecord(rule.label, record);
      if (!linkValue) try {
        linkValue = findValueInRecordFromAnswer(rule.label, record);
      } catch {
        linkValue = null;
      }
      const value = Array.isArray(linkValue) ? linkValue[0] : linkValue;
      const isEmpty = value == null || typeof value === "string" && value.trim() === "";
      if (isEmpty) {
        if (rule.$input) await clearInputValue(rule.$input);
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
        return;
      }
      if (!rule.$input) {
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
        return;
      }
      const urlValue = String(value ?? "");
      const filled = await fillLinkFieldSafely(rule.$input, urlValue);
      const inputValue = rule.$input.value || "";
      if (filled && inputValue.trim()) {
        if (shouldUpdateProgress) updateFilledProgress(rule.label);
      } else if (shouldUpdateProgress) updateMissedProgress(rule.label);
    } catch (error) {
      const isLinkResourceError = error && typeof error === "object" && "target" in error && "type" in error && error.type === "error" && error.target !== rule.$input && error.target?.tagName === "LINK";
      if (isLinkResourceError) return;
      console.warn(`[uber][links] Error filling "${rule.label}":`, error);
      if (shouldUpdateProgress) updateMissedProgress(rule.label);
    }
  };
}
export function createZipCodeFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async (rule, record, shouldUpdateProgress = true) => {
    try {
      let zipValue = null;
      for (const key of ZIP_KEYS) if (record[key] !== undefined && record[key] !== null && record[key] !== "") {
        zipValue = record[key];
        break;
      }
      if (!zipValue) {
        const {
          findValueInRecord
        } = await answerModule; // src/contents/methods/answer.js
        try {
          zipValue = findValueInRecord(rule.label, record);
        } catch (lookupError) {}
      }
      const value = Array.isArray(zipValue) ? zipValue[0] : zipValue;
      if (value == null || typeof value === "string" && value.trim() === "" || !rule.$input) {
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
        return;
      }
      const zipCode = String(value ?? "").trim();
      const filled = await fillInputTextField(rule.$input, zipCode, rule);
      const inputValue = rule.$input.value || "";
      if (filled && inputValue.trim()) {
        if (shouldUpdateProgress) updateFilledProgress(rule.label);
      } else if (shouldUpdateProgress) updateMissedProgress(rule.label);
    } catch (error) {
      console.warn(`[uber][zipcode] Error filling "${rule.label}":`, error);
      if (shouldUpdateProgress) updateMissedProgress(rule.label);
    }
  };
}
export function createDescriptionFieldOperationHandler(updateFilledProgress, updateMissedProgress) {
  return async (rule, record, shouldUpdateProgress = true) => {
    let descriptionValue;
    let matchedKey;
    for (const key of DESCRIPTION_KEYS) if (record.hasOwnProperty(key)) {
      const value = record[key];
      if (value != null && value !== "") {
        descriptionValue = value;
        matchedKey = key;
        break;
      }
    }
    if (descriptionValue == null || descriptionValue === "") {
      const recordKeys = Object.keys(record);
      for (const recordKey of recordKeys) {
        const normalizedRecordKey = recordKey.toLowerCase().trim();
        for (const descriptionKey of DESCRIPTION_KEYS) {
          const normalizedDescriptionKey = descriptionKey.toLowerCase().trim();
          const compactRecordKey = normalizedRecordKey.replace(/[()]/g, "").replace(/\s+/g, "");
          const compactDescriptionKey = normalizedDescriptionKey.replace(/[()]/g, "").replace(/\s+/g, "");
          if (compactRecordKey === compactDescriptionKey || normalizedRecordKey === normalizedDescriptionKey) {
            const matchedValue = record[recordKey];
            if (matchedValue != null && matchedValue !== "") {
              descriptionValue = matchedValue;
              matchedKey = recordKey;
              break;
            }
          }
        }
        if (descriptionValue != null && descriptionValue !== "") break;
      }
    }
    const description = Array.isArray(descriptionValue) ? descriptionValue[0] : descriptionValue;
    if (description == null || typeof description === "string" && description.trim() === "") {
      if (shouldUpdateProgress) updateMissedProgress(rule.label);
      return;
    }
    const filled = await fillInputTextField(rule.$input, String(description ?? ""), rule);
    if (filled === false) {
      if (shouldUpdateProgress) updateMissedProgress(rule.label);
      return;
    }
    const input = rule.$input;
    if (input) {
      const inputValue = (input.value || "").trim();
      const companyName = String(record.Company || record.company || "").trim();
      if (inputValue === companyName && companyName !== "" || !inputValue) {
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
        return;
      }
    }
    if (shouldUpdateProgress) updateFilledProgress(rule.label);
  };
}
export async function fillInputTextField(input, value, rule?) {
  if (!value || value.trim() === "") return false;
  const inputName = input.name || "";
  const isEndYearField = inputName.includes(".endDate.year");
  if (isEndYearField) {
    const form = input.closest("form");
    if (form) {
      const sectionMatch = inputName.match(/^(educations|experiences)\.(\d+)\./);
      if (sectionMatch) {
        const [, sectionName, sectionIndex] = sectionMatch;
        const startYearInput = form.querySelector(`input[name="${sectionName}.${sectionIndex}.startDate.year"]`);
        if (startYearInput) {
          for (let attempt = 0; attempt < FILL_INPUT_TEXT_FIELD_MAX_WAITS && (!startYearInput.value || startYearInput.value.trim() === ""); attempt++) await delay(100);
          if (!startYearInput.value || startYearInput.value.trim() === "") return false;
        }
        if (input.disabled || input.hasAttribute("disabled")) {
          const currentCheckbox = form.querySelector(`input[type="checkbox"][name="${sectionName}.${sectionIndex}.isCurrent"]`);
          if (currentCheckbox && currentCheckbox.checked && (currentCheckbox.click(), await delay(300), input.disabled)) return false;
        }
        if (startYearInput && startYearInput.value && value) {
          const startYear = parseInt(startYearInput.value, 10);
          const endYear = parseInt(value, 10);
          if (endYear < startYear) return false;
        }
      }
    }
  }
  if (input.disabled || input.hasAttribute("readonly")) return false;
  try {
    input.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
  } catch {}
  const safeDispatch = event => {
    try {
      input.dispatchEvent(event);
    } catch (dispatchError) {}
  };
  try {
    input.focus();
    safeDispatch(new FocusEvent("focusin", {
      bubbles: true
    }));
    await delay(50);
    const nativeValueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
    const setValue = nextValue => {
      try {
        if (nativeValueSetter) nativeValueSetter.call(input, nextValue);else input.value = nextValue;
      } catch (setterError) {
        input.value = nextValue;
      }
    };
    if (isEndYearField) {
      setValue("");
      safeDispatch(new Event("input", {
        bubbles: true,
        composed: true
      }));
      await delay(30);
      setValue(value);
      safeDispatch(new Event("input", {
        bubbles: true,
        composed: true
      }));
      try {
        const valueTracker = input?._valueTracker;
        if (valueTracker && valueTracker.setValue) {
          valueTracker.setValue("");
          valueTracker.setValue(value);
        }
      } catch (trackerError) {}
    } else {
      setValue("");
      safeDispatch(new Event("input", {
        bubbles: true,
        composed: true
      }));
      safeDispatch(new Event("change", {
        bubbles: true,
        composed: true
      }));
      await delay(30);
      setValue(value);
      safeDispatch(new Event("input", {
        bubbles: true,
        composed: true
      }));
      safeDispatch(new Event("change", {
        bubbles: true,
        composed: true
      }));
    }
    await delay(60);
    safeDispatch(new FocusEvent("focusout", {
      bubbles: true
    }));
    input.blur();
    await delay(60);
  } catch (error) {
    try {
      input.value = value;
      await delay(100);
    } catch (fallbackError) {
      return false;
    }
  }
  const currentValue = input.value || "";
  const expectedValue = value.trim();
  const actualValue = currentValue.trim();
  if (!actualValue) return false;
  const label = rule?.label || "";
  const isLink = isLinkField(label);
  if (isLink) {
    if (actualValue) {
      const normalizeLink = url => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "").toLowerCase().trim();
      const normalizedExpected = normalizeLink(expectedValue);
      const normalizedActual = normalizeLink(actualValue);
      if (normalizedActual === normalizedExpected) return true;
      if (normalizedActual && normalizedExpected) {
        const getHost = url => {
          const segments = url.split("/");
          return segments[0] || url;
        };
        const expectedHost = getHost(normalizedExpected);
        const actualHost = getHost(normalizedActual);
        if (actualHost === expectedHost || normalizedActual.includes(expectedHost) || normalizedExpected.includes(actualHost)) return true;
        normalizedActual.length;
        normalizedExpected.length;
        normalizedActual.length;
        normalizedExpected.length;
      }
      return true;
    }
    return false;
  }
  return actualValue === expectedValue || actualValue === expectedValue.slice(0, actualValue.length);
}
function normalizeMonth(value) {
  const trimmed = (value || "").trim();
  if (!trimmed) return trimmed;
  if (/^\d{1,2}$/.test(trimmed)) {
    const monthNumber = Number(trimmed);
    if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber).padStart(2, "0");
  }
  const lowerValue = trimmed.toLowerCase();
  return MONTH_NAME_TO_NUMBER[lowerValue] || trimmed;
}
function findSelectOption(options, value, isMonthField) {
  const exactChoice = findExactChoice(options, value, option => option.textContent);
  if (exactChoice || !isMonthField) return exactChoice;
  const normalizedMonth = normalizeMonth(value.trim().toLowerCase());
  if (normalizedMonth) return findExactChoice(options, normalizedMonth, monthOption => normalizeMonth((monthOption.textContent || "").trim().toLowerCase()));
}
export async function fillSelectField(rule, values) {
  const label = rule.label;
  const rawValue = Array.isArray(values) ? values?.[0] : values;
  if (rawValue == null) return;
  let targetValue = String(rawValue ?? "").trim();
  if (!targetValue) return;
  const isMonthField = label.toLowerCase().includes("month");
  if (isMonthField) targetValue = normalizeMonth(targetValue);
  const input = rule.$input;
  if (!input) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (input instanceof HTMLInputElement && input.getAttribute("role") === "combobox") {
    input.name;
    const isEndMonthField = label.toLowerCase().includes("end date") && label.toLowerCase().includes("month");
    let sectionName = null;
    let sectionIndex = null;
    if (isEndMonthField) {
      const form = input.closest("form");
      if (form) {
        const container = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement;
        const endYearInput = container?.querySelector<HTMLInputElement>('input[name$=".endDate.year"]');
        if (endYearInput) {
          const sectionMatch = endYearInput.name.match(/^(educations|experiences)\.(\d+)\./);
          if (sectionMatch) {
            const [, matchedSection, matchedIndex] = sectionMatch;
            sectionName = matchedSection;
            sectionIndex = matchedIndex;
            const startYearInput = form.querySelector<HTMLInputElement>(`input[name="${matchedSection}.${matchedIndex}.startDate.year"]`);
            if (startYearInput && (!startYearInput.value || startYearInput.value.trim() === "")) return;
            if (input.disabled) {
              const currentCheckbox = form.querySelector<HTMLInputElement>(`input[type="checkbox"][name="${matchedSection}.${matchedIndex}.isCurrent"]`);
              if (currentCheckbox && currentCheckbox.checked && (currentCheckbox.click(), await delay(300), input.disabled)) return;
            }
            if (startYearInput && startYearInput.value && endYearInput.value && targetValue) {
              const startYear = parseInt(startYearInput.value, 10);
              const endYear = parseInt(endYearInput.value, 10);
              if (endYear < startYear) return;
              if (endYear === startYear) {
                const startMonthInput = findStartMonthInput(form, matchedSection, matchedIndex, startYearInput);
                if (startMonthInput) {
                  for (let attempt = 0; attempt < FILL_SELECT_FIELD_MAX_WAITS && (!startMonthInput.value || startMonthInput.value.trim() === ""); attempt++) await delay(100);
                  if (startMonthInput.value && startMonthInput.value.trim() !== "") {
                    const startMonth = parseInt(normalizeMonth(startMonthInput.value), 10);
                    const endMonth = parseInt(normalizeMonth(targetValue), 10);
                    if (endMonth < startMonth) return;
                  }
                }
              }
            }
          }
        }
      }
    }
    if (input.disabled && !isEndMonthField) return;
    const openDropdown = async () => {
      const selectRoot = input.closest('[data-baseweb="select"]');
      const openTargets = [];
      if (selectRoot) {
        openTargets.push(selectRoot);
        const toggleButton = selectRoot.querySelector('[aria-haspopup="listbox"], [role="button"]');
        if (toggleButton) openTargets.push(toggleButton);
        const selectControl = selectRoot.querySelector('[data-baseweb="select"] [data-baseweb="select-control"], [data-baseweb="select-control"]');
        if (selectControl) openTargets.push(selectControl);
      }
      try {
        (selectRoot || input).scrollIntoView({
          block: "center",
          inline: "nearest"
        });
      } catch {}
      for (const openTarget of openTargets) {
        openTarget.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true
        }));
        openTarget.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true
        }));
        openTarget.dispatchEvent(new MouseEvent("mouseup", {
          bubbles: true
        }));
        openTarget.dispatchEvent(new MouseEvent("click", {
          bubbles: true
        }));
        openTarget.dispatchEvent(new PointerEvent("pointerup", {
          bubbles: true
        }));
        await delay(60);
        if (input.getAttribute("aria-expanded") === "true") break;
      }
      input.focus();
      input.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true
      }));
      input.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true
      }));
      input.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true
      }));
      input.click();
      input.dispatchEvent(new PointerEvent("pointerup", {
        bubbles: true
      }));
      await delay(60);
      if (input.getAttribute("aria-expanded") !== "true") {
        const dropdownIcon = (input.closest('[data-baseweb="select"]')?.querySelector('[data-baseweb="icon"]') || input.parentElement?.querySelector('svg[data-baseweb="icon"]')) as HTMLElement;
        dropdownIcon?.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true
        }));
        dropdownIcon?.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true
        }));
        dropdownIcon?.click?.();
        dropdownIcon?.dispatchEvent(new PointerEvent("pointerup", {
          bubbles: true
        }));
        await delay(80);
      }
      if (input.getAttribute("aria-expanded") !== "true") {
        const arrowDownEvent = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          code: "ArrowDown",
          bubbles: true
        });
        Object.defineProperty(arrowDownEvent, "keyCode", {
          get: () => 40
        });
        Object.defineProperty(arrowDownEvent, "which", {
          get: () => 40
        });
        input.dispatchEvent(arrowDownEvent);
        await delay(80);
      }
    };
    await openDropdown();
    const listbox = await waitForListbox(input);
    if (!listbox) {
      try {
        input.value = targetValue;
        input.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        await delay(120);
        const enterEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          bubbles: true
        });
        Object.defineProperty(enterEvent, "keyCode", {
          get: () => 13
        });
        Object.defineProperty(enterEvent, "which", {
          get: () => 13
        });
        input.dispatchEvent(enterEvent);
        await delay(120);
        if (input.value?.trim()) {
          input.blur();
          return;
        }
      } catch {}
      throw new FillError(`(Select) Listbox not found for label: "${label}"`);
    }
    const options = Array.from(listbox.querySelectorAll('[role="option"]'));
    if (options.length === 0) throw new FillError(`(Select) No options found for label: "${label}"`);
    const matchedOption = findSelectOption(options, targetValue, isMonthField);
    if (!matchedOption) throw new FillError(`(Select) No exact option found for "${targetValue}"`);
    const option = matchedOption;
    const clickTarget = option.firstElementChild || option;
    clickTarget.dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true
    }));
    clickTarget.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true
    }));
    clickTarget.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true
    }));
    clickTarget.dispatchEvent(new MouseEvent("click", {
      bubbles: true
    }));
    clickTarget.dispatchEvent(new PointerEvent("pointerup", {
      bubbles: true
    }));
    await delay(150);
    try {
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    } catch {}
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true
    }));
    input.blur();
    await delay(80);
    if (isEndMonthField && sectionName && sectionIndex) {
      const formElement = input.closest("form");
      if (formElement) {
        const startYearField = formElement.querySelector<HTMLInputElement>(`input[name="${sectionName}.${sectionIndex}.startDate.year"]`);
        const startMonthField = findStartMonthInput(formElement, sectionName, sectionIndex, startYearField);
        if (startMonthField && startYearField && startYearField.value) {
          let hasStartMonth = false;
          for (let check = 0; check < MAX_CHECKS; check++) {
            if (startMonthField.value && startMonthField.value.trim() !== "") {
              hasStartMonth = true;
              break;
            }
            await delay(100);
          }
          if (hasStartMonth) {
            startYearField.dispatchEvent(new Event("input", {
              bubbles: true
            }));
            startYearField.dispatchEvent(new Event("change", {
              bubbles: true
            }));
            await delay(50);
            startMonthField.dispatchEvent(new Event("input", {
              bubbles: true
            }));
            startMonthField.dispatchEvent(new Event("change", {
              bubbles: true
            }));
            await delay(50);
            const endYearField = formElement.querySelector(`input[name="${sectionName}.${sectionIndex}.endDate.year"]`);
            if (endYearField) {
              endYearField.dispatchEvent(new Event("input", {
                bubbles: true
              }));
              endYearField.dispatchEvent(new Event("change", {
                bubbles: true
              }));
              await delay(50);
            }
            input.dispatchEvent(new Event("input", {
              bubbles: true
            }));
            input.dispatchEvent(new Event("change", {
              bubbles: true
            }));
            await delay(100);
            const fieldContainer = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement;
            const errorCaption = fieldContainer?.querySelector('[data-baseweb="form-control-caption"]');
            if (errorCaption && errorCaption.textContent?.includes("End date must be equal to or after start date")) {
              input.blur();
              await delay(50);
              input.focus();
              await delay(50);
              input.dispatchEvent(new Event("input", {
                bubbles: true
              }));
              input.dispatchEvent(new Event("change", {
                bubbles: true
              }));
              await delay(100);
              input.blur();
            }
          }
        }
      }
    }
    return;
  }
  if (input instanceof HTMLSelectElement) {
    const selectOptions = Array.from(input.options);
    const lowerValue = targetValue.toLowerCase();
    const matchedSelectOption = selectOptions.find(option => (option.textContent || "").trim().toLowerCase() === lowerValue) || selectOptions.find(option => (option.value || "").trim().toLowerCase() === lowerValue);
    if (!matchedSelectOption) throw new FillError(`(Select) Option not found for label: "${label}"`);
    input.value = matchedSelectOption.value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(80);
    return;
  }
  if (input instanceof HTMLInputElement) {
    const filled = await fillInputTextField(input, targetValue, rule);
    if (!filled) throw new FillError(`(Select fallback to text) Failed to fill input for label: "${label}"`);
  }
}
export async function fillCheckboxField(rule, values) {
  const checkbox = rule.$checkboxs?.[0] || rule.$input;
  if (!checkbox || checkbox.disabled) return;
  const rawValue = Array.isArray(values) ? values?.[0] : values;
  if (rawValue == null) return;
  const normalizedValue = String(rawValue).trim().toLowerCase();
  const shouldCheck = normalizedValue === "yes" || normalizedValue === "true" || normalizedValue === "1" || normalizedValue === "y" || rawValue === true || rawValue === 1;
  if (!(checkbox.checked === shouldCheck)) {
    checkbox.click();
    await delay(120);
    if (!(rule.label !== "Current" || shouldCheck)) await delay(200);
  }
}
export async function fillRadioGroupFiled(rule, values) {
  const value = Array.isArray(values) ? values?.[0] : values;
  const isEmpty = value == null || typeof value === "string" && value.trim() === "";
  if (isEmpty && rule.required) throw new FillError(`(Radio) Required field "${rule.label}" has no value`);
  if (isEmpty) return;
  const normalizedValue = String(value).trim().toLowerCase();
  if (!normalizedValue) return;
  const input = rule.$input;
  const radioGroup = input?.closest('[role="radiogroup"]');
  const searchRoot = radioGroup || document;
  const radios = Array.from(searchRoot.querySelectorAll('input[type="radio"]'));
  const getRadioLabel = radio => {
    const labelElement = radio.closest('label[data-baseweb="radio"]');
    return (labelElement?.textContent || "").trim().toLowerCase();
  };
  const selectRadio = async radio => !(!radio || radio.disabled || radio.matches?.(":disabled")) && (!!radio.checked || (radio.click(), await delay(120), radio.isConnected !== false && !radio.disabled && !radio.matches?.(":disabled") && radio.checked));
  const matchedRadio = findExactChoice(radios, normalizedValue, getRadioLabel, radio => radio.value);
  if (!(await selectRadio(matchedRadio))) throw new FillError(`(Radio) No option "${value}" found for label: "${rule.label}". Available options: ${radios.map(radio => {
    const labelElement = radio.closest('label[data-baseweb="radio"]');
    return labelElement?.textContent?.trim() || radio.value || "unknown";
  }).join(", ")}`);
}
export async function fillConditionalZipCodeField(answer) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const residencyAnswer = (answer?.regular || {})[RESIDENCY_QUESTION];
  const residencyValue = String(Array.isArray(residencyAnswer) ? residencyAnswer?.[0] : residencyAnswer).trim().toLowerCase();
  const hasZipCode = !!(answer?.regular?.["Zip code"] || answer?.regular?.zipcode || answer?.regular?.zip_code);
  const hasZipWithoutAnswer = !residencyValue && hasZipCode;
  if (!residencyValue && !hasZipWithoutAnswer) return;
  const findResidencyRadioGroup = () => {
    const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
    const questionLabel = labels.find(label => (label.textContent || "").trim() === RESIDENCY_QUESTION);
    if (!questionLabel) return null;
    const container = questionLabel.closest('[data-baseweb="flex-grid-item"]') || questionLabel.closest('[data-baseweb="block"]') || questionLabel.parentElement;
    return container?.querySelector('[role="radiogroup"]');
  };
  const radioGroup = findResidencyRadioGroup();
  if (!radioGroup) return;
  const radios = Array.from(radioGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  const yesRadio = radios.find(radio => {
    const labelElement = radio.closest('label[data-baseweb="radio"]');
    const labelText = (labelElement?.textContent || "").trim().toLowerCase();
    return labelText.includes("yes");
  });
  if (yesRadio && !yesRadio.checked) {
    yesRadio.click();
    await delay(200);
  }
  const findZipInput = () => mainForm.querySelector('input[name*="zip"], input[name*="postal"], input[name*="postcode"]');
  const zipInput = await getTargetOrTimeout(() => {
    const candidateInput = findZipInput() as HTMLInputElement;
    return candidateInput && candidateInput.offsetParent !== null ? candidateInput : null;
  }, () => false, 30);
  if (!zipInput) return;
  const profileData = answer?.profile_data || answer?.profileData;
  const zipCodeValue = answer?.regular?.["Zip code"] || answer?.regular?.zipcode || answer?.regular?.zip_code || answer?.regular?.["Zip Code"] || answer?.regular?.["ZIP code"] || answer?.regular?.["ZIP Code"] || (profileData && typeof profileData === "object" ? profileData["Zip code"] || profileData.zipcode || profileData.zip_code || profileData["Zip Code"] || profileData["ZIP code"] || profileData["ZIP Code"] || (() => {
    for (const key in profileData) {
      const section = profileData[key];
      if (section && typeof section === "object" && !Array.isArray(section)) {
        const nestedZipCode = section["Zip code"] || section.zipcode || section.zip_code;
        if (nestedZipCode) return nestedZipCode;
      }
    }
    return null;
  })() : null);
  if (!zipCodeValue) return;
  const zipCode = String(Array.isArray(zipCodeValue) ? zipCodeValue[0] : zipCodeValue).trim();
  if (zipCode) {
    zipInput.value = zipCode;
    try {
      const valueTracker = zipInput?._valueTracker;
      if (valueTracker && valueTracker.setValue) {
        valueTracker.setValue("");
        valueTracker.setValue(zipCode);
      }
    } catch (error) {}
    zipInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    zipInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
  }
}
export async function fillConditionalAccommodationsQuestion(answer) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const checkedDisability = mainForm.querySelector<HTMLInputElement>('input[type="radio"][name="disability"]:checked');
  const disabilityValue = (checkedDisability?.value || "").toLowerCase();
  if (!disabilityValue) return;
  const hasDisability = disabilityValue.startsWith("yes") || disabilityValue.includes("prefer");
  if (!hasDisability) return;
  const accommodationsAnswer = (answer?.regular || {})[ACCOMMODATIONS_QUESTION];
  const accommodationsValue = String(Array.isArray(accommodationsAnswer) ? accommodationsAnswer?.[0] : accommodationsAnswer).trim().toLowerCase();
  if (!accommodationsValue) return;
  const findAccommodationsRadioGroup = () => {
    const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
    const questionLabel = labels.find(label => (label.textContent || "").includes("request accommodations"));
    if (!questionLabel) return null;
    const container = questionLabel.closest('[data-baseweb="block"]') || questionLabel.parentElement;
    return container?.querySelector('[role="radiogroup"]');
  };
  let radioGroup = null;
  for (let attempt = 0; attempt < WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS && !(radioGroup = findAccommodationsRadioGroup()); attempt++) await delay(100);
  if (!radioGroup) return;
  const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
  const matchedRadio = findExactChoice(radios, accommodationsValue, radio => radio.value);
  if (matchedRadio && !matchedRadio.checked) {
    matchedRadio.click();
    await delay(120);
  }
}
export function validateRequiredRadioGroups(progressTracker) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const requiredStatuses = progressTracker.fieldStatus.fieldRequiredStatus || [];
  for (const requiredField of requiredStatuses) if (requiredField.required && requiredField.type === "radio") {
    const label = requiredField.label;
    const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
    const matchedLabel = labels.find(labelElement => {
      const labelText = (labelElement.textContent || "").trim();
      return labelText === label;
    });
    if (!matchedLabel) continue;
    const container = matchedLabel.closest('[data-baseweb="flex-grid-item"]') || matchedLabel.closest('[data-baseweb="block"]') || matchedLabel.parentElement;
    const radioGroup = container?.querySelector('[role="radiogroup"]');
    if (!radioGroup) continue;
    const checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
    if (!checkedRadio) progressTracker.updateMissedProgress(label);
  }
}
export function checkConditionalZipCodeRequirement(progressTracker) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const zipInput = mainForm.querySelector<HTMLInputElement>('input[name*="zip"], input[name*="postal"], input[name*="postcode"]');
  if (!zipInput) return;
  const zipValue = zipInput.value?.trim() || "";
  const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
  const questionLabel = labels.find(labelElement => {
    const labelText = (labelElement.textContent || "").trim();
    return labelText === RESIDENCY_QUESTION;
  });
  if (!questionLabel) return;
  const container = questionLabel.closest('[data-baseweb="flex-grid-item"]') || questionLabel.closest('[data-baseweb="block"]') || questionLabel.parentElement;
  const radioGroup = container?.querySelector('[role="radiogroup"]');
  if (!radioGroup) return;
  const checkedYesRadio = Array.from(radioGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]')).find(radio => {
    const radioLabel = radio.closest('label[data-baseweb="radio"]');
    const radioText = (radioLabel?.textContent || "").trim().toLowerCase();
    return radioText.includes("yes") && radio.checked;
  });
  if (checkedYesRadio && !zipValue) progressTracker.updateMissedProgress(RESIDENCY_QUESTION);
}
export function checkConditionalAccommodationsRequirement(progressTracker) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
  const disabilityLabel = labels.find(labelElement => {
    const labelText = (labelElement.textContent || "").trim();
    return labelText === DISABILITY_QUESTION;
  });
  if (!disabilityLabel) return;
  const disabilityContainer = disabilityLabel.closest('[data-baseweb="flex-grid-item"]') || disabilityLabel.closest('[data-baseweb="block"]') || disabilityLabel.parentElement;
  const disabilityRadioGroup = disabilityContainer?.querySelector('[role="radiogroup"]');
  if (!disabilityRadioGroup) return;
  const checkedDisabilityRadio = disabilityRadioGroup.querySelector('input[type="radio"]:checked');
  if (!checkedDisabilityRadio) return;
  const radioLabel = checkedDisabilityRadio.closest('label[data-baseweb="radio"]');
  const disabilityAnswer = (radioLabel?.textContent || "").trim().toLowerCase();
  const needsAccommodations = disabilityAnswer.includes("yes") || disabilityAnswer.includes("prefer not to say");
  if (!needsAccommodations) return;
  const accommodationsLabel = labels.find(labelElement => {
    const labelText = (labelElement.textContent || "").trim();
    return labelText === ACCOMMODATIONS_QUESTION;
  });
  if (!accommodationsLabel) return;
  const accommodationsContainer = accommodationsLabel.closest('[data-baseweb="flex-grid-item"]') || accommodationsLabel.closest('[data-baseweb="block"]') || accommodationsLabel.parentElement;
  const accommodationsRadioGroup = accommodationsContainer?.querySelector('[role="radiogroup"]');
  if (!accommodationsRadioGroup) return;
  const checkedAccommodationsRadio = accommodationsRadioGroup.querySelector('input[type="radio"]:checked');
  if (!checkedAccommodationsRadio) progressTracker.updateMissedProgress(DISABILITY_QUESTION);
}
export function scrollToField(fieldLabel) {
  const mainForm = findMainForm();
  if (!mainForm) return;
  if (fieldLabel === "Employment" || fieldLabel.toLowerCase().includes("employment")) {
    const companyInput = mainForm.querySelector('input[name^="experiences."][name$=".companyName"]');
    if (companyInput) {
      const experienceBlock = companyInput.closest('[data-baseweb="block"]') || companyInput.closest('[data-baseweb="flex-grid"]') || companyInput.closest("fieldset") || companyInput.parentElement;
      if (experienceBlock) {
        experienceBlock.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
        return;
      }
    }
    const addExperienceButton = Array.from(mainForm.querySelectorAll("button")).find(button => (button.textContent || "").toLowerCase().includes("add experience"));
    if (addExperienceButton) {
      addExperienceButton.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      return;
    }
  }
  if (fieldLabel === "Education" || fieldLabel.toLowerCase().includes("education")) {
    const schoolInput = mainForm.querySelector('input[name^="educations."][name$=".schoolName"]');
    if (schoolInput) {
      const educationBlock = schoolInput.closest('[data-baseweb="block"]') || schoolInput.closest('[data-baseweb="flex-grid"]') || schoolInput.closest("fieldset") || schoolInput.parentElement;
      if (educationBlock) {
        educationBlock.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
        return;
      }
    }
    const addEducationButton = Array.from(mainForm.querySelectorAll("button")).find(button => (button.textContent || "").toLowerCase().includes("add education"));
    if (addEducationButton) {
      addEducationButton.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      return;
    }
  }
  const labels = Array.from(mainForm.querySelectorAll('label[data-baseweb="form-control-label"]'));
  const matchedLabel = labels.find(labelElement => {
    const labelText = (labelElement.textContent || "").trim();
    return labelText === fieldLabel || labelText.replace(/\s*\*\s*$/, "") === fieldLabel;
  });
  if (matchedLabel) {
    const container = matchedLabel.closest('[data-baseweb="flex-grid-item"]') || matchedLabel.closest('[data-baseweb="block"]') || matchedLabel.parentElement;
    if (container) {
      container.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      return;
    }
    matchedLabel.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
}
function buildSectionOperations(sectionName, rowIndex, rules, record, operationConfig, sequentialReporter, shouldReportSectionResults) {
  if (!shouldReportSectionResults) return getRegularOperations(rules, record, operationConfig, false);
  const sectionReporter = createSectionResultReporter(sectionName, sequentialReporter.forRecord(rowIndex, [{
    label: sectionName,
    children: rules
  }]));
  const row = sectionReporter.ensureRow(0, record);
  sectionReporter.emit();
  return rules.map(rule => async () => {
    let displayValue;
    try {
      const recordValue = findValueInRecordFromAnswer(rule.label, record);
      displayValue = (Array.isArray(recordValue) ? recordValue.join(", ") : String(recordValue ?? "")).trim() || undefined;
    } catch {}
    try {
      const operation = operationConfig[rule.type];
      const result = await operation?.(rule, record, false);
      sectionReporter.updateField(row, rule.label, displayValue, operation && displayValue && result !== false ? "filled" : "missed");
    } catch (error) {
      sectionReporter.updateField(row, rule.label, displayValue, error instanceof SkippedError ? "skipped" : "missed");
      throw error;
    } finally {
      sectionReporter.emit();
    }
  });
}
export async function fillEducationAndEmploymentSections(answer, taskQueue, operationConfig, getEducationRules, getEmploymentRules, sortEducationFields, sortEmploymentFields, callbacks) {
  const educationReporter = createSequentialSectionResultReporter("education", {
    updateSectionResult: callbacks?.onSectionResultChanged
  }, "Education");
  const employmentReporter = createSequentialSectionResultReporter("employment", {
    updateSectionResult: callbacks?.onSectionResultChanged
  }, "Employment");
  try {
    taskQueue.add(async () => {
      try {
        await reinitializeEducationAndEmployment();
      } catch (error) {}
    });
    taskQueue.add(async () => {
      try {
        await addEducationSection(answer?.education?.length || 0);
      } catch (error) {}
    });
    taskQueue.add(async () => {
      try {
        await addExperienceSection(answer?.workExperience?.length || 0);
      } catch (error) {}
    });
    await taskQueue.run();
    await delay(300);
    const educationOperations = [];
    const employmentOperations = [];
    try {
      const educationRules = getEducationRules();
      const educations = answer?.education || [];
      if (educationRules.length > 0 && educations.length > 0) {
        const educationSection = educationRules[0];
        const educationRows = educationSection.children || [];
        for (let educationIndex = 0; educationIndex < educations.length; educationIndex++) {
          const educationRecord = educations[educationIndex];
          if (educationIndex >= educationRows.length) continue;
          const educationRow = educationRows[educationIndex];
          if (educationRow && educationRow.children) {
            const sortedEducationRules = sortEducationFields(educationRow.children);
            if (educationRecord["End Date - Year"] || educationRecord["End Date - Month"]) educationRecord.Current = "No";
            educationOperations.push(...buildSectionOperations("education", educationIndex, sortedEducationRules, educationRecord, operationConfig, educationReporter, !!callbacks?.onSectionResultChanged));
          }
        }
      }
    } catch (error) {}
    try {
      const employmentRules = getEmploymentRules();
      const workExperiences = answer?.workExperience || [];
      if (employmentRules.length > 0 && workExperiences.length > 0) {
        const employmentSection = employmentRules[0];
        const employmentRows = employmentSection.children || [];
        for (let employmentIndex = 0; employmentIndex < workExperiences.length; employmentIndex++) {
          const experienceRecord = workExperiences[employmentIndex];
          if (employmentIndex >= employmentRows.length) continue;
          const employmentRow = employmentRows[employmentIndex];
          if (employmentRow && employmentRow.children) {
            const sortedEmploymentRules = sortEmploymentFields(employmentRow.children);
            if (experienceRecord["End Date - Year"] || experienceRecord["End Date - Month"]) experienceRecord.Current = "No";
            employmentOperations.push(...buildSectionOperations("employment", employmentIndex, sortedEmploymentRules, experienceRecord, operationConfig, employmentReporter, !!callbacks?.onSectionResultChanged));
          }
        }
      }
    } catch (error) {}
    for (const operation of [...educationOperations, ...employmentOperations]) taskQueue.add(async () => {
      try {
        await operation();
      } catch (error) {}
    });
    await taskQueue.run();
    if (educationOperations.length > 0) callbacks?.onEducationCompleted?.();
    if (employmentOperations.length > 0) callbacks?.onEmploymentCompleted?.();
  } catch (error) {}
}
