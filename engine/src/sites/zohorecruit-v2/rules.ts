import { FIELD_TYPE } from "../../constants/core-enums";
export async function getRules() {
  const form = document.querySelector("form[name*='WebToLeads']");
  if (!form) return [];
  const rules = [...getRegularRules(form), ...getEducationRules(form), ...getExperienceRules(form)];
  return rules;
}
function getRegularRules(form) {
  const rules = [];
  const textInputs = form.querySelectorAll("input[aria-label], textarea[aria-label]");
  textInputs.forEach(input => {
    if (input.type === "file" || input.type === "hidden" || input.closest(".TD-twocol[data-l*='Educational']") || input.closest(".TD-twocol[data-l*='Experience']")) return;
    const label = input.getAttribute("aria-label") || "";
    if (label) rules.push({
      type: FIELD_TYPE.TEXT,
      label,
      name: label,
      $input: input,
      $label: null,
      required: input.getAttribute("aria-required") === "true"
    });
  });
  const selects = form.querySelectorAll("select[aria-label]");
  selects.forEach(select => {
    if (select.closest(".TD-twocol[data-l*='Educational']") || select.closest(".TD-twocol[data-l*='Experience']")) return;
    const label = select.getAttribute("aria-label") || "";
    if (label) rules.push({
      type: FIELD_TYPE.SELECT,
      label,
      name: label,
      $input: select,
      $label: null,
      required: select.getAttribute("aria-required") === "true"
    });
  });
  return rules;
}
function getEducationRules(form) {
  const educationContainer = form.querySelector(".TD-twocol[data-l*='Educational']");
  return educationContainer ? getSectionRules(educationContainer, FIELD_TYPE.EDUCATION, "education") : [];
}
function getExperienceRules(form) {
  const experienceContainer = form.querySelector(".TD-twocol[data-l*='Experience']");
  return experienceContainer ? getSectionRules(experienceContainer, FIELD_TYPE.EMPLOYMENT, "workExperience") : [];
}
function getSectionRules(container, fieldType, sectionLabel) {
  const sectionRules = [];
  const sectionNodes = container.querySelectorAll(".innerElem");
  const sections = sectionNodes.length > 0 ? Array.from(sectionNodes) : [];
  if (sections.length === 0) {
    const firstSection = container.querySelector(".innerElem");
    if (firstSection) sections.push(firstSection);
  }
  sections.forEach(section => {
    const children = [];
    const textInputs = section.querySelectorAll("input[aria-label], textarea[aria-label]");
    textInputs.forEach(input => {
      if (input instanceof HTMLInputElement && input.type === "checkbox") return;
      const label = input.getAttribute("aria-label") || "";
      if (label) children.push({
        type: FIELD_TYPE.TEXT,
        label,
        name: label,
        $input: input,
        $label: null,
        required: false
      });
    });
    section.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
      const label = checkbox.getAttribute("aria-label") || Array.from(checkbox.labels || []).map(labelElement => labelElement.textContent || "").join(" ").trim();
      if (label) children.push({
        type: FIELD_TYPE.CHECKBOX,
        label,
        name: label,
        $input: checkbox,
        $label: checkbox.labels?.[0] || null,
        required: checkbox.required
      });
    });
    const dateSelects = {
      "Start Month": section.querySelector("select[class*='from_month']"),
      "Start Year": section.querySelector("select[class*='from_year']"),
      "End Month": section.querySelector("select[class*='to_month']"),
      "End Year": section.querySelector("select[class*='to_year']")
    };
    Object.entries(dateSelects).forEach(([label, select]) => {
      if (select) children.push({
        type: FIELD_TYPE.SELECT,
        label,
        name: label,
        $input: select,
        $label: null,
        required: false
      });
    });
    if (children.length > 0) sectionRules.push({
      type: fieldType,
      label: sectionLabel,
      $input: section,
      $label: section,
      required: false,
      children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        options: []
      }))
    });
  });
  return sectionRules;
}
export async function getEduRules() {
  const rules = await getRules();
  return rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
}
export async function getExpRules() {
  const rules = await getRules();
  return rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
}
export function getEduAddButton() {
  return document.querySelector("a[title='Add Educational Details']");
}
export function getEduDeleteButtons() {
  return Array.from(document.querySelectorAll("a[title='Delete Educational Details']"));
}
export function getExpAddButton() {
  return document.querySelector("a[title='Add Experience Details']");
}
export function getExpDeleteButtons() {
  return Array.from(document.querySelectorAll("a[title='Delete Experience Details']"));
}
function getSectionSnapshot(rule) {
  const snapshot = {};
  const sectionRule = rule;
  sectionRule.children?.forEach(child => {
    snapshot[child.label] = getInputValue(child.$input);
  });
  return snapshot;
}
export function getAdditionalFormSnapshotData(rules) {
  const snapshotData = {};
  for (const rule of rules) if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
    if (!snapshotData[rule.type]) snapshotData[rule.type] = [];
    snapshotData[rule.type].push(getSectionSnapshot(rule));
  }
  return snapshotData;
}
export async function getFormSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) {
    if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) continue;
    const fieldRule = rule;
    snapshot[rule.label] = getInputValue(fieldRule.$input);
  }
  return snapshot;
}
function getInputValue(input) {
  return input && (input.tagName === "SELECT" || input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && input.value || "";
}
