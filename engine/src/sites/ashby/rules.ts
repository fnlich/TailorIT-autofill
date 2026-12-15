import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { annotateAshbyFieldType } from "./field-metadata";
import { isAshbyGeoLocationRule } from "./location-operation";
import { skeleton, classTokens, snapshotRead, educationSection, optionsProbe } from "./rules-contract";
import { delay } from "../../utils/delay";
export async function extractRules() {
  const rules = [];
  const helpTextCache = createHelpTextCache();
  const extractEntryRules = async fieldEntries => {
    const helpTextsByEntry = fieldEntries.map(helpTextCache.read);
    for (let i = 0; i < fieldEntries.length; i++) {
      const rule = await extractFieldRuleWithHelp(fieldEntries[i], helpTextsByEntry[i]);
      if (rule) rules.push(rule);
    }
  };
  if (getFirstOrderedNodeSafe(skeleton.sectionHeaderProbeXp())) {
    const sectionContainers = getOrderedNodesSafe(skeleton.sectionContainerXp());
    for (const sectionContainer of sectionContainers) helpTextCache.capture(getOrderedNodesSafe(skeleton.fieldEntryScopedXp(), sectionContainer));
    for (const sectionNode of sectionContainers) {
      const sectionTitleNodes = getOrderedNodesSafe(skeleton.sectionTitleTextXp(), sectionNode);
      if (sectionTitleNodes) {
        sectionTitleNodes[0]?.textContent?.trim();
        const sectionFieldEntries = getOrderedNodesSafe(skeleton.fieldEntryScopedXp(), sectionNode);
        await extractEntryRules(sectionFieldEntries);
      }
    }
  } else {
    const globalFieldEntries = getOrderedNodesSafe(skeleton.fieldEntryGlobalXp());
    helpTextCache.capture(globalFieldEntries);
    await extractEntryRules(globalFieldEntries);
  }
  const consentRule = extractCommunicationConsentRule();
  if (consentRule) {
    console.info("[Ashby][CommunicationConsent] extracted", {
      optionCount: consentRule.options.length,
      required: consentRule.required
    });
    rules.push(consentRule);
  }
  rules.push(...getEducationRules());
  return rules;
}
function extractCommunicationConsentRule() {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") return null;
  const consentContainer = document.querySelector(".ashby-application-form-texting-consent-description");
  if (!consentContainer) return null;
  const radioInputs = Array.from(consentContainer.querySelectorAll<HTMLInputElement>('input[type="radio"][name="communicationConsent"]'));
  if (radioInputs.length < 2) {
    console.warn("[Ashby][CommunicationConsent] extraction skipped", {
      reason: "radio-options-missing",
      optionCount: radioInputs.length
    });
    return null;
  }
  const questionParagraph = consentContainer.querySelector("p");
  const questionLabel = normalizeWhitespace(questionParagraph?.textContent);
  const optionLabels = radioInputs.map(getRadioOptionLabel);
  if (!questionLabel || optionLabels.some(optionLabel => !optionLabel)) {
    console.warn("[Ashby][CommunicationConsent] extraction skipped", {
      reason: questionLabel ? "option-label-missing" : "question-label-missing",
      optionCount: radioInputs.length
    });
    return null;
  }
  const isRequired = radioInputs.some(radio => radio.required || radio.getAttribute("aria-required") === "true");
  return {
    type: FIELD_TYPE.SELECT,
    label: questionLabel,
    required: isRequired,
    options: optionLabels,
    $input: radioInputs[0],
    $label: questionParagraph ?? consentContainer,
    $radioParent: consentContainer
  };
}
function getRadioOptionLabel(radioInput) {
  return normalizeWhitespace(radioInput.closest("label")?.textContent);
}
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
function resolveLabelText(labelElement, helpTexts) {
  const labelText = (labelElement?.textContent ?? "").trim().split("\n")[0].replace(classTokens.requiredMarkChar(), "").trim();
  return labelText || normalizeWhitespace(helpTexts.join(" "));
}
function getFieldLabelText(labelElement, fieldContainer = labelElement?.parentElement) {
  return resolveLabelText(labelElement, fieldContainer ? getVisibleHelpTexts(fieldContainer) : []);
}
function createHelpTextCache() {
  const helpByNode = new WeakMap();
  const helpByKey = new Map();
  const getEntryKey = node => {
    const fieldEntryId = node.closest?.("[data-field-entry-id]")?.getAttribute("data-field-entry-id");
    if (fieldEntryId) return `entry:${fieldEntryId}`;
    const fieldPath = node.closest?.("[data-field-path]")?.getAttribute("data-field-path");
    return fieldPath ? `path:${fieldPath}` : null;
  };
  return {
    capture(fieldEntries) {
      for (const fieldEntry of fieldEntries) {
        if (helpByNode.has(fieldEntry)) continue;
        const helpTexts = getVisibleHelpTexts(fieldEntry);
        helpByNode.set(fieldEntry, helpTexts);
        const entryKey = getEntryKey(fieldEntry);
        if (entryKey) helpByKey.set(entryKey, helpByKey.has(entryKey) ? null : {
          node: fieldEntry,
          help: helpTexts
        });
      }
    },
    read(entryNode) {
      const cachedHelp = helpByNode.get(entryNode);
      if (cachedHelp) return cachedHelp;
      const lookupKey = getEntryKey(entryNode);
      return lookupKey && helpByKey.get(lookupKey)?.help || getVisibleHelpTexts(entryNode);
    }
  };
}
function getVisibleHelpTexts(fieldEntry) {
  return getOrderedNodesSafe(skeleton.questionDescriptionXp(), fieldEntry).filter(descriptionNode => descriptionNode.getClientRects().length > 0).filter(visibleNode => {
    const computedStyle = getComputedStyle(visibleNode);
    return computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse" && !visibleNode.closest('[hidden], [aria-hidden="true"]');
  }).map(helpNode => normalizeWhitespace(helpNode.innerText)).filter(Boolean);
}
// 2026-12-14 (the owner's Paxos report: "Due to the sensitive nature of our work at Paxos, we may conduct identity
// verification ... confirming candidate location." then, on the title's next line, "Do you understand and consent to
// this process?"): the label is the title's first line (resolveLabelText), which the fill's progress keys on; the lines
// after it, the question itself there, are read as the field's description, so its planner reads the question.
function labelLinesAfterFirst(labelElement) {
  if (typeof labelElement?.textContent !== "string") return "";
  const lines = labelElement.textContent.trim().split("\n").slice(1);
  return normalizeWhitespace(lines.join(" ").replace(classTokens.requiredMarkChar(), ""));
}
async function extractFieldRuleWithHelp(fieldEntry, helpTexts) {
  const rule: Record<string, any> = await extractFieldRule(fieldEntry, helpTexts);
  if (!rule) return null;
  const description = [...new Set([labelLinesAfterFirst(rule.$label), rule.description, ...helpTexts].filter(Boolean))]
    .join("\n");
  return description ? {
    ...rule,
    description
  } : rule;
}
async function extractFieldRule(fieldEntry, helpTexts) {
  let labelElement = getFirstOrderedNodeSafe(skeleton.questionTitleLabelXp(), fieldEntry);
  if (!labelElement) labelElement = getFirstOrderedNodeSafe(skeleton.genericLabelXp(), fieldEntry);
  const label = resolveLabelText(labelElement, helpTexts);
  if (!label || isEducationHistoryLabel(label)) return null;
  const labelClassAttr = getFirstOrderedNodeSafe(skeleton.labelClassAttrXp(), fieldEntry);
  let isRequired = false;
  if (labelClassAttr && labelClassAttr.textContent.includes(classTokens.required())) isRequired = true;
  const comboboxInput = getFirstOrderedNodeSafe(skeleton.comboboxInputXp(), fieldEntry);
  if (comboboxInput) {
    await annotateAshbyFieldType(comboboxInput);
    const isGeoLocation = isAshbyGeoLocationRule({
      type: FIELD_TYPE.ASHBY_SEARCH,
      $input: comboboxInput
    });
    const comboboxOptions = await collectComboboxOptions(comboboxInput, fieldEntry, label, isGeoLocation);
    const isLocation = isLocationLabel(label);
    const isSchool = isSchoolLabel(label);
    const exampleDescription = isLocation && comboboxOptions.length > 0 ? buildFormatExample(comboboxOptions) : "";
    const ruleOptions = isLocation || isSchool ? [] : comboboxOptions;
    return {
      type: FIELD_TYPE.ASHBY_SEARCH,
      label,
      required: isRequired,
      options: ruleOptions,
      ...(exampleDescription ? {
        description: exampleDescription
      } : {}),
      $input: comboboxInput,
      $label: labelElement
    };
  }
  let textInput = null;
  for (const textInputXpath of skeleton.textInputXpChain()) if (textInput = getFirstOrderedNodeSafe(textInputXpath, fieldEntry)) break;
  if (textInput) {
    const inputDescription = getInputTypeDescription(textInput);
    return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      ...(inputDescription ? {
        description: inputDescription
      } : {}),
      $input: textInput,
      $label: labelElement
    };
  }
  const locationInputContainer = getFirstOrderedNodeSafe(skeleton.locationInputContainerXp(), fieldEntry);
  if (locationInputContainer) {
    const locationInput = getFirstOrderedNodeSafe(skeleton.anyInputXp(), locationInputContainer);
    if (textInput && textInput.getAttribute("aria-autocomplete") == "list") return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: locationInput,
      $label: labelElement
    };
  }
  const yesNoContainers = getOrderedNodesSafe(skeleton.yesnoContainerXp(), fieldEntry);
  if (yesNoContainers.length > 0) {
    const optionButtons = getOrderedNodesSafe(skeleton.optionButtonTextXp(), fieldEntry);
    return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $checkboxs: yesNoContainers,
      options: optionButtons.map(optionButton => optionButton.textContent.trim()),
      $input: yesNoContainers[0],
      $label: labelElement
    };
  }
  const optionContainer = getFirstOrderedNodeSafe(skeleton.fieldsetXp(), fieldEntry) || getFirstOrderedNodeSafe(skeleton.optionContainerXp(), fieldEntry);
  if (optionContainer) {
    const optionLabelNodes = getOrderedNodesSafe(skeleton.optionLabelTextXp(), fieldEntry);
    const checkboxInput = getFirstOrderedNodeSafe(skeleton.checkboxInputXp(), fieldEntry);
    if (checkboxInput) return {
      label,
      $label: labelElement,
      required: isRequired,
      type: FIELD_TYPE.MULTI_SELECT,
      $input: checkboxInput,
      options: optionLabelNodes.map(checkboxLabelNode => checkboxLabelNode.textContent.trim())
    };
    {
      const radioInput = getFirstOrderedNodeSafe(snapshotRead.radioInputXp(), optionContainer);
      return {
        type: FIELD_TYPE.SELECT,
        label,
        $label: labelElement,
        ...(radioInput ? {
          $input: radioInput
        } : {}),
        required: isRequired,
        options: optionLabelNodes.map(radioLabelNode => radioLabelNode.textContent.trim())
      };
    }
  }
  return null;
}
export function getAshbyEducationHistoryContainer(root = document) {
  const labels = Array.from(root.querySelectorAll("label"));
  const historyLabel = labels.find(label => isEducationHistoryLabel(getLabelFirstLine(label)));
  return historyLabel?.closest(educationSection.fieldEntryClosestCss()) || historyLabel?.parentElement;
}
export function getAshbyEducationRows(rootOrContainer = document) {
  const container = typeof Document !== "undefined" && rootOrContainer instanceof Document ? getAshbyEducationHistoryContainer(rootOrContainer) : rootOrContainer;
  return container ? Array.from(container.querySelectorAll(educationSection.rowCss())) : [];
}
export function getEducationRules() {
  const container = getAshbyEducationHistoryContainer();
  if (!container) return [];
  const rows = getAshbyEducationRows(container);
  const rowContainers = rows.length > 0 ? rows : [container];
  const isRequired = !!findLabelByText(container, educationSection.historyLabel())?.className.includes(classTokens.required());
  return rowContainers.map(row => {
    const children = getEducationRowRules(row);
    return children.length === 0 ? null : {
      type: FIELD_TYPE.EDUCATION,
      label: educationSection.historyLabel(),
      children,
      options: toEducationChildOptions(children),
      required: isRequired
    };
  }).filter(rule => rule !== null);
}
export function getAshbyEducationSnapshot() {
  const container = getAshbyEducationHistoryContainer();
  if (!container) return [];
  const rows = getAshbyEducationRows(container);
  const rowContainers = rows.length > 0 ? rows : [container];
  return rowContainers.map(row => {
    const rowValues = {};
    for (const childRule of getEducationRowRules(row)) {
      const input = childRule.$input;
      if (input) if (input instanceof HTMLSelectElement) rowValues[childRule.label] = getSelectedSelectValue(input);else rowValues[childRule.label] = input.value ?? "";
    }
    return rowValues;
  }).filter(rowSnapshot => Object.keys(rowSnapshot).length > 0);
}
function getEducationRowRules(row) {
  const children = [];
  const schoolRule = getEducationSchoolRule(row, educationSection.schoolLabel());
  if (schoolRule) children.push(schoolRule);
  const degreeRule = getEducationTextRule(row, educationSection.degreeLabel());
  if (degreeRule) children.push(degreeRule);
  let fieldOfStudyRule = null;
  for (const fieldOfStudyLabel of educationSection.fieldOfStudyLabels()) if (fieldOfStudyRule = getEducationTextRule(row, fieldOfStudyLabel)) break;
  if (fieldOfStudyRule) children.push(fieldOfStudyRule);
  children.push(...getEducationDateRules(row, educationSection.startDateLabel()));
  children.push(...getEducationDateRules(row, educationSection.endDateLabel()));
  return children;
}
function getEducationSchoolRule(row, labelText) {
  const labelElement = findLabelByText(row, labelText);
  const fieldContainer = labelElement ? findLabelFieldContainer(labelElement, row) : null;
  const comboboxInput = fieldContainer?.querySelector(educationSection.comboboxInputCss());
  return labelElement && comboboxInput ? {
    type: FIELD_TYPE.ASHBY_SEARCH,
    label: labelText,
    required: isLabelRequired(labelElement),
    options: [],
    $input: comboboxInput,
    $label: labelElement
  } : null;
}
function getEducationTextRule(row, labelText) {
  const labelElement = findLabelByText(row, labelText);
  const fieldContainer = labelElement ? findLabelFieldContainer(labelElement, row) : null;
  const textInput = fieldContainer?.querySelector(educationSection.textInputCss());
  if (!labelElement || !textInput) return null;
  const inputDescription = getInputTypeDescription(textInput);
  return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isLabelRequired(labelElement),
    ...(inputDescription ? {
      description: inputDescription
    } : {}),
    $input: textInput,
    $label: labelElement
  };
}
function getEducationDateRules(row, labelText) {
  const labelElement = findLabelByText(row, labelText);
  if (!labelElement) return [];
  const dateRules = [];
  const controls = getControlsAfterLabel(row, labelElement);
  const monthSelect = controls.find(monthCandidate => monthCandidate instanceof HTMLSelectElement && isMonthSelect(monthCandidate)) ?? null;
  const yearSelect = controls.find(yearCandidate => yearCandidate instanceof HTMLSelectElement && yearCandidate !== monthSelect && isYearSelect(yearCandidate)) ?? null;
  const yearInput = controls.find(inputCandidate => (inputCandidate instanceof HTMLInputElement || inputCandidate instanceof HTMLTextAreaElement) && !isMonthInput(inputCandidate)) ?? null;
  if (yearSelect) dateRules.push({
    type: FIELD_TYPE.SELECT,
    label: `${labelText}${educationSection.yearLabelSuffix()}`,
    required: yearSelect.required,
    $input: yearSelect,
    $label: labelElement,
    options: getSelectOptionTexts(yearSelect)
  });else if (yearInput) {
    const inputDescription = getInputTypeDescription(yearInput);
    dateRules.push({
      type: FIELD_TYPE.TEXT,
      label: `${labelText}${educationSection.yearLabelSuffix()}`,
      required: yearInput.required,
      ...(inputDescription ? {
        description: inputDescription
      } : {}),
      $input: yearInput,
      $label: labelElement
    });
  }
  if (monthSelect) dateRules.push({
    type: FIELD_TYPE.SELECT,
    label: `${labelText}${educationSection.monthLabelSuffix()}`,
    required: monthSelect.required,
    $input: monthSelect,
    $label: labelElement,
    options: getSelectOptionTexts(monthSelect)
  });
  return dateRules;
}
function getControlsAfterLabel(row, labelElement) {
  const labels = Array.from(row.querySelectorAll("label"));
  const labelIndex = labels.indexOf(labelElement);
  const nextLabel = labelIndex >= 0 ? labels.slice(labelIndex + 1).find(candidateLabel => {
    const candidateText = getLabelFirstLine(candidateLabel);
    return candidateText && candidateText !== getLabelFirstLine(labelElement);
  }) ?? null : null;
  return Array.from(row.querySelectorAll(educationSection.controlCss())).filter(control => {
    const isAfterLabel = !!(labelElement.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING);
    return !!isAfterLabel && (!nextLabel || !!(control.compareDocumentPosition(nextLabel) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
}
function isMonthSelect(select) {
  const optionTexts = getSelectOptionTexts(select).map(optionText => normalizeLabelText(optionText));
  const monthNamePattern = educationSection.monthOptionNamePattern();
  return optionTexts.some(normalizedOption => normalizedOption.includes(educationSection.monthKeyword()) || monthNamePattern.test(normalizedOption));
}
function isYearSelect(select) {
  const optionTexts = getSelectOptionTexts(select).map(optionText => normalizeLabelText(optionText));
  const yearPattern = educationSection.yearOptionPattern();
  return optionTexts.some(normalizedOption => yearPattern.test(normalizedOption));
}
function isMonthInput(input) {
  const placeholder = normalizeLabelText(input.getAttribute("placeholder") || "");
  const inputName = normalizeLabelText(input.getAttribute("name") || "");
  const monthKeyword = educationSection.monthKeyword();
  return placeholder.includes(monthKeyword) || inputName.includes(monthKeyword);
}
function getInputTypeDescription(input) {
  return input.getAttribute("type")?.toLowerCase() === "number" ? "number" : undefined;
}
function toEducationChildOptions(children) {
  return children.map(child => {
    const childOption: Record<string, any> = {
      label: child.label,
      type: child.type
    };
    const childOptions = child.options;
    if (Array.isArray(childOptions)) childOption.options = childOptions;
    const description = child.description;
    if (description) childOption.description = description;
    return childOption;
  });
}
export function getSelectedSelectValue(select) {
  const selectedOption = select.selectedOptions?.[0];
  if (!selectedOption || selectedOption.disabled || selectedOption.hidden) return "";
  const selectedText = selectedOption.textContent?.trim() || select.value || "";
  return educationSection.monthPlaceholderPattern().test(selectedText) ? "" : selectedText;
}
function getSelectOptionTexts(select) {
  const placeholderPattern = educationSection.monthPlaceholderPattern();
  return Array.from(select.options).filter(option => !option.disabled && !option.hidden).map(optionElement => optionElement.textContent?.trim() || optionElement.value).filter(optionText => optionText && !placeholderPattern.test(optionText));
}
function findLabelByText(container, labelText) {
  const normalizedLabel = normalizeLabelText(labelText);
  const labels = Array.from(container.querySelectorAll("label"));
  return labels.find(label => normalizeLabelText(getLabelFirstLine(label)) === normalizedLabel) ?? null;
}
function findLabelFieldContainer(labelElement, row) {
  let ancestor = labelElement.parentElement;
  while (ancestor) {
    if (ancestor.querySelector(educationSection.containerProbeCss())) return ancestor;
    if (ancestor === row) break;
    ancestor = ancestor.parentElement;
  }
  return labelElement.parentElement ?? row;
}
function getLabelFirstLine(labelElement) {
  return String(labelElement.textContent ?? "").split("\n")[0].replace(classTokens.requiredMarkChar(), "").trim();
}
function normalizeLabelText(text) {
  return String(text ?? "").replace(classTokens.requiredMarkChar(), "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isEducationHistoryLabel(label) {
  return normalizeLabelText(label) === normalizeLabelText(educationSection.historyLabel());
}
function isLabelRequired(labelElement) {
  return labelElement.className.includes(classTokens.required());
}
export function getFormSnapshot() {
  const snapshot = {};
  const educationContainer = getAshbyEducationHistoryContainer();
  const isInEducationSection = node => !!educationContainer?.contains(node);
  const textInputs = getOrderedNodesSafe(snapshotRead.textInputXp());
  for (const textInput of textInputs) {
    if (isInEducationSection(textInput)) continue;
    const textLabel = getFieldLabelText(textInput.parentElement.querySelector("label") || getFirstOrderedNodeSafe(snapshotRead.precedingLabelXp(), textInput));
    if (!(!textLabel || textInput.className.includes(classTokens.recaptcha()))) snapshot[textLabel] = textInput.value;
  }
  const comboboxInputs = getOrderedNodesSafe(skeleton.comboboxInputXp());
  for (const comboboxInput of comboboxInputs) {
    if (isInEducationSection(comboboxInput)) continue;
    const comboboxLabel = getComboboxLabel(comboboxInput);
    if (comboboxLabel) snapshot[comboboxLabel] = comboboxInput.value;
  }
  const fieldsets = getOrderedNodesSafe(snapshotRead.fieldsetXp());
  for (const fieldset of fieldsets) {
    const fieldsetLabel = getFieldLabelText(fieldset.querySelector("label"), fieldset);
    if (fieldsetLabel) {
      if (getFirstOrderedNodeSafe(snapshotRead.radioInputXp(), fieldset)) {
        const checkedRadio = getOrderedNodesSafe(snapshotRead.radioInputXp(), fieldset).find(radio => radio.checked);
        const checkedRadioLabel = checkedRadio ? Array.from(fieldset.querySelectorAll("label")).find(labelElement => labelElement.htmlFor === checkedRadio.id) : null;
        snapshot[fieldsetLabel] = checkedRadioLabel ? checkedRadioLabel.textContent.trim() : "";
      } else if (getFirstOrderedNodeSafe(snapshotRead.checkboxInputXp(), fieldset)) {
        const checkedLabels = [];
        const checkedSpans = getOrderedNodesSafe(snapshotRead.checkedSpanXp(), fieldset);
        for (const checkedSpan of checkedSpans) {
          const siblingLabel = getFirstOrderedNodeSafe(snapshotRead.followingSiblingLabelXp(), checkedSpan);
          if (siblingLabel) checkedLabels.push(siblingLabel.textContent.trim());
        }
        snapshot[fieldsetLabel] = checkedLabels;
      }
    }
  }
  const yesNoContainers = getOrderedNodesSafe(skeleton.yesnoContainerXp());
  for (const yesNoContainer of yesNoContainers) {
    const yesNoLabel = getFieldLabelText(yesNoContainer.parentElement.querySelector("label") || getFirstOrderedNodeSafe(snapshotRead.precedingLabelXp(), yesNoContainer));
    if (!yesNoLabel) continue;
    const buttons = getOrderedNodesSafe(snapshotRead.buttonXp(), yesNoContainer);
    for (const button of buttons) if (button.className.includes(classTokens.active())) snapshot[yesNoLabel] = button.textContent.trim();
    if (!snapshot[yesNoLabel]) snapshot[yesNoLabel] = "";
  }
  const consentRule = extractCommunicationConsentRule();
  if (consentRule) {
    const checkedConsentRadio = Array.from(consentRule.$radioParent.querySelectorAll<HTMLInputElement>('input[type="radio"][name="communicationConsent"]')).find(consentRadio => consentRadio.checked);
    snapshot[consentRule.label] = checkedConsentRadio ? getRadioOptionLabel(checkedConsentRadio) : "";
  }
  return snapshot;
}
function getComboboxLabel(comboboxInput) {
  const labelElement = comboboxInput.parentElement.querySelector("label") || getFirstOrderedNodeSafe(snapshotRead.precedingLabelXp(), comboboxInput);
  if (labelElement) return getFieldLabelText(labelElement) || null;
  const container = comboboxInput.closest(snapshotRead.containerClosestCss());
  if (container) {
    const precedingSibling = getFirstOrderedNodeSafe(snapshotRead.precedingSiblingAnyXp(), container);
    if (precedingSibling && precedingSibling.textContent) return getFieldLabelText(precedingSibling) || null;
  }
  if (comboboxInput.id) {
    const labelForInput = document.querySelector(snapshotRead.labelForCss(comboboxInput.id));
    if (labelForInput) return getFieldLabelText(labelForInput) || null;
  }
  return null;
}
async function collectComboboxOptions(input, fieldEntry, label, isGeoLocation) {
  let options = isGeoLocation ? [] : await probeComboboxOptionsBySearch(input, label);
  const toggleButton = fieldEntry.querySelector(optionsProbe.toggleButtonCss());
  const isExpanded = () => (input.getAttribute("aria-expanded") ?? toggleButton?.getAttribute("aria-expanded")) === "true";
  if (options.length === 0 && (toggleButton || isExpanded())) {
    const shouldAutoClick = !isExpanded() && !!toggleButton;
    const originalValue = input.value;
    let hasUserInteracted = false;
    const handleUserInteraction = event => {
      hasUserInteracted ||= event.isTrusted;
    };
    if (shouldAutoClick) {
      input.addEventListener("input", handleUserInteraction);
      toggleButton.addEventListener("click", handleUserInteraction);
    }
    try {
      if (shouldAutoClick) toggleButton.click();
      options = await waitForControlledListboxOptions(input);
    } catch (error) {
      console.warn("Auto-click extraction failed", error);
    } finally {
      if (shouldAutoClick) {
        input.removeEventListener("input", handleUserInteraction);
        toggleButton.removeEventListener("click", handleUserInteraction);
        if (!hasUserInteracted && input.isConnected && toggleButton.isConnected && input.value === originalValue && isExpanded()) toggleButton.click();
      }
    }
  }
  return options && options.length > 0 ? options.map(option => typeof option === "string" ? option : option.text || option.label || option.value || JSON.stringify(option)).filter(optionText => optionText && optionText !== optionsProbe.selectPlaceholderText()) : [];
}
function shouldExpandBySearch(label) {
  const lowerLabel = label.toLowerCase();
  return optionsProbe.expandKeywords().some(keyword => lowerLabel.includes(keyword));
}
async function probeComboboxOptionsBySearch(input, label) {
  if (!(input instanceof HTMLInputElement) || !shouldExpandBySearch(label)) return [];
  const originalValue = input.value;
  const collectedOptions = [];
  const probeQueries = getProbeQueries(label);
  try {
    for (const query of probeQueries) {
      simulateInputClick(input);
      setNativeInputValue(input, query);
      dispatchInputEvents(input);
      const foundOptions = await waitForListboxOptions();
      mergeUniqueOptions(collectedOptions, foundOptions);
      input.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true
      }));
      await delay(optionsProbe.escapeDelayMs());
      if (isLocationLabel(label) && collectedOptions.length >= optionsProbe.locationCollectLimit()) break;
    }
  } catch (error) {
    console.warn("Ashby combobox search expansion failed", error);
  } finally {
    setNativeInputValue(input, originalValue);
    dispatchInputEvents(input);
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true
    }));
    input.blur();
    await delay(optionsProbe.escapeDelayMs());
  }
  return collectedOptions;
}
function getProbeQueries(label) {
  return isSchoolLabel(label) ? [...optionsProbe.schoolProbeQueries()] : isLocationLabel(label) ? [...optionsProbe.locationProbeQueries()] : [...optionsProbe.defaultProbeQueries()];
}
function mergeUniqueOptions(collectedOptions, newOptions) {
  for (const option of newOptions) {
    const optionKey = normalizeOptionKey(option);
    if (optionKey && !collectedOptions.some(existingOption => normalizeOptionKey(existingOption) === optionKey)) collectedOptions.push(option);
  }
}
function normalizeOptionKey(optionText) {
  return String(optionText ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isSchoolLabel(label) {
  const lowerLabel = label.toLowerCase();
  return optionsProbe.schoolKeywords().some(keyword => lowerLabel.includes(keyword));
}
function isLocationLabel(label) {
  const lowerLabel = label.toLowerCase();
  return optionsProbe.locationKeywords().some(keyword => lowerLabel.includes(keyword));
}
function buildFormatExample(options) {
  const firstOption = options.find(option => option?.trim());
  return firstOption ? optionsProbe.formatExample(firstOption) : "";
}
function simulateInputClick(input) {
  input.focus();
  input.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
}
function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  const previousValue = input.value;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  try {
    const valueTracker = input?._valueTracker;
    if (valueTracker?.setValue) valueTracker.setValue(previousValue);
  } catch (error) {
    console.warn("Ashby search input tracker update failed", error);
  }
}
function dispatchInputEvents(input) {
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true
  }));
}
async function pollForOptions(readOptions) {
  const maxRetry = optionsProbe.pollMaxRetry();
  for (let attempt = 0; attempt < maxRetry; attempt++) {
    const options = readOptions();
    if (options.length > 0) return options;
    await delay(optionsProbe.pollIntervalMs());
  }
  return [];
}
function waitForListboxOptions() {
  return pollForOptions(readListboxOptions);
}
function waitForControlledListboxOptions(input) {
  return pollForOptions(() => {
    if (input.getAttribute("aria-expanded") !== "true") return [];
    const listboxId = input.getAttribute("aria-controls");
    if (!listboxId) return [];
    const listbox = document.getElementById(listboxId);
    return listbox ? Array.from(listbox.querySelectorAll(optionsProbe.listboxScopedOptionCss())).map(optionNode => optionNode.textContent?.trim()).filter(optionText => !!optionText) : [];
  });
}
function readListboxOptions() {
  const optionNodes = document.querySelectorAll(optionsProbe.listboxOptionsCss());
  return Array.from(optionNodes).map(optionNode => optionNode.textContent?.trim()).filter(optionText => !!optionText);
}
function validateOptionList(options, _depth = 0, visited = new Set()) {
  if (!options || !Array.isArray(options) || options.length === 0 || visited.has(options)) return null;
  visited.add(options);
  const isAllStrings = options.every(item => typeof item === "string");
  if (isAllStrings) return options;
  const isAllOptionObjects = options.every(entry => typeof entry === "object" && entry !== null && ("label" in entry || "value" in entry || "text" in entry || "id" in entry));
  return isAllOptionObjects ? options : null;
}
