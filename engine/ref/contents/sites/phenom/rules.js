var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "FORM_SELECTOR", () => FORM_SELECTOR),
  parcelHelpers.export(exports, "FIELD_CONTAINER_SELECTOR", () => FIELD_CONTAINER_SELECTOR),
  parcelHelpers.export(exports, "CONTINUE_BUTTON_SELECTOR", () => CONTINUE_BUTTON_SELECTOR),
  parcelHelpers.export(exports, "getPhenomFillRequestUrl", () => getPhenomFillRequestUrl),
  parcelHelpers.export(exports, "isActuallyVisible", () => isActuallyVisible),
  parcelHelpers.export(exports, "getPreferredFieldLabel", () => getPreferredFieldLabel),
  parcelHelpers.export(
    exports,
    "extractPhenomDateFormatFromText",
    () => extractPhenomDateFormatFromText
  ),
  parcelHelpers.export(
    exports,
    "getPhenomDateDescriptionFromDom",
    () => getPhenomDateDescriptionFromDom
  ),
  parcelHelpers.export(
    exports,
    "inferDateFormatFromDatepicker",
    () => inferDateFormatFromDatepicker
  ),
  parcelHelpers.export(
    exports,
    "shouldTreatCiscoEducationSchoolAsSearch",
    () => shouldTreatCiscoEducationSchoolAsSearch
  ),
  parcelHelpers.export(exports, "getFormRoot", () => getFormRoot),
  parcelHelpers.export(exports, "getArrayContainer", () => getArrayContainer),
  parcelHelpers.export(exports, "getCompositeItemFieldsets", () => getCompositeItemFieldsets),
  parcelHelpers.export(
    exports,
    "isPhenomEmploymentDescriptionRule",
    () => isPhenomEmploymentDescriptionRule
  ),
  parcelHelpers.export(
    exports,
    "getPhenomEmploymentDescriptionRule",
    () => getPhenomEmploymentDescriptionRule
  ),
  parcelHelpers.export(exports, "getStepInfo", () => getStepInfo),
  parcelHelpers.export(exports, "isInitialApplicationStep", () => isInitialApplicationStep),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getCompositeRules", () => getCompositeRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getTrackingFieldsSnapshot", () => getTrackingFieldsSnapshot),
  parcelHelpers.export(exports, "getTrackingFormSnapshot", () => getTrackingFormSnapshot);
var _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _answer = require("./answer");
let FORM_SELECTOR = 'form.rjsf[data-ot-ignore="true"], form.rjsf',
  FIELD_CONTAINER_SELECTOR = ".form-group.field",
  CONTINUE_BUTTON_SELECTOR = '#next, button#next, button[aria-label="Continue"], button[type="submit"], input[type="submit"]',
  ARRAY_OF_OBJECT_FIELDSET_SELECTOR = "fieldset.field.field-array.field-array-of-object";
function getPhenomFillRequestUrl(href = window.location.href) {
  let cleanedUrl = (0, _utils.removeEndStrings)(href);
  try {
    let url = new URL(cleanedUrl);
    if (!url.searchParams.has("step") && !url.searchParams.has("stepname")) return cleanedUrl;
    return url.searchParams.delete("step"),
      url.searchParams.delete("stepname"),
      url.toString()
  } catch {
    return cleanedUrl
  }
}
function isActuallyVisible(element) {
  if (!(element instanceof HTMLElement) || element.closest(".hidden,[hidden],[aria-hidden='true']"))
    return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display
    && "hidden" !== computedStyle.visibility
    && 0 !== Number(computedStyle.opacity || "1")
    && ("function" == typeof element.checkVisibility
      ? element.checkVisibility()
      : !!element.offsetParent || "fixed" === computedStyle.position)
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  let clone = labelElement.cloneNode(true);
  return clone.querySelectorAll("input, .check, .checkmark, .required, [aria-hidden='true']")
    .forEach(node => {
      node.remove()
    }),
    clone.textContent?.replace(/\s+/g, " ").replace(/\s*[:\uff1a]\s*$/, "").trim() || ""  // \uff1a = full-width :
}
function getPreferredFieldLabel({
  directLabel: directLabel,
  parentObjectLabel: parentObjectLabel,
  parentObjectClasses: parentObjectClasses
}) {
  let isSkillsObject = parentObjectClasses?.includes("skills") === true;
  return isSkillsObject && parentObjectLabel
    ? parentObjectLabel.replace(/\s*[:\uff1a]\s*$/, "").trim()  // \uff1a = full-width :
    : directLabel.replace(/\s*[:\uff1a]\s*$/, "").trim()  // \uff1a = full-width :
}
function getFieldLabel(fieldContainer) {
  let labelElement = fieldContainer.querySelector("label.control-label") || fieldContainer.querySelector("legend"),
    directLabel = getCleanLabelText(labelElement);
  if (directLabel) {
    let parentObject = fieldContainer.closest(".form-group.field.field-object"),
      parentObjectLabel = parentObject && parentObject !== fieldContainer ? getCleanLabelText(parentObject.querySelector("legend")) : "";
    return getPreferredFieldLabel({
      directLabel: directLabel,
      parentObjectLabel: parentObjectLabel,
      parentObjectClasses: parentObject ? Array.from(parentObject.classList) : []
    })
  }
  let fallbackLabel = fieldContainer.querySelector(".checkbox label, .radio label, label");
  return getCleanLabelText(fallbackLabel)
}
function isFieldRequired(fieldContainer) {
  let labelElement = fieldContainer.querySelector("label.control-label, label");
  if (labelElement?.querySelector(".required")) return true;
  let input = fieldContainer.querySelector("input, textarea, select");
  return input?.required === true || input?.getAttribute("aria-required") === "true"
}
function isRequiredSelect(select, fieldContainer) {
  return select instanceof HTMLSelectElement
    && !select.disabled
    && (select.required
      || "true" === select.getAttribute("aria-required")
      || !!fieldContainer.querySelector(".required")
      || !!fieldContainer.querySelector(".error-detail, [role='alert'], .text-danger"))
}
function hasRequiredSelect(fieldContainer) {
  let select = Array.from(fieldContainer.querySelectorAll("select"))
    .find(candidate => candidate.closest(".form-group.field") === fieldContainer);
  return !!select && isRequiredSelect(select, fieldContainer)
}
function isHiddenApplicantSourceField(fieldContainer) {
  if (isActuallyVisible(fieldContainer)) return false;
  let select = Array.from(fieldContainer.querySelectorAll("select"))
    .find(candidate => candidate.closest(".form-group.field") === fieldContainer);
  if (!select) return false;
  let selectIdentity = `${select.id || ""} ${select.name || ""}`.toLowerCase(),
    label = getFieldLabel(fieldContainer).replace(/\*/g, "").toLowerCase();
  return selectIdentity.includes("applicantsource")
    || "how did you hear about us?" === label
    || "how did you hear about us" === label
}
function getFieldContainers(root, options = {}) {
  let{ includeDisabled: includeDisabled = false } = options;
  return Array
    .from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR))
    .filter(container => !isHiddenApplicantSourceField(container))
    .filter(container => isActuallyVisible(container) || hasRequiredSelect(container))
    .filter(container => isLeafField(container))
    .filter(container => {
      let inputs = Array.from(container.querySelectorAll("input, textarea, select"))
        .filter(input => "hidden" !== input.type
          && (includeDisabled || !input.disabled)
          && (isActuallyVisible(input) || input instanceof HTMLSelectElement && isRequiredSelect(input, container)));
      return inputs.length > 0
    })
}
function isLeafField(fieldContainer) {
  if (fieldContainer.classList.contains("field-object")) return false;
  let hasNestedChildField = Array.from(fieldContainer.children)
    .some(child => child instanceof HTMLElement
      && child.matches(".form-group.field, fieldset.field.field-array.field-array-of-object"));
  if (hasNestedChildField) return false;
  let hasNestedField = Array.from(fieldContainer.querySelectorAll(":scope .form-group.field"))
    .some(nestedField => nestedField !== fieldContainer);
  return !hasNestedField
}
function getOuterArrayFieldset(element) {
  let arrayFieldset = element.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  if (!(arrayFieldset instanceof HTMLElement)) return null;
  let parentArrayFieldset = arrayFieldset.parentElement?.closest(ARRAY_OF_OBJECT_FIELDSET_SELECTOR);
  return parentArrayFieldset instanceof HTMLElement ? parentArrayFieldset : arrayFieldset
}
function getPrimaryInput(fieldContainer, options = {}) {
  let{ includeDisabled: includeDisabled = false } = options,
    inputs = Array.from(fieldContainer.querySelectorAll("input, textarea, select"))
      .filter(input => {
        if ("hidden" === input.type
          || !includeDisabled && input.disabled
          || !isActuallyVisible(input) && !(input instanceof HTMLSelectElement && isRequiredSelect(input, fieldContainer)))
          return false;
        let ownerContainer = input.closest(".form-group.field");
        return ownerContainer === fieldContainer
      });
  return inputs[0] ?? null
}
function getSelectOptionTexts(select) {
  return Array
    .from(select.options)
    .map(option => option.textContent?.replace(/\s+/g, " ").trim() || "")
    .filter(Boolean)
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
async function waitForDatepickerPopper(input) {
  let calendarWidget = input.closest(".calendar-widget");
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let popper = calendarWidget?.querySelector(".react-datepicker-popper") || document.querySelector(".react-datepicker-popper");
    if (popper && isActuallyVisible(popper)) return popper;
    await sleep(50)
  }
  return null
}
function closeDatepicker(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Escape" })),
    input.blur(),
    document.body.click()
}
function isPhenomFromToDateInput(input) {
  let identity = `${input.id || ""} ${input.name || ""}`;
  return /(?:educationData|experienceData)\[\d+\]\.fromTo\.(?:startDate|endDate)/i.test(identity)
}
function extractPhenomDateFormatFromText(text) {
  let normalizedText = String(text ?? "");
  if (normalizedText.trim()) {
    if (/\b(?:yyyy|yy)\s*-\s*(?:mm|m)\s*-\s*(?:dd|d)\b/i.test(normalizedText)) return "YYYY-MM-DD";
    if (/\b(?:yyyy|yy)\s*\/\s*(?:mm|m)\s*\/\s*(?:dd|d)\b/i.test(normalizedText)) return "YYYY/MM/DD";
    if (/\b(?:mm|m)\s*\/\s*(?:dd|d)\s*\/\s*(?:yyyy|yy)\b/i.test(normalizedText)) return "MM/DD/YYYY";
    if (/\b(?:mm|m)\s*\/\s*(?:yyyy|yy)\b/i.test(normalizedText)
      || /\b(?:month|mm)\s*[-/ ]+\s*(?:year|yyyy)\b/i.test(normalizedText))
      return "MM/YYYY";
    if (/\b(?:yyyy|year)\b/i.test(normalizedText) && !/\b(?:mm|month|dd|day)\b/i.test(normalizedText)) return "YYYY"
  }
}
function collectDateHintTexts(input) {
  let hints = [
      input.placeholder,
      input.getAttribute("aria-label"),
      input.getAttribute("title"),
      input.getAttribute("data-date-format"),
      input.getAttribute("data-format"),
      input.getAttribute("format")
    ],
    labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  hints.push(labelElement?.textContent);
  let container = input.closest(".form-group.field, .calendar-widget");
  container
    && hints.push(
      container.querySelector(".help-block, .description, .hint, .form-text, .text-muted, .control-label")?.textContent,
      container.textContent
    );
  let fieldset = input.closest("fieldset[id]");
  if (fieldset) {
    let legend = fieldset.querySelector("legend");
    hints.push(legend?.textContent)
  }
  return hints.filter(hint => !!hint && !!hint.trim())
}
function getPhenomDateDescriptionFromDom(input) {
  for (let hintText of collectDateHintTexts(input)) {
    let dateFormat = extractPhenomDateFormatFromText(hintText);
    if (dateFormat) return dateFormat
  }
}
function inferDateFormatFromDatepicker(input, popper) {
  let domDateFormat = getPhenomDateDescriptionFromDom(input);
  if (popper) {
    let hasMonthPicker = !!popper.querySelector(".react-datepicker__monthPicker")
        || !!popper.querySelector(".react-datepicker__month-text"),
      hasYearSelect = !!popper.querySelector(".range-select") || !!popper.querySelector(".react-datepicker__year-select"),
      hasYearPicker = !!popper.querySelector(".react-datepicker__year") || !!popper.querySelector(".react-datepicker__year-text"),
      hasDayPicker = !!popper.querySelector(".react-datepicker__day");
    return hasMonthPicker && hasYearSelect && !hasDayPicker || hasMonthPicker && !hasDayPicker
      ? "MM/YYYY"
      : hasDayPicker ? "MM/DD/YYYY" : (hasYearPicker || hasYearSelect) && !hasMonthPicker ? "YYYY" : domDateFormat || "YYYY-MM-DD"
  }
  if (domDateFormat) return domDateFormat;
  let placeholder = input.placeholder.trim().toLowerCase();
  return "date" === input.type || "yyyy-mm-dd" === placeholder
    ? "YYYY-MM-DD"
    : isPhenomFromToDateInput(input) ? "MM/DD/YYYY" : "YYYY-MM-DD"
}
async function detectDateFormat(input) {
  input.focus(), input.click();
  let popper = await waitForDatepickerPopper(input),
    dateFormat = inferDateFormatFromDatepicker(input, popper);
  return closeDatepicker(input), await sleep(50), dateFormat
}
function isDateInput(input) {
  return "date" === input.type
    || "yyyy-MM-dd" === input.placeholder
    || !!input.closest(".calendar-widget")
    || isPhenomFromToDateInput(input)
}
function isSearchInput(input) {
  return "combobox" === input.getAttribute("role")
    || "list" === input.getAttribute("aria-autocomplete")
    || "asyncTypeahead" === input.getAttribute("data-attribute")
    || "search" === input.type
    || !!input.closest(".async-typeahead-v3, .rbt")
}
function shouldTreatCiscoEducationSchoolAsSearch(hostname, label, fieldsetId) {
  let normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return "careers.cisco.com" === hostname.trim().toLowerCase()
    && "educationData" === fieldsetId
    && ["school", "school name", "school or university"].includes(normalizedLabel)
}
function getOptionLabel(input) {
  let labelElement = input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null;
  return getCleanLabelText(labelElement || input.closest("label") || input.parentElement)
}
function isCheckboxChecked(checkbox) {
  let isCheckedAttr = checkbox.getAttribute("ischecked");
  if ("true" === isCheckedAttr) return true;
  if ("false" === isCheckedAttr) return false;
  let ariaChecked = checkbox.getAttribute("aria-checked");
  return "true" === ariaChecked || "false" !== ariaChecked && checkbox.checked
}
function buildRadioRule(fieldContainer) {
  let radios = Array.from(fieldContainer.querySelectorAll('input[type="radio"]'))
    .filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === fieldContainer);
  if (0 === radios.length) return null;
  let label = getFieldLabel(fieldContainer);
  return {
    label: label,
    required: isFieldRequired(fieldContainer),
    type: _enums.FIELD_TYPE.RADIOGROUP,
    options: radios.map(radioInput => getOptionLabel(radioInput)).filter(Boolean),
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: radios[0],
    $radioParent: fieldContainer
  }
}
function buildCheckboxRule(fieldContainer) {
  let checkboxes = Array.from(fieldContainer.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === fieldContainer);
  if (0 === checkboxes.length) return null;
  let options = 1 === checkboxes.length
    ? ["Yes", "No"]
    : checkboxes.map(checkboxInput => getOptionLabel(checkboxInput)).filter(Boolean);
  return {
    label: getFieldLabel(fieldContainer),
    required: isFieldRequired(fieldContainer),
    type: _enums.FIELD_TYPE.CHECKBOX,
    options: options,
    $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
    $input: fieldContainer.querySelector(".checkbox label, label") || fieldContainer,
    $checkboxs: checkboxes
  }
}
function buildCurrentlyWorkHereRule(itemFieldset) {
  let checkbox = itemFieldset.querySelector('.daterangepicker-checkbox input[type="checkbox"][id*="currentlyWorkHere"]');
  if (!checkbox) return null;
  let checkboxWrapper = checkbox.closest(".daterangepicker-checkbox");
  if (!isActuallyVisible(checkboxWrapper || checkbox)) return null;
  let label = (checkboxWrapper?.querySelector(".checkboxText")?.textContent
      || checkboxWrapper?.textContent
      || checkbox.getAttribute("aria-label")
      || "I currently work here")
    .replace(
      /\*/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim();
  return label
    ? {
      label: label,
      required: false,
      type: _enums.FIELD_TYPE.CHECKBOX,
      options: ["Yes", "No"],
      $label: checkboxWrapper || checkbox,
      $input: checkboxWrapper || checkbox,
      $checkboxs: [checkbox]
    }
    : null
}
function isCurrentlyWorkHereChecked(checkbox) {
  if (!checkbox) return false;
  let isCheckedAttr = checkbox.getAttribute("ischecked");
  return "true" === isCheckedAttr || "false" !== isCheckedAttr && checkbox.checked
}
function buildSelectRule(fieldContainer) {
  let primaryInput = getPrimaryInput(fieldContainer),
    select = primaryInput instanceof HTMLSelectElement ? primaryInput : null;
  return select && (isActuallyVisible(select) || isRequiredSelect(select, fieldContainer))
    ? {
      label: getFieldLabel(fieldContainer),
      required: isFieldRequired(fieldContainer),
      type: _enums.FIELD_TYPE.SELECT,
      options: getSelectOptionTexts(select),
      $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
      $input: select
    }
    : null
}
async function buildInputRule(fieldContainer, dateFormatsByKey) {
  let dateFormat;
  let primaryInput = getPrimaryInput(fieldContainer),
    textarea = primaryInput instanceof HTMLTextAreaElement ? primaryInput : null;
  if (textarea && isActuallyVisible(textarea))
    return {
      label: getFieldLabel(fieldContainer),
      required: isFieldRequired(fieldContainer),
      type: _enums.FIELD_TYPE.TEXT,
      $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
      $input: textarea
    };
  let input = primaryInput instanceof HTMLInputElement
    && "hidden" !== primaryInput.type
    && "radio" !== primaryInput.type
    && "checkbox" !== primaryInput.type
    ? primaryInput
    : null;
  if (!input || !isActuallyVisible(input)) return null;
  let label = getFieldLabel(fieldContainer),
    fieldType = _enums.FIELD_TYPE.TEXT,
    isSearch = isSearchInput(input),
    isDate = isDateInput(input),
    isCiscoSchoolSearch = shouldTreatCiscoEducationSchoolAsSearch(
      window.location.hostname,
      label,
      fieldContainer.closest("fieldset#educationData")?.id
    );
  return isDate
    ? (fieldType = _enums.FIELD_TYPE.DATE,
      dateFormat = dateFormatsByKey
        ? dateFormatsByKey.get(getDateInputKey(input)) ?? inferDateFormatFromDatepicker(input, null)
        : await detectDateFormat(input))
    : (isSearch || isCiscoSchoolSearch) && (fieldType = _enums.FIELD_TYPE.SEARCH),
    {
      label: label,
      required: isFieldRequired(fieldContainer),
      type: fieldType,
      description: dateFormat,
      $label: fieldContainer.querySelector("label.control-label, legend") || fieldContainer,
      $input: input
    }
}
async function buildFieldRule(fieldContainer, dateFormatsByKey) {
  return buildRadioRule(fieldContainer)
    || buildCheckboxRule(fieldContainer)
    || buildSelectRule(fieldContainer)
    || await buildInputRule(fieldContainer, dateFormatsByKey)
}
function getFormRoot() {
  return document.querySelector(FORM_SELECTOR)
}
function getArrayContainer(fieldType) {
  let fieldsetId = fieldType === _enums.FIELD_TYPE.EDUCATION ? "educationData" : "experienceData";
  return getFormRoot()?.querySelector(`fieldset#${fieldsetId}`) ?? null
}
function getCompositeFieldType(fieldset) {
  return "educationData" === fieldset.id
    ? _enums.FIELD_TYPE.EDUCATION
    : "experienceData" === fieldset.id ? _enums.FIELD_TYPE.EMPLOYMENT : null
}
function getCompositeItemFieldsets(arrayContainer) {
  return Array.from(arrayContainer.querySelectorAll(":scope > .row.array-item-list fieldset[id]"))
    .filter(fieldset => {
      let escapedId = arrayContainer.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return RegExp(`^${escapedId}\\[\\d+\\]$`).test(fieldset.id)
    })
}
function isPhenomEmploymentDescriptionRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return false;
  let{ $input: input } = rule;
  return !!(input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement && "text" === input.type)
    && ((0, _answer.isPhenomEmploymentDescriptionLabel)(rule.label)
      || [input?.id, input?.name].some(identifier => identifier?.startsWith("experienceData[")
        && (0, _answer.isPhenomEmploymentDescriptionLabel)(identifier.split(".").pop() || "")))
}
function getPhenomEmploymentDescriptionRule(root) {
  let descriptionRules = getFieldContainers(root, { includeDisabled: true })
    .flatMap(fieldContainer => {
      let input = getPrimaryInput(fieldContainer, { includeDisabled: true });
      if (!(input instanceof HTMLTextAreaElement) && !(input instanceof HTMLInputElement && "text" === input.type))
        return [];
      let rule = {
        type: _enums.FIELD_TYPE.TEXT,
        label: getFieldLabel(fieldContainer),
        required: isFieldRequired(fieldContainer),
        $label: fieldContainer.querySelector("label, legend") || fieldContainer,
        $input: input
      };
      return rule.label && isPhenomEmploymentDescriptionRule(rule) ? [rule] : []
    });
  return 1 === descriptionRules.length ? descriptionRules[0] : undefined
}
function getFirstItemFieldset(arrayContainer) {
  return getCompositeItemFieldsets(arrayContainer)[0] ?? null
}
function getFirstChildInput(children) {
  for (let child of children) {
    let input = child.$input;
    if (input instanceof HTMLElement) return input
  }
}
function normalizeStepText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || ""
}
function getStepInfoFromUrl() {
  let url = new URL(window.location.href),
    step = Number(url.searchParams.get("step") || "0");
  return {
    step: Number.isFinite(step) ? step : 0,
    stepName: normalizeStepText(url.searchParams.get("stepname") || ""),
    totalLength: 0
  }
}
function getStepInfoFromProgress(root = document) {
  let slickList = root.querySelector(".slick-list, .slick-track");
  if (!slickList) return null;
  let stepItems = Array.from(slickList.querySelectorAll('li[role="button"]'));
  if (0 === stepItems.length) return null;
  let currentStep = stepItems.find(stepItem => "step" === stepItem.getAttribute("aria-current")
      || stepItem.classList.contains("progress-current")
      || stepItem.classList.contains("slick-current")
      || stepItem.classList.contains("active"))
    ?? null;
  if (!currentStep) return null;
  let currentIndex = stepItems.indexOf(currentStep);
  if (currentIndex < 0) return null;
  let stepName = normalizeStepText(currentStep.querySelector(".title")?.textContent
    || currentStep.getAttribute("atm-value")
    || currentStep.getAttribute("atm-id")
    || "");
  return { step: currentIndex + 1, stepName: stepName, totalLength: stepItems.length }
}
function getStepInfo() {
  let progressInfo = getStepInfoFromProgress(),
    urlInfo = getStepInfoFromUrl();
  return {
    step: progressInfo?.step && progressInfo.step > 0 ? progressInfo.step : urlInfo.step,
    stepName: progressInfo?.stepName || urlInfo.stepName,
    totalLength: progressInfo?.totalLength ?? urlInfo.totalLength
  }
}
function isInitialApplicationStep(stepInfo = getStepInfo()) {
  let stepName = normalizeStepText(stepInfo.stepName);
  return stepInfo.step <= 1
    || "personalinformation" === stepName
    || stepName.includes("personal")
    || stepName.includes("resume")
    || stepName.includes("user information")
    || stepName.includes("user info")
}
function isTerminalStep(root = document) {
  let stepInfo = getStepInfo(),
    stepName = normalizeStepText(stepInfo.stepName);
  return stepName.includes("review")
    || stepName.includes("submit")
    || !!root.querySelector(".summary-text, .summary-item, .summary-label, .summary-value")
}
async function extractRules() {
  let formRoot = getFormRoot();
  if (!formRoot || isTerminalStep(formRoot)) return [];
  let rules = [],
    arrayFieldsets = Array.from(formRoot.querySelectorAll(ARRAY_OF_OBJECT_FIELDSET_SELECTOR))
      .filter(fieldset => !fieldset.closest(`${ARRAY_OF_OBJECT_FIELDSET_SELECTOR} ${ARRAY_OF_OBJECT_FIELDSET_SELECTOR}`));
  for (let arrayFieldset of arrayFieldsets) {
    let compositeType = getCompositeFieldType(arrayFieldset);
    if (!compositeType) continue;
    let compositeRule = await buildCompositeRule(arrayFieldset, compositeType);
    compositeRule && rules.push(compositeRule)
  }
  let fieldContainers = getFieldContainers(formRoot);
  for (let fieldContainer of fieldContainers) {
    let outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
    if (outerArrayFieldset) {
      let outerCompositeType = getCompositeFieldType(outerArrayFieldset);
      if (outerCompositeType) continue;
      let firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
      if (!firstItemFieldset || !firstItemFieldset.contains(fieldContainer)) continue
    }
    let rule = await buildFieldRule(fieldContainer);
    rule?.label && rules.push(rule)
  }
  return rules
}
async function getItemFieldRules(itemFieldset, dateFormatsByKey) {
  let fieldContainers = getFieldContainers(itemFieldset),
    rules = [];
  for (let fieldContainer of fieldContainers) {
    let rule = await buildFieldRule(fieldContainer, dateFormatsByKey);
    rule?.label && rules.push(rule)
  }
  let currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
  return currentlyWorkHereRule
    && !rules.some(existingRule => existingRule.type === _enums.FIELD_TYPE.CHECKBOX && existingRule.label === currentlyWorkHereRule.label)
    && rules.push(currentlyWorkHereRule),
    rules
}
function getDateInputKey(input) {
  return (input.id || input.name).replace(/^experienceData\[\d+\]\./i, "")
}
function getEmploymentDateInputs() {
  let employmentContainer = getArrayContainer(_enums.FIELD_TYPE.EMPLOYMENT);
  return Array.from(employmentContainer?.querySelectorAll("input") ?? [])
    .filter(input => !input.disabled && isDateInput(input) && isActuallyVisible(input))
}
async function detectEmploymentDateFormats() {
  let dateFormatsByKey = new Map,
    dateKeys = new Set(getEmploymentDateInputs().map(getDateInputKey));
  for (let dateKey of (dateKeys.delete(""), dateKeys)) {
    let dateInput = getEmploymentDateInputs().find(input => getDateInputKey(input) === dateKey);
    dateInput && dateFormatsByKey.set(dateKey, await detectDateFormat(dateInput))
  }
  return dateFormatsByKey
}
async function buildCompositeRule(arrayFieldset, fieldType) {
  let dateFormatsByKey = fieldType === _enums.FIELD_TYPE.EMPLOYMENT ? await detectEmploymentDateFormats() : undefined,
    container = dateFormatsByKey ? getArrayContainer(fieldType) : arrayFieldset,
    firstItemFieldset = container && getFirstItemFieldset(container);
  if (!firstItemFieldset) return null;
  let children = await getItemFieldRules(firstItemFieldset, dateFormatsByKey);
  if (0 === children.length) return null;
  let firstInput = getFirstChildInput(children);
  return {
    label: fieldType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Employment",
    required: true,
    type: fieldType,
    ...firstInput ? { $input: firstInput } : {},
    children: children,
    options: children.map(child => ({
      label: child.label,
      type: child.type,
      ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {},
      ...child.description ? { description: child.description } : {}
    }))
  }
}
async function getCompositeRules(fieldType, collectedFieldsets) {
  let dateFormatsByKey = fieldType === _enums.FIELD_TYPE.EMPLOYMENT ? await detectEmploymentDateFormats() : undefined,
    arrayContainer = getArrayContainer(fieldType);
  if (!arrayContainer) return [];
  let compositeRules = [],
    itemFieldsets = getCompositeItemFieldsets(arrayContainer);
  for (let itemFieldset of (fieldType === _enums.FIELD_TYPE.EMPLOYMENT && collectedFieldsets?.push(...itemFieldsets),
    itemFieldsets)) {
    let children = await getItemFieldRules(itemFieldset, dateFormatsByKey);
    if (0 === children.length && fieldType !== _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let firstInput = getFirstChildInput(children);
    compositeRules.push({
      label: fieldType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Employment",
      required: true,
      type: fieldType,
      ...firstInput ? { $input: firstInput } : {},
      children: children,
      options: children.map(child => ({
        label: child.label,
        type: child.type,
        ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {},
        ...child.description ? { description: child.description } : {}
      }))
    })
  }
  return compositeRules
}
function getFieldSnapshot(fieldContainer) {
  let label = getFieldLabel(fieldContainer);
  if (!label) return null;
  let primaryInput = getPrimaryInput(fieldContainer, { includeDisabled: true }),
    select = primaryInput instanceof HTMLSelectElement ? primaryInput : null;
  if (select && (isActuallyVisible(select) || isRequiredSelect(select, fieldContainer)))
    return {
      label: label,
      type: _enums.FIELD_TYPE.SELECT,
      value: select.value,
      text: select.selectedOptions?.[0]?.textContent?.trim() || ""
    };
  let radios = Array.from(fieldContainer.querySelectorAll('input[type="radio"]'))
    .filter(radio => isActuallyVisible(radio) && radio.closest(".form-group.field") === fieldContainer);
  if (radios.length > 0) {
    let checkedRadio = radios.find(radioInput => radioInput.checked);
    return {
      label: label,
      type: _enums.FIELD_TYPE.RADIOGROUP,
      value: checkedRadio?.value || "",
      text: checkedRadio ? getOptionLabel(checkedRadio) : ""
    }
  }
  let checkboxes = Array.from(fieldContainer.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => isActuallyVisible(checkbox) && checkbox.closest(".form-group.field") === fieldContainer);
  if (checkboxes.length > 0)
    return 1 === checkboxes.length
      ? {
        label: label,
        type: _enums.FIELD_TYPE.CHECKBOX,
        value: isCheckboxChecked(checkboxes[0]) ? "Yes" : "No"
      }
      : {
        label: label,
        type: _enums.FIELD_TYPE.CHECKBOX,
        value: checkboxes.filter(checkboxInput => isCheckboxChecked(checkboxInput))
          .map(checkedCheckbox => getOptionLabel(checkedCheckbox))
      };
  let textarea = primaryInput instanceof HTMLTextAreaElement ? primaryInput : null;
  if (textarea && isActuallyVisible(textarea)) return { label: label, type: _enums.FIELD_TYPE.TEXT, value: textarea.value };
  let input = primaryInput instanceof HTMLInputElement
    && "hidden" !== primaryInput.type
    && "radio" !== primaryInput.type
    && "checkbox" !== primaryInput.type
    ? primaryInput
    : null;
  return input && isActuallyVisible(input)
    ? {
      label: label,
      type: isDateInput(input) ? _enums.FIELD_TYPE.DATE : isSearchInput(input) ? _enums.FIELD_TYPE.SEARCH : _enums.FIELD_TYPE.TEXT,
      value: input.value
    }
    : null
}
function getFormSnapshot() {
  let formRoot = getFormRoot(),
    isTerminalPage = !!formRoot && isTerminalStep(formRoot),
    fields = formRoot
      ? getFieldContainers(formRoot, { includeDisabled: true })
        .filter(fieldContainer => {
          let outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
          if (!outerArrayFieldset) return true;
          let compositeType = getCompositeFieldType(outerArrayFieldset);
          if (compositeType) return false;
          let firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
          return !!firstItemFieldset && firstItemFieldset.contains(fieldContainer)
        })
        .map(container => getFieldSnapshot(container))
        .filter(Boolean)
      : [],
    continueButton = formRoot?.querySelector(CONTINUE_BUTTON_SELECTOR),
    stepInfo = getStepInfo(),
    education = getCompositeSnapshot(_enums.FIELD_TYPE.EDUCATION),
    employment = getCompositeSnapshot(_enums.FIELD_TYPE.EMPLOYMENT);
  return {
    url: window.location.href,
    title: document.title,
    step: stepInfo.step,
    stepName: stepInfo.stepName,
    isTerminalPage: isTerminalPage,
    continueButtonText: continueButton?.textContent?.trim() || continueButton?.getAttribute("value") || "",
    fields: fields,
    education: education,
    employment: employment
  }
}
function getTrackingValue(fieldSnapshot) {
  if (fieldSnapshot.type === _enums.FIELD_TYPE.SELECT && !String(fieldSnapshot.value ?? "").trim()) return "";
  let text = "string" == typeof fieldSnapshot.text ? fieldSnapshot.text.trim() : "";
  if (text) return text;
  let value = fieldSnapshot.value;
  return Array.isArray(value)
    ? value.map(item => String(item ?? "").trim()).filter(Boolean).join(", ")
    : "string" == typeof value ? value : null == value ? "" : String(value)
}
function getTrackingFieldsSnapshot(fields) {
  let snapshot = {};
  for (let field of fields) {
    let label = "string" == typeof field?.label ? field.label.trim() : "";
    label && (snapshot[label] = getTrackingValue(field))
  }
  return snapshot
}
function getTopLevelFieldContainers(formRoot) {
  return getFieldContainers(formRoot, { includeDisabled: true })
    .filter(fieldContainer => {
      let outerArrayFieldset = getOuterArrayFieldset(fieldContainer);
      if (!outerArrayFieldset) return true;
      let compositeType = getCompositeFieldType(outerArrayFieldset);
      if (compositeType) return false;
      let firstItemFieldset = getFirstItemFieldset(outerArrayFieldset);
      return !!firstItemFieldset && firstItemFieldset.contains(fieldContainer)
    })
}
function getTrackingCompositeSnapshot(fieldType) {
  let arrayContainer = getArrayContainer(fieldType);
  return arrayContainer
    ? getCompositeItemFieldsets(arrayContainer)
      .map(itemFieldset => {
        let fieldSnapshots = getFieldContainers(itemFieldset, { includeDisabled: true })
            .map(fieldContainer => getFieldSnapshot(fieldContainer)),
          currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
        if (currentlyWorkHereRule) {
          let checkbox = currentlyWorkHereRule.$checkboxs?.[0];
          fieldSnapshots.push({
            label: currentlyWorkHereRule.label,
            value: isCurrentlyWorkHereChecked(checkbox) ? "Yes" : "No"
          })
        }
        return getTrackingFieldsSnapshot(fieldSnapshots)
      })
      .filter(itemSnapshot => Object.keys(itemSnapshot).length > 0)
    : []
}
function getTrackingFormSnapshot() {
  let formRoot = getFormRoot();
  if (!formRoot) return {};
  let snapshot = {
      ...getTrackingFieldsSnapshot(getTopLevelFieldContainers(formRoot).map(fieldContainer => getFieldSnapshot(fieldContainer)))
    },
    education = getTrackingCompositeSnapshot(_enums.FIELD_TYPE.EDUCATION);
  education.length > 0 && (snapshot.education = education);
  let employment = getTrackingCompositeSnapshot(_enums.FIELD_TYPE.EMPLOYMENT);
  return employment.length > 0 && (snapshot.employment = employment),
    snapshot
}
function getCompositeSnapshot(fieldType) {
  let arrayContainer = getArrayContainer(fieldType);
  return arrayContainer
    ? getCompositeItemFieldsets(arrayContainer)
      .map(itemFieldset => {
        let fieldSnapshots = getFieldContainers(itemFieldset, { includeDisabled: true })
            .map(fieldContainer => getFieldSnapshot(fieldContainer))
            .filter(Boolean),
          currentlyWorkHereRule = buildCurrentlyWorkHereRule(itemFieldset);
        if (currentlyWorkHereRule) {
          let checkbox = currentlyWorkHereRule.$checkboxs?.[0];
          fieldSnapshots.push({
            label: currentlyWorkHereRule.label,
            type: _enums.FIELD_TYPE.CHECKBOX,
            value: isCurrentlyWorkHereChecked(checkbox) ? "Yes" : "No"
          })
        }
        return fieldSnapshots
      })
      .filter(itemFields => itemFields.length > 0)
    : []
}
