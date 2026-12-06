var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "installGoHireTextareaLabelObserver",
    () => installGoHireTextareaLabelObserver
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay");
let FIELD_CONTAINER_SELECTOR = ".gh-widget-form-box, .form-group, .input-group, .field",
  POLL_INTERVAL_MS = 50,
  RULES_STABLE_MS = 200,
  EXTRACT_TIMEOUT_MS = 5e3;
function cleanText(text) {
  return (text || "").replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
function getFieldContainer(element) {
  return element.closest(FIELD_CONTAINER_SELECTOR) || element.parentElement || element
}
function getFieldLabel(field) {
  let fieldId = field.getAttribute("id");
  if (fieldId) {
    let labelElement = document.querySelector(`label[for="${CSS.escape(fieldId)}"]`),
      labelText = cleanText(labelElement?.textContent);
    if (labelText) return labelText
  }
  let container = getFieldContainer(field),
    containerLabel = Array
      .from(container.querySelectorAll("label"))
      .map(label => cleanText(label.textContent))
      .find(text => text && !/^attach\s+(cv|resume)/i.test(text));
  if (containerLabel) return containerLabel;
  let containerText = cleanText(container.textContent);
  return containerText
    || cleanText(field.getAttribute("aria-label") || field.getAttribute("placeholder") || field.getAttribute("name") || field.id)
}
function isFieldRequired(field) {
  let container = getFieldContainer(field);
  return field.hasAttribute("required")
    || container.textContent?.includes("*")
    || container.classList.contains("coverletterRequired")
    || false
}
function isVisible(element) {
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility && rect.width > 0 && rect.height > 0
}
function buildSelectRule(select) {
  return {
    label: getFieldLabel(select),
    required: isFieldRequired(select),
    type: _enums.FIELD_TYPE.SELECT,
    $input: select,
    options: Array.from(select.options).map(option => cleanText(option.textContent || option.value)).filter(Boolean)
  }
}
function buildTextRule(input) {
  return {
    label: getFieldLabel(input),
    required: isFieldRequired(input),
    type: _enums.FIELD_TYPE.TEXT,
    $input: input
  }
}
function getChoiceLabel(choiceInput) {
  let labelElement = choiceInput.closest("label")
    || (choiceInput.id ? document.querySelector(`label[for="${CSS.escape(choiceInput.id)}"]`) : null);
  return cleanText(labelElement?.textContent || choiceInput.getAttribute("aria-label") || choiceInput.value)
}
function isChoiceVisible(choiceInput) {
  if (isVisible(choiceInput)) return true;
  let labelElement = choiceInput.closest("label")
    || (choiceInput.id ? document.querySelector(`label[for="${CSS.escape(choiceInput.id)}"]`) : null);
  return labelElement instanceof HTMLElement && isVisible(labelElement)
}
function buildChoiceGroupRule(choiceInput, processedInputs) {
  let groupContainer = getFieldContainer(choiceInput),
    fieldBoundary = choiceInput.closest(`${FIELD_CONTAINER_SELECTOR}, fieldset`);
  for (let ancestor = choiceInput.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
    let sameTypeCount = ancestor.querySelectorAll(`input[type="${choiceInput.type}"]`).length;
    if (sameTypeCount >= 2 && sameTypeCount <= 4 || ancestor === fieldBoundary) {
      groupContainer = ancestor;
      break
    }
  }
  let groupInputs = Array.from(groupContainer.querySelectorAll('input[type="checkbox"], input[type="radio"]'))
    .filter(input => isChoiceVisible(input) && input.type === choiceInput.type);
  if (!groupInputs.length) return null;
  groupInputs.forEach(input => processedInputs.add(input));
  let options = groupInputs.map(getChoiceLabel),
    questionElement = Array.from(groupContainer.querySelectorAll("legend, label, h1, h2, h3, h4, .question, .title"))
      .find(candidate => !groupInputs.some(input => candidate.contains(input) || candidate.getAttribute("for") === input.id)),
    label = cleanText(questionElement?.textContent)
      || cleanText(groupContainer.textContent).split(options[0] || "\x00")[0].trim();
  return !label || options.some(option => !option)
    ? null
    : {
      label: label,
      required: groupInputs.some(input => input.required) || isFieldRequired(choiceInput),
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: questionElement || groupContainer,
      options: options,
      $checkboxs: groupInputs
    }
}
function getRulesSignature(rules) {
  return JSON.stringify(rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    required: rule.required,
    options: "options" in rule ? rule.options : undefined
  })))
}
function extractCustomQuestionRules() {
  return Array
    .from(document.querySelectorAll(".gh-custom-question"))
    .filter(isVisible)
    .map(question => {
      let header = question.querySelector(".gh-custom-question-header"),
        checkboxWrappers = Array.from(question.querySelectorAll(".gh-widget-checkbox-wrapper"))
          .filter(wrapper => isVisible(wrapper) && !!wrapper.querySelector(".gh-widget-checkbox")),
        options = checkboxWrappers.map(wrapper => cleanText(wrapper.querySelector(".gh-widget-checkbox-text")?.textContent)),
        label = cleanText(header?.textContent);
      return !header || !label || !checkboxWrappers.length || options.some(option => !option)
        ? null
        : {
          label: label,
          required: !!header.querySelector(".coverletterRequired"),
          type: _enums.FIELD_TYPE.CHECKBOX,
          $label: header,
          options: options,
          $checkboxs: checkboxWrappers
        }
    })
    .filter(rule => !!rule)
}
function hasSubmitButton() {
  return Array.from(document.querySelectorAll('button, input[type="submit"]'))
    .some(button => {
      let buttonText = cleanText(button.textContent || button.getAttribute("value") || "");
      return isVisible(button) && /^submit$/i.test(buttonText)
    })
}
function collectRules() {
  let rules = [...extractCustomQuestionRules()],
    processedInputs = new Set,
    fields = document.querySelectorAll("input, textarea, select");
  for (let field of fields)
    if (isVisible(field) || field instanceof HTMLInputElement && isChoiceVisible(field)) {
      if (field instanceof HTMLInputElement) {
        let inputType = field.type.toLowerCase();
        if ("checkbox" === inputType || "radio" === inputType) {
          if (!processedInputs.has(field)) {
            let groupRule = buildChoiceGroupRule(field, processedInputs);
            groupRule && rules.push(groupRule)
          }
          continue
        }
        if ("hidden" === inputType || "file" === inputType || "submit" === inputType || "button" === inputType) continue;
        rules.push(buildTextRule(field));
        continue
      }
      if (field instanceof HTMLTextAreaElement) {
        rules.push(buildTextRule(field));
        continue
      }
      field instanceof HTMLSelectElement && rules.push(buildSelectRule(field))
    }
  return rules.filter(rule => !!rule.label)
}
function applyTextareaAriaLabels() {
  document.querySelectorAll("textarea")
    .forEach(textarea => {
      if (textarea.getAttribute("aria-label")) return;
      let label = getFieldLabel(textarea);
      label && textarea.setAttribute("aria-label", label)
    })
}
function installGoHireTextareaLabelObserver() {
  if (window.__tailoritGoHireTextareaLabelObserverInstalled) return;
  window.__tailoritGoHireTextareaLabelObserverInstalled = true,
    applyTextareaAriaLabels();
  let observer = new MutationObserver(() => {
    applyTextareaAriaLabels()
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  let tickCount = 0,
    intervalId = window.setInterval(
      () => {
        tickCount += 1,
          applyTextareaAriaLabels(),
          tickCount >= 10 && window.clearInterval(intervalId)
      },
      500
    )
}
async function extractRules() {
  let lastRules = [],
    lastSignature = "",
    lastChangeTime = Date.now(),
    startTime = Date.now();
  for (; Date.now() - startTime < EXTRACT_TIMEOUT_MS;) {
    let rules = collectRules();
    rules.length > 0 && (lastRules = rules);
    let signature = getRulesSignature(rules);
    if (signature !== lastSignature && (lastSignature = signature, lastChangeTime = Date.now()),
      rules.length > 0 && hasSubmitButton() && Date.now() - lastChangeTime >= RULES_STABLE_MS) return rules;
    await (0, _delay.delay)(POLL_INTERVAL_MS)
  }
  return lastRules
}
function getCoverLetterStatus() {
  let coverLetterTextarea = Array.from(document.querySelectorAll("textarea"))
    .find(textarea => {
      if (!isVisible(textarea)) return false;
      let label = cleanText(getFieldLabel(textarea)).toLowerCase();
      return /^cover letter\b/.test(label)
    });
  return coverLetterTextarea ? isFieldRequired(coverLetterTextarea) ? "required" : "optional" : ""
}
function getFieldValue(field) {
  return field instanceof HTMLSelectElement
    ? cleanText(field.selectedOptions[0]?.textContent || field.value)
    : field instanceof HTMLInputElement && "file" === field.type
      ? Array.from(field.files || []).map(file => file.name)
      : field instanceof HTMLInputElement && ("checkbox" === field.type || "radio" === field.type)
        ? field.checked ? getChoiceLabel(field) : ""
        : field.value || ""
}
function getFormSnapshot() {
  let snapshot = {};
  for (let rule of extractCustomQuestionRules())
    snapshot[rule.label] = rule.$checkboxs.map((wrapper, index) => wrapper.querySelector(".gh-widget-checkbox")?.classList.contains("gh-widget-checkbox-checked")
        ? rule.options[index]
        : null)
      .filter(Boolean);
  let fields = document.querySelectorAll("input, textarea, select");
  for (let field of fields) {
    if (field instanceof HTMLInputElement) {
      let inputType = field.type.toLowerCase();
      if ("hidden" === inputType
        || "submit" === inputType
        || "button" === inputType
        || "file" !== inputType
          && !isVisible(field)
          && !(("checkbox" === inputType || "radio" === inputType) && isChoiceVisible(field)))
        continue
    } else if (!isVisible(field)) continue;
    let label = getFieldLabel(field);
    if (label) {
      if (field instanceof HTMLInputElement && ("checkbox" === field.type || "radio" === field.type)) {
        let groupRule = buildChoiceGroupRule(field, new Set);
        if (groupRule) {
          snapshot[groupRule.label] = groupRule.$checkboxs.filter(input => input.checked).map(getChoiceLabel);
          continue
        }
      }
      snapshot[label] = getFieldValue(field)
    }
  }
  return snapshot
}
