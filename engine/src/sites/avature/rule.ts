import { isAvatureNumericSalaryField, AVATURE_NUMERIC_SALARY_DESCRIPTION } from "./salary";
import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_COUNTRY_CODE_LABEL, PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { normalizeAvatureLabel, isAvaturePhoneCountryCodeLabel, shouldIgnoreAvatureFieldLabel, isAvaturePhoneNumberLabel, getAvatureRequestFieldLabel } from "./answer";
import { getAvatureDateFormat } from "./date";
import { EDUCATION_KEYWORDS, EMPLOYMENT_KEYWORDS, LABEL_XPATH, DATASET_ENTRY_XPATH, DATASET_WRAPPER_SELECTOR, DATASET_ROW_SELECTOR, DATASET_SELECTOR, YEAR_MONTH_DESCRIPTION, DEFAULT_DATE_FORMAT, RESULTS_SELECTORS } from "../../constants/sites/avature";
function isGraduationMonthYearLabel(label) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return normalizedLabel === "graduation month/year";
}
function getInputAttribute(input, attributeName) {
  return attributeName === "value" && input?.value ? String(input.value).trim() : String(input?.getAttribute?.(attributeName) || "").trim();
}
function getDateDescription(rule) {
  const input = rule.$input || null;
  const dateFormat = getAvatureDateFormat(input);
  if (dateFormat) return dateFormat;
  const hintText = ["placeholder", "pattern", "title", "aria-label", "aria-description", "min", "max", "value"].map(attributeName => getInputAttribute(input, attributeName)).filter(Boolean).join(" ").toLowerCase();
  const yearFirstMatch = hintText.match(/(yyyy|yy)[-/\s]*mm[-/\s]*dd/);
  if (yearFirstMatch || /\b\d{4}-\d{2}-\d{2}\b/.test(hintText)) return "YYYY-MM-DD";
  const monthFirstMatch = hintText.match(/mm[-/\s]*dd[-/\s]*(yyyy|yy)/);
  return monthFirstMatch ? monthFirstMatch[1] === "yy" ? "MM/DD/YY" : "MM/DD/YYYY" : /\b\d{4}-\d{2}\b/.test(hintText) || /(yyyy|yy)[-/\s]*mm/.test(hintText) ? "YYYY-MM" : DEFAULT_DATE_FORMAT;
}
function isCurrentPositionLabel(label) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return normalizedLabel.includes("current") && !normalizedLabel.includes("employer") && !normalizedLabel.includes("title") && !normalizedLabel.includes("start date");
}
function isDateLabelOfKind(label, keyword) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return normalizedLabel.includes(keyword) && normalizedLabel.includes("date");
}
function addHiddenEndDateOption(rules, options) {
  const hasCurrentField = rules.some(rule => isCurrentPositionLabel(rule.label));
  const hasEndDateOption = options.some(option => isDateLabelOfKind(String(option.label || ""), "end"));
  if (!hasCurrentField || hasEndDateOption) return options;
  const startDateRule = rules.find(rule => isDateLabelOfKind(rule.label, "start"));
  const description = startDateRule ? getDateDescription(startDateRule) : DEFAULT_DATE_FORMAT;
  console.info("[Avature][Employment] add-hidden-end-date-option", {
    description
  });
  return [...options, {
    label: "End Date",
    required: false,
    type: "date",
    description
  }];
}
function isSelect2Select(select) {
  const className = String(select.className || "");
  return className.split(/\s+/).includes("select2-hidden-accessible") || select.hasAttribute("data-select2-id");
}
function isLazySelect2Label(label) {
  const normalizedLabel = normalizeAvatureLabel(label).toLowerCase();
  return normalizedLabel === "major(s)" || normalizedLabel === "minor(s)" || normalizedLabel.includes("education") && normalizedLabel.includes("degree") && normalizedLabel.includes("certification") && normalizedLabel.includes("training");
}
function createEvent(eventType, eventInit: Record<string, any> = {
  bubbles: true,
  cancelable: true
}) {
  const isMouseEvent = /^mouse|click$/i.test(eventType);
  const EventConstructor = isMouseEvent && typeof MouseEvent === "function" ? MouseEvent : Event;
  return new EventConstructor(eventType, eventInit);
}
function createKeyboardEvent(eventType, key) {
  const EventConstructor = typeof KeyboardEvent === "function" ? KeyboardEvent : Event;
  const keyboardEvent = new EventConstructor(eventType, {
    bubbles: true,
    cancelable: true,
    key,
    code: key === "Escape" ? "Escape" : key
  });
  try {
    Object.defineProperty(keyboardEvent, "key", {
      value: key
    });
  } catch {}
  try {
    Object.defineProperty(keyboardEvent, "keyCode", {
      value: key === "Escape" ? 27 : 0
    });
    Object.defineProperty(keyboardEvent, "which", {
      value: key === "Escape" ? 27 : 0
    });
  } catch {}
  return keyboardEvent;
}
function getSelect2Container(select) {
  const fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, .fieldSpec, fieldset");
  const select2Container = fieldContainer?.querySelector(".select2-container");
  if (select2Container) return select2Container;
  const nextSibling = select.nextElementSibling;
  if (nextSibling?.classList?.contains("select2-container")) return nextSibling;
  const selectId = select.id || select.name;
  const escapeCss = globalThis.CSS?.escape;
  if (!selectId || typeof escapeCss !== "function") return null;
  const containerClassName = `select2Container${selectId}`;
  const selection = document.querySelector(`.select2-selection.${escapeCss(containerClassName)}`);
  return selection?.closest(".select2-container");
}
function isIgnoredSelect2Option(optionElement) {
  const optionText = optionElement.textContent?.trim().toLowerCase() || "";
  const className = String(optionElement.className || "");
  return !optionText || optionElement.getAttribute("role") === "group" || !!optionElement.querySelector(".select2-results__options") || !!optionElement.querySelector(".select2-results__group") || optionElement.getAttribute("aria-disabled") === "true" || className.includes("select2-results__option--disabled") || className.includes("select2-results__option--load-more") || optionText.includes("no results") || optionText.includes("searching") || optionText.includes("loading");
}
function findElementById(elementId) {
  return elementId && typeof document !== "undefined" ? document.getElementById(elementId) : null;
}
function getSelect2ResultsIds(select, selection, searchField) {
  const resultsIds = [selection.getAttribute("aria-controls"), selection.getAttribute("aria-owns"), searchField?.getAttribute("aria-controls"), searchField?.getAttribute("aria-owns")];
  if (select.id) resultsIds.push(`select2-${select.id}-results`);
  return Array.from(new Set(resultsIds.filter(Boolean)));
}
function isSelect2ResultsList(element) {
  return !!(element?.classList?.contains("select2-results__options") || element?.getAttribute("role") === "listbox");
}
function findSelect2ResultsContainer(resultsIds = []) {
  if (resultsIds.length > 0) {
    for (const resultsId of resultsIds) {
      const resultsElement = findElementById(resultsId);
      if (isSelect2ResultsList(resultsElement)) return resultsElement;
    }
    return null;
  }
  for (const selector of RESULTS_SELECTORS) {
    const resultsContainer = document.querySelector(selector);
    if (resultsContainer) return resultsContainer;
  }
  return null;
}
function getSelect2OptionsSnapshot(resultsContainer) {
  const optionElements = Array.from(resultsContainer.querySelectorAll(".select2-results__option"));
  const filteredOptions = Array.from(new Set(optionElements.filter(optionElement => !isIgnoredSelect2Option(optionElement)).map(optionElement => normalizeAvatureLabel(optionElement.textContent || "")).filter(Boolean)));
  return {
    filteredOptionCount: filteredOptions.length,
    filteredOptions
  };
}
function getSelect2Dropdowns(resultsIds) {
  if (resultsIds.length === 0) return Array.from(document.querySelectorAll(".select2-container--open .select2-dropdown, .select2-dropdown"));
  const dropdowns = [];
  for (const resultsId of resultsIds) {
    const resultsElement = findElementById(resultsId);
    const dropdown = resultsElement?.closest(".select2-dropdown") || resultsElement?.closest(".select2-container");
    if (dropdown) dropdowns.push(dropdown);
  }
  return Array.from(new Set(dropdowns));
}
function closeSelect2WithJQuery(select) {
  const view = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  const jQuery = view?.jQuery || view?.$;
  if (typeof jQuery !== "function") return false;
  try {
    jQuery(select).select2?.("close");
    jQuery(select).trigger?.("select2:close");
    return true;
  } catch {
    return false;
  }
}
async function waitForSelect2Options(resultsIds, initialResultsContainer) {
  const startTime = Date.now();
  let resultsContainer = initialResultsContainer;
  let snapshot = getSelect2OptionsSnapshot(resultsContainer);
  while (snapshot.filteredOptionCount === 0 && Date.now() - startTime < 2500) {
    await delay(100);
    snapshot = getSelect2OptionsSnapshot(resultsContainer = findSelect2ResultsContainer(resultsIds) || resultsContainer);
  }
  return {
    resultsContainer,
    snapshot
  };
}
function closeSelect2Dropdown(select, selection, searchField, resultsIds = []) {
  const focusTargets = [searchField, selection].filter(Boolean);
  for (const keyTarget of (closeSelect2WithJQuery(select), focusTargets)) {
    keyTarget.dispatchEvent(createKeyboardEvent("keydown", "Escape"));
    keyTarget.dispatchEvent(createKeyboardEvent("keyup", "Escape"));
    keyTarget.dispatchEvent(createKeyboardEvent("keypress", "Escape"));
  }
  for (const blurTarget of focusTargets) {
    blurTarget.dispatchEvent(createEvent("focusout"));
    blurTarget.blur?.();
  }
  document.body?.dispatchEvent(createEvent("mousedown"));
  document.body?.dispatchEvent(createEvent("mouseup"));
  document.body?.dispatchEvent(createEvent("click"));
  select.dispatchEvent(createEvent("focusout"));
  select.blur?.();
  const activeElement = document.activeElement as HTMLElement;
  if (activeElement && focusTargets.includes(activeElement)) activeElement.blur?.();
  const dropdowns = getSelect2Dropdowns(resultsIds);
  for (const dropdown of dropdowns) dropdown.remove();
  const openContainers = Array.from(document.querySelectorAll(".select2-container--open"));
  for (const openContainer of openContainers) {
    openContainer.classList.remove("select2-container--open");
    openContainer.classList.remove("select2-container--above");
    openContainer.classList.remove("select2-container--below");
  }
}
async function loadSelect2Options(select) {
  const select2Container = getSelect2Container(select);
  const selection = select2Container?.querySelector(".select2-selection");
  if (!selection) {
    closeSelect2Dropdown(select, null, null);
    return [];
  }
  const searchField = selection.querySelector(".select2-search__field");
  const resultsIds = getSelect2ResultsIds(select, selection, searchField);
  const openTriggers = [searchField, selection].filter(Boolean);
  try {
    for (const trigger of openTriggers) {
      trigger.focus?.();
      trigger.dispatchEvent(createEvent("mousedown"));
      trigger.dispatchEvent(createEvent("mouseup"));
      trigger.click();
      if (trigger.tagName?.toLowerCase() === "input") trigger.dispatchEvent(createEvent("input", {
        bubbles: true
      }));
      await delay(150);
      const openedResultsContainer = findSelect2ResultsContainer(resultsIds);
      if (openedResultsContainer) break;
    }
    const startTime = Date.now();
    let resultsContainer = null;
    while (Date.now() - startTime < 1500 && !(resultsContainer = findSelect2ResultsContainer(resultsIds))) await delay(50);
    if (!resultsContainer) return [];
    const loadedResults = await waitForSelect2Options(resultsIds, resultsContainer);
    return loadedResults.snapshot.filteredOptions;
  } finally {
    closeSelect2Dropdown(select, selection, searchField, resultsIds);
  }
}
async function loadLazySelectOptions(rules) {
  for (const rule of rules) {
    if (!isLazySelect2Label(rule.label)) continue;
    const input = rule.$input;
    if (input?.tagName?.toLowerCase() !== "select" || !isSelect2Select(input)) continue;
    const existingOptions = rule.options;
    if (Array.isArray(existingOptions) && existingOptions.length > 0) continue;
    const loadedOptions = await loadSelect2Options(input);
    if (loadedOptions.length > 0) rule.options = loadedOptions;
  }
}
function isAutocompleteSelect(section, select) {
  return section.classList.contains("SelectFormField") && section.classList.contains("AutoCompleteField") || select.classList.contains("SelectFormField") && select.classList.contains("AutoCompleteField") && select.classList.contains("AutocompleteSelectFieldChildHtmlElement");
}
function isAutocompleteCheckboxList(section, select) {
  return section.classList.contains("CheckBoxListFormField") && section.classList.contains("AutoCompleteField") || select.classList.contains("CheckBoxListFormField") && select.classList.contains("AutoCompleteField") && select.classList.contains("AutocompleteSelectFieldChildHtmlElement");
}
function getSelectOptionNames(select) {
  return Array.from(select.options).map(option => option.getAttribute("data-option-name") || option.textContent || "").map(normalizeAvatureLabel).filter(Boolean);
}
async function enrichSelectRuleOptions(rule, section) {
  if (rule.type !== FIELD_TYPE.SELECT && rule.type !== FIELD_TYPE.MULTI_SELECT) return;
  const input = rule.$input;
  if (!input) return;
  const isCheckboxList = isAutocompleteCheckboxList(section, input);
  const isAutocomplete = isAutocompleteSelect(section, input);
  if (!isSelect2Select(input) && !isAutocomplete && !isCheckboxList) return;
  const existingOptions = Array.isArray(rule.options) ? rule.options : [];
  if (isCheckboxList && existingOptions.length > 0) return;
  const loadedOptions = await loadSelect2Options(input);
  const isPhoneCountryCode = rule.label === PHONE_COUNTRY_CODE_LABEL;
  if (loadedOptions.length === 0) {
    if (isPhoneCountryCode) rule.description = PHONE_COUNTRY_CODE_DESCRIPTION;
    return;
  }
  if (isPhoneCountryCode) delete rule.description;
  const seenOptions = new Set();
  rule.options = [...existingOptions, ...loadedOptions].filter(option => {
    const optionKey = normalizeAvatureLabel(option).toLowerCase();
    return !seenOptions.has(optionKey) && (seenOptions.add(optionKey), true);
  });
}
function isElementVisible(element) {
  if (!element || element.hidden || element.getAttribute("aria-hidden") === "true") return false;
  let current = element;
  while (current) {
    if (current.hidden || current.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
    current = current.parentElement;
  }
  return element.getClientRects().length > 0;
}
export function getLabelElement(section) {
  return getFirstOrderedNodeSafe(LABEL_XPATH, section);
}
function getRadioContainer(section) {
  return getFirstOrderedNodeSafe('.//div[contains(@class, "RadioButtonListContainer")]', section);
}
function getLabelText(labelElement) {
  const labelClone = labelElement.cloneNode(true);
  const requiredMarkers = labelClone.querySelectorAll('.requiredField, .labelRequiredIcon, span.requiredField, span[class*="required"]');
  requiredMarkers.forEach(marker => marker.remove());
  const textNode = Array.from(labelClone.childNodes).find(node => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim());
  if (textNode?.nodeValue?.trim()) return normalizeAvatureLabel(textNode.nodeValue.trim().split("\n")[0]);
  const labelTextElement = labelClone.querySelector(".labelText, .datasetlabelText");
  if (labelTextElement) {
    const nestedRequiredMarkers = labelTextElement.querySelectorAll('.requiredField, .labelRequiredIcon, span.requiredField, span[class*="required"]');
    nestedRequiredMarkers.forEach(nestedMarker => nestedMarker.remove());
    const labelText = labelTextElement.textContent?.trim() || "";
    if (labelText) return normalizeAvatureLabel(labelText.split("\n")[0]);
  }
  const fullText = labelClone.textContent ?? "";
  return normalizeAvatureLabel(fullText.trim().split("\n")[0]);
}
function hasPhoneCountryCodeField() {
  if (typeof document === "undefined") return false;
  const fieldSpecs = Array.from(document.querySelectorAll(".fieldSpec, [id*='fieldSpecContainer']"));
  return fieldSpecs.some(fieldSpec => {
    const labelElement = getLabelElement(fieldSpec);
    return !!(labelElement && isAvaturePhoneCountryCodeLabel(getLabelText(labelElement)));
  });
}
export function isRequired(section) {
  const requiredMarker = getFirstOrderedNodeSafe('.//span[contains(@class, "formrequiredField")] | .//span[contains(@class, "labelRequiredIcon")] | .//span[contains(@class, "requiredField")]', section);
  return !!requiredMarker;
}
export function getNormalSectionInfo(section) {
  const labelElement = getLabelElement(section);
  const radioContainer = getRadioContainer(section);
  if (!labelElement && !radioContainer) return null;
  const labelText = labelElement ? getLabelText(labelElement) : "";
  if (shouldIgnoreAvatureFieldLabel(labelText) && !radioContainer) return null;
  const required = isRequired(section);
  return {
    section,
    labelElement,
    labelText,
    required
  };
}
function getDatasetRules(datasetSection) {
  const datasetEntries = getOrderedNodesSafe(DATASET_ENTRY_XPATH, datasetSection);
  const rules = [];
  const seenKeys = new Set();
  for (const datasetEntry of datasetEntries) {
    const rowInfos = collectDatasetRowInfo(datasetEntry);
    for (const rowInfo of rowInfos) {
      const {
        row,
        labelElement,
        labelText,
        required
      } = rowInfo;
      const input = getFirstOrderedNodeSafe(".//select | .//input | .//textarea", row) as HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement;
      const inputId = input?.id || input?.name || input?.getAttribute?.("data-select2-id") || "";
      const rowKey = `${labelText}:${input?.tagName || "ROW"}:${inputId || normalizeAvatureLabel(row.textContent || "")}`;
      const labelKey = labelText.trim().toLowerCase();
      if (seenKeys.has(rowKey) || seenKeys.has(labelKey)) continue;
      seenKeys.add(rowKey);
      seenKeys.add(labelKey);
      const rule = getRule(row, labelElement, labelText, required);
      if (rule && rule.label && rule.label.trim() !== "") rules.push(rule);
    }
  }
  return rules;
}
export function collectDatasetRowInfo(datasetEntry) {
  const fieldContainers = getOrderedNodesSafe('.//div[contains(@id, "datasetFieldContainer")] | .//div[contains(@id, "fieldSpecContainer")] | .//div[contains(concat(" ", normalize-space(@class), " "), " datasetfieldSpec ")] | .//div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")]', datasetEntry);
  const rowInfos = [];
  for (const fieldContainer of fieldContainers) {
    if (!isElementVisible(fieldContainer)) continue;
    const inputs = getOrderedNodesSafe(".//select | .//input | .//textarea", fieldContainer);
    const hasVisibleInput = inputs.some(input => input.tagName?.toLowerCase() !== "input" || input.type !== "hidden");
    if (!hasVisibleInput) continue;
    const labelElement = getLabelElement(fieldContainer);
    if (!labelElement) continue;
    const labelText = getLabelText(labelElement);
    if (!labelText || shouldIgnoreAvatureFieldLabel(labelText)) continue;
    const requiredIcon = getFirstOrderedNodeSafe('.//span[contains(@class, "labelRequiredIcon")]', fieldContainer);
    rowInfos.push({
      row: fieldContainer,
      labelElement,
      labelText,
      required: !!requiredIcon
    });
  }
  return rowInfos;
}
export async function extractRules() {
  const rules = [];
  let datasetSectionCount = 0;
  let ordinarySectionCount = 0;
  let unsupportedDatasetSectionCount = 0;
  const fieldsets = getOrderedNodesSafe('//fieldset[contains(@class, "Section")] | //div[contains(@class, "Section")]', document.body).filter(node => isElementVisible(node));
  for (const fieldset of fieldsets) {
    const fieldSpecContainers = getOrderedNodesSafe('.//div[contains(@id, "fieldSpecContainer") and not(@hidden)]', fieldset);
    const seenContainerIds = new Set();
    const uniqueContainers = [];
    for (const container of fieldSpecContainers) {
      if (!isElementVisible(container)) continue;
      const idMatch = container.id.match(/^(fieldSpecContainer\d+)/);
      if (!idMatch) continue;
      const datasetWrapper = container.closest(DATASET_WRAPPER_SELECTOR);
      if (datasetWrapper && datasetWrapper !== container || container.classList.contains("formContainer")) continue;
      const formContainer = container.closest(".formContainer");
      const containerKey = formContainer ? container.id : idMatch[1];
      if (!seenContainerIds.has(containerKey)) {
        seenContainerIds.add(containerKey);
        uniqueContainers.push(container);
      }
    }
    for (const section of uniqueContainers) {
      const isDatasetSection = section.matches(DATASET_WRAPPER_SELECTOR) || !!section.querySelector(DATASET_ROW_SELECTOR);
      if (isDatasetSection) {
        datasetSectionCount += 1;
        const datasetRules = await getDatasetSectionRules(section);
        if (datasetRules.length > 0) rules.push(...datasetRules);else unsupportedDatasetSectionCount += 1;
        continue;
      }
      const sectionInfo = getNormalSectionInfo(section);
      if (!sectionInfo) continue;
      const rule = getRule(sectionInfo.section, sectionInfo.labelElement, sectionInfo.labelText, sectionInfo.required);
      if (rule) {
        ordinarySectionCount += 1;
        await enrichSelectRuleOptions(rule, sectionInfo.section);
        rules.push(rule);
      }
    }
  }
  console.info("[Avature][extractRules] scan-complete", {
    fieldsetCount: fieldsets.length,
    datasetSectionCount,
    unsupportedDatasetSectionCount,
    ordinarySectionCount,
    ruleCount: rules.length
  });
  return rules.filter(extractedRule => extractedRule.label !== "");
}
export function getRule(section, labelElement, labelText, required) {
  const radioContainer = getRadioContainer(section) as HTMLElement;
  if (shouldIgnoreAvatureFieldLabel(labelText) && !radioContainer) return null;
  const textInput = getFirstOrderedNodeSafe('.//input[@type="text" or @type="email" or @type="tel" or @type="number" or @type="month" or @type="date"]', section);
  if (textInput) {
    const description = isAvatureNumericSalaryField(labelText, textInput, section.textContent || "") ? AVATURE_NUMERIC_SALARY_DESCRIPTION : isAvaturePhoneNumberLabel(labelText) && hasPhoneCountryCodeField() ? LOCAL_PHONE_DESCRIPTION : undefined;
    return getAvatureDateFormat(textInput) || labelText.toLowerCase().includes("date") ? {
      type: FIELD_TYPE.DATE,
      label: getAvatureRequestFieldLabel(labelText),
      required,
      $input: textInput,
      $label: labelElement,
      description: getDateDescription({
        $input: textInput
      })
    } : {
      type: FIELD_TYPE.TEXT,
      label: getAvatureRequestFieldLabel(labelText),
      required,
      $input: textInput,
      $label: labelElement,
      ...(description ? {
        description
      } : {})
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", section);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required,
    $input: textarea,
    $label: labelElement
  };
  const select = getFirstOrderedNodeSafe(".//select", section);
  if (select) {
    const isCheckboxList = isAutocompleteCheckboxList(section, select);
    const optionElements = getOrderedNodesSafe(".//option", select);
    const options = isCheckboxList ? getSelectOptionNames(select) : optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(Boolean);
    const isAutocomplete = isAutocompleteSelect(section, select);
    if (options.length > 0 || isSelect2Select(select) || isAutocomplete) {
      const selectRule: Record<string, any> = {
        type: isCheckboxList ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT,
        label: getAvatureRequestFieldLabel(labelText),
        required,
        $input: select,
        $label: labelElement,
        options,
        optionsMode: !isAvaturePhoneCountryCodeLabel(labelText) && (isAutocomplete || isCheckboxList) ? "searchable" : "complete"
      };
      if (isAvaturePhoneCountryCodeLabel(labelText) && options.length === 0) selectRule.description = PHONE_COUNTRY_CODE_DESCRIPTION;
      return selectRule;
    }
  }
  const firstCheckbox = getFirstOrderedNodeSafe('.//input[contains(@type, "checkbox")]', section);
  if (firstCheckbox) {
    const checkboxes = getOrderedNodesSafe('.//input[contains(@type, "checkbox")]', section);
    if (checkboxes.length > 0) {
      const checkboxOptions = checkboxes.map(checkbox => checkbox.textContent.trim());
      return {
        type: FIELD_TYPE.CHECKBOX,
        label: labelText,
        required,
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement,
        options: checkboxOptions
      };
    }
  }
  if (!radioContainer) return;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', radioContainer);
  if (!radios || radios.length === 0) return;
  let radioLabel = labelText || "";
  const fieldset = radioContainer.closest("fieldset");
  if (fieldset) {
    const legend = fieldset.querySelector("legend");
    if (legend?.textContent?.trim()) radioLabel = normalizeAvatureLabel(legend.textContent);
  }
  if (!radioLabel || radioLabel.trim() === "*" || radioLabel.trim() === "") {
    const precedingLabel = getPrecedingQuestionLabel(radioContainer);
    if (precedingLabel) radioLabel = normalizeAvatureLabel(precedingLabel);
  }
  radioLabel = normalizeAvatureLabel(radioLabel);
  if (shouldIgnoreAvatureFieldLabel(radioLabel)) return null;
  const radioOptions = radios.map(radio => {
    const optionName = radio.getAttribute("data-option-name");
    if (optionName) return optionName.trim();
    if (radio.id) {
      const optionLabel = radioContainer.querySelector(`label[for="${radio.id}"]`);
      if (optionLabel?.textContent) return optionLabel.textContent.trim();
    }
    return "";
  }).filter(Boolean);
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label: radioLabel,
    required,
    $input: null,
    $label: labelElement ?? null,
    $radioParent: radioContainer,
    options: radioOptions
  };
}
export async function getEduRule(section) {
  return (async () => {
    if (!section) return [];
    const children = getDatasetRules(section);
    return (await loadLazySelectOptions(children), children.length > 0) ? [{
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children,
      options: children.map(child => {
        const option: Record<string, any> = {
          label: child.label.trim(),
          required: child.required,
          type: child.type === FIELD_TYPE.SELECT || child.type === FIELD_TYPE.LISTBOX ? "listbox" : child.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : child.type === FIELD_TYPE.DATE ? "date" : child.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
        };
        if (child.type === FIELD_TYPE.DATE) option.description = getDateDescription(child);
        if (isGraduationMonthYearLabel(child.label)) option.description = YEAR_MONTH_DESCRIPTION;
        if (child.type === FIELD_TYPE.CHECKBOX) option.options = child.options && Array.isArray(child.options) ? child.options : [];else if (child.options && Array.isArray(child.options)) option.options = child.options;
        return option;
      })
    }] : [];
  })();
}
export async function getExpRule(section) {
  return (async () => {
    if (!section) return [];
    const children = getDatasetRules(section);
    if (children.length > 0) {
      const options = children.map(child => {
        const option: Record<string, any> = {
          label: child.label.trim(),
          required: child.required,
          type: child.type === FIELD_TYPE.SELECT || child.type === FIELD_TYPE.LISTBOX ? "listbox" : child.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : child.type === FIELD_TYPE.DATE ? "date" : child.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
        };
        if (child.type === FIELD_TYPE.DATE) option.description = getDateDescription(child);
        if (child.label === "Employer") {
          option.label = "Company Name";
          option.type = "text";
        }
        if (child.type === FIELD_TYPE.CHECKBOX) option.options = child.options && Array.isArray(child.options) ? child.options : [];else if (child.options && Array.isArray(child.options)) option.options = child.options;
        return option;
      });
      return [{
        type: FIELD_TYPE.EMPLOYMENT,
        label: "Employment",
        required: true,
        children,
        options: addHiddenEndDateOption(children, options)
      }];
    }
    return [];
  })();
}
export async function addEduExp(section) {
  const addRowLink = getFirstOrderedNodeSafe('.//a[@id and contains(@id, "addRowFor")]', section);
  if (!addRowLink) return;
  const clickEvent = new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  });
  addRowLink.addEventListener("click", event => event.preventDefault(), {
    once: true
  });
  addRowLink.dispatchEvent(clickEvent);
  await delay(200);
}
export async function clearEduExp() {
  const datasetWrappers = getOrderedNodesSafe('//div[contains(@class, "multipleDatasetWrapper")] | //div[contains(@class, "multipleDataset")]', document);
  if (datasetWrappers.length !== 0) {
    for (const datasetWrapper of datasetWrappers) {
      const datasetEntries = getOrderedNodesSafe('.//div[contains(@id, "multipleDatasetEntry_") and not(contains(@id, "_sample")) and not(contains(@class, "TableSampleRow"))]', datasetWrapper);
      if (!(datasetEntries.length <= 1)) for (let i = 1; i < datasetEntries.length; i++) {
        const removeLink = getFirstOrderedNodeSafe('.//a[contains(normalize-space(text()), "remove")]', datasetEntries[i]) as HTMLAnchorElement;
        if (removeLink) {
          removeLink.click();
          await delay(150);
        }
      }
    }
    await delay(500);
  }
}
function getPrecedingQuestionLabel(radioContainer) {
  const fieldSpec = radioContainer.closest(".fieldSpec");
  if (!fieldSpec) return null;
  let sibling = fieldSpec.previousElementSibling;
  let hasCheckedNearestSibling = false;
  while (sibling) {
    if (sibling.classList.contains("fieldSpec")) {
      const heading = sibling.querySelector("h1, h2, h3, h4, h5, h6");
      const headingText = normalizeAvatureLabel(heading?.textContent || "");
      if (headingText) return headingText;
      if (hasCheckedNearestSibling || (hasCheckedNearestSibling = true, sibling.querySelector('input:not([type="hidden"]), textarea, select'))) {
        sibling = sibling.previousElementSibling;
        continue;
      }
      const descriptionElement = sibling.querySelector(".WizardFieldDescription, .tc_formDescription, .description");
      const descriptionText = normalizeAvatureLabel(descriptionElement?.textContent || "");
      if (descriptionText) return shouldIgnoreAvatureFieldLabel(descriptionText) ? null : descriptionText;
    }
    sibling = sibling.previousElementSibling;
  }
  return null;
}
async function getDatasetSectionRules(section) {
  const rules = [];
  const labelElements = getOrderedNodesSafe(LABEL_XPATH, section);
  if (!labelElements) return [];
  const labelTexts = labelElements.map(labelElement => getLabelText(labelElement).toLowerCase().trim());
  if (EDUCATION_KEYWORDS.some(keyword => labelTexts.some(labelText => labelText.includes(keyword)))) {
    const eduRules = await getEduRule(section);
    if (eduRules) rules.push(...eduRules);
    return rules;
  }
  if (EMPLOYMENT_KEYWORDS.some(keyword => labelTexts.some(labelText => labelText.includes(keyword)))) {
    const expRules = await getExpRule(section);
    if (expRules) rules.push(...expRules);
    return rules;
  }
  return [];
}
function getSnapshotFieldLabel(fieldSpec) {
  const labelElement = fieldSpec.querySelector?.("label, legend");
  const label = normalizeAvatureLabel(labelElement?.textContent || "");
  return shouldIgnoreAvatureFieldLabel(label) ? "" : isAvaturePhoneCountryCodeLabel(label) ? PHONE_COUNTRY_CODE_LABEL : label;
}
function getChoiceInputLabel(fieldSpec, input) {
  const optionName = input.getAttribute("data-option-name");
  if (optionName?.trim()) return normalizeAvatureLabel(optionName);
  if (input.id) {
    const optionLabelElement = fieldSpec.querySelector?.(`label[for="${input.id}"]`);
    const optionLabel = normalizeAvatureLabel(optionLabelElement?.textContent || "");
    if (optionLabel) return optionLabel;
  }
  return normalizeAvatureLabel(input.value || "");
}
function getSelectSnapshotValue(fieldSpec, select) {
  const renderedSelection = fieldSpec.querySelector?.(".select2-selection__rendered");
  const renderedText = normalizeAvatureLabel(renderedSelection?.getAttribute("title") || renderedSelection?.textContent || "");
  if (renderedText) return renderedText;
  const checkedOption = select.querySelector("option:checked");
  return normalizeAvatureLabel(checkedOption?.textContent || select.value || "");
}
function getFileSnapshotValue(fieldSpec, fileInput) {
  const fileNames = Array.from(fileInput.files || []).map(file => file.name).filter(Boolean);
  return fileNames.length > 0 ? fileNames.join(", ") : normalizeAvatureLabel(fieldSpec.querySelector?.(".screenReaderVisibility")?.textContent || "");
}
function getFieldSnapshotValue(fieldSpec) {
  const fileInput = fieldSpec.querySelector?.('input[type="file"]');
  if (fileInput) return getFileSnapshotValue(fieldSpec, fileInput);
  const checkedRadio = fieldSpec.querySelector?.('input[type="radio"]:checked');
  if (checkedRadio) return getChoiceInputLabel(fieldSpec, checkedRadio);
  const checkboxes = Array.from(fieldSpec.querySelectorAll?.('input[type="checkbox"]') || []);
  if (checkboxes.length > 0) return checkboxes.filter(checkbox => checkbox.checked).map(checkedCheckbox => getChoiceInputLabel(fieldSpec, checkedCheckbox)).filter(Boolean);
  const select = fieldSpec.querySelector?.("select");
  if (select) return getSelectSnapshotValue(fieldSpec, select);
  const textarea = fieldSpec.querySelector?.("textarea");
  if (textarea) return textarea.value || "";
  const input = fieldSpec.querySelector?.('input:not([type="hidden"]):not([type="password"])');
  return input && input.value || "";
}
function hasSnapshotInput(fieldSpec) {
  const input = fieldSpec.querySelector?.('input:not([type="hidden"]):not([type="password"]), textarea, select');
  return !!input;
}
function isInsideDataset(element) {
  return !!element.closest(DATASET_SELECTOR);
}
function containsDatasetRow(element) {
  return !!element.querySelector?.(DATASET_ROW_SELECTOR);
}
function isSampleDatasetRow(row) {
  const rowId = row.id.toLowerCase();
  const className = String(row.className || "").toLowerCase();
  return rowId.includes("_sample") || className.includes("tablesamplerow") || className.includes("datasetfield__row--sample");
}
function collectFieldSnapshot(root, options: Record<string, any> = {}) {
  const snapshot = {};
  const fieldSpecs = Array.from(root.querySelectorAll?.(".fieldSpec, [id*='fieldSpecContainer']") || []);
  const visitedFieldSpecs = new Set();
  for (const fieldSpec of fieldSpecs) {
    if (visitedFieldSpecs.has(fieldSpec) || (visitedFieldSpecs.add(fieldSpec), options.includeDatasetSections && root.matches?.(DATASET_ROW_SELECTOR) && fieldSpec.closest(DATASET_ROW_SELECTOR) !== root || !options.includeDatasetSections && (isInsideDataset(fieldSpec) || containsDatasetRow(fieldSpec)) || !hasSnapshotInput(fieldSpec))) continue;
    const label = getSnapshotFieldLabel(fieldSpec);
    if (!label) continue;
    const fieldValue = getFieldSnapshotValue(fieldSpec);
    snapshot[label] = fieldValue;
  }
  return snapshot;
}
function getDatasetType(datasetSection) {
  const labelTexts = Array.from(datasetSection.querySelectorAll?.("label, legend, .datasetlabelText") || []).map(labelElement => normalizeAvatureLabel(labelElement.textContent || "").toLowerCase().trim());
  if (labelTexts.length === 0) {
    const sectionText = normalizeAvatureLabel(datasetSection.textContent || "").toLowerCase().trim();
    if (sectionText) labelTexts.push(sectionText);
  }
  return labelTexts.some(labelText => labelText.includes("education") || EDUCATION_KEYWORDS.some(keyword => labelText.includes(keyword))) ? "education" : labelTexts.some(labelText => labelText.includes("experience") || EMPLOYMENT_KEYWORDS.some(keyword => labelText.includes(keyword))) ? "employment" : null;
}
function getDatasetSections(root) {
  const sections = new Set();
  const wrappers = Array.from(root.querySelectorAll?.(DATASET_WRAPPER_SELECTOR) || []);
  wrappers.forEach(wrapper => sections.add(wrapper));
  const rows = Array.from(root.querySelectorAll?.(DATASET_ROW_SELECTOR) || []);
  for (const row of rows) {
    if (isSampleDatasetRow(row)) continue;
    const parentWrapper = row.closest(DATASET_WRAPPER_SELECTOR);
    if (parentWrapper) {
      sections.add(parentWrapper);
      continue;
    }
    sections.add(row.parentElement || row);
  }
  return Array.from(sections);
}
export function getFormSnapshot(root = document.body) {
  return collectFieldSnapshot(root);
}
export function getAdditionalFormSnapshotData(root = document.body) {
  const snapshotData = {};
  const seenRowsByType = new Map();
  const skippedDuplicateRowsByDatasetType = {};
  const datasetSections = getDatasetSections(root);
  for (const datasetSection of datasetSections) {
    const datasetType = getDatasetType(datasetSection);
    if (!datasetType) continue;
    let seenRows = seenRowsByType.get(datasetType);
    if (!seenRows) {
      seenRows = new Set();
      seenRowsByType.set(datasetType, seenRows);
    }
    const rows = Array.from(datasetSection.querySelectorAll?.(DATASET_ROW_SELECTOR) || []).filter(datasetRow => !isSampleDatasetRow(datasetRow));
    for (const row of rows) {
      if (seenRows.has(row)) {
        skippedDuplicateRowsByDatasetType[datasetType] = (skippedDuplicateRowsByDatasetType[datasetType] || 0) + 1;
        continue;
      }
      seenRows.add(row);
      const rowSnapshot = collectFieldSnapshot(row, {
        includeDatasetSections: true
      });
      if (Object.keys(rowSnapshot).length !== 0) {
        if (!snapshotData[datasetType]) snapshotData[datasetType] = [];
        snapshotData[datasetType].push(rowSnapshot);
      }
    }
  }
  if (Object.keys(skippedDuplicateRowsByDatasetType).length > 0) console.info("[Avature][Snapshot] skipped duplicate nested dataset rows", {
    skippedDuplicateRowsByDatasetType
  });
  return snapshotData;
}
