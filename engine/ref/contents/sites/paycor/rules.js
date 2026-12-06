var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "MOBILE_PHONE_DESCRIPTION", () => MOBILE_PHONE_DESCRIPTION),
  parcelHelpers.export(exports, "isAvailableControl", () => isAvailableControl),
  parcelHelpers.export(exports, "choiceLabel", () => choiceLabel),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "selectableOptions", () => selectableOptions),
  parcelHelpers.export(exports, "resumeReceipt", () => resumeReceipt),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let MOBILE_PHONE_DESCRIPTION = "Return the 10 national phone digits, including the local area code, without a country calling code (such as +1), extension, or extra text. Use the fixed format (ddd) ddd-dddd, for example (202) 555-0100.",
  normalizeLabel = text => (text || "").replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim();
function isAvailableControl(control) {
  if (false === control.isConnected
    || control.disabled
    || control.matches(":disabled")
    || "readOnly" in control && control.readOnly
    || control.matches('input[type="hidden"], input[type="password"], input[type="file"], input[type="submit"], input[type="button"], input[type="reset"], input[type="image"], #fax_number')
    || control.closest('[hidden], [aria-hidden="true"], .nt-aux-contact'))
    return false;
  for (let node = control; node; node = node.parentElement) {
    let style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (style?.display === "none" || style?.visibility === "hidden") return false
  }
  return true
}
function getFirstLabel(control) {
  return control.labels?.[0] || null
}
function getEeoSection(input) {
  return input.matches('input[type="radio"]')
    && ["gender", "race", "veteran", "disability"].includes(input.name)
    && getFirstLabel(input)?.querySelector(".radio-label")
    ? input.closest("form#gnewtonForm .sub_section")
    : null
}
function choiceLabel(control) {
  let label = getFirstLabel(control);
  return normalizeLabel(getEeoSection(control) ? label?.querySelector(".radio-label")?.textContent : label?.textContent)
    || normalizeLabel(control.title)
    || normalizeLabel(control.value)
}
function getFieldLabel(control, isGroup) {
  let eeoSection = isGroup && getEeoSection(control);
  if (eeoSection) {
    let eeoTitles = {
      gender: "Gender",
      race: "Ethnicity/Race",
      veteran: "Veteran Status",
      disability: "Disability Status"
    };
    return { text: eeoTitles[control.name], element: eeoSection }
  }
  let inputContainer = control.closest(".gnewtonQuestionInputClass, .gnewtonFieldInputClass, fieldset"),
    fieldGroup = control.closest("dl, fieldset"),
    groupLabel = inputContainer?.parentElement?.querySelector(":scope > .gnewtonFieldLabelClass, :scope > .gnewtonQuestionLabelClass")
      || fieldGroup?.querySelector("dt, legend"),
    ownLabel = getFirstLabel(control),
    labelElement = (isGroup ? groupLabel : ownLabel || groupLabel) || control;
  return {
    text: normalizeLabel(isGroup
      ? groupLabel?.textContent || control.title || ownLabel?.textContent
      : ownLabel?.textContent || control.title || groupLabel?.textContent),
    element: labelElement
  }
}
async function extractRules() {
  let form = document.querySelector("form#gnewtonForm");
  if (!form) return [];
  let controls = Array.from(form.querySelectorAll("input, select, textarea")).filter(isAvailableControl),
    seenControls = new Set,
    rules = [];
  for (let control of controls) {
    if (seenControls.has(control)) continue;
    let isChoice = control.matches('input[type="radio"], input[type="checkbox"]'),
      radioParent = getEeoSection(control)
        || control.closest(".gnewtonQuestionInputClass, .gnewtonFieldInputClass, fieldset")
        || control.parentElement,
      groupControls = isChoice
        ? controls.filter(candidate => "INPUT" === candidate.tagName
          && candidate.type === control.type
          && (control.name ? candidate.name === control.name : radioParent?.contains(candidate)))
        : [];
    groupControls.forEach(groupControl => seenControls.add(groupControl));
    let{ text: label, element: labelElement } = getFieldLabel(control, isChoice && groupControls.length > 1);
    if (!label) continue;
    let isRequired = control.required
        || control.classList.contains("gnewtonRequired")
        || !!radioParent?.classList.contains("gnewtonRequired")
        || !!labelElement.querySelector(".gnewtonRequired")
        || /\*/.test(labelElement.textContent || ""),
      fieldType = "SELECT" === control.tagName
        ? _enums.FIELD_TYPE.SELECT
        : "radio" === control.type
          ? _enums.FIELD_TYPE.RADIOGROUP
          : "checkbox" === control.type ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT,
      sectionTitle = normalizeLabel(control.closest(".gnewtonSectionClass")?.querySelector("dt")?.textContent),
      isManual = /^signature$/i.test(label)
        || "ccpaDisclaimerAgree" === control.id
        || "ccpaDisclaimerAgree" === control.name
        || /I have read and agree/i.test(label + " " + (isChoice ? groupControls.map(choiceLabel).join(" ") : ""));
    isManual
      && isChoice
      && (label = sectionTitle ? `${sectionTitle} — ${label}` : `Applicant certification — ${label}`);
    let isMobilePhone = "tel" === control.type && /^Mobile Phone$/i.test(label),
      rule = {
        type: fieldType,
        label: label,
        required: isRequired,
        $input: control,
        $label: labelElement,
        manual: isManual,
        mobilePhone: isMobilePhone,
        ...isMobilePhone ? { description: MOBILE_PHONE_DESCRIPTION } : {}
      };
    isChoice
      && Object.assign(rule, {
        options: groupControls.map(choiceLabel),
        $checkboxs: groupControls,
        $radioParent: radioParent
      }),
      "SELECT" === control.tagName
        && Object.assign(rule, {
          options: selectableOptions(control).map(option => normalizeLabel(option.textContent))
        }),
      rules.push(rule)
  }
  return rules
}
function selectableOptions(select) {
  return Array.from(select.options)
    .filter(option => !option.disabled
      && !option.hidden
      && !option.closest("optgroup[disabled]")
      && !!option.value
      && !!normalizeLabel(option.textContent))
}
function resumeReceipt() {
  let readHiddenValue = fieldName => document.querySelector(`#gnewtonForm input[name="${fieldName}"]`)?.value.trim() || "",
    fileName = readHiddenValue("ajaxResumeFilename"),
    hashFileName = readHiddenValue("ajaxResumeHashFilename"),
    droppedFileName = normalizeLabel(document.querySelector("#resumeDropped .filename")?.textContent);
  return {
    name: fileName && droppedFileName === fileName ? fileName : "",
    hash: hashFileName
  }
}
async function getFormSnapshot() {
  let snapshot = {};
  for (let rule of (await extractRules()))
    snapshot[rule.label] = rule.$checkboxs
      ? rule.$checkboxs.filter(checkbox => checkbox.checked).map(choiceLabel).join(", ")
      : "SELECT" === rule.$input.tagName ? normalizeLabel(rule.$input.selectedOptions[0]?.textContent) : rule.$input.value;
  let receipt = resumeReceipt();
  return document.querySelector("#uploadResumeInput") && (snapshot["Resume/CV"] = receipt.hash ? receipt.name : ""),
    snapshot
}
