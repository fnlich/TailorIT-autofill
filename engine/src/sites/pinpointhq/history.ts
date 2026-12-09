import { checkpoint } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { STRUCTURED_SECTION_SCRIPT_SELECTOR, STRUCTURED_ATTRIBUTE_NAME_PATTERN } from "../../constants/sites/pinpointhq";
import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
function findHistorySections(root = document) {
  const sections = [];
  if (typeof root.querySelectorAll !== "function") return sections;
  for (const script of root.querySelectorAll<HTMLElement>(STRUCTURED_SECTION_SCRIPT_SELECTOR)) try {
    const props = JSON.parse(script.textContent || "{}");
    const sectionType = props.structuredSection?.sectionType;
    const type = sectionType === "education_history" ? "education" : sectionType === "employment_history" ? "employment" : null;
    if (!type || !script.dataset.domId) continue;
    const mount = Array.from(root.querySelectorAll("[id]")).find(element => element.id === script.dataset.domId);
    if (mount) sections.push({
      type,
      mount,
      props
    });
  } catch {}
  return sections;
}
export function isPinpointHistoryControl(control) {
  const fieldset = control?.closest("fieldset");
  return !!(fieldset && findHistorySections(fieldset).some(section => section.mount.contains(control) || control.contains(section.mount)));
}
function groupInputsByResponse(section) {
  const responseGroups = new Map();
  for (const input of section.mount.querySelectorAll("input[name], select[name], textarea[name]")) {
    const nameMatch = input.name.match(STRUCTURED_ATTRIBUTE_NAME_PATTERN);
    if (!nameMatch) continue;
    const groupInputs = responseGroups.get(nameMatch[1]) || [];
    groupInputs.push(input);
    responseGroups.set(nameMatch[1], groupInputs);
  }
  return responseGroups;
}
function findCommonContainer(elements, boundary) {
  let container = elements[0]?.parentElement || boundary;
  while (container !== boundary && !elements.every(element => container.contains(element))) container = container.parentElement || boundary;
  return container;
}
function findLabelFor(container, input) {
  const inputId = input.id;
  return Array.from(container.querySelectorAll("label")).find(label => label.getAttribute("for") === inputId) || container.querySelector("label.external-form__label") || input;
}
export function getPinpointHistoryRules(root = document) {
  const rules = [];
  for (const section of findHistorySections(root)) for (const responseInputs of groupInputsByResponse(section).values()) {
    const responseContainer = findCommonContainer(responseInputs, section.mount);
    const inputsByAttribute = new Map();
    for (const responseInput of responseInputs) {
      const attributeIndex = responseInput.name.match(STRUCTURED_ATTRIBUTE_NAME_PATTERN)[2];
      const attributeGroup = inputsByAttribute.get(attributeIndex) || [];
      attributeGroup.push(responseInput);
      inputsByAttribute.set(attributeIndex, attributeGroup);
    }
    const children = [];
    for (const attributeInputs of inputsByAttribute.values()) {
      const fallbackTitle = attributeInputs.find(input => input.name.endsWith("[title]"))?.value;
      const questionId = attributeInputs.find(input => input.name.endsWith("[question_id]"))?.value;
      const question = section.props.structuredSection.structuredSectionQuestions?.map(sectionQuestion => sectionQuestion.question).find(candidateQuestion => String(candidateQuestion.id) === questionId);
      const label = question?.title || fallbackTitle;
      if (!label) continue;
      const required = question?.required === true;
      const questionContainer = findCommonContainer(attributeInputs, responseContainer);
      const questionType = question?.questionType || attributeInputs.find(input => input.name.endsWith("[question_type]"))?.value;
      if (questionType === "date_range" || questionType === "date") {
        const currentCheckbox = attributeInputs.find(input => input.name.endsWith("[is_current_date_answer]"));
        for (const rangeBoundary of (currentCheckbox && children.push({
          type: FIELD_TYPE.CHECKBOX,
          label: `${label} Current`,
          required: false,
          $input: currentCheckbox,
          $label: findLabelFor(questionContainer, currentCheckbox),
          $checkboxs: [currentCheckbox],
          options: ["Yes", "No"]
        }), questionType === "date_range" ? ["from", "to"] : [""])) {
          const answerKey = rangeBoundary ? `date_${rangeBoundary}_answer` : "date_answer";
          const yearSelect = attributeInputs.find(input => input.name.endsWith(`[${answerKey}_1i]`));
          if (yearSelect) children.push({
            type: FIELD_TYPE.DATE,
            label: rangeBoundary ? `${label} ${rangeBoundary === "from" ? "From" : "To"}` : label,
            required,
            $input: yearSelect,
            $label: findLabelFor(questionContainer, yearSelect),
            description: "Use YYYY-MM-DD, YYYY-MM, or YYYY. A YYYY-MM answer uses day 1; YYYY remains incomplete and no missing month is invented. For a current record use Present for To."
          });
        }
        continue;
      }
      const primaryInput = attributeInputs.find(input => input.tagName !== "INPUT" || input.type !== "hidden");
      if (!primaryInput) continue;
      const baseRule = {
        label,
        required,
        $input: primaryInput,
        $label: findLabelFor(questionContainer, primaryInput)
      };
      if (primaryInput.tagName === "SELECT") {
        const select = primaryInput;
        children.push({
          ...baseRule,
          type: select.multiple ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT,
          options: Array.from(select.options).filter(option => option.value).map(option => option.textContent?.trim() || option.value)
        });
      } else if (primaryInput.type === "radio") {
        const radios = attributeInputs.filter(input => input.type === "radio");
        children.push({
          ...baseRule,
          type: FIELD_TYPE.RADIOGROUP,
          $radioParent: questionContainer,
          options: radios.map(radio => findLabelFor(questionContainer, radio).textContent?.trim() || radio.value)
        });
      } else if (primaryInput.type === "checkbox") {
        const checkboxes = attributeInputs.filter(input => input.type === "checkbox");
        children.push({
          ...baseRule,
          type: FIELD_TYPE.CHECKBOX,
          $checkboxs: checkboxes,
          options: checkboxes.map(checkbox => findLabelFor(questionContainer, checkbox).textContent?.trim() || checkbox.value)
        });
      } else if (primaryInput.tagName === "TEXTAREA" || /^(text|email|tel|number)$/.test(primaryInput.type)) children.push({
        ...baseRule,
        type: FIELD_TYPE.TEXT,
        ...(question?.additionalInformation ? {
          description: question.additionalInformation
        } : {})
      });
    }
    if (children.length) rules.push({
      type: section.type === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT,
      label: section.type === "education" ? "Education" : "Employment",
      required: Number(section.props.structuredSection.minimumResponses || 0) > 0,
      $input: responseContainer,
      children,
      options: children.map(child => ({
        label: child.label,
        type: child.type,
        required: child.required,
        ...("options" in child ? {
          options: child.options
        } : {}),
        ...("description" in child ? {
          description: child.description
        } : {})
      }))
    });
  }
  return rules;
}
export async function ensurePinpointHistoryRows(sectionType, targetCount, root = document) {
  checkpoint();
  if (!Number.isInteger(targetCount) || targetCount < 0) return false;
  const matchingSections = findHistorySections(root).filter(candidate => candidate.type === sectionType);
  if (matchingSections.length !== 1) return targetCount === 0;
  const section = matchingSections[0];
  const maxResponses = section.props.structuredSection.maximumResponses;
  if (typeof maxResponses === "number" && targetCount > maxResponses) return false;
  while (groupInputsByResponse(section).size < targetCount) {
    checkpoint();
    const previousCount = groupInputsByResponse(section).size;
    const addAnotherText = section.props.translations?.addAnother || "Add another";
    const addButtons = Array.from(section.mount.querySelectorAll("button")).filter(button => button.isConnected && !button.matches(":disabled") && button.textContent?.trim() === addAnotherText);
    if (addButtons.length !== 1) return false;
    addButtons[0].click();
    const deadline = Date.now() + 3000;
    while (groupInputsByResponse(section).size <= previousCount && Date.now() < deadline) await delay(50);
    checkpoint();
    if (groupInputsByResponse(section).size <= previousCount) return false;
  }
  return true;
}
export function getPinpointHistoryLiveInput(rule) {
  const input = rule.$input;
  return input?.name && Array.from(input.ownerDocument.querySelectorAll("input[name], select[name], textarea[name]")).find(candidate => candidate.name === input.name) || null;
}
function parseCurrentFlag(value) {
  const singleValue = Array.isArray(value) ? value.length === 1 ? value[0] : null : value;
  return singleValue === true || singleValue === false ? singleValue : typeof singleValue !== "string" ? null : !!/^(yes|true|1|present|current|ongoing)$/i.test(singleValue.trim()) || !/^(no|false|0)$/i.test(singleValue.trim()) && null;
}
export async function fillPinpointHistoryCurrent(rule, answer) {
  checkpoint();
  const shouldBeChecked = parseCurrentFlag(answer);
  const checkbox = getPinpointHistoryLiveInput(rule);
  if (shouldBeChecked === null || !checkbox?.isConnected || checkbox.matches(":disabled") || checkbox.type !== "checkbox") return false;
  if (checkbox.checked !== shouldBeChecked) checkbox.click();
  await delay(100);
  checkpoint();
  const updatedCheckbox = getPinpointHistoryLiveInput(rule);
  return !!(updatedCheckbox?.isConnected && !updatedCheckbox.matches(":disabled") && updatedCheckbox.checked === shouldBeChecked);
}
export function parsePinpointHistoryDate(value) {
  if (Array.isArray(value)) value = value.length === 1 ? value[0] : null;
  if (typeof value !== "string") return null;
  const text = value.trim();
  const numericMatch = text.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/);
  let year = numericMatch?.[1];
  let month = numericMatch?.[2];
  const day = numericMatch?.[3];
  if (!numericMatch) {
    const monthYearMatch = text.match(/^(\d{1,2})[/-](\d{4})$/);
    const monthNameMatch = text.match(/^([a-z]+)\s+(\d{4})$/i);
    const monthIndex = monthNameMatch ? LOWERCASE_MONTH_NAMES.findIndex(monthName => monthName === monthNameMatch[1].toLowerCase() || monthName.slice(0, 3) === monthNameMatch[1].toLowerCase()) : -1;
    if (monthYearMatch) {
      year = monthYearMatch[2];
      month = monthYearMatch[1];
    } else {
      if (monthIndex < 0) return null;
      year = monthNameMatch[2];
      month = String(monthIndex + 1);
    }
  }
  return !year || month && (Number(month) < 1 || Number(month) > 12) || day && (Number(day) < 1 || Number(day) > new Date(Number(year), Number(month), 0).getDate()) ? null : {
    year,
    ...(month ? {
      month: String(Number(month))
    } : {}),
    ...(day ? {
      day: String(Number(day))
    } : {})
  };
}
function getDateBaseName(rule) {
  const input = rule.$input;
  return input?.name?.replace(/_[123]i\]$/, "") || null;
}
export async function fillPinpointHistoryDate(rule, answer) {
  checkpoint();
  const baseName = getDateBaseName(rule);
  const ownerDoc = rule.$input?.ownerDocument;
  if (!baseName || !ownerDoc) return false;
  const currentCheckboxName = baseName.replace(/\[date_(?:from|to)_answer$/, "[is_current_date_answer]");
  const currentCheckbox = Array.from(ownerDoc.querySelectorAll('input[type="checkbox"][name]')).find(checkbox => checkbox.name === currentCheckboxName);
  const getPartSelect = partSuffix => Array.from(ownerDoc.querySelectorAll("select[name]")).find(select => select.name === `${baseName}_${partSuffix}i]`);
  if (/\[date_to_answer$/.test(baseName) && currentCheckbox?.checked) {
    const rawAnswer = Array.isArray(answer) ? answer[0] : answer;
    if (typeof rawAnswer !== "string" || !/^(present|current|ongoing)$/i.test(rawAnswer.trim())) return false;
    for (const part of ["1", "2", "3"]) {
      const partSelect = getPartSelect(part);
      if (!(!partSelect || partSelect.matches(":disabled") || partSelect.closest('[hidden], [aria-hidden="true"]')) && partSelect.value && !(await setSelectPartValue(getPartSelect, part, ""))) return false;
    }
    checkpoint();
    return ["1", "2", "3"].every(part => {
      const partSelect = getPartSelect(part);
      return !partSelect || partSelect.matches(":disabled") || partSelect.closest('[hidden], [aria-hidden="true"]') || !partSelect.value;
    });
  }
  const parsedDate = parsePinpointHistoryDate(answer);
  if (!parsedDate || rule.required && !parsedDate.month) return false;
  const partValues = [["1", parsedDate.year], ["2", parsedDate.month || ""], ["3", parsedDate.day || (parsedDate.month ? "1" : "")]];
  for (const [part, partValue] of partValues) {
    const partSelect = getPartSelect(part);
    if (!partSelect?.isConnected || partSelect.matches(":disabled") || !Array.from(partSelect.options).some(option => !option.disabled && !option.parentElement?.matches("optgroup:disabled") && option.value === partValue)) return false;
  }
  for (const [part, partValue] of partValues) if (!(await setSelectPartValue(getPartSelect, part, partValue))) return false;
  return partValues.every(([part, partValue]) => {
    const partSelect = getPartSelect(part);
    return !!(partSelect?.isConnected && !partSelect.matches(":disabled") && partSelect.value === partValue && partSelect.checkValidity());
  });
}
async function setSelectPartValue(getPartSelect, part, value) {
  checkpoint();
  const select = getPartSelect(part);
  if (!select?.isConnected || select.matches(":disabled")) return false;
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), "value")?.set;
  if (!valueSetter) return false;
  valueSetter.call(select, value);
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await delay(50);
  checkpoint();
  const updatedSelect = getPartSelect(part);
  return !!(updatedSelect?.isConnected && !updatedSelect.matches(":disabled") && updatedSelect.value === value);
}
export function normalizePinpointHistoryRecord(rule, record) {
  const normalized = {
    ...record
  };
  const children = "children" in rule ? rule.children : [];
  const dates = record.dates && typeof record.dates === "object" ? record.dates : {};
  for (const child of children) {
    if (child.type !== FIELD_TYPE.DATE) continue;
    const isFrom = / From$/.test(child.label);
    const isTo = / To$/.test(child.label);
    if (!isFrom && !isTo) continue;
    const baseLabel = child.label.replace(/ (?:From|To)$/, "");
    const currentLabel = `${baseLabel} Current`;
    const toValue = record[`${baseLabel} To`];
    const isPresentTo = typeof toValue === "string" && /^(present|current|ongoing)$/i.test(toValue.trim());
    const isCurrent = parseCurrentFlag(record[currentLabel] ?? dates.isCurrent ?? record.isCurrent ?? (!!isPresentTo || undefined));
    const dateValue = isFrom ? dates.startDate ?? record.startDate ?? record["Start Date"] ?? record["Start date"] : dates.completionDate ?? dates.endDate ?? record.endDate ?? record["End Date"] ?? record["End date"];
    if (!(Object.prototype.hasOwnProperty.call(normalized, child.label) || dateValue === undefined)) normalized[child.label] = dateValue;
    if (isCurrent === null || Object.prototype.hasOwnProperty.call(normalized, currentLabel)) {
      if (!Object.prototype.hasOwnProperty.call(normalized, currentLabel) && isTo && parsePinpointHistoryDate(normalized[child.label])) normalized[currentLabel] = false;
    } else normalized[currentLabel] = isCurrent;
    if (isTo && isCurrent === true) normalized[child.label] = "Present";
  }
  return normalized;
}
export function getPinpointHistorySnapshot(root = document) {
  const snapshot = {
    education: [],
    employment: []
  };
  for (const rule of getPinpointHistoryRules(root)) {
    const record = {};
    for (const child of "children" in rule ? rule.children : []) {
      const input = child.$input;
      if (child.type === FIELD_TYPE.DATE) {
        const baseName = getDateBaseName(child);
        const dateParts = ["1", "2", "3"].map(partSuffix => Array.from(root.querySelectorAll<HTMLSelectElement>("select[name]")).find(select => select.name === `${baseName}_${partSuffix}i]`)?.value || "");
        const currentCheckboxName = baseName?.replace(/\[date_(?:from|to)_answer$/, "[is_current_date_answer]");
        const currentCheckbox = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name]')).find(checkbox => checkbox.name === currentCheckboxName);
        record[child.label] = / To$/.test(child.label) && currentCheckbox?.checked ? "" : dateParts[0] ? [dateParts[0], ...dateParts.slice(1).map(part => part ? part.padStart(2, "0") : "")].join("-").replace(/-+$/, "") : "";
      } else if (child.type === FIELD_TYPE.CHECKBOX && input.name.endsWith("[is_current_date_answer]")) record[child.label] = input.checked;else if (child.type === FIELD_TYPE.SELECT) record[child.label] = input.selectedOptions[0]?.textContent?.trim() || "";else if (child.type === FIELD_TYPE.RADIOGROUP) {
        const checkedRadio = child.$radioParent.querySelector('input[type="radio"]:checked');
        record[child.label] = checkedRadio ? findLabelFor(child.$radioParent, checkedRadio).textContent?.trim() || checkedRadio.value : "";
      } else if (child.type === FIELD_TYPE.CHECKBOX) record[child.label] = child.$checkboxs.filter(checkbox => checkbox.checked).map(checkbox => checkbox.textContent || checkbox.value);else record[child.label] = input.value;
    }
    snapshot[rule.type === FIELD_TYPE.EDUCATION ? "education" : "employment"].push(record);
  }
  return snapshot;
}
