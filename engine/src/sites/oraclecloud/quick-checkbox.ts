import { waitForCondition } from "../../fill/methods/observer";
import { fillCheckBoxesField } from "./operations";
import { isOracleQuickApplySectionPath } from "./url";
import { readNativeCheckboxStroke } from "./checkbox-state";
function isRendered(element) {
  if (!element.isConnected) return false;
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}
function isInteractable(element) {
  if (!element.isConnected || element.matches(":disabled") || element.disabled || element.readOnly) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute("inert") !== null || ancestor.getAttribute("aria-disabled") === "true") return false;
  return true;
}
async function declineMarketingConsent(rule, values) {
  const normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim();
  if (!/^(?:I agree to receive (?:updates about new job opportunities|marketing communications|job campaign communications|recruiting and job opportunity related marketing communications|e-mail updates on any new job offers published by the Eni Group)\.?|I agree to be included in DNV's Talent Pool to be considered for and be contacted about future career opportunities and to receive \(as defined by you in your system preferences\) automated Job Alerts \(in accordance with the Data Retention & Talent Pool section of our Privacy Statement\)\.)$/i.test(normalizeText(rule.label)) || values.length !== 1 || !/^(no|false|0)$/i.test(normalizeText(values[0]))) return null;
  if (rule.required || rule.$checkboxs?.length !== 1) return false;
  const checkbox = rule.$checkboxs[0];
  if (checkbox.tagName !== "INPUT" || checkbox.type !== "checkbox" || checkbox.required || checkbox.getAttribute("aria-required") === "true" || !isInteractable(checkbox)) return false;
  const flowBlock = checkbox.closest("apply-flow-block, quick-apply-flow-block");
  const labels = Array.from(checkbox.labels || []);
  if (!flowBlock || labels.length !== 1) return false;
  const checkboxLabel = labels[0];
  const checkboxButtons = Array.from(checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button"));
  if (!checkboxLabel.classList.contains("apply-flow-input-checkbox") || checkboxLabel.control !== checkbox || normalizeText(checkboxLabel.textContent).toLowerCase() !== normalizeText(rule.label).toLowerCase() || checkboxButtons.length !== 1 || !flowBlock.contains(checkboxLabel)) return false;
  const checkboxButton = checkboxButtons[0];
  const isNestedInLabel = checkbox.parentElement === checkboxLabel && checkboxLabel.querySelectorAll("input").length === 1;
  const isSiblingLabel = !!checkbox.id && checkbox.nextElementSibling === checkboxLabel && checkboxLabel.htmlFor === checkbox.id;
  if (!isNestedInLabel && !isSiblingLabel) return false;
  const usesCheckedClass = (checkboxButton.getAttribute("data-bind") || "").includes("apply-flow-input-checkbox__button--checked");
  const usesNativeCheckedBinding = isSiblingLabel && !checkboxButton.getAttribute("data-bind") && /\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || "");
  if (!usesCheckedClass && !usesNativeCheckedBinding) return false;
  const readVisualChecked = () => {
    if (usesCheckedClass) return checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked");
    const beforeStroke = readNativeCheckboxStroke(checkboxButton, "::before");
    const afterStroke = readNativeCheckboxStroke(checkboxButton, "::after");
    return beforeStroke !== null && beforeStroke === afterStroke ? beforeStroke : null;
  };
  const isStructureIntact = () => isInteractable(checkbox) && isInteractable(checkboxButton) && isRendered(checkboxLabel) && isRendered(checkboxButton) && checkbox.closest("apply-flow-block, quick-apply-flow-block") === flowBlock && flowBlock.contains(checkboxLabel) && checkboxLabel.control === checkbox && checkbox.labels?.length === 1 && checkbox.labels[0] === checkboxLabel && checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button").length === 1 && checkboxLabel.querySelector(".apply-flow-input-checkbox__button") === checkboxButton && (isNestedInLabel ? checkbox.parentElement === checkboxLabel && checkboxLabel.querySelectorAll("input").length === 1 : checkbox.nextElementSibling === checkboxLabel && checkboxLabel.htmlFor === checkbox.id);
  if (!isStructureIntact() || readVisualChecked() !== checkbox.checked) return false;
  if (!checkbox.checked) return true;
  checkboxButton.click();
  const isUnchecked = await waitForCondition(() => !isStructureIntact() || !checkbox.checked && readVisualChecked() === false, {
    timeout: 1000,
    interval: 50,
    observeTarget: checkbox.ownerDocument.body
  });
  return isUnchecked && isStructureIntact() && !checkbox.checked && readVisualChecked() === false;
}
export async function fillOracleQuickCheckboxField(rule, value) {
  const values = Array.isArray(value) ? value : [value];
  const consentResult = await declineMarketingConsent(rule, values);
  if (consentResult !== null) return consentResult;
  const wantsUnchecked = values.length === 1 && /^(no|false|0)$/.test(String(values[0]).trim().toLowerCase());
  const normalizeText = text => String(text ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const wantsChecked = values.length === 1 && (/^(yes|true|1)$/.test(String(values[0]).trim().toLowerCase()) || !wantsUnchecked && rule.options?.length === 1 && !!normalizeText(rule.options[0]) && normalizeText(values[0]) === normalizeText(rule.options[0]));
  if (!isOracleQuickApplySectionPath(window.location.pathname) || rule.$checkboxs?.length !== 1 || !wantsUnchecked && !wantsChecked) return fillCheckBoxesField(rule, value);
  const checkbox = rule.$checkboxs[0];
  const quickBlock = checkbox.closest("quick-apply-flow-block");
  const inputRow = checkbox.closest(".input-row");
  const flowBlock = quickBlock?.querySelector(":scope > .apply-flow-block");
  if (wantsChecked) {
    const siblingLabels = checkbox.id && inputRow ? Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox")).filter(label => label.getAttribute("for") === checkbox.id) : [];
    const labelButtons = siblingLabels.length === 1 ? siblingLabels[0].querySelectorAll(".apply-flow-input-checkbox__button") : [];
    if (!quickBlock || siblingLabels.length !== 1 || labelButtons.length !== 1 || checkbox.parentElement !== siblingLabels[0].parentElement || checkbox.nextElementSibling !== siblingLabels[0] || labelButtons[0].getAttribute("data-bind") || !/\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || "")) return fillCheckBoxesField(rule, value);
  }
  if (checkbox.tagName !== "INPUT" || checkbox.type !== "checkbox" || !checkbox.id || !quickBlock || !inputRow || !flowBlock || !isInteractable(checkbox) || checkbox.closest(".input-row--invisible") || inputRow.closest("quick-apply-flow-block") !== quickBlock || !flowBlock.contains(checkbox) || !flowBlock.contains(inputRow) || !isRendered(flowBlock) || !isRendered(inputRow)) return false;
  const checkboxLabels = Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox")).filter(label => label.getAttribute("for") === checkbox.id);
  if (checkboxLabels.length !== 1) return false;
  const checkboxLabel = checkboxLabels[0];
  const checkboxButtons = Array.from(checkboxLabel.querySelectorAll(".apply-flow-input-checkbox__button"));
  if (checkboxButtons.length !== 1) return false;
  const checkboxButton = checkboxButtons[0];
  const checkboxId = checkbox.id;
  const checkboxName = checkbox.name;
  const checkboxForm = checkbox.form;
  const isStructureIntact = () => checkbox.id === checkboxId && checkbox.name === checkboxName && checkbox.type === "checkbox" && checkbox.form === checkboxForm && isInteractable(checkbox) && checkbox.closest("quick-apply-flow-block") === quickBlock && checkbox.closest(".input-row") === inputRow && quickBlock.querySelector(":scope > .apply-flow-block") === flowBlock && flowBlock.contains(checkbox) && flowBlock.contains(checkboxLabel) && flowBlock.contains(checkboxButton) && checkboxLabel.getAttribute("for") === checkboxId && checkboxLabel.closest(".input-row") === inputRow && checkboxLabel.closest("quick-apply-flow-block") === quickBlock && checkboxButton.closest("label.apply-flow-input-checkbox") === checkboxLabel && isInteractable(checkboxButton) && isRendered(flowBlock) && isRendered(inputRow) && isRendered(checkboxLabel) && isRendered(checkboxButton);
  const usesNativeCheckedBinding = () => checkbox.parentElement === checkboxLabel.parentElement && checkbox.nextElementSibling === checkboxLabel && !checkboxButton.getAttribute("data-bind") && /\bchecked\s*:/.test(checkbox.getAttribute("data-bind") || "");
  if (wantsChecked && !usesNativeCheckedBinding()) return fillCheckBoxesField(rule, value);
  const canReadNativeStroke = usesNativeCheckedBinding() && readNativeCheckboxStroke(checkboxButton, "::before") !== null && readNativeCheckboxStroke(checkboxButton, "::after") !== null;
  if (usesNativeCheckedBinding() && !canReadNativeStroke) return false;
  const usesCheckedClass = checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked") || /\bcss\s*:/.test(checkboxButton.getAttribute("data-bind") || "") && (checkboxButton.getAttribute("data-bind") || "").includes("apply-flow-input-checkbox__button--checked");
  if (!canReadNativeStroke && !usesCheckedClass) return false;
  const readVisualChecked = () => {
    if (!canReadNativeStroke) return checkboxButton.classList.contains("apply-flow-input-checkbox__button--checked");
    if (!usesNativeCheckedBinding()) return null;
    const beforeStroke = readNativeCheckboxStroke(checkboxButton, "::before");
    const afterStroke = readNativeCheckboxStroke(checkboxButton, "::after");
    return beforeStroke !== null && beforeStroke === afterStroke ? beforeStroke : null;
  };
  if (!isStructureIntact() || checkbox.checked !== readVisualChecked()) return false;
  const targetChecked = wantsChecked;
  if (checkbox.checked === targetChecked) return true;
  checkboxButton.click();
  let structureChanged = false;
  const isSettled = await waitForCondition(() => isStructureIntact() ? checkbox.checked === targetChecked && readVisualChecked() === targetChecked : (structureChanged = true, true), {
    timeout: 1000,
    interval: 50,
    observeTarget: checkbox.ownerDocument?.body || document.body
  });
  return isSettled && !structureChanged && isStructureIntact() && checkbox.checked === targetChecked && readVisualChecked() === targetChecked;
}
