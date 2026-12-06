var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getEduAddButton", () => getEduAddButton),
  parcelHelpers.export(exports, "getEduDeleteButtons", () => getEduDeleteButtons),
  parcelHelpers.export(exports, "getExpAddButton", () => getExpAddButton),
  parcelHelpers.export(exports, "getExpDeleteButtons", () => getExpDeleteButtons),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
async function getRules() {
  let form = document.querySelector("form[name*='WebToLeads']");
  if (!form) return [];
  let rules = [...getRegularRules(form), ...getEducationRules(form), ...getExperienceRules(form)];
  return rules
}
function getRegularRules(form) {
  let rules = [],
    textInputs = form.querySelectorAll("input[aria-label], textarea[aria-label]");
  textInputs.forEach(input => {
    if ("file" === input.type
      || "hidden" === input.type
      || input.closest(".TD-twocol[data-l*='Educational']")
      || input.closest(".TD-twocol[data-l*='Experience']"))
      return;
    let label = input.getAttribute("aria-label") || "";
    label
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        name: label,
        $input: input,
        $label: null,
        required: "true" === input.getAttribute("aria-required")
      })
  });
  let selects = form.querySelectorAll("select[aria-label]");
  return selects.forEach(select => {
    if (select.closest(".TD-twocol[data-l*='Educational']") || select.closest(".TD-twocol[data-l*='Experience']"))
      return;
    let label = select.getAttribute("aria-label") || "";
    label
      && rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        name: label,
        $input: select,
        $label: null,
        required: "true" === select.getAttribute("aria-required")
      })
  }),
    rules
}
function getEducationRules(form) {
  let educationContainer = form.querySelector(".TD-twocol[data-l*='Educational']");
  return educationContainer ? getSectionRules(educationContainer, _enums.FIELD_TYPE.EDUCATION, "education") : []
}
function getExperienceRules(form) {
  let experienceContainer = form.querySelector(".TD-twocol[data-l*='Experience']");
  return experienceContainer ? getSectionRules(experienceContainer, _enums.FIELD_TYPE.EMPLOYMENT, "workExperience") : []
}
function getSectionRules(container, fieldType, sectionLabel) {
  let sectionRules = [],
    sectionNodes = container.querySelectorAll(".innerElem"),
    sections = sectionNodes.length > 0 ? Array.from(sectionNodes) : [];
  if (0 === sections.length) {
    let firstSection = container.querySelector(".innerElem");
    firstSection && sections.push(firstSection)
  }
  return sections.forEach(section => {
    let children = [],
      textInputs = section.querySelectorAll("input[aria-label], textarea[aria-label]");
    textInputs.forEach(input => {
      if (input instanceof HTMLInputElement && "checkbox" === input.type) return;
      let label = input.getAttribute("aria-label") || "";
      label
        && children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          name: label,
          $input: input,
          $label: null,
          required: false
        })
    }),
      section.querySelectorAll('input[type="checkbox"]')
        .forEach(checkbox => {
          let label = checkbox.getAttribute("aria-label")
            || Array.from(checkbox.labels || []).map(labelElement => labelElement.textContent || "").join(" ").trim();
          label
            && children.push({
              type: _enums.FIELD_TYPE.CHECKBOX,
              label: label,
              name: label,
              $input: checkbox,
              $label: checkbox.labels?.[0] || null,
              required: checkbox.required
            })
        });
    let dateSelects = {
      "Start Month": section.querySelector("select[class*='from_month']"),
      "Start Year": section.querySelector("select[class*='from_year']"),
      "End Month": section.querySelector("select[class*='to_month']"),
      "End Year": section.querySelector("select[class*='to_year']")
    };
    Object.entries(dateSelects)
      .forEach(([label, select]) => {
        select
          && children.push({
            type: _enums.FIELD_TYPE.SELECT,
            label: label,
            name: label,
            $input: select,
            $label: null,
            required: false
          })
      }),
      children.length > 0
        && sectionRules.push({
          type: fieldType,
          label: sectionLabel,
          $input: section,
          $label: section,
          required: false,
          children: children,
          options: children.map(child => ({ type: child.type, label: child.label, options: [] }))
        })
  }),
    sectionRules
}
async function getEduRules() {
  let rules = await getRules();
  return rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION)
}
async function getExpRules() {
  let rules = await getRules();
  return rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
}
function getEduAddButton() {
  return document.querySelector("a[title='Add Educational Details']")
}
function getEduDeleteButtons() {
  return Array.from(document.querySelectorAll("a[title='Delete Educational Details']"))
}
function getExpAddButton() {
  return document.querySelector("a[title='Add Experience Details']")
}
function getExpDeleteButtons() {
  return Array.from(document.querySelectorAll("a[title='Delete Experience Details']"))
}
function getSectionSnapshot(rule) {
  let snapshot = {}, sectionRule = rule;
  return sectionRule.children?.forEach(child => {
    snapshot[child.label] = getInputValue(child.$input)
  }),
    snapshot
}
function getAdditionalFormSnapshotData(rules) {
  let snapshotData = {};
  for (let rule of rules)
    (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
      && (snapshotData[rule.type] || (snapshotData[rule.type] = []),
        snapshotData[rule.type].push(getSectionSnapshot(rule)));
  return snapshotData
}
async function getFormSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules) {
    if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let fieldRule = rule;
    snapshot[rule.label] = getInputValue(fieldRule.$input)
  }
  return snapshot
}
function getInputValue(input) {
  return input
      && ("SELECT" === input.tagName || input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)
      && input.value
    || ""
}
