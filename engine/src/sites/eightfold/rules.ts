import { FIELD_TYPE } from "../../constants/core-enums";
import { getCareerHubRecordSnapshots } from "./records";
import { getCareerHubActiveStep } from "./steps";
import { PREFERENCE_GROUP_LABELS } from "../../constants/sites/eightfold";
function getRecordSnapshotsWithoutCard(kind, root) {
  return getCareerHubRecordSnapshots(kind, root).map(({
    card,
    ...snapshot
  }) => snapshot);
}
function getOptionText(option) {
  return (option.getAttribute("title") || option.textContent || "").replace(/\s+/g, " ").trim();
}
function getLabelText(labelElement) {
  return labelElement ? (labelElement.textContent || "").replace(/\s+/g, " ").replace(/\s*\*+\s*$/, "").trim() : "";
}
function collectUniqueOptionTexts(optionElements) {
  const seenTexts = new Set();
  const optionTexts = [];
  for (const optionElement of optionElements) {
    const optionText = getOptionText(optionElement);
    const optionKey = optionText.toLowerCase();
    if (!(!optionText || seenTexts.has(optionKey))) {
      seenTexts.add(optionKey);
      optionTexts.push(optionText);
    }
  }
  return optionTexts;
}
function getListboxId(combobox) {
  const listboxId = combobox.getAttribute("aria-controls")?.trim() ?? "";
  return listboxId && !/\s/.test(listboxId) ? listboxId : null;
}
export function findCareerHubElementById(root, id) {
  if (!id || /\s/.test(id)) return null;
  const documentRoot = root;
  return typeof documentRoot.getElementById === "function" ? documentRoot.getElementById(id) : Array.from(root.querySelectorAll("[id]")).find(element => element.getAttribute("id") === id) ?? null;
}
function getComboboxOptions(root, combobox) {
  const listboxId = getListboxId(combobox);
  if (!listboxId) return [];
  const listbox = findCareerHubElementById(root, listboxId);
  return listbox && listbox.isConnected && !listbox.hidden && listbox.getAttribute("aria-hidden") !== "true" && listbox.getClientRects().length !== 0 ? collectUniqueOptionTexts(Array.from(listbox.querySelectorAll('[role="option"]'))) : [];
}
function isRequired(control) {
  return control.hasAttribute("required") || control.getAttribute("aria-required") === "true";
}
function extractPersonalInfoRules(root) {
  const rules = [];
  const fullNameInput = root.querySelector('#fullname[data-testid="common-text-input-fullname"]');
  if (fullNameInput?.getAttribute("aria-describedby") === "question-label-fullname") {
    const fullNameLabel = root.querySelector("#question-label-fullname");
    const fullNameLabelText = getLabelText(fullNameLabel);
    if (fullNameLabelText) rules.push({
      label: fullNameLabelText,
      type: FIELD_TYPE.TEXT,
      required: isRequired(fullNameInput),
      $label: fullNameLabel,
      $input: fullNameInput,
      __careerHub: {
        step: "personal-info",
        controlId: "fullname"
      }
    });
  }
  const locationInput = root.querySelector('#location[role="combobox"][data-testid="common-text-input-location"]');
  if (locationInput?.isConnected && locationInput.getAttribute("aria-describedby") === "question-label-location" && getListboxId(locationInput)) {
    const locationLabel = root.querySelector("#question-label-location");
    const locationLabelText = getLabelText(locationLabel);
    if (locationLabelText) rules.push({
      label: locationLabelText,
      type: FIELD_TYPE.SELECT,
      required: isRequired(locationInput),
      options: getComboboxOptions(root, locationInput),
      $label: locationLabel,
      $input: locationInput,
      __careerHub: {
        step: "personal-info",
        controlId: "location"
      }
    });
  }
  return rules;
}
function extractPreferenceRules(root) {
  const pillGroups = Array.from(root.querySelectorAll('.type-autocomplete-pill[role="group"]'));
  const rules = [];
  for (const pillGroup of pillGroups) {
    const labelledBy = pillGroup.getAttribute("aria-labelledby");
    if (!labelledBy || !(labelledBy in PREFERENCE_GROUP_LABELS)) continue;
    const groupLabelId = labelledBy;
    const groupLabel = root.querySelector(`#${groupLabelId}`);
    const combobox = pillGroup.querySelector('.Select-input[role="combobox"]');
    rules.push({
      label: PREFERENCE_GROUP_LABELS[groupLabelId],
      type: FIELD_TYPE.MULTI_SELECT,
      required: isRequired(pillGroup),
      options: combobox?.isConnected ? getComboboxOptions(root, combobox) : [],
      $label: groupLabel ?? pillGroup,
      $input: pillGroup,
      __careerHub: {
        step: "preferences",
        groupLabelId
      }
    });
  }
  return rules;
}
export async function extractCareerHubRules(root = document) {
  switch (getCareerHubActiveStep(root)) {
    case "personal-info":
      return extractPersonalInfoRules(root);
    case "preferences":
      return extractPreferenceRules(root);
    case "experience":
      return [{
        label: "Experience",
        type: FIELD_TYPE.EMPLOYMENT,
        required: false,
        children: [],
        options: [],
        __careerHub: {
          step: "experience",
          recordSnapshots: getRecordSnapshotsWithoutCard("experience", root)
        }
      }];
    case "education":
      return [{
        label: "Education",
        type: FIELD_TYPE.EDUCATION,
        required: false,
        children: [],
        options: [],
        __careerHub: {
          step: "education",
          recordSnapshots: getRecordSnapshotsWithoutCard("education", root)
        }
      }];
    default:
      return [];
  }
}
