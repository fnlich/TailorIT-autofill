var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getLabelElement", () => getLabelElement),
  parcelHelpers.export(exports, "isRequired", () => isRequired),
  parcelHelpers.export(exports, "getNormalSectionInfo", () => getNormalSectionInfo),
  parcelHelpers.export(exports, "collectDatasetRowInfo", () => collectDatasetRowInfo),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getEduRule", () => getEduRule),
  parcelHelpers.export(exports, "getExpRule", () => getExpRule),
  parcelHelpers.export(exports, "addEduExp", () => addEduExp),
  parcelHelpers.export(exports, "clearEduExp", () => clearEduExp),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  );
var _salary = require("./salary"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _answer = require("./answer"),
  _date = require("./date");
let EDUCATION_KEYWORDS = ["school", "degree", "university"],
  EMPLOYMENT_KEYWORDS = ["employment", "work", "job", "company", "employer", "title"],
  LABEL_XPATH = './/label | .//legend | .//div[contains(@class, "tc_formLabel")] | .//div[contains(@class, "labelText")] | .//div[contains(@class, "datasetlabelText")] | .//p[contains(@class, "tc_formLabel")] | .//span[contains(@class, "tc_formTitle")]',
  DATASET_ENTRY_XPATH = './/div[contains(@id, "multipleDatasetEntry_") and not(contains(@class, "TableSampleRow"))] | .//fieldset[contains(@class, "datasetField__row") and not(contains(@class, "datasetField__row--sample"))]',
  DATASET_WRAPPER_SELECTOR = ".multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField",
  DATASET_ROW_SELECTOR = '[id*="multipleDatasetEntry_"], .datasetField__row',
  DATASET_SELECTOR = `${DATASET_WRAPPER_SELECTOR}, ${DATASET_ROW_SELECTOR}`,
  YEAR_MONTH_DESCRIPTION = "Return value must be in YYYY-MM format.",
  DEFAULT_DATE_FORMAT = "YYYY-MM";
function isGraduationMonthYearLabel(label) {
  let normalizedLabel = (0, _answer.normalizeAvatureLabel)(label).toLowerCase();
  return "graduation month/year" === normalizedLabel
}
function getInputAttribute(input, attributeName) {
  return "value" === attributeName && input?.value
    ? String(input.value).trim()
    : String(input?.getAttribute?.(attributeName) || "").trim()
}
function getDateDescription(rule) {
  let input = rule.$input || null,
    dateFormat = (0, _date.getAvatureDateFormat)(input);
  if (dateFormat) return dateFormat;
  let hintText = ["placeholder", "pattern", "title", "aria-label", "aria-description", "min", "max", "value"]
      .map(attributeName => getInputAttribute(input, attributeName))
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
    yearFirstMatch = hintText.match(/(yyyy|yy)[-/\s]*mm[-/\s]*dd/);
  if (yearFirstMatch || /\b\d{4}-\d{2}-\d{2}\b/.test(hintText)) return "YYYY-MM-DD";
  let monthFirstMatch = hintText.match(/mm[-/\s]*dd[-/\s]*(yyyy|yy)/);
  return monthFirstMatch
    ? "yy" === monthFirstMatch[1] ? "MM/DD/YY" : "MM/DD/YYYY"
    : /\b\d{4}-\d{2}\b/.test(hintText) || /(yyyy|yy)[-/\s]*mm/.test(hintText) ? "YYYY-MM" : DEFAULT_DATE_FORMAT
}
function isCurrentPositionLabel(label) {
  let normalizedLabel = (0, _answer.normalizeAvatureLabel)(label).toLowerCase();
  return normalizedLabel.includes("current")
    && !normalizedLabel.includes("employer")
    && !normalizedLabel.includes("title")
    && !normalizedLabel.includes("start date")
}
function isDateLabelOfKind(label, keyword) {
  let normalizedLabel = (0, _answer.normalizeAvatureLabel)(label).toLowerCase();
  return normalizedLabel.includes(keyword) && normalizedLabel.includes("date")
}
function addHiddenEndDateOption(rules, options) {
  let hasCurrentField = rules.some(rule => isCurrentPositionLabel(rule.label)),
    hasEndDateOption = options.some(option => isDateLabelOfKind(String(option.label || ""), "end"));
  if (!hasCurrentField || hasEndDateOption) return options;
  let startDateRule = rules.find(rule => isDateLabelOfKind(rule.label, "start")),
    description = startDateRule ? getDateDescription(startDateRule) : DEFAULT_DATE_FORMAT;
  return console.info("[Avature][Employment] add-hidden-end-date-option", { description: description }),
    [...options, { label: "End Date", required: false, type: "date", description: description }]
}
function isSelect2Select(select) {
  let className = String(select.className || "");
  return className.split(/\s+/).includes("select2-hidden-accessible") || select.hasAttribute("data-select2-id")
}
function isLazySelect2Label(label) {
  let normalizedLabel = (0, _answer.normalizeAvatureLabel)(label).toLowerCase();
  return "major(s)" === normalizedLabel
    || "minor(s)" === normalizedLabel
    || normalizedLabel.includes("education")
      && normalizedLabel.includes("degree")
      && normalizedLabel.includes("certification")
      && normalizedLabel.includes("training")
}
function createEvent(eventType, eventInit = { bubbles: true, cancelable: true }) {
  let isMouseEvent = /^mouse|click$/i.test(eventType),
    EventConstructor = isMouseEvent && "function" == typeof MouseEvent ? MouseEvent : Event;
  return new EventConstructor(eventType, eventInit)
}
function createKeyboardEvent(eventType, key) {
  let EventConstructor = "function" == typeof KeyboardEvent ? KeyboardEvent : Event,
    keyboardEvent = new EventConstructor(
      eventType,
      { bubbles: true, cancelable: true, key: key, code: "Escape" === key ? "Escape" : key }
    );
  try {
    Object.defineProperty(keyboardEvent, "key", { value: key })
  } catch {}
  try {
    Object.defineProperty(keyboardEvent, "keyCode", { value: "Escape" === key ? 27 : 0 }),
      Object.defineProperty(keyboardEvent, "which", { value: "Escape" === key ? 27 : 0 })
  } catch {}
  return keyboardEvent
}
function getSelect2Container(select) {
  let fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, .fieldSpec, fieldset"),
    select2Container = fieldContainer?.querySelector(".select2-container");
  if (select2Container) return select2Container;
  let nextSibling = select.nextElementSibling;
  if (nextSibling?.classList?.contains("select2-container")) return nextSibling;
  let selectId = select.id || select.name,
    escapeCss = globalThis.CSS?.escape;
  if (!selectId || "function" != typeof escapeCss) return null;
  let containerClassName = `select2Container${selectId}`,
    selection = document.querySelector(`.select2-selection.${escapeCss(containerClassName)}`);
  return selection?.closest(".select2-container")
}
function isIgnoredSelect2Option(optionElement) {
  let optionText = optionElement.textContent?.trim().toLowerCase() || "",
    className = String(optionElement.className || "");
  return !optionText
    || "group" === optionElement.getAttribute("role")
    || !!optionElement.querySelector(".select2-results__options")
    || !!optionElement.querySelector(".select2-results__group")
    || "true" === optionElement.getAttribute("aria-disabled")
    || className.includes("select2-results__option--disabled")
    || className.includes("select2-results__option--load-more")
    || optionText.includes("no results")
    || optionText.includes("searching")
    || optionText.includes("loading")
}
function findElementById(elementId) {
  return elementId && "undefined" != typeof document ? document.getElementById(elementId) : null
}
function getSelect2ResultsIds(select, selection, searchField) {
  let resultsIds = [
    selection.getAttribute("aria-controls"),
    selection.getAttribute("aria-owns"),
    searchField?.getAttribute("aria-controls"),
    searchField?.getAttribute("aria-owns")
  ];
  return select.id && resultsIds.push(`select2-${select.id}-results`),
    Array.from(new Set(resultsIds.filter(Boolean)))
}
function isSelect2ResultsList(element) {
  return !!(element?.classList?.contains("select2-results__options") || element?.getAttribute("role") === "listbox")
}
function findSelect2ResultsContainer(resultsIds = []) {
  if (resultsIds.length > 0) {
    for (let resultsId of resultsIds) {
      let resultsElement = findElementById(resultsId);
      if (isSelect2ResultsList(resultsElement)) return resultsElement
    }
    return null
  }
  let resultsSelectors = [
    ".select2-container--open .select2-results__options",
    ".select2-dropdown .select2-results__options", '.select2-results__options[aria-expanded="true"]',
    '.select2-results__options[aria-hidden="false"]'
  ];
  for (let selector of resultsSelectors) {
    let resultsContainer = document.querySelector(selector);
    if (resultsContainer) return resultsContainer
  }
  return null
}
function getSelect2OptionsSnapshot(resultsContainer) {
  let optionElements = Array.from(resultsContainer.querySelectorAll(".select2-results__option")),
    filteredOptions = Array.from(new Set(optionElements
      .filter(optionElement => !isIgnoredSelect2Option(optionElement))
      .map(optionElement => (0, _answer.normalizeAvatureLabel)(optionElement.textContent || ""))
      .filter(Boolean)));
  return {
    filteredOptionCount: filteredOptions.length,
    filteredOptions: filteredOptions
  }
}
function getSelect2Dropdowns(resultsIds) {
  if (0 === resultsIds.length)
    return Array.from(document.querySelectorAll(".select2-container--open .select2-dropdown, .select2-dropdown"));
  let dropdowns = [];
  for (let resultsId of resultsIds) {
    let resultsElement = findElementById(resultsId),
      dropdown = resultsElement?.closest(".select2-dropdown") || resultsElement?.closest(".select2-container");
    dropdown && dropdowns.push(dropdown)
  }
  return Array.from(new Set(dropdowns))
}
function closeSelect2WithJQuery(select) {
  let view = select.ownerDocument?.defaultView || ("undefined" != typeof window ? window : undefined),
    jQuery = view?.jQuery || view?.$;
  if ("function" != typeof jQuery) return false;
  try {
    return jQuery(select).select2?.("close"),
      jQuery(select).trigger?.("select2:close"),
      true
  } catch {
    return false
  }
}
async function waitForSelect2Options(resultsIds, initialResultsContainer) {
  let startTime = Date.now(),
    resultsContainer = initialResultsContainer,
    snapshot = getSelect2OptionsSnapshot(resultsContainer);
  for (; 0 === snapshot.filteredOptionCount && Date.now() - startTime < 2500;)
    await (0, _delay.delay)(100),
      snapshot = getSelect2OptionsSnapshot(resultsContainer = findSelect2ResultsContainer(resultsIds) || resultsContainer);
  return { resultsContainer: resultsContainer, snapshot: snapshot }
}
function closeSelect2Dropdown(select, selection, searchField, resultsIds = []) {
  let focusTargets = [searchField, selection].filter(Boolean);
  for (let keyTarget of (closeSelect2WithJQuery(select), focusTargets))
    keyTarget.dispatchEvent(createKeyboardEvent("keydown", "Escape")),
      keyTarget.dispatchEvent(createKeyboardEvent("keyup", "Escape")),
      keyTarget.dispatchEvent(createKeyboardEvent("keypress", "Escape"));
  for (let blurTarget of focusTargets)
    blurTarget.dispatchEvent(createEvent("focusout")),
      blurTarget.blur?.();
  document.body?.dispatchEvent(createEvent("mousedown")),
    document.body?.dispatchEvent(createEvent("mouseup")),
    document.body?.dispatchEvent(createEvent("click")),
    select.dispatchEvent(createEvent("focusout")),
    select.blur?.();
  let activeElement = document.activeElement;
  activeElement && focusTargets.includes(activeElement) && activeElement.blur?.();
  let dropdowns = getSelect2Dropdowns(resultsIds);
  for (let dropdown of dropdowns) dropdown.remove();
  let openContainers = Array.from(document.querySelectorAll(".select2-container--open"));
  for (let openContainer of openContainers)
    openContainer.classList.remove("select2-container--open"),
      openContainer.classList.remove("select2-container--above"),
      openContainer.classList.remove("select2-container--below")
}
async function loadSelect2Options(select) {
  let select2Container = getSelect2Container(select),
    selection = select2Container?.querySelector(".select2-selection");
  if (!selection) return closeSelect2Dropdown(select, null, null), [];
  let searchField = selection.querySelector(".select2-search__field"),
    resultsIds = getSelect2ResultsIds(select, selection, searchField),
    openTriggers = [searchField, selection].filter(Boolean);
  try {
    for (let trigger of openTriggers) {
      trigger.focus?.(),
        trigger.dispatchEvent(createEvent("mousedown")),
        trigger.dispatchEvent(createEvent("mouseup")),
        trigger.click(),
        trigger.tagName?.toLowerCase() === "input" && trigger.dispatchEvent(createEvent("input", { bubbles: true })),
        await (0, _delay.delay)(150);
      let openedResultsContainer = findSelect2ResultsContainer(resultsIds);
      if (openedResultsContainer) break
    }
    let startTime = Date.now(), resultsContainer = null;
    for (; Date.now() - startTime < 1500 && !(resultsContainer = findSelect2ResultsContainer(resultsIds));)
      await (0, _delay.delay)(50);
    if (!resultsContainer) return [];
    let loadedResults = await waitForSelect2Options(resultsIds, resultsContainer);
    return loadedResults.snapshot.filteredOptions
  } finally {
    closeSelect2Dropdown(select, selection, searchField, resultsIds)
  }
}
async function loadLazySelectOptions(rules) {
  for (let rule of rules) {
    if (!isLazySelect2Label(rule.label)) continue;
    let input = rule.$input;
    if (input?.tagName?.toLowerCase() !== "select" || !isSelect2Select(input)) continue;
    let existingOptions = rule.options;
    if (Array.isArray(existingOptions) && existingOptions.length > 0) continue;
    let loadedOptions = await loadSelect2Options(input);
    loadedOptions.length > 0 && (rule.options = loadedOptions)
  }
}
function isAutocompleteSelect(section, select) {
  return section.classList.contains("SelectFormField") && section.classList.contains("AutoCompleteField")
    || select.classList.contains("SelectFormField")
      && select.classList.contains("AutoCompleteField")
      && select.classList.contains("AutocompleteSelectFieldChildHtmlElement")
}
function isAutocompleteCheckboxList(section, select) {
  return section.classList.contains("CheckBoxListFormField") && section.classList.contains("AutoCompleteField")
    || select.classList.contains("CheckBoxListFormField")
      && select.classList.contains("AutoCompleteField")
      && select.classList.contains("AutocompleteSelectFieldChildHtmlElement")
}
function getSelectOptionNames(select) {
  return Array
    .from(select.options)
    .map(option => option.getAttribute("data-option-name") || option.textContent || "")
    .map(_answer.normalizeAvatureLabel)
    .filter(Boolean)
}
async function enrichSelectRuleOptions(rule, section) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT && rule.type !== _enums.FIELD_TYPE.MULTI_SELECT) return;
  let input = rule.$input;
  if (!input) return;
  let isCheckboxList = isAutocompleteCheckboxList(section, input),
    isAutocomplete = isAutocompleteSelect(section, input);
  if (!isSelect2Select(input) && !isAutocomplete && !isCheckboxList) return;
  let existingOptions = Array.isArray(rule.options) ? rule.options : [];
  if (isCheckboxList && existingOptions.length > 0) return;
  let loadedOptions = await loadSelect2Options(input),
    isPhoneCountryCode = rule.label === _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL;
  if (0 === loadedOptions.length) {
    isPhoneCountryCode && (rule.description = _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION);
    return
  }
  isPhoneCountryCode && delete rule.description;
  let seenOptions = new Set;
  rule.options = [...existingOptions, ...loadedOptions].filter(option => {
    let optionKey = (0, _answer.normalizeAvatureLabel)(option).toLowerCase();
    return !seenOptions.has(optionKey) && (seenOptions.add(optionKey), true)
  })
}
function isElementVisible(element) {
  if (!element || element.hidden || "true" === element.getAttribute("aria-hidden")) return false;
  let current = element;
  for (; current;) {
    if (current.hidden || "true" === current.getAttribute("aria-hidden")) return false;
    let style = window.getComputedStyle(current);
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return false;
    current = current.parentElement
  }
  return element.getClientRects().length > 0
}
function getLabelElement(section) {
  return (0, _xpath.getFirstOrderedNodeSafe)(LABEL_XPATH, section)
}
function getRadioContainer(section) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[contains(@class, "RadioButtonListContainer")]',
    section
  )
}
function getLabelText(labelElement) {
  let labelClone = labelElement.cloneNode(true),
    requiredMarkers = labelClone.querySelectorAll('.requiredField, .labelRequiredIcon, span.requiredField, span[class*="required"]');
  requiredMarkers.forEach(marker => marker.remove());
  let textNode = Array.from(labelClone.childNodes).find(node => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim());
  if (textNode?.nodeValue?.trim())
    return (0, _answer.normalizeAvatureLabel)(textNode.nodeValue.trim().split("\n")[0]);
  let labelTextElement = labelClone.querySelector(".labelText, .datasetlabelText");
  if (labelTextElement) {
    let nestedRequiredMarkers = labelTextElement.querySelectorAll('.requiredField, .labelRequiredIcon, span.requiredField, span[class*="required"]');
    nestedRequiredMarkers.forEach(nestedMarker => nestedMarker.remove());
    let labelText = labelTextElement.textContent?.trim() || "";
    if (labelText) return (0, _answer.normalizeAvatureLabel)(labelText.split("\n")[0])
  }
  let fullText = labelClone.textContent ?? "";
  return (0, _answer.normalizeAvatureLabel)(fullText.trim().split("\n")[0])
}
function hasPhoneCountryCodeField() {
  if ("undefined" == typeof document) return false;
  let fieldSpecs = Array.from(document.querySelectorAll(".fieldSpec, [id*='fieldSpecContainer']"));
  return fieldSpecs.some(fieldSpec => {
    let labelElement = getLabelElement(fieldSpec);
    return !!(labelElement && (0, _answer.isAvaturePhoneCountryCodeLabel)(getLabelText(labelElement)))
  })
}
function isRequired(section) {
  let requiredMarker = (0, _xpath.getFirstOrderedNodeSafe)(
    './/span[contains(@class, "formrequiredField")] | .//span[contains(@class, "labelRequiredIcon")] | .//span[contains(@class, "requiredField")]',
    section
  );
  return !!requiredMarker
}
function getNormalSectionInfo(section) {
  let labelElement = getLabelElement(section),
    radioContainer = getRadioContainer(section);
  if (!labelElement && !radioContainer) return null;
  let labelText = labelElement ? getLabelText(labelElement) : "";
  if ((0, _answer.shouldIgnoreAvatureFieldLabel)(labelText) && !radioContainer) return null;
  let required = isRequired(section);
  return {
    section: section,
    labelElement: labelElement,
    labelText: labelText,
    required: required
  }
}
function getDatasetRules(datasetSection) {
  let datasetEntries = (0, _xpath.getOrderedNodesSafe)(DATASET_ENTRY_XPATH, datasetSection),
    rules = [],
    seenKeys = new Set;
  for (let datasetEntry of datasetEntries) {
    let rowInfos = collectDatasetRowInfo(datasetEntry);
    for (let rowInfo of rowInfos) {
      let{ row: row, labelElement: labelElement, labelText: labelText, required: required } = rowInfo,
        input = (0, _xpath.getFirstOrderedNodeSafe)(".//select | .//input | .//textarea", row),
        inputId = input?.id || input?.name || input?.getAttribute?.("data-select2-id") || "",
        rowKey = `${labelText}:${input?.tagName || "ROW"}:${inputId || (0, _answer.normalizeAvatureLabel)(row.textContent || "")}`,
        labelKey = labelText.trim().toLowerCase();
      if (seenKeys.has(rowKey) || seenKeys.has(labelKey)) continue;
      seenKeys.add(rowKey), seenKeys.add(labelKey);
      let rule = getRule(row, labelElement, labelText, required);
      rule && rule.label && "" !== rule.label.trim() && rules.push(rule)
    }
  }
  return rules
}
function collectDatasetRowInfo(datasetEntry) {
  let fieldContainers = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@id, "datasetFieldContainer")] | .//div[contains(@id, "fieldSpecContainer")] | .//div[contains(concat(" ", normalize-space(@class), " "), " datasetfieldSpec ")] | .//div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")]',
      datasetEntry
    ),
    rowInfos = [];
  for (let fieldContainer of fieldContainers) {
    if (!isElementVisible(fieldContainer)) continue;
    let inputs = (0, _xpath.getOrderedNodesSafe)(".//select | .//input | .//textarea", fieldContainer),
      hasVisibleInput = inputs.some(input => input.tagName?.toLowerCase() !== "input" || "hidden" !== input.type);
    if (!hasVisibleInput) continue;
    let labelElement = getLabelElement(fieldContainer);
    if (!labelElement) continue;
    let labelText = getLabelText(labelElement);
    if (!labelText || (0, _answer.shouldIgnoreAvatureFieldLabel)(labelText)) continue;
    let requiredIcon = (0, _xpath.getFirstOrderedNodeSafe)(
      './/span[contains(@class, "labelRequiredIcon")]',
      fieldContainer
    );
    rowInfos.push({
      row: fieldContainer,
      labelElement: labelElement,
      labelText: labelText,
      required: !!requiredIcon
    })
  }
  return rowInfos
}
async function extractRules() {
  let rules = [],
    datasetSectionCount = 0,
    ordinarySectionCount = 0,
    unsupportedDatasetSectionCount = 0,
    fieldsets = (0, _xpath.getOrderedNodesSafe)(
        '//fieldset[contains(@class, "Section")] | //div[contains(@class, "Section")]',
        document.body
      )
      .filter(node => isElementVisible(node));
  for (let fieldset of fieldsets) {
    let fieldSpecContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@id, "fieldSpecContainer") and not(@hidden)]',
        fieldset
      ),
      seenContainerIds = new Set,
      uniqueContainers = [];
    for (let container of fieldSpecContainers) {
      if (!isElementVisible(container)) continue;
      let idMatch = container.id.match(/^(fieldSpecContainer\d+)/);
      if (!idMatch) continue;
      let datasetWrapper = container.closest(DATASET_WRAPPER_SELECTOR);
      if (datasetWrapper && datasetWrapper !== container || container.classList.contains("formContainer")) continue;
      let formContainer = container.closest(".formContainer"),
        containerKey = formContainer ? container.id : idMatch[1];
      seenContainerIds.has(containerKey) || (seenContainerIds.add(containerKey),
        uniqueContainers.push(container))
    }
    for (let section of uniqueContainers) {
      let isDatasetSection = section.matches(DATASET_WRAPPER_SELECTOR) || !!section.querySelector(DATASET_ROW_SELECTOR);
      if (isDatasetSection) {
        datasetSectionCount += 1;
        let datasetRules = await getDatasetSectionRules(section);
        datasetRules.length > 0 ? rules.push(...datasetRules) : unsupportedDatasetSectionCount += 1;
        continue
      }
      let sectionInfo = getNormalSectionInfo(section);
      if (!sectionInfo) continue;
      let rule = getRule(
        sectionInfo.section,
        sectionInfo.labelElement,
        sectionInfo.labelText,
        sectionInfo.required
      );
      rule && (ordinarySectionCount += 1,
        await enrichSelectRuleOptions(rule, sectionInfo.section),
        rules.push(rule))
    }
  }
  return console.info("[Avature][extractRules] scan-complete", {
    fieldsetCount: fieldsets.length,
    datasetSectionCount: datasetSectionCount,
    unsupportedDatasetSectionCount: unsupportedDatasetSectionCount,
    ordinarySectionCount: ordinarySectionCount,
    ruleCount: rules.length
  }),
    rules.filter(extractedRule => "" !== extractedRule.label)
}
function getRule(section, labelElement, labelText, required) {
  let radioContainer = getRadioContainer(section);
  if ((0, _answer.shouldIgnoreAvatureFieldLabel)(labelText) && !radioContainer) return null;
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[@type="text" or @type="email" or @type="tel" or @type="number" or @type="month" or @type="date"]',
    section
  );
  if (textInput) {
    let description = (0, _salary.isAvatureNumericSalaryField)(labelText, textInput, section.textContent || "")
      ? _salary.AVATURE_NUMERIC_SALARY_DESCRIPTION
      : (0, _answer.isAvaturePhoneNumberLabel)(labelText) && hasPhoneCountryCodeField()
        ? _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
        : undefined;
    return (0, _date.getAvatureDateFormat)(textInput) || labelText.toLowerCase().includes("date")
      ? {
        type: _enums.FIELD_TYPE.DATE,
        label: (0, _answer.getAvatureRequestFieldLabel)(labelText),
        required: required,
        $input: textInput,
        $label: labelElement,
        description: getDateDescription({ $input: textInput })
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _answer.getAvatureRequestFieldLabel)(labelText),
        required: required,
        $input: textInput,
        $label: labelElement,
        ...description ? { description: description } : {}
      }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", section);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: required,
    $input: textarea,
    $label: labelElement
  };
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", section);
  if (select) {
    let isCheckboxList = isAutocompleteCheckboxList(section, select),
      optionElements = (0, _xpath.getOrderedNodesSafe)(".//option", select),
      options = isCheckboxList
        ? getSelectOptionNames(select)
        : optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(Boolean),
      isAutocomplete = isAutocompleteSelect(section, select);
    if (options.length > 0 || isSelect2Select(select) || isAutocomplete) {
      let selectRule = {
        type: isCheckboxList ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
        label: (0, _answer.getAvatureRequestFieldLabel)(labelText),
        required: required,
        $input: select,
        $label: labelElement,
        options: options,
        optionsMode: !(0, _answer.isAvaturePhoneCountryCodeLabel)(labelText) && (isAutocomplete || isCheckboxList)
          ? "searchable"
          : "complete"
      };
      return (0, _answer.isAvaturePhoneCountryCodeLabel)(labelText)
        && 0 === options.length
        && (selectRule.description = _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION),
        selectRule
    }
  }
  let firstCheckbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[contains(@type, "checkbox")]', section);
  if (firstCheckbox) {
    let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[contains(@type, "checkbox")]', section);
    if (checkboxes.length > 0) {
      let checkboxOptions = checkboxes.map(checkbox => checkbox.textContent.trim());
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: required,
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement,
        options: checkboxOptions
      }
    }
  }
  if (!radioContainer) return;
  let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', radioContainer);
  if (!radios || 0 === radios.length) return;
  let radioLabel = labelText || "",
    fieldset = radioContainer.closest("fieldset");
  if (fieldset) {
    let legend = fieldset.querySelector("legend");
    legend?.textContent?.trim() && (radioLabel = (0, _answer.normalizeAvatureLabel)(legend.textContent))
  }
  if (!radioLabel || "*" === radioLabel.trim() || "" === radioLabel.trim()) {
    let precedingLabel = getPrecedingQuestionLabel(radioContainer);
    precedingLabel && (radioLabel = (0, _answer.normalizeAvatureLabel)(precedingLabel))
  }
  if (radioLabel = (0, _answer.normalizeAvatureLabel)(radioLabel),
    (0, _answer.shouldIgnoreAvatureFieldLabel)(radioLabel)) return null;
  let radioOptions = radios.map(radio => {
      let optionName = radio.getAttribute("data-option-name");
      if (optionName) return optionName.trim();
      if (radio.id) {
        let optionLabel = radioContainer.querySelector(`label[for="${radio.id}"]`);
        if (optionLabel?.textContent) return optionLabel.textContent.trim()
      }
      return ""
    })
    .filter(Boolean);
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: radioLabel,
    required: required,
    $input: null,
    $label: labelElement ?? null,
    $radioParent: radioContainer,
    options: radioOptions
  }
}
async function getEduRule(section) {
  return (async() => {
    if (!section) return [];
    let children = getDatasetRules(section);
    return (await loadLazySelectOptions(children), children.length > 0)
      ? [
        {
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          required: true,
          children: children,
          options: children.map(child => {
            let option = {
              label: child.label.trim(),
              required: child.required,
              type: child.type === _enums.FIELD_TYPE.SELECT || child.type === _enums.FIELD_TYPE.LISTBOX
                ? "listbox"
                : child.type === _enums.FIELD_TYPE.MULTI_SELECT
                  ? "multi-select"
                  : child.type === _enums.FIELD_TYPE.DATE ? "date" : child.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
            };
            return child.type === _enums.FIELD_TYPE.DATE && (option.description = getDateDescription(child)),
              isGraduationMonthYearLabel(child.label) && (option.description = YEAR_MONTH_DESCRIPTION),
              child.type === _enums.FIELD_TYPE.CHECKBOX
                ? option.options = child.options && Array.isArray(child.options) ? child.options : []
                : child.options && Array.isArray(child.options) && (option.options = child.options),
              option
          })
        }
      ]
      : []
  })()
}
async function getExpRule(section) {
  return (async() => {
    if (!section) return [];
    let children = getDatasetRules(section);
    if (children.length > 0) {
      let options = children.map(child => {
        let option = {
          label: child.label.trim(),
          required: child.required,
          type: child.type === _enums.FIELD_TYPE.SELECT || child.type === _enums.FIELD_TYPE.LISTBOX
            ? "listbox"
            : child.type === _enums.FIELD_TYPE.MULTI_SELECT
              ? "multi-select"
              : child.type === _enums.FIELD_TYPE.DATE ? "date" : child.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
        };
        return child.type === _enums.FIELD_TYPE.DATE && (option.description = getDateDescription(child)),
          "Employer" === child.label && (option.label = "Company Name", option.type = "text"),
          child.type === _enums.FIELD_TYPE.CHECKBOX
            ? option.options = child.options && Array.isArray(child.options) ? child.options : []
            : child.options && Array.isArray(child.options) && (option.options = child.options),
          option
      });
      return [
        {
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          children: children,
          options: addHiddenEndDateOption(children, options)
        }
      ]
    }
    return []
  })()
}
async function addEduExp(section) {
  let addRowLink = (0, _xpath.getFirstOrderedNodeSafe)('.//a[@id and contains(@id, "addRowFor")]', section);
  if (!addRowLink) return;
  let clickEvent = new MouseEvent("click", { bubbles: true, cancelable: true });
  addRowLink.addEventListener("click", event => event.preventDefault(), { once: true }),
    addRowLink.dispatchEvent(clickEvent),
    await (0, _delay.delay)(200)
}
async function clearEduExp() {
  let datasetWrappers = (0, _xpath.getOrderedNodesSafe)(
    '//div[contains(@class, "multipleDatasetWrapper")] | //div[contains(@class, "multipleDataset")]',
    document
  );
  if (0 !== datasetWrappers.length) {
    for (let datasetWrapper of datasetWrappers) {
      let datasetEntries = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@id, "multipleDatasetEntry_") and not(contains(@id, "_sample")) and not(contains(@class, "TableSampleRow"))]',
        datasetWrapper
      );
      if (!(datasetEntries.length <= 1))
        for (let i = 1; i < datasetEntries.length; i++) {
          let removeLink = (0, _xpath.getFirstOrderedNodeSafe)(
            './/a[contains(normalize-space(text()), "remove")]',
            datasetEntries[i]
          );
          removeLink && (removeLink.click(), await (0, _delay.delay)(150))
        }
    }
    await (0, _delay.delay)(500)
  }
}
function getPrecedingQuestionLabel(radioContainer) {
  let fieldSpec = radioContainer.closest(".fieldSpec");
  if (!fieldSpec) return null;
  let sibling = fieldSpec.previousElementSibling,
    hasCheckedNearestSibling = false;
  for (; sibling;) {
    if (sibling.classList.contains("fieldSpec")) {
      let heading = sibling.querySelector("h1, h2, h3, h4, h5, h6"),
        headingText = (0, _answer.normalizeAvatureLabel)(heading?.textContent || "");
      if (headingText) return headingText;
      if (hasCheckedNearestSibling
        || (hasCheckedNearestSibling = true,
          sibling.querySelector('input:not([type="hidden"]), textarea, select'))) {
        sibling = sibling.previousElementSibling;
        continue
      }
      let descriptionElement = sibling.querySelector(".WizardFieldDescription, .tc_formDescription, .description"),
        descriptionText = (0, _answer.normalizeAvatureLabel)(descriptionElement?.textContent || "");
      if (descriptionText) return (0, _answer.shouldIgnoreAvatureFieldLabel)(descriptionText) ? null : descriptionText
    }
    sibling = sibling.previousElementSibling
  }
  return null
}
async function getDatasetSectionRules(section) {
  let rules = [],
    labelElements = (0, _xpath.getOrderedNodesSafe)(LABEL_XPATH, section);
  if (!labelElements) return [];
  let labelTexts = labelElements.map(labelElement => getLabelText(labelElement).toLowerCase().trim());
  if (EDUCATION_KEYWORDS.some(keyword => labelTexts.some(labelText => labelText.includes(keyword)))) {
    let eduRules = await getEduRule(section);
    return eduRules && rules.push(...eduRules), rules
  }
  if (EMPLOYMENT_KEYWORDS.some(keyword => labelTexts.some(labelText => labelText.includes(keyword)))) {
    let expRules = await getExpRule(section);
    return expRules && rules.push(...expRules), rules
  }
  return []
}
function getSnapshotFieldLabel(fieldSpec) {
  let labelElement = fieldSpec.querySelector?.("label, legend"),
    label = (0, _answer.normalizeAvatureLabel)(labelElement?.textContent || "");
  return (0, _answer.shouldIgnoreAvatureFieldLabel)(label)
    ? ""
    : (0, _answer.isAvaturePhoneCountryCodeLabel)(label) ? _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL : label
}
function getChoiceInputLabel(fieldSpec, input) {
  let optionName = input.getAttribute("data-option-name");
  if (optionName?.trim()) return (0, _answer.normalizeAvatureLabel)(optionName);
  if (input.id) {
    let optionLabelElement = fieldSpec.querySelector?.(`label[for="${input.id}"]`),
      optionLabel = (0, _answer.normalizeAvatureLabel)(optionLabelElement?.textContent || "");
    if (optionLabel) return optionLabel
  }
  return (0, _answer.normalizeAvatureLabel)(input.value || "")
}
function getSelectSnapshotValue(fieldSpec, select) {
  let renderedSelection = fieldSpec.querySelector?.(".select2-selection__rendered"),
    renderedText = (0, _answer.normalizeAvatureLabel)(renderedSelection?.getAttribute("title") || renderedSelection?.textContent || "");
  if (renderedText) return renderedText;
  let checkedOption = select.querySelector("option:checked");
  return (0, _answer.normalizeAvatureLabel)(checkedOption?.textContent || select.value || "")
}
function getFileSnapshotValue(fieldSpec, fileInput) {
  let fileNames = Array.from(fileInput.files || []).map(file => file.name).filter(Boolean);
  return fileNames.length > 0
    ? fileNames.join(", ")
    : (0, _answer.normalizeAvatureLabel)(fieldSpec.querySelector?.(".screenReaderVisibility")?.textContent || "")
}
function getFieldSnapshotValue(fieldSpec) {
  let fileInput = fieldSpec.querySelector?.('input[type="file"]');
  if (fileInput) return getFileSnapshotValue(fieldSpec, fileInput);
  let checkedRadio = fieldSpec.querySelector?.('input[type="radio"]:checked');
  if (checkedRadio) return getChoiceInputLabel(fieldSpec, checkedRadio);
  let checkboxes = Array.from(fieldSpec.querySelectorAll?.('input[type="checkbox"]') || []);
  if (checkboxes.length > 0) return checkboxes
    .filter(checkbox => checkbox.checked)
    .map(checkedCheckbox => getChoiceInputLabel(fieldSpec, checkedCheckbox))
    .filter(Boolean);
  let select = fieldSpec.querySelector?.("select");
  if (select) return getSelectSnapshotValue(fieldSpec, select);
  let textarea = fieldSpec.querySelector?.("textarea");
  if (textarea) return textarea.value || "";
  let input = fieldSpec.querySelector?.('input:not([type="hidden"]):not([type="password"])');
  return input && input.value || ""
}
function hasSnapshotInput(fieldSpec) {
  let input = fieldSpec.querySelector?.('input:not([type="hidden"]):not([type="password"]), textarea, select');
  return !!input
}
function isInsideDataset(element) {
  return !!element.closest(DATASET_SELECTOR)
}
function containsDatasetRow(element) {
  return !!element.querySelector?.(DATASET_ROW_SELECTOR)
}
function isSampleDatasetRow(row) {
  let rowId = row.id.toLowerCase(),
    className = String(row.className || "").toLowerCase();
  return rowId.includes("_sample")
    || className.includes("tablesamplerow")
    || className.includes("datasetfield__row--sample")
}
function collectFieldSnapshot(root, options = {}) {
  let snapshot = {},
    fieldSpecs = Array.from(root.querySelectorAll?.(".fieldSpec, [id*='fieldSpecContainer']") || []),
    visitedFieldSpecs = new Set;
  for (let fieldSpec of fieldSpecs) {
    if (visitedFieldSpecs.has(fieldSpec)
      || (visitedFieldSpecs.add(fieldSpec),
        options.includeDatasetSections
            && root.matches?.(DATASET_ROW_SELECTOR)
            && fieldSpec.closest(DATASET_ROW_SELECTOR) !== root
          || !options.includeDatasetSections && (isInsideDataset(fieldSpec) || containsDatasetRow(fieldSpec))
          || !hasSnapshotInput(fieldSpec)))
      continue;
    let label = getSnapshotFieldLabel(fieldSpec);
    if (!label) continue;
    let fieldValue = getFieldSnapshotValue(fieldSpec);
    snapshot[label] = fieldValue
  }
  return snapshot
}
function getDatasetType(datasetSection) {
  let labelTexts = Array.from(datasetSection.querySelectorAll?.("label, legend, .datasetlabelText") || [])
    .map(labelElement => (0, _answer.normalizeAvatureLabel)(labelElement.textContent || "").toLowerCase().trim());
  if (0 === labelTexts.length) {
    let sectionText = (0, _answer.normalizeAvatureLabel)(datasetSection.textContent || "").toLowerCase().trim();
    sectionText && labelTexts.push(sectionText)
  }
  return labelTexts.some(labelText => labelText.includes("education") || EDUCATION_KEYWORDS.some(keyword => labelText.includes(keyword)))
    ? "education"
    : labelTexts.some(labelText => labelText.includes("experience") || EMPLOYMENT_KEYWORDS.some(keyword => labelText.includes(keyword)))
      ? "employment"
      : null
}
function getDatasetSections(root) {
  let sections = new Set,
    wrappers = Array.from(root.querySelectorAll?.(DATASET_WRAPPER_SELECTOR) || []);
  wrappers.forEach(wrapper => sections.add(wrapper));
  let rows = Array.from(root.querySelectorAll?.(DATASET_ROW_SELECTOR) || []);
  for (let row of rows) {
    if (isSampleDatasetRow(row)) continue;
    let parentWrapper = row.closest(DATASET_WRAPPER_SELECTOR);
    if (parentWrapper) {
      sections.add(parentWrapper);
      continue
    }
    sections.add(row.parentElement || row)
  }
  return Array.from(sections)
}
function getFormSnapshot(root = document.body) {
  return collectFieldSnapshot(root)
}
function getAdditionalFormSnapshotData(root = document.body) {
  let snapshotData = {},
    seenRowsByType = new Map,
    skippedDuplicateRowsByDatasetType = {},
    datasetSections = getDatasetSections(root);
  for (let datasetSection of datasetSections) {
    let datasetType = getDatasetType(datasetSection);
    if (!datasetType) continue;
    let seenRows = seenRowsByType.get(datasetType);
    seenRows || (seenRows = new Set, seenRowsByType.set(datasetType, seenRows));
    let rows = Array.from(datasetSection.querySelectorAll?.(DATASET_ROW_SELECTOR) || [])
      .filter(datasetRow => !isSampleDatasetRow(datasetRow));
    for (let row of rows) {
      if (seenRows.has(row)) {
        skippedDuplicateRowsByDatasetType[datasetType] = (skippedDuplicateRowsByDatasetType[datasetType] || 0) + 1;
        continue
      }
      seenRows.add(row);
      let rowSnapshot = collectFieldSnapshot(row, { includeDatasetSections: true });
      0 !== Object.keys(rowSnapshot).length
        && (snapshotData[datasetType] || (snapshotData[datasetType] = []),
          snapshotData[datasetType].push(rowSnapshot))
    }
  }
  return Object.keys(skippedDuplicateRowsByDatasetType).length > 0
    && console.info(
      "[Avature][Snapshot] skipped duplicate nested dataset rows",
      { skippedDuplicateRowsByDatasetType: skippedDuplicateRowsByDatasetType }
    ),
    snapshotData
}
