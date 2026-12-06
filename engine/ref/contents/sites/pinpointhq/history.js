var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isPinpointHistoryControl", () => isPinpointHistoryControl),
  parcelHelpers.export(exports, "getPinpointHistoryRules", () => getPinpointHistoryRules),
  parcelHelpers.export(exports, "ensurePinpointHistoryRows", () => ensurePinpointHistoryRows),
  parcelHelpers.export(
    exports,
    "getPinpointHistoryLiveInput",
    () => getPinpointHistoryLiveInput
  ),
  parcelHelpers.export(exports, "fillPinpointHistoryCurrent", () => fillPinpointHistoryCurrent),
  parcelHelpers.export(exports, "parsePinpointHistoryDate", () => parsePinpointHistoryDate),
  parcelHelpers.export(exports, "fillPinpointHistoryDate", () => fillPinpointHistoryDate),
  parcelHelpers.export(
    exports,
    "normalizePinpointHistoryRecord",
    () => normalizePinpointHistoryRecord
  ),
  parcelHelpers.export(exports, "getPinpointHistorySnapshot", () => getPinpointHistorySnapshot);
var _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay");
let STRUCTURED_SECTION_SCRIPT_SELECTOR = 'script[data-component-name="Shared::Form::Structuredsectionresponses"]',
  STRUCTURED_ATTRIBUTE_NAME_PATTERN = /^(.*\[structured_section_responses\]\[\d+\])\[structured_section_attributes\]\[(\d+)\]\[(.+)\]$/;
function findHistorySections(root = document) {
  let sections = [];
  if ("function" != typeof root.querySelectorAll) return sections;
  for (let script of root.querySelectorAll(STRUCTURED_SECTION_SCRIPT_SELECTOR))
    try {
      let props = JSON.parse(script.textContent || "{}"),
        sectionType = props.structuredSection?.sectionType,
        type = "education_history" === sectionType ? "education" : "employment_history" === sectionType ? "employment" : null;
      if (!type || !script.dataset.domId) continue;
      let mount = Array.from(root.querySelectorAll("[id]")).find(element => element.id === script.dataset.domId);
      mount && sections.push({ type: type, mount: mount, props: props })
    } catch {}
  return sections
}
function isPinpointHistoryControl(control) {
  let fieldset = control?.closest("fieldset");
  return !!(fieldset
    && findHistorySections(fieldset)
      .some(section => section.mount.contains(control) || control.contains(section.mount)))
}
function groupInputsByResponse(section) {
  let responseGroups = new Map;
  for (let input of section.mount.querySelectorAll("input[name], select[name], textarea[name]")) {
    let nameMatch = input.name.match(STRUCTURED_ATTRIBUTE_NAME_PATTERN);
    if (!nameMatch) continue;
    let groupInputs = responseGroups.get(nameMatch[1]) || [];
    groupInputs.push(input),
      responseGroups.set(nameMatch[1], groupInputs)
  }
  return responseGroups
}
function findCommonContainer(elements, boundary) {
  let container = elements[0]?.parentElement || boundary;
  for (; container !== boundary && !elements.every(element => container.contains(element));)
    container = container.parentElement || boundary;
  return container
}
function findLabelFor(container, input) {
  let inputId = input.id;
  return Array.from(container.querySelectorAll("label")).find(label => label.getAttribute("for") === inputId)
    || container.querySelector("label.external-form__label")
    || input
}
function getPinpointHistoryRules(root = document) {
  let rules = [];
  for (let section of findHistorySections(root))
    for (let responseInputs of groupInputsByResponse(section).values()) {
      let responseContainer = findCommonContainer(responseInputs, section.mount),
        inputsByAttribute = new Map;
      for (let responseInput of responseInputs) {
        let attributeIndex = responseInput.name.match(STRUCTURED_ATTRIBUTE_NAME_PATTERN)[2],
          attributeGroup = inputsByAttribute.get(attributeIndex) || [];
        attributeGroup.push(responseInput),
          inputsByAttribute.set(attributeIndex, attributeGroup)
      }
      let children = [];
      for (let attributeInputs of inputsByAttribute.values()) {
        let fallbackTitle = attributeInputs.find(input => input.name.endsWith("[title]"))?.value,
          questionId = attributeInputs.find(input => input.name.endsWith("[question_id]"))?.value,
          question = section.props.structuredSection.structuredSectionQuestions?.map(sectionQuestion => sectionQuestion.question)
            .find(candidateQuestion => String(candidateQuestion.id) === questionId),
          label = question?.title || fallbackTitle;
        if (!label) continue;
        let required = question?.required === true,
          questionContainer = findCommonContainer(attributeInputs, responseContainer),
          questionType = question?.questionType || attributeInputs.find(input => input.name.endsWith("[question_type]"))?.value;
        if ("date_range" === questionType || "date" === questionType) {
          let currentCheckbox = attributeInputs.find(input => input.name.endsWith("[is_current_date_answer]"));
          for (let rangeBoundary of (currentCheckbox
            && children.push({
              type: _enums.FIELD_TYPE.CHECKBOX,
              label: `${label} Current`,
              required: false,
              $input: currentCheckbox,
              $label: findLabelFor(questionContainer, currentCheckbox),
              $checkboxs: [currentCheckbox],
              options: ["Yes", "No"]
            }),
            "date_range" === questionType ? ["from", "to"] : [""])) {
            let answerKey = rangeBoundary ? `date_${rangeBoundary}_answer` : "date_answer",
              yearSelect = attributeInputs.find(input => input.name.endsWith(`[${answerKey}_1i]`));
            yearSelect
              && children.push({
                type: _enums.FIELD_TYPE.DATE,
                label: rangeBoundary ? `${label} ${"from" === rangeBoundary ? "From" : "To"}` : label,
                required: required,
                $input: yearSelect,
                $label: findLabelFor(questionContainer, yearSelect),
                description: "Use YYYY-MM-DD, YYYY-MM, or YYYY. A YYYY-MM answer uses day 1; YYYY remains incomplete and no missing month is invented. For a current record use Present for To."
              })
          }
          continue
        }
        let primaryInput = attributeInputs.find(input => "INPUT" !== input.tagName || "hidden" !== input.type);
        if (!primaryInput) continue;
        let baseRule = {
          label: label,
          required: required,
          $input: primaryInput,
          $label: findLabelFor(questionContainer, primaryInput)
        };
        if ("SELECT" === primaryInput.tagName) {
          let select = primaryInput;
          children.push({
            ...baseRule,
            type: select.multiple ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
            options: Array
              .from(select.options)
              .filter(option => option.value)
              .map(option => option.textContent?.trim() || option.value)
          })
        } else if ("radio" === primaryInput.type) {
          let radios = attributeInputs.filter(input => "radio" === input.type);
          children.push({
            ...baseRule,
            type: _enums.FIELD_TYPE.RADIOGROUP,
            $radioParent: questionContainer,
            options: radios.map(radio => findLabelFor(questionContainer, radio).textContent?.trim() || radio.value)
          })
        } else if ("checkbox" === primaryInput.type) {
          let checkboxes = attributeInputs.filter(input => "checkbox" === input.type);
          children.push({
            ...baseRule,
            type: _enums.FIELD_TYPE.CHECKBOX,
            $checkboxs: checkboxes,
            options: checkboxes.map(checkbox => findLabelFor(questionContainer, checkbox).textContent?.trim() || checkbox.value)
          })
        } else
          ("TEXTAREA" === primaryInput.tagName || /^(text|email|tel|number)$/.test(primaryInput.type))
            && children.push({
              ...baseRule,
              type: _enums.FIELD_TYPE.TEXT,
              ...question?.additionalInformation ? { description: question.additionalInformation } : {}
            })
      }
      children.length
        && rules.push({
          type: "education" === section.type ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
          label: "education" === section.type ? "Education" : "Employment",
          required: Number(section.props.structuredSection.minimumResponses || 0) > 0,
          $input: responseContainer,
          children: children,
          options: children.map(child => ({
            label: child.label,
            type: child.type,
            required: child.required,
            ..."options" in child ? { options: child.options } : {},
            ..."description" in child ? { description: child.description } : {}
          }))
        })
    }
  return rules
}
async function ensurePinpointHistoryRows(sectionType, targetCount, root = document) {
  if ((0, _cancellation.checkpoint)(),
    !Number.isInteger(targetCount) || targetCount < 0) return false;
  let matchingSections = findHistorySections(root).filter(candidate => candidate.type === sectionType);
  if (1 !== matchingSections.length) return 0 === targetCount;
  let section = matchingSections[0],
    maxResponses = section.props.structuredSection.maximumResponses;
  if ("number" == typeof maxResponses && targetCount > maxResponses) return false;
  for (; groupInputsByResponse(section).size < targetCount;) {
    (0, _cancellation.checkpoint)();
    let previousCount = groupInputsByResponse(section).size,
      addAnotherText = section.props.translations?.addAnother || "Add another",
      addButtons = Array.from(section.mount.querySelectorAll("button"))
        .filter(button => button.isConnected && !button.matches(":disabled") && button.textContent?.trim() === addAnotherText);
    if (1 !== addButtons.length) return false;
    addButtons[0].click();
    let deadline = Date.now() + 3e3;
    for (; groupInputsByResponse(section).size <= previousCount && Date.now() < deadline;)
      await (0, _delay.delay)(50);
    if ((0, _cancellation.checkpoint)(),
      groupInputsByResponse(section).size <= previousCount) return false
  }
  return true
}
function getPinpointHistoryLiveInput(rule) {
  let input = rule.$input;
  return input?.name
      && Array.from(input.ownerDocument.querySelectorAll("input[name], select[name], textarea[name]"))
        .find(candidate => candidate.name === input.name)
    || null
}
function parseCurrentFlag(value) {
  let singleValue = Array.isArray(value) ? 1 === value.length ? value[0] : null : value;
  return true === singleValue || false === singleValue
    ? singleValue
    : "string" != typeof singleValue
      ? null
      : !!/^(yes|true|1|present|current|ongoing)$/i.test(singleValue.trim())
        || !/^(no|false|0)$/i.test(singleValue.trim()) && null
}
async function fillPinpointHistoryCurrent(rule, answer) {
  (0, _cancellation.checkpoint)();
  let shouldBeChecked = parseCurrentFlag(answer),
    checkbox = getPinpointHistoryLiveInput(rule);
  if (null === shouldBeChecked || !checkbox?.isConnected || checkbox.matches(":disabled") || "checkbox" !== checkbox.type) return false;
  checkbox.checked !== shouldBeChecked && checkbox.click(),
    await (0, _delay.delay)(100),
    (0, _cancellation.checkpoint)();
  let updatedCheckbox = getPinpointHistoryLiveInput(rule);
  return !!(updatedCheckbox?.isConnected && !updatedCheckbox.matches(":disabled") && updatedCheckbox.checked === shouldBeChecked)
}
function parsePinpointHistoryDate(value) {
  if (Array.isArray(value) && (value = 1 === value.length ? value[0] : null),
    "string" != typeof value) return null;
  let text = value.trim(),
    numericMatch = text.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/),
    year = numericMatch?.[1],
    month = numericMatch?.[2],
    day = numericMatch?.[3];
  if (!numericMatch) {
    let monthYearMatch = text.match(/^(\d{1,2})[/-](\d{4})$/),
      monthNameMatch = text.match(/^([a-z]+)\s+(\d{4})$/i),
      monthNames = [
        "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
        "november", "december"
      ],
      monthIndex = monthNameMatch
        ? monthNames.findIndex(monthName => monthName === monthNameMatch[1].toLowerCase() || monthName.slice(0, 3) === monthNameMatch[1].toLowerCase())
        : -1;
    if (monthYearMatch) year = monthYearMatch[2], month = monthYearMatch[1];
    else {
      if (monthIndex < 0) return null;
      year = monthNameMatch[2], month = String(monthIndex + 1)
    }
  }
  return !year
    || month && (1 > Number(month) || Number(month) > 12)
    || day && (1 > Number(day) || Number(day) > new Date(Number(year), Number(month), 0).getDate())
    ? null
    : {
      year: year,
      ...month ? { month: String(Number(month)) } : {},
      ...day ? { day: String(Number(day)) } : {}
    }
}
function getDateBaseName(rule) {
  let input = rule.$input;
  return input?.name?.replace(/_[123]i\]$/, "") || null
}
async function fillPinpointHistoryDate(rule, answer) {
  (0, _cancellation.checkpoint)();
  let baseName = getDateBaseName(rule),
    ownerDoc = rule.$input?.ownerDocument;
  if (!baseName || !ownerDoc) return false;
  let currentCheckboxName = baseName.replace(/\[date_(?:from|to)_answer$/, "[is_current_date_answer]"),
    currentCheckbox = Array.from(ownerDoc.querySelectorAll('input[type="checkbox"][name]'))
      .find(checkbox => checkbox.name === currentCheckboxName),
    getPartSelect = partSuffix => Array.from(ownerDoc.querySelectorAll("select[name]"))
      .find(select => select.name === `${baseName}_${partSuffix}i]`);
  if (/\[date_to_answer$/.test(baseName) && currentCheckbox?.checked) {
    let rawAnswer = Array.isArray(answer) ? answer[0] : answer;
    if ("string" != typeof rawAnswer || !/^(present|current|ongoing)$/i.test(rawAnswer.trim())) return false;
    for (let part of ["1", "2", "3"]) {
      let partSelect = getPartSelect(part);
      if (!(!partSelect || partSelect.matches(":disabled") || partSelect.closest('[hidden], [aria-hidden="true"]'))
        && partSelect.value
        && !await setSelectPartValue(getPartSelect, part, ""))
        return false
    }
    return (0, _cancellation.checkpoint)(),
      ["1", "2", "3"].every(part => {
        let partSelect = getPartSelect(part);
        return !partSelect
          || partSelect.matches(":disabled")
          || partSelect.closest('[hidden], [aria-hidden="true"]')
          || !partSelect.value
      })
  }
  let parsedDate = parsePinpointHistoryDate(answer);
  if (!parsedDate || rule.required && !parsedDate.month) return false;
  let partValues = [["1", parsedDate.year], ["2", parsedDate.month || ""], ["3", parsedDate.day || (parsedDate.month ? "1" : "")]];
  for (let[part, partValue]of partValues) {
    let partSelect = getPartSelect(part);
    if (!partSelect?.isConnected
      || partSelect.matches(":disabled")
      || !Array.from(partSelect.options)
        .some(option => !option.disabled && !option.parentElement?.matches("optgroup:disabled") && option.value === partValue))
      return false
  }
  for (let[part, partValue]of partValues)
    if (!await setSelectPartValue(getPartSelect, part, partValue)) return false;
  return partValues.every(([part, partValue]) => {
    let partSelect = getPartSelect(part);
    return !!(partSelect?.isConnected
      && !partSelect.matches(":disabled")
      && partSelect.value === partValue
      && partSelect.checkValidity())
  })
}
async function setSelectPartValue(getPartSelect, part, value) {
  (0, _cancellation.checkpoint)();
  let select = getPartSelect(part);
  if (!select?.isConnected || select.matches(":disabled")) return false;
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), "value")?.set;
  if (!valueSetter) return false;
  valueSetter.call(select, value),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.dispatchEvent(new Event("input", { bubbles: true })),
    await (0, _delay.delay)(50),
    (0, _cancellation.checkpoint)();
  let updatedSelect = getPartSelect(part);
  return !!(updatedSelect?.isConnected && !updatedSelect.matches(":disabled") && updatedSelect.value === value)
}
function normalizePinpointHistoryRecord(rule, record) {
  let normalized = { ...record },
    children = "children" in rule ? rule.children : [],
    dates = record.dates && "object" == typeof record.dates ? record.dates : {};
  for (let child of children) {
    if (child.type !== _enums.FIELD_TYPE.DATE) continue;
    let isFrom = / From$/.test(child.label),
      isTo = / To$/.test(child.label);
    if (!isFrom && !isTo) continue;
    let baseLabel = child.label.replace(/ (?:From|To)$/, ""),
      currentLabel = `${baseLabel} Current`,
      toValue = record[`${baseLabel} To`],
      isPresentTo = "string" == typeof toValue && /^(present|current|ongoing)$/i.test(toValue.trim()),
      isCurrent = parseCurrentFlag(record[currentLabel] ?? dates.isCurrent ?? record.isCurrent ?? (!!isPresentTo || undefined)),
      dateValue = isFrom
        ? dates.startDate ?? record.startDate ?? record["Start Date"] ?? record["Start date"]
        : dates.completionDate ?? dates.endDate ?? record.endDate ?? record["End Date"] ?? record["End date"];
    Object.prototype.hasOwnProperty.call(normalized, child.label)
      || undefined === dateValue
      || (normalized[child.label] = dateValue),
      null === isCurrent || Object.prototype.hasOwnProperty.call(normalized, currentLabel)
        ? !Object.prototype.hasOwnProperty.call(normalized, currentLabel)
          && isTo
          && parsePinpointHistoryDate(normalized[child.label])
          && (normalized[currentLabel] = false)
        : normalized[currentLabel] = isCurrent,
      isTo && true === isCurrent && (normalized[child.label] = "Present")
  }
  return normalized
}
function getPinpointHistorySnapshot(root = document) {
  let snapshot = { education: [], employment: [] };
  for (let rule of getPinpointHistoryRules(root)) {
    let record = {};
    for (let child of "children" in rule ? rule.children : []) {
      let input = child.$input;
      if (child.type === _enums.FIELD_TYPE.DATE) {
        let baseName = getDateBaseName(child),
          dateParts = ["1", "2", "3"].map(partSuffix => Array.from(root.querySelectorAll("select[name]")).find(select => select.name === `${baseName}_${partSuffix}i]`)?.value
            || ""),
          currentCheckboxName = baseName?.replace(/\[date_(?:from|to)_answer$/, "[is_current_date_answer]"),
          currentCheckbox = Array.from(root.querySelectorAll('input[type="checkbox"][name]'))
            .find(checkbox => checkbox.name === currentCheckboxName);
        record[child.label] = / To$/.test(child.label) && currentCheckbox?.checked
          ? ""
          : dateParts[0]
            ? [dateParts[0], ...dateParts.slice(1).map(part => part ? part.padStart(2, "0") : "")].join("-")
              .replace(
                /-+$/,
                ""
              )
            : ""
      } else if (child.type === _enums.FIELD_TYPE.CHECKBOX && input.name.endsWith("[is_current_date_answer]"))
        record[child.label] = input.checked;
      else if (child.type === _enums.FIELD_TYPE.SELECT) record[child.label] = input.selectedOptions[0]?.textContent?.trim() || "";
      else if (child.type === _enums.FIELD_TYPE.RADIOGROUP) {
        let checkedRadio = child.$radioParent.querySelector('input[type="radio"]:checked');
        record[child.label] = checkedRadio ? findLabelFor(child.$radioParent, checkedRadio).textContent?.trim() || checkedRadio.value : ""
      } else
        child.type === _enums.FIELD_TYPE.CHECKBOX
          ? record[child.label] = child.$checkboxs.filter(checkbox => checkbox.checked)
            .map(checkbox => checkbox.textContent || checkbox.value)
          : record[child.label] = input.value
    }
    snapshot[rule.type === (0, _enums.FIELD_TYPE).EDUCATION ? "education" : "employment"].push(record)
  }
  return snapshot
}
