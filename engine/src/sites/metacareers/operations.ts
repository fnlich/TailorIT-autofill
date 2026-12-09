import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { FillError } from "../../fill/shared/filler";
import { fetchPdfAsBlob, createSectionResultReporter } from "../../fill/methods/answer";
import { SkippedError } from "../../fill/methods/cancellation";
import { setSectionResultFocusRules } from "../../core/dom";
import { uploadFiles } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodes, getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { normalizeAutocompleteText, findExactMetaPopoverOption, buildMetaAutocompleteCandidates, findBestPopoverOption } from "./autocomplete";
import { WORK_EXPERIENCE_XPATHS, CHECKBOX_XPATH, EMPLOYER_XPATH } from "../../constants/sites/metacareers";
const findResumeInput = () => {
  let resumeInput: any = document.querySelector('input[type="file"]');
  return resumeInput || (resumeInput = getFirstOrderedNode('//div[@role="button" and contains(@aria-label, "Remove")]'));
};
const hasExperienceHeading = () => {
  const headings = getOrderedNodes("//h1");
  for (const heading of headings) {
    const headingText = heading.textContent?.trim() || "";
    if (headingText.toLowerCase() === "experience") return true;
  }
  return false;
};
export const preFillForm = async () => {
  for (;;) {
    const removeButton = findRemoveButton() as HTMLButtonElement;
    if (removeButton) {
      removeButton.focus();
      await delay(50);
      removeButton.click();
      await delay(500);
      removeButton.blur();
      await delay(50);
    } else break;
  }
  const addButton = findAddButton() as HTMLButtonElement;
  if (addButton && !hasExperienceHeading()) {
    addButton.focus();
    await delay(50);
    addButton.click();
    await delay(500);
    addButton.blur();
    await delay(50);
  }
};
export const uploadResume = async (resumeUrl, updateProgress, updateFilledProgress) => {
  const resumeInput = findResumeInput();
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeUrl), updateProgress, updateFilledProgress, "Resume/CV").then(() => {});else console.warn(`[uploadResume] ⚠\ufe0f No resume input found`);
};
export async function removeResume() {
  const resumeElement = findResumeInput() as HTMLInputElement;
  if (resumeElement && resumeElement.tagName.toLowerCase() === "div") {
    resumeElement.click();
    await delay(500);
  }
}
const setNativeValue = (inputElement, value) => {
  const elementPrototype = inputElement instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  if (valueSetter) valueSetter.call(inputElement, value);else inputElement.value = value;
};
const getPopover = (button, allowFallback = true) => {
  const popoverId = button.getAttribute("aria-controls");
  if (popoverId) {
    const popover = document.getElementById(popoverId);
    if (popover) return popover;
  }
  return allowFallback ? getFirstOrderedNodeSafe("//div[contains(@id, '__popover')]") : null;
};
const getOpenPopover = button => {
  if (button.getAttribute("aria-expanded") === "false") return null;
  const popover = getPopover(button, false) as HTMLElement;
  return !popover || popover.hidden || popover.getAttribute?.("aria-hidden") === "true" ? null : popover;
};
const getPopoverSearchInput = popover => popover.querySelector('input:not([type="hidden"]), textarea');
const getPopoverOptions = popover => {
  const options = Array.from(popover.querySelectorAll('[role="option"], li')).filter(option => normalizeAutocompleteText(option.textContent || ""));
  return options.length > 0 ? options : Array.from(popover.querySelectorAll('[role="listbox"] span')).filter(optionSpan => normalizeAutocompleteText(optionSpan.textContent || ""));
};
const getReactTrackedValue = input => {
  if (!input) return null;
  const valueTracker = input._valueTracker;
  try {
    return valueTracker?.getValue?.() ?? null;
  } catch {
    return null;
  }
};
const getLiveLocationButton = button => {
  const liveButton = button.id ? document.getElementById(button.id) : null;
  return liveButton instanceof HTMLButtonElement ? liveButton : button.isConnected ? button : Array.from(document.querySelectorAll('button[role="combobox"][aria-label]')).find(candidateButton => normalizeAutocompleteText(candidateButton.getAttribute("aria-label") || "") === "current location") ?? button;
};
const logCurrentLocationState = (stage, button, resolvedValue, providedPopover, providedInput, option, searchValue = resolvedValue) => {
  const liveButton = getLiveLocationButton(button);
  const popover = providedPopover ?? getPopover(button, false);
  const searchInput = providedInput ?? (popover ? getPopoverSearchInput(popover) : null);
  console.info(`[MetaCurrentLocation] ${JSON.stringify({
    stage,
    resolvedValue,
    searchValue,
    searchValueDiffersFromResolved: normalizeAutocompleteText(searchValue) !== normalizeAutocompleteText(resolvedValue),
    buttonText: normalizeAutocompleteText(button.innerText || button.textContent || ""),
    buttonConnected: button.isConnected,
    liveButtonSame: liveButton === button,
    liveButtonConnected: liveButton.isConnected,
    liveButtonText: normalizeAutocompleteText(liveButton.innerText || liveButton.textContent || ""),
    expanded: button.getAttribute("aria-expanded"),
    controls: button.getAttribute("aria-controls"),
    popoverId: popover?.id ?? null,
    popoverConnected: popover?.isConnected ?? false,
    popoverHidden: popover?.hidden ?? null,
    inputConnected: searchInput?.isConnected ?? false,
    inputValue: searchInput?.value ?? null,
    reactTrackedValue: getReactTrackedValue(searchInput ?? undefined),
    optionTag: option?.tagName ?? null,
    optionRole: option?.getAttribute?.("role") ?? null,
    optionId: option?.id ?? null,
    optionConnected: option?.isConnected ?? null,
    optionFocusSkipped: !!option || null,
    activationOrder: option ? "synthetic-mousedown>synthetic-mouseup>native-click" : null,
    optionTexts: popover ? getPopoverOptions(popover).slice(0, 10).map(optionNode => normalizeAutocompleteText(optionNode.textContent || "")) : []
  })}`);
};
const activatePopoverOption = async option => {
  option.scrollIntoView?.({
    block: "center"
  });
  option.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  option.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  option.click();
  await delay(80);
};
const closeLocationPopover = (button, searchInput?) => {
  if (searchInput) {
    try {
      setNativeValue(searchInput, "");
    } catch {}
    try {
      searchInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
    } catch {}
    try {
      searchInput.blur();
    } catch {}
    try {
      searchInput.dispatchEvent(new FocusEvent("focusout", {
        bubbles: true
      }));
    } catch {}
  }
  try {
    if (getOpenPopover(button)) button.click();
  } catch {}
  try {
    button.blur();
  } catch {}
  return false;
};
export const triggerMetaCurrentLocationSearch = async (button, searchValue) => {
  let searchInput;
  if (!searchValue.trim()) return null;
  try {
    button.focus();
    if (!getOpenPopover(button)) {
      await delay(50);
      button.click();
    }
    const popover = await getTargetOrTimeout(() => getOpenPopover(button), () => false, 20);
    if (!popover || !(searchInput = (await getTargetOrTimeout(() => getPopoverSearchInput(popover), () => false, 20)) ?? undefined)) {
      closeLocationPopover(button);
      return null;
    }
    searchInput.focus();
    searchInput.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    setNativeValue(searchInput, "");
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    setNativeValue(searchInput, searchValue);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    return {
      cleanup: async () => {
        closeLocationPopover(button, searchInput);
      }
    };
  } catch (error) {
    closeLocationPopover(button, searchInput);
    throw error;
  }
};
export const fillResolvedCurrentLocation = async (button, resolvedValue, searchValue = resolvedValue) => {
  let searchInput;
  if (!resolvedValue.trim()) return false;
  const searchText = searchValue.trim() || resolvedValue;
  try {
    logCurrentLocationState("resolved-fill-start", button, resolvedValue, undefined, undefined, undefined, searchText);
    if (!getOpenPopover(button)) {
      button.focus();
      await delay(50);
      button.click();
    }
    const popover = await getTargetOrTimeout(() => getOpenPopover(button), () => false, 20);
    if (!popover) {
      console.warn("[MetaCurrentLocation] resolved fill could not open popover", {
        buttonConnected: button.isConnected,
        expanded: button.getAttribute("aria-expanded"),
        hasControls: !!button.getAttribute("aria-controls")
      });
      return closeLocationPopover(button);
    }
    logCurrentLocationState("resolved-popover-open", button, resolvedValue, popover, undefined, undefined, searchText);
    if (!(searchInput = (await getTargetOrTimeout(() => getPopoverSearchInput(popover), () => false, 20)) ?? undefined)) {
      console.warn("[MetaCurrentLocation] resolved fill found no search input");
      return closeLocationPopover(button);
    }
    const commitOption = async (option, input) => {
      logCurrentLocationState("exact-option-found", button, resolvedValue, getOpenPopover(button), input, option, searchText);
      await activatePopoverOption(option);
      logCurrentLocationState("option-activation-complete", button, resolvedValue, getPopover(button, false), input, option, searchText);
      input.blur();
      input.dispatchEvent(new FocusEvent("focusout", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(80);
      const confirmedButton = await getTargetOrTimeout(() => {
        const liveButton = getLiveLocationButton(button);
        return findExactMetaPopoverOption([liveButton], resolvedValue) === liveButton ? liveButton : null;
      }, () => false, 20);
      logCurrentLocationState(confirmedButton ? "commit-confirmed" : "commit-readback-failed", confirmedButton ?? button, resolvedValue, getPopover(confirmedButton ?? button, false), input, undefined, searchText);
      return !!confirmedButton;
    };
    searchInput.focus();
    searchInput.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    await delay(50);
    setNativeValue(searchInput, "");
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    logCurrentLocationState("resolved-search-cleared", button, resolvedValue, popover, searchInput, undefined, searchText);
    await delay(50);
    setNativeValue(searchInput, searchText);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    logCurrentLocationState("resolved-search-dispatched", button, resolvedValue, popover, searchInput, undefined, searchText);
    await delay(120);
    const exactMatch = await getTargetOrTimeout(() => {
      const openPopover = getOpenPopover(button);
      if (!openPopover) return null;
      const popoverInput = getPopoverSearchInput(openPopover);
      const exactOption = findExactMetaPopoverOption(getPopoverOptions(openPopover), resolvedValue);
      return popoverInput && exactOption ? {
        option: exactOption,
        input: popoverInput
      } : null;
    }, () => false, 30);
    if (exactMatch) {
      searchInput = exactMatch.input;
      if (await commitOption(exactMatch.option, exactMatch.input)) return true;
      console.warn("[MetaCurrentLocation] exact option click did not commit");
    } else {
      logCurrentLocationState("exact-option-timeout", button, resolvedValue, getPopover(button, false), searchInput, undefined, searchText);
      console.warn("[MetaCurrentLocation] resolved search found no exact option", {
        buttonConnected: button.isConnected,
        expanded: button.getAttribute("aria-expanded")
      });
    }
    return closeLocationPopover(button, searchInput);
  } catch (error) {
    console.warn("[MetaCurrentLocation] resolved fill threw", {
      message: error instanceof Error ? error.message : String(error)
    });
    return closeLocationPopover(button, searchInput);
  }
};
const fillPopoverAutocomplete = async (button, value, label) => {
  button.focus();
  await delay(50);
  button.click();
  const popover = await getTargetOrTimeout(() => getPopover(button), () => false, 20);
  if (!popover) return false;
  const searchInput = await getTargetOrTimeout(() => getPopoverSearchInput(popover), () => false, 20);
  if (!searchInput) return false;
  const candidates = buildMetaAutocompleteCandidates(label, value);
  for (const candidate of candidates) {
    searchInput.focus();
    searchInput.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    await delay(50);
    setNativeValue(searchInput, "");
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(50);
    setNativeValue(searchInput, candidate);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(120);
    const bestOption = await getTargetOrTimeout(() => {
      const popoverOptions = getPopoverOptions(popover);
      return findBestPopoverOption(popoverOptions, candidates, /location/i.test(label || ""));
    }, () => false, 30);
    if (bestOption) {
      await activatePopoverOption(bestOption);
      searchInput.blur();
      searchInput.dispatchEvent(new FocusEvent("focusout", {
        bubbles: true
      }));
      searchInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(80);
      return true;
    }
  }
  searchInput.blur();
  searchInput.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  return false;
};
export const fillInputTextField = async (inputElement, value, label?) => {
  if (inputElement instanceof HTMLButtonElement) return fillPopoverAutocomplete(inputElement, value, label);
  if (inputElement instanceof HTMLInputElement && inputElement.getAttribute("role") === "combobox" && !inputElement.textContent.trim().toLowerCase().includes("skill")) {
    inputElement.focus();
    inputElement.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    await delay(50);
    setNativeValue(inputElement, "");
    inputElement.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(50);
    setNativeValue(inputElement, value);
    inputElement.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    inputElement.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(50);
    const listbox = await getTargetOrTimeout(() => getFirstOrderedNodeSafe('.//div[contains(@role, "listbox")]'), () => false, 20);
    if (listbox) {
      const firstOption = listbox.querySelector("span");
      if (firstOption) {
        firstOption.focus();
        firstOption.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true
        }));
        firstOption.click();
        firstOption.dispatchEvent(new MouseEvent("mouseup", {
          bubbles: true
        }));
        await delay(50);
      }
      await delay(50);
    }
    return;
  }
  inputElement.focus();
  inputElement.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(50);
  setNativeValue(inputElement, "");
  inputElement.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await delay(50);
  setNativeValue(inputElement, value);
  inputElement.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  inputElement.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(50);
  if (!inputElement.textContent.trim().toLowerCase().includes("skill")) {
    inputElement.blur();
    inputElement.dispatchEvent(new FocusEvent("focusout", {
      bubbles: true
    }));
    inputElement.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(50);
  }
};
const normalizeChoiceText = text => String(text).normalize("NFKC").replace(/[\u2018\u2019\u201a\u2032\u2035]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/\s*\*\s*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const isNormalizedChoiceMatch = (actualText, expectedText) => isExactChoiceMatch(normalizeChoiceText(actualText), normalizeChoiceText(expectedText));
export const fillRadioFiled = async (rule, values) => {
  const label = rule.label;
  const value = values?.[0];
  if (!value) {
    console.warn("[fillRadioGroupFiled] No value provided");
    return;
  }
  const radios = rule.$input;
  if (!radios || radios.length === 0) throw new FillError(`(Radio) No radio buttons found for label: "${label}"`);
  let targetRadio = null;
  const lowerValue = String(value).trim().toLowerCase();
  const normalizedValue = normalizeChoiceText(String(value));
  const options = rule.options ?? [];
  if (options.length === radios.length) for (let i = 0; i < options.length; i++) {
    const option = options[i];
    if (!option) continue;
    const normalizedOption = normalizeChoiceText(option);
    if (isExactChoiceMatch(normalizedOption, normalizedValue)) {
      targetRadio = radios[i];
      break;
    }
  }
  if (!targetRadio) for (const radio of radios) {
    const radioValue = (radio.value || "").trim().toLowerCase();
    if (radioValue && radioValue === lowerValue) {
      targetRadio = radio;
      break;
    }
    const radioLabelText = radio.parentElement?.nextElementSibling?.textContent?.trim() || "";
    if (isNormalizedChoiceMatch(radioLabelText, String(value))) {
      targetRadio = radio;
      break;
    }
  }
  if (targetRadio && !targetRadio.checked) {
    targetRadio.focus();
    await delay(50);
    const labelElement = targetRadio.closest("label");
    if (labelElement) labelElement.click();else targetRadio.click();
    await delay(80);
    if (!targetRadio.checked) targetRadio.click();
    await delay(50);
    targetRadio.blur();
    await delay(50);
  } else if (!targetRadio) {
    console.error(`[fillRadioGroupFiled] ❌ No radio found for: "${value}"`);
    throw new FillError(`(Radio) No option "${value}" found for label: "${label}"`);
  }
};
export function findMetaDegreeOption(options, degree) {
  const exactOption = findExactChoice(options, degree, option => option.textContent);
  if (exactOption) return exactOption;
  const degreeAliases = [["Master of Science", "MSc", "M.S."], ["Master of Arts", "MA", "M.A."], ["Bachelor of Science", "BSc", "B.S."], ["Bachelor of Arts", "BA", "B.A."], ["Doctor of Philosophy", "PhD", "Ph.D."], ["Master", "Masters", "Master's degree"], ["Bachelor", "Bachelors", "Bachelor's degree"]];
  const aliasGroup = degreeAliases.find(group => group.some(alias => isExactChoiceMatch(alias, degree)));
  if (!aliasGroup) return;
  const matchedOptions = options.filter(option => aliasGroup.some(alias => isExactChoiceMatch(option.textContent, alias)));
  return matchedOptions.length === 1 ? matchedOptions[0] : undefined;
}
export const fillSelectField = async (rule, values) => {
  if (!values || values.length === 0) return;
  const value = values[0];
  const combobox = rule.$label.parentElement?.nextElementSibling.querySelector('div[role="combobox"]');
  let matchedOption = null;
  if (!combobox) throw new FillError(`(Select) Could not find field for label: "${rule.label}"`);
  combobox.focus();
  await delay(50);
  combobox.click();
  await delay(100);
  const listbox = await getTargetOrTimeout(() => getFirstOrderedNodeSafe("//div[contains(@role, 'listbox') and contains(@aria-label, Degree)]"), () => false, 10);
  if (listbox) {
    const options = getOrderedNodesSafe('.//div[@role="option"]', listbox);
    matchedOption = findMetaDegreeOption(options, value) || null;
  }
  if (matchedOption) {
    matchedOption.focus();
    await delay(50);
    matchedOption.click();
    await delay(100);
    combobox.blur();
    await delay(50);
    return;
  }
  console.warn(`[fillSelectField] ⚠\ufe0f No matching option found for: "${value}"`);
};
export const fillCheckboxField = async (rule, values) => {
  if (values.length === 1 && rule.$checkboxs.length === 1 && values[0] === "yes" && !rule.$checkboxs[0].checked) {
    const checkbox = rule.$checkboxs[0];
    checkbox.focus();
    await delay(50);
    checkbox.click();
    await delay(100);
    checkbox.blur();
    await delay(50);
  }
  for (const value of values) for (const checkbox of rule.$checkboxs) {
    const checkboxLabel = getFirstOrderedNodeSafe("./ancestor::label//span[normalize-space(text())]", checkbox)?.textContent?.replace(/\s*\*\s*/g, "").trim() || "";
    if (!(value.toLowerCase() !== checkboxLabel.toLowerCase() || checkbox.checked)) {
      checkbox.focus();
      await delay(50);
      checkbox.click();
      await delay(100);
      checkbox.blur();
      await delay(50);
    }
  }
  if (rule.label.toLowerCase().includes("location")) await getTargetOrTimeout(() => getFirstOrderedNodeSafe("//span[contains(@class, 'x1motxo8') and contains(., 'disability')]", rule.$label), () => false, 20);
};
export const fillMultiSelectField = async (_rule, _values) => {};
export const findRemoveButton = () => {
  const removeButton = getFirstOrderedNode('//div[contains(@role, "button")]//div[contains(normalize-space(.), "Remove this") and contains(@class, "xt0psk2")]');
  return removeButton || null;
};
export const findAddButton = () => {
  const addButton = getFirstOrderedNode('//div[contains(@role, "button")]//div[contains(., "Add another")]');
  return addButton || null;
};
export const addExpOrEduSection = async count => {
  const addButton = findAddButton() as HTMLButtonElement;
  if (!addButton) {
    console.warn("[addExpOrEduSection] No add button found");
    return;
  }
  for (let i = 0; i < count; i++) {
    addButton.focus();
    await delay(50);
    addButton.click();
    await delay(500);
    addButton.blur();
    await delay(50);
  }
};
const WORK_EXPERIENCE_FILL_METHODS = {
  Position: fillInputTextField,
  Location: fillInputTextField,
  "Start (MM/YYYY)": fillInputTextField,
  "End (MM/YYYY)": fillInputTextField,
  Description: fillInputTextField
};
const fillWorkExperienceSection = async (experience, section, onFieldResult) => {
  for (const [key, value] of Object.entries(experience)) {
    if (key === "isCurrent") {
      if (value === false) {
        onFieldResult?.(key, getFirstOrderedNodeSafe(".//input[@type='checkbox']", section), value);
        continue;
      }
      const checkbox = await getTargetOrTimeout(() => getFirstOrderedNodeSafe(CHECKBOX_XPATH, section), () => false, 10);
      if (checkbox) {
        const isChecked = checkbox.checked;
        if (value !== true || isChecked) {
          if (value === false && isChecked) {
            checkbox.focus();
            await delay(50);
            checkbox.click();
            await delay(100);
            checkbox.blur();
            await delay(50);
          }
        } else {
          checkbox.focus();
          await delay(50);
          checkbox.click();
          await delay(100);
          checkbox.blur();
          await delay(50);
        }
      }
      onFieldResult?.(key, checkbox, value);
      continue;
    }
    const xpath = WORK_EXPERIENCE_XPATHS[key];
    if (!xpath) {
      console.warn(`[fillWorkExperienceSection] No XPath mapping for key: ${key}`);
      continue;
    }
    const element = await getTargetOrTimeout(() => getFirstOrderedNodeSafe(xpath, section), () => false, 10);
    await delay(100);
    if (!element) {
      onFieldResult?.(key, null, value, false);
      console.warn(`[fillWorkExperienceSection] No element found for key: ${key} with XPath: ${xpath}`);
      continue;
    }
    const fillMethod = WORK_EXPERIENCE_FILL_METHODS[key];
    if (!fillMethod) {
      onFieldResult?.(key, element, value, false);
      console.warn(`[fillWorkExperienceSection] No fill method mapping for key: ${key}`);
      continue;
    }
    try {
      const fillResult = await fillMethod(element, value);
      onFieldResult?.(key, element, value, fillResult);
    } catch (error) {
      onFieldResult?.(key, element, value, false, error);
      throw error;
    }
    section = await getTargetOrTimeout(() => getFirstOrderedNodeSafe(".//ancestor::div[contains(@class, 'xbjudin')]", element), () => false, 10);
    await delay(200);
  }
};
export const fillWorkExperience = async (experiences, callbacks) => {
  const sections = getOrderedNodes("//h1[text()='Experience']/following-sibling::div//div[@class[contains(., 'xbjudin')]]");
  const reporter = callbacks ? createSectionResultReporter("employment", callbacks) : undefined;
  reporter?.setLabel("Employment");
  const sectionRules = [];
  for (const [index, experience] of experiences.entries()) {
    const section = sections.shift();
    const row = reporter?.ensureRow(index, experience);
    const children = [];
    sectionRules[index] = {
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      children
    };
    if (reporter) setSectionResultFocusRules("employment", sectionRules);
    const reportField = (label, input, value, fillSucceeded, fillError?) => {
      if (!reporter || !row) return;
      if (!section) input = null;
      const existingChild = children.find(child => child.label === label);
      if (existingChild) existingChild.$input = input;else children.push({
        label,
        type: FIELD_TYPE.TEXT,
        $input: input
      });
      const expectedValue = String(value ?? "").trim();
      const actualValue = typeof value === "boolean" ? String(input?.checked ?? "") : String(input?.value ?? input?.textContent ?? "").trim();
      const isFilled = input && expectedValue !== "" && fillSucceeded !== false && (fillSucceeded === true || actualValue.toLowerCase() === expectedValue.toLowerCase());
      reporter.updateField(row, label, actualValue || undefined, fillError instanceof SkippedError ? "skipped" : isFilled ? "filled" : "missed");
      reporter.emit();
    };
    reporter?.emit();
    if (section) await fillWorkExperienceSection(experience, section, reportField);else for (const [fieldKey, fieldValue] of Object.entries(experience)) if (fieldKey in WORK_EXPERIENCE_XPATHS || fieldKey === "isCurrent") reportField(fieldKey, null, fieldValue, false);
    const employerButton = await getTargetOrTimeout(() => getFirstOrderedNodeSafe(EMPLOYER_XPATH, section), () => false, 10);
    try {
      const fillResult = await fillInputTextField(employerButton, experience["Employer name"]);
      reportField("Employer name", employerButton, experience["Employer name"], fillResult);
    } catch (error) {
      reportField("Employer name", employerButton, experience["Employer name"], false, error);
      throw error;
    }
  }
};
export const fillSkills = async skills => {
  const skillsContainer = getFirstOrderedNode("//label[contains(text(), 'Skills')]/following-sibling::div[1]") as HTMLElement;
  if (!skillsContainer) {
    console.warn("[fillSkills] No skills input found");
    return;
  }
  const deleteButtons = Array.from(skillsContainer.querySelectorAll<HTMLElement>("div[aria-label='Delete']"));
  if (deleteButtons.length > 0) {
    for (const deleteButton of deleteButtons) {
      deleteButton.click();
      await delay(50);
    }
    await delay(500);
  }
  for (const skill of skills) {
    const skillInput = getFirstOrderedNodeSafe(".//input", skillsContainer);
    skillsContainer.focus();
    await delay(50);
    skillsContainer.click();
    await delay(100);
    if (skillInput) {
      await fillInputTextField(skillInput, skill);
      const listbox = await getTargetOrTimeout(() => getFirstOrderedNodeSafe('.//ul[contains(@role, "listbox")]'), () => false, 20);
      if (listbox) {
        const firstOption = listbox.querySelector("li");
        if (firstOption) {
          firstOption.focus();
          firstOption.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true
          }));
          firstOption.click();
          firstOption.dispatchEvent(new MouseEvent("mouseup", {
            bubbles: true
          }));
          await delay(50);
        }
        await delay(50);
      }
    }
  }
};
