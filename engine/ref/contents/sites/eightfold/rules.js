var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findCareerHubElementById", () => findCareerHubElementById),
  parcelHelpers.export(exports, "extractCareerHubRules", () => extractCareerHubRules);
var _enums = require("~core/enums"),
  _records = require("./records"),
  _steps = require("./steps");
function getRecordSnapshotsWithoutCard(kind, root) {
  return (0, _records.getCareerHubRecordSnapshots)(kind, root).map(({ card: card, ...snapshot }) => snapshot)
}
let PREFERENCE_GROUP_LABELS = {
  "question-label-preferred_job_title": "Preferred Roles",
  "question-label-skills": "Preferred Skills",
  "question-label-location": "Preferred Locations"
};
function getOptionText(option) {
  return (option.getAttribute("title") || option.textContent || "").replace(/\s+/g, " ").trim()
}
function getLabelText(labelElement) {
  return labelElement ? (labelElement.textContent || "").replace(/\s+/g, " ").replace(/\s*\*+\s*$/, "").trim() : ""
}
function collectUniqueOptionTexts(optionElements) {
  let seenTexts = new Set, optionTexts = [];
  for (let optionElement of optionElements) {
    let optionText = getOptionText(optionElement),
      optionKey = optionText.toLowerCase();
    !optionText || seenTexts.has(optionKey) || (seenTexts.add(optionKey), optionTexts.push(optionText))
  }
  return optionTexts
}
function getListboxId(combobox) {
  let listboxId = combobox.getAttribute("aria-controls")?.trim() ?? "";
  return listboxId && !/\s/.test(listboxId) ? listboxId : null
}
function findCareerHubElementById(root, id) {
  if (!id || /\s/.test(id)) return null;
  let documentRoot = root;
  return "function" == typeof documentRoot.getElementById
    ? documentRoot.getElementById(id)
    : Array.from(root.querySelectorAll("[id]")).find(element => element.getAttribute("id") === id) ?? null
}
function getComboboxOptions(root, combobox) {
  let listboxId = getListboxId(combobox);
  if (!listboxId) return [];
  let listbox = findCareerHubElementById(root, listboxId);
  return listbox
    && listbox.isConnected
    && !listbox.hidden
    && "true" !== listbox.getAttribute("aria-hidden")
    && 0 !== listbox.getClientRects().length
    ? collectUniqueOptionTexts(Array.from(listbox.querySelectorAll('[role="option"]')))
    : []
}
function isRequired(control) {
  return control.hasAttribute("required") || "true" === control.getAttribute("aria-required")
}
function extractPersonalInfoRules(root) {
  let rules = [],
    fullNameInput = root.querySelector('#fullname[data-testid="common-text-input-fullname"]');
  if (fullNameInput?.getAttribute("aria-describedby") === "question-label-fullname") {
    let fullNameLabel = root.querySelector("#question-label-fullname"),
      fullNameLabelText = getLabelText(fullNameLabel);
    fullNameLabelText
      && rules.push({
        label: fullNameLabelText,
        type: _enums.FIELD_TYPE.TEXT,
        required: isRequired(fullNameInput),
        $label: fullNameLabel,
        $input: fullNameInput,
        __careerHub: { step: "personal-info", controlId: "fullname" }
      })
  }
  let locationInput = root.querySelector('#location[role="combobox"][data-testid="common-text-input-location"]');
  if (locationInput?.isConnected
    && "question-label-location" === locationInput.getAttribute("aria-describedby")
    && getListboxId(locationInput)) {
    let locationLabel = root.querySelector("#question-label-location"),
      locationLabelText = getLabelText(locationLabel);
    locationLabelText
      && rules.push({
        label: locationLabelText,
        type: _enums.FIELD_TYPE.SELECT,
        required: isRequired(locationInput),
        options: getComboboxOptions(root, locationInput),
        $label: locationLabel,
        $input: locationInput,
        __careerHub: { step: "personal-info", controlId: "location" }
      })
  }
  return rules
}
function extractPreferenceRules(root) {
  let pillGroups = Array.from(root.querySelectorAll('.type-autocomplete-pill[role="group"]')),
    rules = [];
  for (let pillGroup of pillGroups) {
    let labelledBy = pillGroup.getAttribute("aria-labelledby");
    if (!labelledBy || !(labelledBy in PREFERENCE_GROUP_LABELS)) continue;
    let groupLabelId = labelledBy,
      groupLabel = root.querySelector(`#${groupLabelId}`),
      combobox = pillGroup.querySelector('.Select-input[role="combobox"]');
    rules.push({
      label: PREFERENCE_GROUP_LABELS[groupLabelId],
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      required: isRequired(pillGroup),
      options: combobox?.isConnected ? getComboboxOptions(root, combobox) : [],
      $label: groupLabel ?? pillGroup,
      $input: pillGroup,
      __careerHub: { step: "preferences", groupLabelId: groupLabelId }
    })
  }
  return rules
}
async function extractCareerHubRules(root = document) {
  switch ((0, _steps.getCareerHubActiveStep)(root)) {
    case "personal-info":
      return extractPersonalInfoRules(root);
    case "preferences":
      return extractPreferenceRules(root);
    case "experience":
      return [
        {
          label: "Experience",
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          required: false,
          children: [],
          options: [],
          __careerHub: {
            step: "experience",
            recordSnapshots: getRecordSnapshotsWithoutCard("experience", root)
          }
        }
      ];
    case "education":
      return [
        {
          label: "Education",
          type: _enums.FIELD_TYPE.EDUCATION,
          required: false,
          children: [],
          options: [],
          __careerHub: {
            step: "education",
            recordSnapshots: getRecordSnapshotsWithoutCard("education", root)
          }
        }
      ];
    default:
      return []
  }
}
