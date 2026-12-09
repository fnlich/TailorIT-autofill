import { FIELD_TYPE } from "../../constants/core-enums";
import { MOBILE_PHONE_DESCRIPTION, EEO_TITLES } from "../../constants/sites/paycor";
export { MOBILE_PHONE_DESCRIPTION };
const normalizeLabel = text => (text || "").replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim();
export function isAvailableControl(control) {
  if (control.isConnected === false || control.disabled || control.matches(":disabled") || "readOnly" in control && control.readOnly || control.matches('input[type="hidden"], input[type="password"], input[type="file"], input[type="submit"], input[type="button"], input[type="reset"], input[type="image"], #fax_number') || control.closest('[hidden], [aria-hidden="true"], .nt-aux-contact')) return false;
  for (let node = control; node; node = node.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (style?.display === "none" || style?.visibility === "hidden") return false;
  }
  return true;
}
function getFirstLabel(control) {
  return control.labels?.[0] || null;
}
function getEeoSection(input) {
  return input.matches('input[type="radio"]') && ["gender", "race", "veteran", "disability"].includes(input.name) && getFirstLabel(input)?.querySelector(".radio-label") ? input.closest("form#gnewtonForm .sub_section") : null;
}
export function choiceLabel(control) {
  const label = getFirstLabel(control);
  return normalizeLabel(getEeoSection(control) ? label?.querySelector(".radio-label")?.textContent : label?.textContent) || normalizeLabel(control.title) || normalizeLabel(control.value);
}
function getFieldLabel(control, isGroup) {
  const eeoSection = isGroup && getEeoSection(control);
  if (eeoSection) {
    return {
      text: EEO_TITLES[control.name],
      element: eeoSection
    };
  }
  const inputContainer = control.closest(".gnewtonQuestionInputClass, .gnewtonFieldInputClass, fieldset");
  const fieldGroup = control.closest("dl, fieldset");
  const groupLabel = inputContainer?.parentElement?.querySelector(":scope > .gnewtonFieldLabelClass, :scope > .gnewtonQuestionLabelClass") || fieldGroup?.querySelector("dt, legend");
  const ownLabel = getFirstLabel(control);
  const labelElement = (isGroup ? groupLabel : ownLabel || groupLabel) || control;
  return {
    text: normalizeLabel(isGroup ? groupLabel?.textContent || control.title || ownLabel?.textContent : ownLabel?.textContent || control.title || groupLabel?.textContent),
    element: labelElement
  };
}
export async function extractRules() {
  const form = document.querySelector("form#gnewtonForm");
  if (!form) return [];
  const controls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")).filter(isAvailableControl);
  const seenControls = new Set();
  const rules = [];
  for (const control of controls) {
    if (seenControls.has(control)) continue;
    const isChoice = control.matches('input[type="radio"], input[type="checkbox"]');
    const radioParent = getEeoSection(control) || control.closest(".gnewtonQuestionInputClass, .gnewtonFieldInputClass, fieldset") || control.parentElement;
    const groupControls = isChoice ? controls.filter(candidate => candidate.tagName === "INPUT" && candidate.type === control.type && (control.name ? candidate.name === control.name : radioParent?.contains(candidate))) : [];
    groupControls.forEach(groupControl => seenControls.add(groupControl));
    let {
      text: label,
      element: labelElement
    } = getFieldLabel(control, isChoice && groupControls.length > 1);
    if (!label) continue;
    const isRequired = control.required || control.classList.contains("gnewtonRequired") || !!radioParent?.classList.contains("gnewtonRequired") || !!labelElement.querySelector(".gnewtonRequired") || /\*/.test(labelElement.textContent || "");
    const fieldType = control.tagName === "SELECT" ? FIELD_TYPE.SELECT : control.type === "radio" ? FIELD_TYPE.RADIOGROUP : control.type === "checkbox" ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT;
    const sectionTitle = normalizeLabel(control.closest(".gnewtonSectionClass")?.querySelector("dt")?.textContent);
    const isManual = /^signature$/i.test(label) || control.id === "ccpaDisclaimerAgree" || control.name === "ccpaDisclaimerAgree" || /I have read and agree/i.test(label + " " + (isChoice ? groupControls.map(choiceLabel).join(" ") : ""));
    if (isManual && isChoice) label = sectionTitle ? `${sectionTitle} — ${label}` : `Applicant certification — ${label}`;
    const isMobilePhone = control.type === "tel" && /^Mobile Phone$/i.test(label);
    const rule = {
      type: fieldType,
      label,
      required: isRequired,
      $input: control,
      $label: labelElement,
      manual: isManual,
      mobilePhone: isMobilePhone,
      ...(isMobilePhone ? {
        description: MOBILE_PHONE_DESCRIPTION
      } : {})
    };
    if (isChoice) Object.assign(rule, {
      options: groupControls.map(choiceLabel),
      $checkboxs: groupControls,
      $radioParent: radioParent
    });
    if (control.tagName === "SELECT") Object.assign(rule, {
      options: selectableOptions(control).map(option => normalizeLabel(option.textContent))
    });
    rules.push(rule);
  }
  return rules;
}
export function selectableOptions(select) {
  return Array.from(select.options).filter(option => !option.disabled && !option.hidden && !option.closest("optgroup[disabled]") && !!option.value && !!normalizeLabel(option.textContent));
}
export function resumeReceipt() {
  const readHiddenValue = fieldName => document.querySelector<HTMLInputElement>(`#gnewtonForm input[name="${fieldName}"]`)?.value.trim() || "";
  const fileName = readHiddenValue("ajaxResumeFilename");
  const hashFileName = readHiddenValue("ajaxResumeHashFilename");
  const droppedFileName = normalizeLabel(document.querySelector("#resumeDropped .filename")?.textContent);
  return {
    name: fileName && droppedFileName === fileName ? fileName : "",
    hash: hashFileName
  };
}
export async function getFormSnapshot() {
  const snapshot = {};
  for (const rule of await extractRules()) snapshot[rule.label] = rule.$checkboxs ? rule.$checkboxs.filter(checkbox => checkbox.checked).map(choiceLabel).join(", ") : rule.$input.tagName === "SELECT" ? normalizeLabel(rule.$input.selectedOptions[0]?.textContent) : rule.$input.value;
  const receipt = resumeReceipt();
  if (document.querySelector("#uploadResumeInput")) snapshot["Resume/CV"] = receipt.hash ? receipt.name : "";
  return snapshot;
}
