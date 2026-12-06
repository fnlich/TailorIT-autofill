var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleRepeatedPhoneLabel",
    () => getOracleRepeatedPhoneLabel
  ),
  parcelHelpers.export(
    exports,
    "getOracleDailyAvailabilityLabel",
    () => getOracleDailyAvailabilityLabel
  ),
  parcelHelpers.export(exports, "qualifyOracleResponseRule", () => qualifyOracleResponseRule);
let REPEATED_PHONE_LABEL = "Phone Number (Additional Information)";
function getOracleRepeatedPhoneLabel(labelElement) {
  let inputLabel = labelElement.closest?.("label.input-row__label");
  if (inputLabel?.textContent?.replace(/\s+/g, " ").trim() !== "Phone Number") return null;
  let inputRow = inputLabel.closest(".input-row"),
    flowBlock = inputLabel.closest("apply-flow-block");
  if (!inputRow || !flowBlock || inputRow.closest("apply-flow-block") !== flowBlock) return null;
  let blockHeadings = Array.from(flowBlock.querySelectorAll(".apply-flow-block__header h2, .apply-flow-block__header h3"))
      .filter(heading => heading.closest("apply-flow-block") === flowBlock),
    rowInputs = Array.from(inputRow.querySelectorAll("input")).filter(input => input.closest(".input-row") === inputRow),
    phoneLabels = Array.from(flowBlock.querySelectorAll(".input-row__label"))
      .filter(label => label.closest("apply-flow-block") === flowBlock && label.textContent?.replace(/\s+/g, " ").trim() === "Phone Number"),
    phoneInput = rowInputs[0];
  return 1 === blockHeadings.length
    && blockHeadings[0].textContent?.trim() === "Phone Number"
    && 1 === rowInputs.length
    && 1 === phoneLabels.length
    && phoneLabels[0] === inputLabel
    && "cmiphoneNumber" === phoneInput.name
    && /^cmiphoneNumber-\d+$/.test(phoneInput.id)
    && ["text", "tel"].includes(phoneInput.type)
    && inputLabel.control === phoneInput
    ? REPEATED_PHONE_LABEL
    : null
}
function getOracleDailyAvailabilityLabel(labelElement) {
  let inputLabel = labelElement.closest?.("label.input-row__label");
  if (inputLabel?.textContent?.replace(/\s+/g, " ").trim() !== "If yes, please enter availability on this day:")
    return null;
  let inputRow = inputLabel.closest(".input-row"),
    flowBlock = inputRow?.closest("apply-flow-block"),
    formBuilder = inputRow?.parentElement,
    previousRow = inputRow?.previousElementSibling;
  if (!inputRow
    || !flowBlock
    || formBuilder?.tagName !== "FORM-BUILDER"
    || !previousRow?.matches(".input-row")
    || previousRow.closest("apply-flow-block") !== flowBlock)
    return null;
  let previousRowLabels = Array.from(previousRow.querySelectorAll(".input-row__label"))
      .filter(label => label.closest(".input-row") === previousRow),
    previousQuestion = 1 === previousRowLabels.length ? previousRowLabels[0].textContent?.replace(/\s+/g, " ").trim() : "",
    dayMatch = previousQuestion?.match(/^Are you available to work on (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s\?$/i);
  if (!dayMatch
    || 1 !== Array.from(formBuilder.querySelectorAll(".input-row__label")).filter(label => label.closest("form-builder") === formBuilder && label.textContent?.replace(/\s+/g, " ").trim() === previousQuestion).length)
    return null;
  let pillContainers = Array.from(inputRow.querySelectorAll(".cx-multi-select-pills .cx-select-pills-container"))
    .filter(container => container.closest(".input-row") === inputRow);
  return 1 !== pillContainers.length || 1 !== inputRow.querySelectorAll(".input-row__label").length
    ? null
    : `${dayMatch[1]}: If yes, please enter availability on this day:`
}
function qualifyOracleResponseRule(rule, flowBlock) {
  let input = rule.$input;
  if (input?.matches?.('ul.cx-select-pills-container[role="radiogroup"]') && flowBlock.contains(input)) {
    let ariaLabel = input.getAttribute("aria-label")?.replace(/\s+/g, " ").trim();
    if (ariaLabel === rule.label.replace(/\s+/g, " ").trim()) {
      let formBuilder = input.closest("form-builder"),
        radioGroups = Array.from(flowBlock.querySelectorAll('ul.cx-select-pills-container[role="radiogroup"]'))
          .filter(radioGroup => radioGroup.closest("form-builder") === formBuilder
            && formBuilder
            && radioGroup.getAttribute("aria-label")?.replace(/\s+/g, " ").trim() === ariaLabel
            && radioGroup.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })),
        groupIndex = radioGroups.indexOf(input);
      if (radioGroups.length > 1
        && groupIndex >= 0
        && new Set(radioGroups.map(radioGroup => radioGroup.closest(".input-row"))).size === radioGroups.length)
        return {
          ...rule,
          label: `${rule.label} (question ${groupIndex + 1} of ${radioGroups.length})`
        }
    }
  }
  if (rule.$label && rule.$input?.closest?.("apply-flow-block") === flowBlock) {
    let availabilityLabel = getOracleDailyAvailabilityLabel(rule.$label);
    if (availabilityLabel && rule.$input.closest(".input-row") === rule.$label.closest(".input-row")) return { ...rule, label: availabilityLabel }
  }
  if ("Phone Number" === rule.label.trim() && rule.$label && rule.$input?.closest?.("apply-flow-block") === flowBlock) {
    let phoneLabel = getOracleRepeatedPhoneLabel(rule.$label);
    if (phoneLabel)
      return {
        ...rule,
        label: phoneLabel,
        description: "Repeat the candidate's contact phone number, including the country calling code, in this separate phone field."
      }
  }
  let schemeQuestionPattern = /^would you consider your application to sit within this scheme\?\s*\*?$/i;
  if (schemeQuestionPattern.test(rule.label.trim())) {
    let headings = Array.from(flowBlock.querySelectorAll(".apply-flow-block__header h2, .apply-flow-block__header h3"))
        .filter(heading => heading.closest("apply-flow-block") === flowBlock),
      schemeName = headings[0]?.textContent?.replace(/\s+/g, " ").trim();
    if (1 !== headings.length
      || !schemeName
      || !/^(?:Disability Confident Scheme|Great Place to Work for Veterans Scheme)$/i.test(schemeName))
      return rule;
    let schemeLabels = Array.from(flowBlock.querySelectorAll(".input-row__label"))
        .filter(label => label.closest("apply-flow-block") === flowBlock
          && schemeQuestionPattern.test(label.textContent?.replace(/\s+/g, " ").trim() || "")),
      schemeInstructions = flowBlock.querySelector(".apply-flow-block__header .apply-flow-block__instructions");
    return 1 === schemeLabels.length && schemeInstructions && schemeInstructions.closest("apply-flow-block") === flowBlock
      ? {
        ...rule,
        label: `${schemeName}: ${rule.label.trim()}`,
        description: schemeInstructions.textContent?.replace(/\s+/g, " ").trim()
      }
      : rule
  }
  if (!/^please provide a response\s*\*?$/i.test(rule.label.trim())) return rule;
  let instructions = flowBlock.querySelector?.(".apply-flow-block__header .apply-flow-block__instructions");
  if (!instructions || instructions.closest("apply-flow-block") !== flowBlock) return rule;
  let questionElement = instructions.querySelector("strong"),
    questionText = questionElement?.textContent?.replace(/\s+/g, " ").trim();
  if (!questionText || !questionText.includes("?") || questionText.length > 2e3) return rule;
  let responseLabels = Array.from(flowBlock.querySelectorAll(".input-row__label"))
    .filter(label => label.closest("apply-flow-block") === flowBlock
      && /^please provide a response\s*\*?$/i.test(label.textContent?.trim() || ""));
  return 1 !== responseLabels.length
    ? rule
    : {
      ...rule,
      label: questionText,
      $label: questionElement,
      description: instructions.textContent?.replace(/\s+/g, " ").trim()
    }
}
