import { REPEATED_PHONE_LABEL, SCHEME_QUESTION_PATTERN } from "../../constants/sites/oraclecloud";
export function getOracleRepeatedPhoneLabel(labelElement) {
  const inputLabel = labelElement.closest?.("label.input-row__label");
  if (inputLabel?.textContent?.replace(/\s+/g, " ").trim() !== "Phone Number") return null;
  const inputRow = inputLabel.closest(".input-row");
  const flowBlock = inputLabel.closest("apply-flow-block");
  if (!inputRow || !flowBlock || inputRow.closest("apply-flow-block") !== flowBlock) return null;
  const blockHeadings = Array.from(flowBlock.querySelectorAll(".apply-flow-block__header h2, .apply-flow-block__header h3")).filter(heading => heading.closest("apply-flow-block") === flowBlock);
  const rowInputs = Array.from(inputRow.querySelectorAll("input")).filter(input => input.closest(".input-row") === inputRow);
  const phoneLabels = Array.from(flowBlock.querySelectorAll(".input-row__label")).filter(label => label.closest("apply-flow-block") === flowBlock && label.textContent?.replace(/\s+/g, " ").trim() === "Phone Number");
  const phoneInput = rowInputs[0];
  return blockHeadings.length === 1 && blockHeadings[0].textContent?.trim() === "Phone Number" && rowInputs.length === 1 && phoneLabels.length === 1 && phoneLabels[0] === inputLabel && phoneInput.name === "cmiphoneNumber" && /^cmiphoneNumber-\d+$/.test(phoneInput.id) && ["text", "tel"].includes(phoneInput.type) && inputLabel.control === phoneInput ? REPEATED_PHONE_LABEL : null;
}
export function getOracleDailyAvailabilityLabel(labelElement) {
  const inputLabel = labelElement.closest?.("label.input-row__label");
  if (inputLabel?.textContent?.replace(/\s+/g, " ").trim() !== "If yes, please enter availability on this day:") return null;
  const inputRow = inputLabel.closest(".input-row");
  const flowBlock = inputRow?.closest("apply-flow-block");
  const formBuilder = inputRow?.parentElement;
  const previousRow = inputRow?.previousElementSibling;
  if (!inputRow || !flowBlock || formBuilder?.tagName !== "FORM-BUILDER" || !previousRow?.matches(".input-row") || previousRow.closest("apply-flow-block") !== flowBlock) return null;
  const previousRowLabels = Array.from(previousRow.querySelectorAll(".input-row__label")).filter(label => label.closest(".input-row") === previousRow);
  const previousQuestion = previousRowLabels.length === 1 ? previousRowLabels[0].textContent?.replace(/\s+/g, " ").trim() : "";
  const dayMatch = previousQuestion?.match(/^Are you available to work on (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s\?$/i);
  if (!dayMatch || Array.from(formBuilder.querySelectorAll(".input-row__label")).filter(label => label.closest("form-builder") === formBuilder && label.textContent?.replace(/\s+/g, " ").trim() === previousQuestion).length !== 1) return null;
  const pillContainers = Array.from(inputRow.querySelectorAll(".cx-multi-select-pills .cx-select-pills-container")).filter(container => container.closest(".input-row") === inputRow);
  return pillContainers.length !== 1 || inputRow.querySelectorAll(".input-row__label").length !== 1 ? null : `${dayMatch[1]}: If yes, please enter availability on this day:`;
}
export function qualifyOracleResponseRule(rule, flowBlock) {
  const input = rule.$input;
  if (input?.matches?.('ul.cx-select-pills-container[role="radiogroup"]') && flowBlock.contains(input)) {
    const ariaLabel = input.getAttribute("aria-label")?.replace(/\s+/g, " ").trim();
    if (ariaLabel === rule.label.replace(/\s+/g, " ").trim()) {
      const formBuilder = input.closest("form-builder");
      const radioGroups = Array.from(flowBlock.querySelectorAll('ul.cx-select-pills-container[role="radiogroup"]')).filter(radioGroup => radioGroup.closest("form-builder") === formBuilder && formBuilder && radioGroup.getAttribute("aria-label")?.replace(/\s+/g, " ").trim() === ariaLabel && radioGroup.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true
      }));
      const groupIndex = radioGroups.indexOf(input);
      if (radioGroups.length > 1 && groupIndex >= 0 && new Set(radioGroups.map(radioGroup => radioGroup.closest(".input-row"))).size === radioGroups.length) return {
        ...rule,
        label: `${rule.label} (question ${groupIndex + 1} of ${radioGroups.length})`
      };
    }
  }
  if (rule.$label && rule.$input?.closest?.("apply-flow-block") === flowBlock) {
    const availabilityLabel = getOracleDailyAvailabilityLabel(rule.$label);
    if (availabilityLabel && rule.$input.closest(".input-row") === rule.$label.closest(".input-row")) return {
      ...rule,
      label: availabilityLabel
    };
  }
  if (rule.label.trim() === "Phone Number" && rule.$label && rule.$input?.closest?.("apply-flow-block") === flowBlock) {
    const phoneLabel = getOracleRepeatedPhoneLabel(rule.$label);
    if (phoneLabel) return {
      ...rule,
      label: phoneLabel,
      description: "Repeat the candidate's contact phone number, including the country calling code, in this separate phone field."
    };
  }
  if (SCHEME_QUESTION_PATTERN.test(rule.label.trim())) {
    const headings = Array.from(flowBlock.querySelectorAll(".apply-flow-block__header h2, .apply-flow-block__header h3")).filter(heading => heading.closest("apply-flow-block") === flowBlock);
    const schemeName = headings[0]?.textContent?.replace(/\s+/g, " ").trim();
    if (headings.length !== 1 || !schemeName || !/^(?:Disability Confident Scheme|Great Place to Work for Veterans Scheme)$/i.test(schemeName)) return rule;
    const schemeLabels = Array.from(flowBlock.querySelectorAll(".input-row__label")).filter(label => label.closest("apply-flow-block") === flowBlock && SCHEME_QUESTION_PATTERN.test(label.textContent?.replace(/\s+/g, " ").trim() || ""));
    const schemeInstructions = flowBlock.querySelector(".apply-flow-block__header .apply-flow-block__instructions");
    return schemeLabels.length === 1 && schemeInstructions && schemeInstructions.closest("apply-flow-block") === flowBlock ? {
      ...rule,
      label: `${schemeName}: ${rule.label.trim()}`,
      description: schemeInstructions.textContent?.replace(/\s+/g, " ").trim()
    } : rule;
  }
  if (!/^please provide a response\s*\*?$/i.test(rule.label.trim())) return rule;
  const instructions = flowBlock.querySelector?.(".apply-flow-block__header .apply-flow-block__instructions");
  if (!instructions || instructions.closest("apply-flow-block") !== flowBlock) return rule;
  const questionElement = instructions.querySelector("strong");
  const questionText = questionElement?.textContent?.replace(/\s+/g, " ").trim();
  if (!questionText || !questionText.includes("?") || questionText.length > 2000) return rule;
  const responseLabels = Array.from(flowBlock.querySelectorAll(".input-row__label")).filter(label => label.closest("apply-flow-block") === flowBlock && /^please provide a response\s*\*?$/i.test(label.textContent?.trim() || ""));
  return responseLabels.length !== 1 ? rule : {
    ...rule,
    label: questionText,
    $label: questionElement,
    description: instructions.textContent?.replace(/\s+/g, " ").trim()
  };
}
