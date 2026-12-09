import { findExactChoice } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { isCompensationField, cleanCompensationValue, isDateSelectField, resolveDegreeValue, getStateProvinceCandidates } from "./answers";
import { getEmployerFromRecord } from "./normalizers";
import { MAX_RETRIES, UPLOAD_TIMEOUT_MS, HTML_TAG_PATTERN } from "../../constants/sites/jobscore";
export { normalizeJobScoreWorkExperienceRecord, normalizeWorkExperienceRecords } from "./normalizers";
let filledElements = new WeakMap();
export function resetFilledElementsForNewRun() {
  filledElements = new WeakMap();
}
function getFirstAnswerText(answer) {
  const firstValue = Array.isArray(answer) ? answer[0] : answer;
  return String(firstValue ?? "").trim();
}
async function waitForElementVisible(element, options) {
  const maxWait = options?.maxWait ?? 20;
  const pollMs = options?.pollMs ?? 100;
  const checkLayout = options?.checkLayout ?? false;
  let attempts = 0;
  while (attempts < maxWait) {
    const display = window.getComputedStyle(element).display;
    const hasLayoutBox = typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
    const isVisible = display !== "none" && (!checkLayout || hasLayoutBox);
    if (isVisible) return true;
    await delay(pollMs);
    attempts++;
  }
  const finalDisplay = window.getComputedStyle(element).display;
  const finalHasLayoutBox = typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
  const isFinallyVisible = finalDisplay !== "none" && (!checkLayout || finalHasLayoutBox);
  return isFinallyVisible;
}
function getStateDebugSnapshot(select) {
  let display = "unavailable";
  try {
    display = window.getComputedStyle(select).display;
  } catch (error) {}
  const formGroup = select.closest(".js-form-group");
  const hiddenInput = formGroup?.querySelector('input[type="hidden"][name*="home_state"], input[type="hidden"][id*="home_state"]');
  const selectedOption = select.options?.[select.selectedIndex];
  const liveNode = select.id ? document.getElementById(select.id) : null;
  return {
    id: select.id,
    name: select.name,
    tagName: select.tagName,
    value: select.value,
    selectedIndex: select.selectedIndex,
    selectedText: selectedOption?.textContent?.trim() || "",
    optionCount: select.options?.length ?? 0,
    display,
    offsetParentPresent: select.offsetParent !== null,
    layoutRectCount: typeof select.getClientRects === "function" ? select.getClientRects().length : null,
    isConnected: select.isConnected,
    sameLiveNode: select.id ? liveNode === select : null,
    hiddenValue: hiddenInput?.value ?? null,
    hiddenId: hiddenInput?.id ?? null,
    hiddenName: hiddenInput?.name ?? null
  };
}
function logStateDebug(stage, payload) {
  try {
    console.info(`[JobScore][State][debug] ${stage}`, JSON.stringify(payload));
  } catch (error) {
    console.info(`[JobScore][State][debug] ${stage}`, "payload-unserializable");
  }
}
function isElementVisible(element) {
  const style = window.getComputedStyle(element);
  const hasLayoutBox = typeof element.getClientRects !== "function" || element.getClientRects().length > 0;
  return style.display !== "none" && style.visibility !== "hidden" && hasLayoutBox;
}
function findFirstBySelectors(selectors, root = document) {
  for (const selector of selectors) try {
    const element = root.querySelector(selector);
    if (element) return element;
  } catch (error) {}
  return null;
}
async function clickAddButtonUntilCount(addButton, itemSelector, targetCount, options?) {
  const root = options?.root ?? document;
  const delayAfterClick = options?.delayAfterClick ?? 300;
  const retryWithEvents = options?.retryWithEvents ?? true;
  const initialCount = root.querySelectorAll(itemSelector).length;
  if (initialCount >= targetCount) return;
  const clicksNeeded = targetCount - initialCount;
  for (let i = 0; i < clicksNeeded; i++) try {
    addButton.click();
    await delay(delayAfterClick);
    const countAfterClick = root.querySelectorAll(itemSelector).length;
    if (retryWithEvents && countAfterClick <= initialCount + i) {
      addButton.dispatchEvent(new MouseEvent("click", {
        bubbles: true,
        cancelable: true
      }));
      await delay(delayAfterClick);
      const countAfterEvents = root.querySelectorAll(itemSelector).length;
      if (countAfterEvents <= initialCount + i) {
        addButton.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true
        }));
        await delay(50);
        addButton.dispatchEvent(new MouseEvent("mouseup", {
          bubbles: true
        }));
        await delay(50);
        addButton.dispatchEvent(new MouseEvent("click", {
          bubbles: true
        }));
        await delay(delayAfterClick);
      }
    }
    await delay(500);
  } catch (error) {}
}
export function isStateProvinceField(element, label?, ruleLabel?) {
  if (typeof element.closest === "function" && element.closest('.js-section-questions, [data-context="custom-question"]')) return false;
  const elementId = element.id?.toLowerCase() || "";
  const elementName = element.name?.toLowerCase() || "";
  return elementId.includes("home_state") || elementId.includes("state") && !elementId.includes("work_authorization") || elementName.includes("home_state") || elementName.includes("state") && !elementName.includes("work_authorization") || isStateProvinceLabel(label) || isStateProvinceLabel(ruleLabel);
}
function isStateProvinceLabel(label) {
  const normalizedLabel = (label || "").trim().toLowerCase();
  return !(!normalizedLabel || normalizedLabel.includes("?")) && /^(state|province)\b/.test(normalizedLabel);
}
export async function fillInputTextField(input, value) {
  const isEditable = () => input?.isConnected && !input.matches(":disabled") && !input.readOnly && !input.closest('[aria-disabled="true"]');
  if (!isEditable() || typeof value !== "string" || !value.trim()) return false;
  const fieldInfo = {
    id: input.id,
    name: input.name,
    type: input.type,
    label: input.closest(".js-form-group")?.querySelector("label")?.textContent?.trim() || "",
    value
  };
  const isNumericCompensation = isCompensationField(fieldInfo.label) && (input.type === "number" || input.classList.contains("js-number") || input.closest(".js-form-group")?.getAttribute("data-candidate-question-type") === "number");
  if (isCompensationField(fieldInfo.label) && !(value = cleanCompensationValue(value, fieldInfo.label))) return !isNumericCompensation && undefined;
  if (isNumericCompensation && !/^\d+(?:\.\d+)?$/.test(value)) return false;
  const isFilledCorrectly = () => isEditable() && input.value === value && input.checkValidity() && input.getAttribute("aria-invalid") !== "true";
  const filledRecord = filledElements.get(input);
  if (filledRecord && filledRecord.value === value && isFilledCorrectly()) return true;
  const isEmployerField = input.name?.toLowerCase().includes("employer") || input.name?.toLowerCase().includes("company");
  if (!isNumericCompensation && !isEmployerField && filledRecord && filledRecord.value === input.value && input.value === value && isFilledCorrectly()) return true;
  const isCustomQuestion = input.closest(".js-section-questions") !== null;
  if (isCustomQuestion) {
    const isHidden = window.getComputedStyle(input).display === "none";
    if (isHidden) {
      const becameVisible = await waitForElementVisible(input, {
        maxWait: 20,
        pollMs: 100
      });
      if (!becameVisible) return false;
    }
  }
  input.focus();
  await delay(100);
  return !!isEditable() && (input.value = "", input.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), !!isEditable() && (input.value = value, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), await delay(100), !!isFilledCorrectly() && (filledElements.set(input, {
    value: input.value,
    timestamp: Date.now()
  }), true)));
}
async function fillCheckboxQuestion(questionContainer, rule, answer) {
  const answerText = getFirstAnswerText(answer);
  if (!answerText) return true;
  const isCustomQuestion = questionContainer.closest(".js-section-questions") !== null;
  if (isCustomQuestion) {
    const isHidden = window.getComputedStyle(questionContainer).display === "none";
    if (isHidden) {
      const becameVisible = await waitForElementVisible(questionContainer, {
        maxWait: 20,
        pollMs: 100
      });
      if (!becameVisible) return false;
    }
  }
  const checkboxes = questionContainer.querySelectorAll('input[type="checkbox"]');
  const answerLower = answerText.toLowerCase();
  const checkboxOptions = Array.from(checkboxes).flatMap(checkbox => {
    const checkboxId = checkbox.id;
    let optionText = "";
    if (checkboxId) {
      const label = document.querySelector(`label[for="${checkboxId}"]`);
      if (label && label.textContent) optionText = label.textContent.trim();
    }
    if (!optionText) {
      const checkboxContainer = checkbox.closest(".js-checkbox-container");
      if (checkboxContainer) {
        const controlLabel = checkboxContainer.querySelector("label.js-control-label");
        if (controlLabel && controlLabel.textContent) optionText = controlLabel.textContent.trim();
      }
    }
    return optionText ? [{
      checkbox,
      optionTextLower: optionText.toLowerCase()
    }] : [];
  });
  const exactMatches = checkboxOptions.filter(({
    optionTextLower
  }) => optionTextLower === answerLower);
  const matches = exactMatches.length > 0 ? exactMatches : checkboxOptions.filter(({
    optionTextLower
  }) => optionTextLower.includes(answerLower) || answerLower.includes(optionTextLower));
  if (matches.length !== 1) return false;
  const previousCheckedStates = checkboxOptions.map(({
    checkbox
  }) => !!checkbox.checked);
  const [{
    checkbox: targetCheckbox
  }] = matches;
  for (const {
    checkbox: otherCheckbox
  } of checkboxOptions) if (otherCheckbox !== targetCheckbox && otherCheckbox.checked) {
    otherCheckbox.click();
    await delay(100);
  }
  if (!targetCheckbox.checked) {
    targetCheckbox.click();
    await delay(100);
  }
  const isSelectionCorrect = targetCheckbox.checked && checkboxOptions.every(({
    checkbox
  }) => checkbox === targetCheckbox || !checkbox.checked);
  if (!isSelectionCorrect) {
    for (const [index, {
      checkbox: restoredCheckbox
    }] of checkboxOptions.entries()) if (restoredCheckbox.checked !== previousCheckedStates[index]) {
      restoredCheckbox.click();
      await delay(100);
    }
    return false;
  }
  filledElements.set(questionContainer, {
    value: answerText,
    timestamp: Date.now()
  });
  return true;
}
export async function fillSelectField(rule, value) {
  const input = rule.$input;
  const label = (input.closest(".js-form-group")?.querySelector("label")?.textContent?.trim() || rule.label || "") ?? "";
  let checkboxQuestion = null;
  if (input instanceof HTMLElement) checkboxQuestion = input.classList.contains("js-checkbox-question") && input.getAttribute("data-candidate-question-type") === "checkbox" ? input : input.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
  if (checkboxQuestion) return fillCheckboxQuestion(checkboxQuestion, rule, value);
  if (Array.isArray(value) && new Set(value.map(item => String(item ?? "").trim().toLowerCase())).size > 1) return false;
  const select = input;
  if (!select) return false;
  const fieldInfo = {
    id: select.id,
    name: select.name,
    label,
    value,
    currentSelectedIndex: select.selectedIndex,
    currentValue: select.value
  };
  const targetValue = getFirstAnswerText(value);
  const isStateField = isStateProvinceField(select, label, rule.label);
  if (isStateField) logStateDebug("fill:start", {
    label: label || rule.label || "",
    target: targetValue,
    ...getStateDebugSnapshot(select)
  });
  if (isStateField) {
    if (select.tagName === "INPUT") {
      const textInput = select;
      await fillInputTextField(textInput, targetValue);
      return true;
    }
    const internationalRegion = document.getElementById("region_international");
    if (internationalRegion && isElementVisible(internationalRegion)) {
      const internationalInput = internationalRegion.querySelector('input[type="text"], input[autocomplete="address-level1"]');
      if (internationalInput) {
        await fillInputTextField(internationalInput, targetValue);
        return true;
      }
    }
    const formGroup = select.closest(".js-form-group");
    if (formGroup) {
      const regionInput = formGroup.querySelector('input[type="text"][autocomplete="address-level1"], input[type="text"][id*="region"], input[type="text"][name*="region"]');
      const isRegionInputVisible = !!regionInput && isElementVisible(regionInput);
      if (regionInput && regionInput !== select && isRegionInputVisible) {
        logStateDebug("fill:use-international-input", {
          reason: "visible-form-group-input",
          ...getStateDebugSnapshot(select)
        });
        await fillInputTextField(regionInput, targetValue);
        return true;
      }
      if (regionInput && !isRegionInputVisible) logStateDebug("fill:skip-hidden-international-input", {
        reason: "no-visible-layout",
        inputId: regionInput.id,
        inputValue: regionInput.value,
        inputDisplay: window.getComputedStyle(regionInput).display,
        inputLayoutRectCount: typeof regionInput.getClientRects === "function" ? regionInput.getClientRects().length : null,
        ...getStateDebugSnapshot(select)
      });
    }
  }
  if (select.tagName !== "SELECT" && !isStateField) return false;
  const filledRecord = filledElements.get(select);
  if (filledRecord && filledRecord.value === targetValue && select.value === targetValue || select.value === targetValue) return true;
  const isCustomQuestion = select.closest(".js-section-questions") !== null;
  const computedDisplay = window.getComputedStyle(select).display;
  const hasLayoutBox = typeof select.getClientRects !== "function" || select.getClientRects().length > 0;
  const isHidden = computedDisplay === "none" || !hasLayoutBox;
  if (isStateField) logStateDebug("fill:layout-check", {
    isHidden,
    computedDisplay,
    hasLayoutBox,
    ...getStateDebugSnapshot(select)
  });
  if (isHidden) {
    const becameVisible = await waitForElementVisible(select, {
      maxWait: 20,
      pollMs: 100,
      checkLayout: true
    });
    if (!becameVisible) {
      console.warn("[JobScore][State] control did not become laid out", {
        id: select.id,
        label,
        target: targetValue,
        display: computedDisplay,
        hasLayoutBox
      });
      logStateDebug("fill:layout-timeout", {
        label: label || rule.label || "",
        target: targetValue,
        ...getStateDebugSnapshot(select)
      });
      return false;
    }
  }
  if (select.tagName === "SELECT") {
    let rawValue = Array.isArray(value) ? value[0] : value;
    const selectName = select.name?.toLowerCase() || "";
    const labelLower = fieldInfo.label.toLowerCase();
    if (rawValue == null || String(rawValue).trim() === "") {
      const isDateRangeField = selectName.includes("start") || selectName.includes("end") || selectName.includes("year") || labelLower.includes("start") || labelLower.includes("end") || labelLower.includes("year");
      if (isDateRangeField) return true;
      rawValue = "";
    }
    let optionTarget = String(rawValue).trim();
    const isDateSelect = isDateSelectField(select, selectName, labelLower);
    const isDegreeField = selectName.includes("degree_id") || selectName.includes("degree") && !selectName.includes("major");
    if (isDegreeField) optionTarget = resolveDegreeValue(optionTarget);
    if (isDateSelect) {
      const dateValueLower = optionTarget.toLowerCase();
      if (dateValueLower === "present" || dateValueLower === "current" || dateValueLower === "now" || dateValueLower.includes("present")) optionTarget = "to_present";else {
        const yearMatch = optionTarget.match(/\b(\d{4})\b/);
        if (yearMatch) {
          const year = yearMatch[1];
          optionTarget = year;
        }
      }
    }
    const stateCandidates = isStateField ? getStateProvinceCandidates(optionTarget) : null;
    for (let i = 0; i < select.options.length; i++) {
      const option = select.options[i];
      const optionText = (option.textContent?.trim() || option.value).toLowerCase();
      const optionValue = option.value.toLowerCase();
      const optionTargetLower = optionTarget.toLowerCase();
      if (optionValue && optionValue !== "" && optionText !== "- select -" && optionText !== "select" && optionText !== "-select-" && optionText !== "select..." && (optionText === optionTargetLower || optionValue === optionTargetLower || option.value === optionTarget)) {
        if (isStateField) logStateDebug("fill:option-match", {
          matchType: "exact",
          optionIndex: i,
          optionText: option.textContent?.trim() || "",
          optionValue: option.value,
          ...getStateDebugSnapshot(select)
        });
        select.selectedIndex = i;
        select.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        select.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        const settleDelay = isCustomQuestion ? 500 : 100;
        await delay(settleDelay);
        if (isStateField) logStateDebug("fill:after-events", getStateDebugSnapshot(select));
        if (isStateField) {
          const isCommitted = await commitStateSelection(select, option.value);
          logStateDebug("fill:state-commit", {
            committed: isCommitted,
            selectedValue: option.value,
            ...getStateDebugSnapshot(select)
          });
          if (!isCommitted) return false;
        }
        if (select.value !== option.value || select.selectedIndex !== i) {
          filledElements.delete(select);
          return false;
        }
        filledElements.set(select, {
          value: select.value,
          timestamp: Date.now()
        });
        return true;
      }
    }
    if (stateCandidates && stateCandidates.length > 0) {
      const normalizedCandidates = stateCandidates.map(candidate => candidate.toLowerCase().trim());
      for (let j = 0; j < select.options.length; j++) {
        const candidateOption = select.options[j];
        const candidateOptionText = (candidateOption.textContent?.trim() || candidateOption.value).toLowerCase();
        const candidateOptionValue = candidateOption.value.toLowerCase();
        if (!candidateOptionValue || candidateOptionValue === "" || candidateOptionText === "- select -" || candidateOptionText === "select" || candidateOptionText === "-select-" || candidateOptionText === "select...") continue;
        const isExactMatch = normalizedCandidates.some(candidate => candidateOptionText === candidate || candidateOptionValue === candidate || (candidateOption.value || "").toLowerCase() === candidate);
        const isPartialMatch = normalizedCandidates.some(candidate => candidateOptionText.includes(candidate) || candidate.includes(candidateOptionText) || candidateOptionValue.includes(candidate) || candidate.includes(candidateOptionValue));
        if (isExactMatch || isPartialMatch) {
          logStateDebug("fill:option-match", {
            matchType: isExactMatch ? "candidate-exact" : "candidate-partial",
            optionIndex: j,
            optionText: candidateOption.textContent?.trim() || "",
            optionValue: candidateOption.value,
            candidates: stateCandidates,
            ...getStateDebugSnapshot(select)
          });
          select.selectedIndex = j;
          select.dispatchEvent(new Event("change", {
            bubbles: true
          }));
          select.dispatchEvent(new Event("input", {
            bubbles: true
          }));
          const commitDelay = isCustomQuestion ? 500 : 100;
          await delay(commitDelay);
          logStateDebug("fill:after-events", getStateDebugSnapshot(select));
          if (!(await commitStateSelection(select, candidateOption.value))) {
            logStateDebug("fill:state-commit", {
              committed: false,
              selectedValue: candidateOption.value,
              ...getStateDebugSnapshot(select)
            });
            return false;
          }
          logStateDebug("fill:state-commit", {
            committed: true,
            selectedValue: candidateOption.value,
            ...getStateDebugSnapshot(select)
          });
          filledElements.set(select, {
            value: select.value,
            timestamp: Date.now()
          });
          return true;
        }
      }
    }
  }
  if (isStateField) logStateDebug("fill:no-match", {
    label: label || rule.label || "",
    target: targetValue,
    ...getStateDebugSnapshot(select)
  });
  return false;
}
async function commitStateSelection(select, selectedValue) {
  if (!isStateProvinceField(select)) return true;
  logStateDebug("state:commit-start", {
    selectedValue,
    ...getStateDebugSnapshot(select)
  });
  const getHiddenInput = () => {
    const formGroup = select.closest(".js-form-group");
    return formGroup?.querySelector('input[type="hidden"][name*="home_state"], input[type="hidden"][id*="home_state"]');
  };
  const syncHiddenInput = () => {
    const hiddenInput = getHiddenInput();
    if (hiddenInput) {
      hiddenInput.value = selectedValue;
      hiddenInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      hiddenInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      logStateDebug("state:hidden-sync", {
        selectedValue,
        ...getStateDebugSnapshot(select)
      });
    }
  };
  const isCommitted = () => {
    const hiddenInput = getHiddenInput();
    return select.value === selectedValue && (!hiddenInput || hiddenInput.value === selectedValue);
  };
  syncHiddenInput();
  await delay(300);
  logStateDebug("state:after-initial-wait", {
    committed: isCommitted(),
    ...getStateDebugSnapshot(select)
  });
  let retryCount = 0;
  while (retryCount < MAX_RETRIES && !isCommitted()) {
    logStateDebug("state:retry", {
      retryCount,
      selectedValue,
      ...getStateDebugSnapshot(select)
    });
    const optionIndex = Array.from(select.options).findIndex(option => option.value === selectedValue);
    if (optionIndex >= 0) {
      select.selectedIndex = optionIndex;
      select.value = selectedValue;
      syncHiddenInput();
      select.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      select.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      await delay(300);
    }
    retryCount++;
  }
  const committed = isCommitted();
  logStateDebug("state:commit-end", {
    committed,
    retryCount,
    selectedValue,
    ...getStateDebugSnapshot(select)
  });
  return committed;
}
export async function fillCheckboxField(rule, value) {
  const checkbox = rule.$input;
  const normalizedValues = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim().toLowerCase());
  if (!normalizedValues.length || normalizedValues.some(normalizedValue => !["yes", "true", "no", "false"].includes(normalizedValue))) return false;
  const checkedStates = normalizedValues.map(normalizedValue => normalizedValue === "yes" || normalizedValue === "true");
  if (checkedStates.some(checkedState => checkedState !== checkedStates[0])) return false;
  const shouldCheck = checkedStates[0];
  const isEditable = () => checkbox?.isConnected && !checkbox.matches(":disabled") && !checkbox.closest('[aria-disabled="true"]');
  return !!isEditable() && (checkbox.checked !== shouldCheck && (checkbox.click(), await delay(100)), isEditable() && checkbox.checked === shouldCheck && checkbox.checkValidity() && checkbox.getAttribute("aria-invalid") !== "true");
}
function getRadioLabelText(radio) {
  return radio.labels?.[0]?.textContent?.trim() || radio.closest("label")?.textContent?.trim() || (radio.nextElementSibling?.tagName === "LABEL" ? radio.nextElementSibling.textContent?.trim() : "") || "";
}
export async function fillRadioGroupFiled(rule, value) {
  const radios = Array.from(rule.$radioParent?.querySelectorAll('input[type="radio"]') || []);
  return fillRadioField({
    ...rule,
    $input: radios
  }, value);
}
export async function fillRadioField(rule, value) {
  const answerText = getFirstAnswerText(value);
  if (!answerText) return false;
  const radios = rule.$input;
  if (!Array.isArray(radios) || !radios.length) return false;
  const matchedRadio = findExactChoice(radios, answerText, getRadioLabelText, radio => radio.value);
  return !(!matchedRadio?.isConnected || matchedRadio.matches(":disabled")) && (matchedRadio.checked || (matchedRadio.click(), await delay(100)), matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked);
}
function getResumeFileInput() {
  return document.getElementById("resume_document");
}
export function isResumeOnlyPage() {
  const hasResumeInput = getResumeFileInput() !== null || document.querySelector('input[type="file"][data-context="resume-document-input"]') !== null;
  const hasOtherSections = document.querySelector(".js-area-container.contact") !== null || document.querySelector(".js-section-cover-letter") !== null || document.querySelector(".js-area-container.experience") !== null || document.querySelector(".js-area-container.education") !== null || document.querySelector(".js-section-questions") !== null;
  return hasResumeInput && !hasOtherSections;
}
export function getResumeOnlyPageRequiredFields(requiredFields) {
  return requiredFields?.length ? requiredFields : [{
    label: "Resume/CV",
    required: true,
    type: "file"
  }];
}
export function restoreResumeProgressAfterRulesUpdate(params) {
  const {
    resumeStatusBefore,
    wasResumeFilled,
    updateFieldRequiredStatus,
    updateFilledProgress
  } = params;
  if (wasResumeFilled || resumeStatusBefore) {
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: resumeStatusBefore?.required ?? true
    });
    if (wasResumeFilled) updateFilledProgress("Resume/CV");
  }
}
export async function executeResumeUpload(params) {
  const {
    resumeInfo,
    updateFieldRequiredStatus,
    updateFilledProgress,
    updateMissedProgress,
    disableUploadResume
  } = params;
  if (disableUploadResume) {
    await removeResume();
    updateMissedProgress("Resume/CV");
  } else {
    await removeResume();
    await uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress);
  }
}
function getResumeSection() {
  const resumeSections = document.querySelectorAll(".js-section-resume");
  if (resumeSections.length === 1) return resumeSections[0];
  const loadResumeForm = document.querySelector("form#loadResume");
  return loadResumeForm?.querySelector('#resume_document, input[data-context="resume-document-input"]') ? loadResumeForm : null;
}
function hasAttachedResumeIn(resumeSection) {
  return !!resumeSection && (!!resumeSection.querySelector("input#resume_id")?.value.trim() || Array.from(resumeSection.querySelectorAll("a[href]")).some(link => link.origin === "https://careers.jobscore.com" && /^\/apply_flow\/resumes\/[^/]+\/download\/?$/.test(link.pathname)));
}
export function hasJobScoreAttachedResume() {
  return hasAttachedResumeIn(getResumeSection());
}
export function syncResumeFilledProgress(updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = getResumeFileInput() as HTMLInputElement;
  const hasSelectedFile = resumeInput?.files != null && resumeInput.files.length > 0;
  const resumeSection = getResumeSection();
  const hasFileName = Array.from(resumeSection?.querySelectorAll('.fileupload-filename, .file-name, [class*="file-name"], [class*="filename"]') ?? []).some(fileNameElement => !!fileNameElement.textContent?.trim());
  if (hasSelectedFile || hasFileName || hasAttachedResumeIn(resumeSection)) {
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    updateFilledProgress("Resume/CV");
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const documentRadio = document.querySelector<HTMLInputElement>('input.resume_radio_button[value="document"], input#doc_radio_button[value="document"]');
  if (documentRadio && !documentRadio.checked) {
    documentRadio.click();
    await delay(100);
  }
  let fileInput = getResumeFileInput();
  if (!fileInput) fileInput = document.querySelector('input[type="file"][data-context="resume-document-input"]');
  if (!fileInput) fileInput = document.querySelector('input[type="file"][accept*=".pdf"]');
  if (!fileInput) return;
  const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
  await uploadFiles(fileInput, resumeDataTransfer, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  let isUploaded = false;
  const startTime = Date.now();
  while (!isUploaded && Date.now() - startTime < UPLOAD_TIMEOUT_MS) {
    const fileNameElement = document.querySelector('.fileupload-filename, .file-name, [class*="file-name"], [class*="filename"]');
    if (fileNameElement && fileNameElement.textContent && fileNameElement.textContent.trim()) {
      isUploaded = true;
      break;
    }
    const currentResumeInput = getResumeFileInput();
    if (!currentResumeInput || window.getComputedStyle(currentResumeInput).display === "none") {
      const uploadedIndicator = document.querySelector('[class*="uploaded"], [class*="file-uploaded"], [class*="resume-uploaded"]');
      if (uploadedIndicator) {
        isUploaded = true;
        break;
      }
    }
    const progressBar = document.querySelector('[class*="progress"], [class*="upload-progress"], .progress-bar');
    if (!progressBar || window.getComputedStyle(progressBar).display === "none") {
      await delay(500);
      isUploaded = true;
      break;
    }
    await delay(200);
  }
  if (isUploaded) {
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    updateFilledProgress("Resume/CV");
    await delay(200);
  } else {
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    updateFilledProgress("Resume/CV");
  }
}
export async function removeResume() {
  const resumeSection = getResumeSection();
  if (!resumeSection) return;
  const deleteButtons = Array.from(resumeSection.querySelectorAll<HTMLButtonElement>('button[aria-label="Delete"], button[class*="delete"]')).filter(button => button.isConnected && !button.matches(":disabled"));
  if (deleteButtons.length !== 1) return;
  const isVisible = element => {
    const style = window.getComputedStyle(element);
    return element.getClientRects().length > 0 && style.display !== "none" && style.visibility !== "hidden" && style.visibility !== "collapse";
  };
  const visibleButtonsBefore = new Set(Array.from(resumeSection.querySelectorAll("button")).filter(isVisible));
  deleteButtons[0].click();
  await delay(500);
  if (!resumeSection.isConnected) return;
  const confirmButtons = Array.from(resumeSection.querySelectorAll("button")).filter(button => button.isConnected && !visibleButtonsBefore.has(button) && !button.matches(":disabled") && isVisible(button) && (button.classList.contains("confirm") || button.textContent?.trim() === "Confirm"));
  if (confirmButtons.length === 1) {
    confirmButtons[0].click();
    await delay(500);
  }
}
export async function fillCoverLetterField(coverLetter) {
  const coverLetterText = String(coverLetter ?? "").trim();
  if (!coverLetterText) return false;
  const textarea = document.querySelector<HTMLTextAreaElement>('textarea[name="cover_letter"], textarea#cover_letter');
  const editorElement = document.querySelector<HTMLElement>('.js-section-cover-letter .fr-element.fr-view[contenteditable="true"]');
  if (!textarea && !editorElement) return false;
  const escapeHtml = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const coverLetterHtml = HTML_TAG_PATTERN.test(coverLetterText) ? coverLetterText : escapeHtml(coverLetterText).split(/\n{2,}/).map(paragraph => `<p>${paragraph.replace(/\n/g, "<br>")}</p>`).join("");
  const normalizeWhitespace = text => text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const templateElement = document.createElement("template");
  const htmlToPlainText = html => {
    templateElement.innerHTML = html;
    return normalizeWhitespace(templateElement.content.textContent || "");
  };
  const expectedPlainText = htmlToPlainText(coverLetterHtml);
  const isEditable = () => (!textarea || textarea.isConnected && !textarea.matches(":disabled") && !textarea.readOnly && !textarea.closest('[aria-disabled="true"]')) && (!editorElement || editorElement.isConnected && editorElement.getAttribute("contenteditable") === "true" && !editorElement.closest('[aria-disabled="true"]'));
  if (!isEditable()) return false;
  const isExpectedTextareaValue = textareaValue => textareaValue === coverLetterText || !!editorElement && !!expectedPlainText && HTML_TAG_PATTERN.test(textareaValue) && htmlToPlainText(textareaValue) === expectedPlainText;
  const isFilledCorrectly = () => isEditable() && (!textarea || isExpectedTextareaValue(textarea.value) && textarea.checkValidity() && textarea.getAttribute("aria-invalid") !== "true") && (!editorElement || !!expectedPlainText && normalizeWhitespace(editorElement.textContent || "") === expectedPlainText && editorElement.getAttribute("aria-invalid") !== "true");
  const fillTextarea = () => {
    if (textarea && isEditable()) {
      textarea.value = coverLetterText;
      textarea.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      textarea.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      textarea.dispatchEvent(new Event("blur", {
        bubbles: true
      }));
    }
  };
  const dispatchEditorEvents = () => {
    if (editorElement && isEditable() && (editorElement.focus(), isEditable())) {
      try {
        editorElement.dispatchEvent(new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: coverLetterText
        }));
      } catch (error) {}
      editorElement.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      editorElement.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      editorElement.dispatchEvent(new KeyboardEvent("keyup", {
        bubbles: true
      }));
      editorElement.dispatchEvent(new Event("blur", {
        bubbles: true
      }));
    }
  };
  if (!editorElement) {
    fillTextarea();
    await delay(200);
    return isFilledCorrectly();
  }
  if (editorElement) {
    editorElement.focus();
    if (!isEditable()) return false;
    editorElement.innerHTML = coverLetterHtml;
    fillTextarea();
    dispatchEditorEvents();
    await delay(200);
    if (isFilledCorrectly()) return true;
  }
  const jquery = window.$ || window.jQuery;
  if (jquery && typeof jquery.fn.froalaEditor === "function") {
    const editorTargets = [textarea, editorElement].filter(Boolean);
    for (const target of editorTargets) {
      if (!isEditable()) break;
      try {
        jquery(target).froalaEditor("html.set", coverLetterHtml);
        fillTextarea();
        dispatchEditorEvents();
        await delay(200);
        if (isFilledCorrectly()) return true;
      } catch (setHtmlError) {}
      try {
        const froalaEditor = jquery(target).data("froala.editor");
        if (froalaEditor && froalaEditor.html && typeof froalaEditor.html.set === "function" && (froalaEditor.html.set(coverLetterHtml), fillTextarea(), dispatchEditorEvents(), await delay(200), isFilledCorrectly())) return true;
      } catch (editorApiError) {}
    }
  }
  return false;
}
export async function preFillForm() {
  await delay(500);
}
export function normalizeEducationRecords(records) {
  return records && Array.isArray(records) ? records.map(record => {
    const isCurrent = record.isCurrent === true || String(record.isCurrent).toLowerCase() === "true";
    return isCurrent && record.End !== undefined && record.End !== null && String(record.End).trim() !== "" ? {
      ...record,
      End: "present"
    } : record;
  }) : [];
}
export function orderWorkExperienceByDom(employmentRules, workExperience, normalizeRecords) {
  const normalizedRecords = normalizeRecords(workExperience);
  if (!Array.isArray(employmentRules) || employmentRules.length === 0) return normalizedRecords;
  if (!Array.isArray(normalizedRecords) || normalizedRecords.length === 0) return [];
  const recordsByEmployer = new Map();
  for (const record of normalizedRecords) {
    const employer = getEmployerFromRecord(record);
    if (!recordsByEmployer.has(employer)) recordsByEmployer.set(employer, []);
    recordsByEmployer.get(employer).push(record);
  }
  const getRemainingGroups = () => Array.from(recordsByEmployer.entries()).filter(([, groupRecords]) => groupRecords.length > 0);
  const orderedRecords = [];
  for (const employmentRule of employmentRules) {
    let matchedRecord;
    const titleRule = employmentRule?.children?.find(child => {
      const childInput = child?.$input;
      return childInput && childInput.name === "title";
    });
    const titleInput = titleRule?.$input;
    const employerWrapper = titleInput?.closest(".employer_wrapper");
    const employerInput = employerWrapper?.querySelector('input[name="employer"]');
    const employerName = String(employerInput?.value ?? "").trim();
    if (employerName && recordsByEmployer.has(employerName) && recordsByEmployer.get(employerName).length) matchedRecord = recordsByEmployer.get(employerName).shift();else {
      const remainingGroups = getRemainingGroups();
      if (remainingGroups.length) matchedRecord = remainingGroups[0][1].shift();
    }
    if (matchedRecord) orderedRecords.push(matchedRecord);
  }
  const leftoverRecords = getRemainingGroups().flatMap(([, groupRecords]) => groupRecords);
  if (orderedRecords.length < employmentRules.length && leftoverRecords.length) orderedRecords.push(...leftoverRecords.slice(0, employmentRules.length - orderedRecords.length));
  return orderedRecords.slice(0, employmentRules.length);
}
export async function clickElementAndWait(selector, options) {
  const {
    waitForSelector,
    timeoutMs = 3000,
    pollMs = 100,
    postClickDelayMs = 0
  } = options || {};
  const element = document.querySelector(selector);
  if (!element) return false;
  try {
    element.focus?.();
  } catch {}
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    view: window,
    button: 0
  };
  try {
    element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
    element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
    element.dispatchEvent(new MouseEvent("click", mouseEventInit));
  } catch {}
  try {
    element.click();
  } catch {}
  if (postClickDelayMs > 0) await delay(postClickDelayMs);
  if (!waitForSelector) return true;
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    if (document.querySelector(waitForSelector)) return true;
    await delay(pollMs);
  }
  return !!document.querySelector(waitForSelector);
}
export async function clickSeeButton(selector) {
  await clickElementAndWait(selector, {
    waitForSelector: selector,
    postClickDelayMs: 500
  });
}
export async function addEmploymentFormElements(workExperiences) {
  if (!workExperiences || workExperiences.length === 0) return;
  const recordsByEmployer = new Map();
  for (const record of workExperiences) {
    const employer = getEmployerFromRecord(record);
    if (!recordsByEmployer.has(employer)) recordsByEmployer.set(employer, []);
    recordsByEmployer.get(employer).push(record);
  }
  const employerCount = recordsByEmployer.size;
  const existingEmployerCount = document.querySelectorAll(".employer_wrapper").length;
  if (existingEmployerCount >= employerCount)  { /* the reference's empty statement */ }else if (employerCount > 1) {
    const addEmployerButton = findFirstBySelectors(["#add_employer", "a#add_employer", '[id="add_employer"]', 'a.js-btn[href="#"]', 'a:contains("Add Employer")']);
    if (addEmployerButton) await clickAddButtonUntilCount(addEmployerButton, ".employer_wrapper", employerCount);
  }
  await delay(500);
  const employerWrappers = Array.from(document.querySelectorAll(".employer_wrapper"));
  let employerIndex = 0;
  for (const [_employer, employerRecords] of recordsByEmployer.entries()) {
    const titles = new Set();
    for (const employerRecord of employerRecords) {
      const title = employerRecord.Title || employerRecord.title || employerRecord.JobTitle || employerRecord.jobTitle || employerRecord.Position || employerRecord.position || "";
      if (title) titles.add(title);
    }
    const titleCount = titles.size;
    if (titleCount > 1) {
      if (employerIndex >= employerWrappers.length) {
        employerIndex++;
        continue;
      }
      const employerWrapper = employerWrappers[employerIndex];
      const addTitleButton = employerWrapper.querySelector("a.js-add-title");
      if (addTitleButton) await clickAddButtonUntilCount(addTitleButton, 'input[name="title"]', titleCount, {
        root: employerWrapper,
        delayAfterClick: 300
      });
    }
    employerIndex++;
  }
  await delay(500);
}
export async function addEducationFormElements(educations) {
  if (!educations || educations.length === 0) return;
  const educationCount = educations.length;
  const existingRowCount = document.querySelectorAll('[data-context="education-row"]').length;
  if (existingRowCount >= educationCount)  { /* the reference's empty statement */ }else if (educationCount > 1) {
    const addEducationButton = document.getElementById("add_edu_button");
    if (addEducationButton) await clickAddButtonUntilCount(addEducationButton, '[data-context="education-row"]', educationCount);
  }
  await delay(500);
}
export function cleanRules(rules) {
  const cleanedRules = [];
  let hasEmployment = false;
  let hasEducation = false;
  for (const rule of rules) if (rule.type === FIELD_TYPE.EMPLOYMENT) {
    if (!hasEmployment) {
      cleanedRules.push(rule);
      hasEmployment = true;
    }
  } else if (rule.type === FIELD_TYPE.EDUCATION) {
    if (!hasEducation) {
      cleanedRules.push(rule);
      hasEducation = true;
    }
  } else cleanedRules.push(rule);
  return cleanedRules;
}
